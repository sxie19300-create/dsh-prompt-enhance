/** Next-turn prompt prediction engine: turn validation, dedupe, memory cache and silent fallback. */
import { EnhanceError, codeOf } from './errors.js'
import { buildPredictionContext, parseTurns } from './session.js'
import {
  buildPredictionMessages, parsePredictionOutput, PREDICT_MAX_TOKENS, PREDICT_TIMEOUT_MS,
} from './prompts.js'
import { invokeAuxiliary } from './llm.js'

const MAX_CACHE_ENTRIES = 64

function raceWithSignal(promise, signal) {
  if (!signal) return promise
  if (signal.aborted) {
    const err = new EnhanceError('CANCELLED', '请求已取消', 499)
    err.aborted = true
    return Promise.reject(err)
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      const err = new EnhanceError('CANCELLED', '请求已取消', 499)
      err.aborted = true
      reject(err)
    }
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      value => { signal.removeEventListener('abort', onAbort); resolve(value) },
      error => { signal.removeEventListener('abort', onAbort); reject(error) },
    )
  })
}

/**
 * Create an in-memory prediction coordinator. Predictions are never persisted to disk.
 * @param {object} deps
 * @param {import('@deepseek-ai/cordis').Context} deps.ctx
 * @param {import('./store.js').Store} deps.store
 * @param {{ resolve: Function }} deps.slot
 * @param {(sessionId: string, events: object[]) => ({ provider: string, model: string } | null)} deps.primaryRoute
 * @param {(ctx: any, sessionId: string, signal?: AbortSignal) => Promise<object[]>} deps.readEvents
 * @param {{ warn?: Function }} [deps.logger]
 */
export function createPredictionEngine({ ctx, store, slot, primaryRoute, readEvents, logger = {} }) {
  const cache = new Map()
  const inflightByKey = new Map()
  const activeBySession = new Map()

  const logWarn = (message, error) => {
    try {
      logger.warn?.(`[prompt-enhance] ${message}${error ? ': ' + (codeOf(error) ?? error.message ?? '') : ''}`)
    } catch { /* ignore */ }
  }

  const getCached = key => {
    if (!cache.has(key)) return null
    const value = cache.get(key)
    cache.delete(key)
    cache.set(key, value)
    return value
  }

  const setCached = (key, value) => {
    cache.delete(key)
    cache.set(key, value)
    if (cache.size > MAX_CACHE_ENTRIES) {
      const oldest = cache.keys().next().value
      if (oldest !== undefined) cache.delete(oldest)
    }
  }

  const cancelAll = () => {
    cache.clear()
    for (const entry of inflightByKey.values()) {
      try { entry.controller.abort() } catch { /* ignore */ }
    }
    inflightByKey.clear()
    activeBySession.clear()
  }

  const buildOutcome = (latest, request, prediction) => ({
    prediction,
    turn: latest.turn,
    endSeq: request.live ? null : latest.endSeq,
    ...(request.live ? { live: true, step: request.step } : {}),
  })

  const runTask = async (sessionId, events, latest, key, controller, request) => {
    try {
      const context = buildPredictionContext(events, latest, {
        resolveOriginal: t => store.findOriginalForTurn(sessionId, t?.turn, t?.prompt?.text),
        liveAssistantText: request.live ? request.assistantText : '',
      })
      const messages = buildPredictionMessages(context)
      const primary = primaryRoute(sessionId, events)
      const result = await invokeAuxiliary({
        ctx, slot, primary: primary ?? undefined,
        system: messages.system, prompt: messages.prompt,
        maxTokens: PREDICT_MAX_TOKENS, purpose: 'prompt-predict',
        signal: controller.signal, timeoutMs: PREDICT_TIMEOUT_MS,
      })
      if (controller.signal.aborted || !store.getSettings().autoPredict) {
        return { ok: true, ...buildOutcome(latest, request, null) }
      }
      const parsed = parsePredictionOutput(result.text)
      const outcome = buildOutcome(latest, request, parsed.prediction)
      setCached(key, outcome)
      return { ok: true, ...outcome }
    } catch (error) {
      if (controller.signal.aborted || (error instanceof EnhanceError && error.aborted)) {
        const cancelled = new EnhanceError('CANCELLED', '请求已取消', 499)
        cancelled.aborted = true
        throw cancelled
      }
      logWarn('prediction failed silently', error)
      const fallback = buildOutcome(latest, request, null)
      setCached(key, fallback)
      return { ok: true, ...fallback }
    } finally {
      const current = inflightByKey.get(key)
      if (current && current.controller === controller) inflightByKey.delete(key)
      const active = activeBySession.get(sessionId)
      if (active && active.controller === controller) activeBySession.delete(sessionId)
    }
  }

  const predict = async ({ sessionId, turn, endSeq = null, step = null, assistantText = null, signal }) => {
    if (!store.getSettings().autoPredict) {
      return { ok: true, prediction: null, turn, endSeq, disabled: true }
    }
    const events = await readEvents(ctx, sessionId, signal)
    const turns = parseTurns(events)
    const latest = turns.length ? turns[turns.length - 1] : null
    if (!latest || latest.turn !== turn || !latest.completed || !latest.prompt?.text?.trim()) {
      // A live prediction may arrive while the formal answer is still streaming.
      const liveText = typeof assistantText === 'string' ? assistantText.trim() : ''
      if (!latest || latest.turn !== turn || !latest.prompt?.text?.trim() || !liveText
        || !Number.isInteger(step) || step < 1) {
        return { ok: true, prediction: null, turn, endSeq: latest?.endSeq ?? endSeq }
      }
      if (latest.closed && latest.closing?.step !== step) {
        return { ok: true, prediction: null, turn, endSeq: latest.endSeq ?? null }
      }
      const liveRequest = { live: true, step, assistantText: liveText }
      const liveKey = `${sessionId}:${latest.turn}:live:${step}`
      const liveCached = getCached(liveKey)
      if (liveCached) return { ok: true, ...liveCached }
      let liveEntry = inflightByKey.get(liveKey)
      if (!liveEntry) {
        const previous = activeBySession.get(sessionId)
        if (previous && previous.key !== liveKey) {
          try { previous.controller.abort() } catch { /* ignore */ }
        }
        const controller = new AbortController()
        liveEntry = { key: liveKey, controller, refs: 0, promise: null }
        liveEntry.promise = runTask(sessionId, events, latest, liveKey, controller, liveRequest)
        liveEntry.promise.catch(() => {})
        inflightByKey.set(liveKey, liveEntry)
        activeBySession.set(sessionId, liveEntry)
      }
      liveEntry.refs += 1
      const onLiveAbort = () => {
        liveEntry.refs = Math.max(0, liveEntry.refs - 1)
        if (liveEntry.refs === 0) {
          try { liveEntry.controller.abort() } catch { /* ignore */ }
        }
      }
      if (signal) signal.addEventListener('abort', onLiveAbort, { once: true })
      try {
        return await raceWithSignal(liveEntry.promise, signal)
      } finally {
        if (signal) signal.removeEventListener('abort', onLiveAbort)
      }
    }
    if (endSeq !== null && latest.endSeq !== endSeq) {
      return { ok: true, prediction: null, turn, endSeq: latest.endSeq }
    }
    if (!latest.closing) return { ok: true, prediction: null, turn, endSeq: latest.endSeq }
    const request = { live: false, step: null, assistantText: '' }
    const key = `${sessionId}:${latest.turn}:${latest.endSeq}`
    const cached = getCached(key)
    if (cached) return { ok: true, ...cached }

    let entry = inflightByKey.get(key)
    if (!entry) {
      const previous = activeBySession.get(sessionId)
      if (previous && previous.key !== key) {
        try { previous.controller.abort() } catch { /* ignore */ }
      }
      const controller = new AbortController()
      entry = { key, controller, refs: 0, promise: null }
      entry.promise = runTask(sessionId, events, latest, key, controller, request)
      entry.promise.catch(() => {})
      inflightByKey.set(key, entry)
      activeBySession.set(sessionId, entry)
    }

    entry.refs += 1
    const onCallerAbort = () => {
      entry.refs = Math.max(0, entry.refs - 1)
      if (entry.refs === 0) {
        try { entry.controller.abort() } catch { /* ignore */ }
      }
    }
    if (signal) signal.addEventListener('abort', onCallerAbort, { once: true })
    try {
      return await raceWithSignal(entry.promise, signal)
    } finally {
      if (signal) signal.removeEventListener('abort', onCallerAbort)
    }
  }

  return { predict, cancelAll }
}
