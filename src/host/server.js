/** Same-origin HTTP JSON API for the prompt-enhance client half. */
import { EnhanceError, codeOf } from './errors.js'
import { matchesArchive } from './store.js'
import {
  buildContextDigest, findTurn, latestPrimaryRoute, normalizeRoute, parseTurns, toolActivityForTurn,
} from './session.js'
import {
  buildCalibrationMessages, buildEnhanceMessages, ENHANCE_MAX_TOKENS, CALIBRATE_MAX_TOKENS,
  CALIBRATE_TIMEOUT_MS, CONTEXT_BUDGET_CHARS, ENHANCE_TIMEOUT_MS, MAX_DRAFT_CHARS,
  parseCalibrationOutput, parseEnhanceOutput,
} from './prompts.js'
import { invokeAuxiliary, previewAuxiliary } from './llm.js'
import { createPredictionEngine } from './prediction.js'

export const ROUTE_PREFIX = '/dsh-prompt-enhance-api'
const MAX_BODY_BYTES = 512 * 1024
const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]', 'dsh-app'])
const AUX_PREVIEW_TIMEOUT_MS = 15_000

function hostnameOf(hostHeader) {
  const raw = String(hostHeader || '').trim().toLowerCase()
  if (!raw) return ''
  if (raw.startsWith('[')) {
    const end = raw.indexOf(']')
    return end > 0 ? raw.slice(0, end + 1) : raw
  }
  return raw.split(':')[0]
}

/** Defense in depth beyond the webServer's authenticated peer admission. */
function trustedLocalRequest(req) {
  const remote = req.socket?.remoteAddress
  if (typeof remote === 'string' && !LOOPBACK_ADDRESSES.has(remote)) return false
  const host = hostnameOf(req.headers?.host)
  if (host && !LOOPBACK_HOSTS.has(host)) return false
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const origin = req.headers?.origin
    if (origin) {
      try {
        const parsed = new URL(origin)
        // The DSH Desktop shell forwards its own authenticated origin through IPC.
        if (parsed.protocol !== 'dsh-app:') {
          const originHost = hostnameOf(parsed.host)
          if (host && originHost !== host) return false
        }
      } catch {
        return false
      }
    }
  }
  return true
}

function assertTypeOfRequest(req) {
  // fetch() always sends application/json; rejecting other content types limits simple form CSRF.
  if (req.method === 'POST') {
    const type = String(req.headers?.['content-type'] || '').toLowerCase()
    if (!type.startsWith('application/json')) {
      throw new EnhanceError('BAD_CONTENT_TYPE', '请求必须使用 application/json', 415)
    }
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let total = 0
    let done = false
    const fail = error => {
      if (done) return
      done = true
      reject(error)
    }
    req.on('data', chunk => {
      total += chunk.length
      if (total > MAX_BODY_BYTES) {
        fail(new EnhanceError('BODY_TOO_LARGE', '请求内容超过大小上限', 413))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('error', error => fail(new EnhanceError('BAD_REQUEST', `读取请求失败：${error.message}`, 400)))
    req.on('end', () => {
      if (done) return
      done = true
      const text = Buffer.concat(chunks).toString('utf8').trim()
      if (!text) {
        resolve({})
        return
      }
      try {
        const value = JSON.parse(text)
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
          reject(new EnhanceError('BAD_REQUEST', '请求体必须是 JSON 对象', 400))
          return
        }
        resolve(value)
      } catch {
        reject(new EnhanceError('BAD_REQUEST', '请求体不是合法 JSON', 400))
      }
    })
  })
}

function sendJson(res, status, body) {
  if (res.writableEnded || res.destroyed) return
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(text)
}

function badRequest(message, code = 'BAD_REQUEST') {
  return new EnhanceError(code, message, 400)
}

function checkSessionId(value) {
  if (typeof value !== 'string' || value.trim() === '' || value.length > 200) {
    throw badRequest('缺少有效的会话标识')
  }
  return value
}

function checkTurn(value) {
  if (!Number.isInteger(value) || value < 1 || value > 1_000_000) throw badRequest('缺少有效的回合号')
  return value
}

function checkOptionalEndSeq(value) {
  if (value === undefined || value === null) return null
  if (!Number.isInteger(value) || value < 1 || value > 100_000_000) throw badRequest('缺少有效的结束序号')
  return value
}

function checkOptionalStep(value) {
  if (value === undefined || value === null) return null
  if (!Number.isInteger(value) || value < 1 || value > 1_000_000) throw badRequest('缺少有效的步骤号')
  return value
}

function checkAssistantText(value) {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') throw badRequest('缺少有效的助手回答文本')
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function checkDraft(value) {
  if (typeof value !== 'string') throw badRequest('缺少草稿内容')
  if (value.trim() === '') throw badRequest('草稿为空，无法增强')
  if (value.length > MAX_DRAFT_CHARS) {
    throw new EnhanceError('DRAFT_TOO_LONG', `草稿超过 ${MAX_DRAFT_CHARS} 字符上限，请缩短后再增强`, 400)
  }
  if (value.includes('\u0000') || value.includes('\uFFFC')) {
    throw new EnhanceError('STRUCTURED_DRAFT', '草稿包含结构化引用或占位符，v1 只支持纯文本草稿', 400)
  }
  return value
}

async function readEvents(ctx, sessionId, signal) {
  const sessionQuery = ctx.get('sessionQuery')
  if (!sessionQuery || typeof sessionQuery.readSession !== 'function') {
    throw new EnhanceError('SESSION_QUERY_UNAVAILABLE', '会话读取服务当前不可用', 503)
  }
  try {
    const snapshot = await sessionQuery.readSession(sessionId)
    return Array.isArray(snapshot?.events) ? snapshot.events : []
  } catch (error) {
    if (signal?.aborted) throw error
    throw new EnhanceError('SESSION_READ_FAILED', '找不到当前会话或读取会话记录失败，请刷新页面后重试', 404)
  }
}

/**
 * Create the Host route handler.
 * @param {object} deps
 * @param {import('@deepseek-ai/cordis').Context} deps.ctx
 * @param {import('./store.js').Store} deps.store
 * @param {{ resolve: Function }} deps.slot
 * @param {{ warn?: Function, error?: Function }} deps.logger
 */
export function createHandler({ ctx, store, slot, predictSlot = slot, logger = {} }) {
  const log = (level, message, error) => {
    try { logger[level]?.call(logger, `[prompt-enhance] ${message}${error ? ': ' + (codeOf(error) ?? error.message ?? '') : ''}`) } catch { /* ignore */ }
  }

  /** Resolve the main model that will receive the next user turn. */
  function primaryRoute(sessionId, events) {
    try {
      const agent = ctx.get('agents')?.get?.(sessionId)
      if (agent) {
        const selected = agent.model?.current?.()
        const route = normalizeRoute(selected?.provider, selected?.model)
        if (route) return route
        const config = agent.session?.requestHeader?.()?.config
        const headerRoute = normalizeRoute(config?.provider, config?.model)
        if (headerRoute) return headerRoute
      }
    } catch { /* fall through to the log and defaults */ }
    const fromLog = latestPrimaryRoute(events)
    if (fromLog) return fromLog
    try {
      const def = ctx.get('agentDefaultModel')?.currentSelection?.()
      return normalizeRoute(def?.provider, def?.model)
    } catch {
      return null
    }
  }

  const predictionEngine = createPredictionEngine({
    ctx, store, slot: predictSlot, primaryRoute, readEvents, logger,
  })

  async function enhanceRoute(body, signal) {
    const sessionId = checkSessionId(body.sessionId)
    const draft = checkDraft(body.draft)
    const events = await readEvents(ctx, sessionId, signal)
    const primary = primaryRoute(sessionId, events)
    const target = store.target()
    const matched = matchesArchive(primary, target)
    const active = store.activeEntry()
    const digest = buildContextDigest(events, { budget: CONTEXT_BUDGET_CHARS })
    const targetLabel = primary ? `${primary.provider}/${primary.model}` : null
    const messages = buildEnhanceMessages({
      draft,
      digest,
      archiveText: matched ? active.text : null,
      archiveVersion: matched ? active.version : null,
      targetLabel,
      target,
    })
    const result = await invokeAuxiliary({
      ctx, slot, primary: primary ?? undefined, system: messages.system, prompt: messages.prompt,
      maxTokens: ENHANCE_MAX_TOKENS, purpose: 'prompt-enhance', signal, timeoutMs: ENHANCE_TIMEOUT_MS,
    })
    const parsed = parseEnhanceOutput(result.text)
    return {
      ok: true,
      understanding: parsed.understanding,
      enhanced: parsed.enhanced,
      meta: {
        targetModel: targetLabel,
        targetArchiveLabel: target.label,
        archiveApplied: matched,
        archiveVersion: matched ? active.version : null,
        archiveKind: matched ? active.kind : null,
        auxModel: result.meta,
        contextIncluded: digest.length > 0,
      },
    }
  }

  function turnStatusRoute(url) {
    const sessionId = checkSessionId(url.searchParams.get('sessionId'))
    const turnRaw = url.searchParams.get('turn')
    const turn = checkTurn(Number(turnRaw))
    return readEvents(ctx, sessionId).then(events => {
      const turns = parseTurns(events)
      return { ok: true, ...store.turnStatus(sessionId, turns, turn) }
    })
  }

  async function calibratePreviewRoute(body, signal) {
    const sessionId = checkSessionId(body.sessionId)
    const turnNumber = checkTurn(body.turn)
    const events = await readEvents(ctx, sessionId, signal)
    const turns = parseTurns(events)
    const source = store.calibrationSource(sessionId, turns, turnNumber)
    const turn = findTurn(events, turnNumber)
    const tools = toolActivityForTurn(events, source.turn)
    const messages = buildCalibrationMessages({
      archiveText: source.archiveText,
      archiveVersion: source.archiveVersion,
      original: source.record.original,
      promptUsed: source.turn.prompt.text,
      resultText: source.turn.closing.text,
      toolDigest: tools.text,
      toolCalls: source.turn.toolCalls,
      toolErrors: source.turn.toolErrors,
      turn: turnNumber,
    })
    const primary = primaryRoute(sessionId, events)
    const result = await invokeAuxiliary({
      ctx, slot, primary: primary ?? undefined, system: messages.system, prompt: messages.prompt,
      maxTokens: CALIBRATE_MAX_TOKENS, purpose: 'prompt-enhance-calibrate', signal,
      timeoutMs: CALIBRATE_TIMEOUT_MS,
    })
    const parsed = parseCalibrationOutput(result.text, source.archiveText)
    return {
      ok: true,
      baseVersion: source.archiveVersion,
      currentText: source.archiveText,
      proposedText: parsed.proposedText,
      note: parsed.note,
      evidence: parsed.evidence,
      changed: parsed.changed,
      modelChanged: parsed.modelChanged,
      meta: {
        targetArchiveLabel: source.target.label,
        auxModel: result.meta,
        turn: turnNumber,
        userMessageId: source.record.userMessageId,
        assistantMessageId: source.turn.closing.messageId,
        promptChars: source.turn.prompt.text.length,
        originalChars: source.record.original.length,
        resultChars: source.turn.closing.text.length,
        toolCalls: turn?.toolCalls ?? source.turn.toolCalls,
        toolErrors: turn?.toolErrors ?? source.turn.toolErrors,
        sourceVersion: source.archiveVersion,
      },
    }
  }

  async function calibrateApplyRoute(body) {
    const sessionId = checkSessionId(body.sessionId)
    const turnNumber = checkTurn(body.turn)
    if (!Number.isInteger(body.baseVersion) || body.baseVersion < 1) throw badRequest('缺少草案的基准版本')
    if (typeof body.proposedText !== 'string') throw badRequest('缺少档案草案内容')
    const events = await readEvents(ctx, sessionId)
    const turns = parseTurns(events)
    const source = store.calibrationSource(sessionId, turns, turnNumber)
    if (body.baseVersion !== source.archiveVersion) {
      throw new EnhanceError('VERSION_CONFLICT',
        `理解档案已更新为 v${source.archiveVersion}，请基于当前版本重新生成校准草案`, 409)
    }
    const aux = body.auxModel && typeof body.auxModel === 'object'
      ? {
          provider: String(body.auxModel.provider ?? '').slice(0, 100),
          model: String(body.auxModel.model ?? '').slice(0, 200),
          reasoningEffort: body.auxModel.reasoningEffort == null ? null : String(body.auxModel.reasoningEffort).slice(0, 100),
        }
      : null
    return {
      ok: true,
      ...store.saveCalibration({
        sessionId,
        turn: turnNumber,
        baseVersion: body.baseVersion,
        proposedText: body.proposedText,
        note: typeof body.note === 'string' ? body.note.slice(0, 1000) : '',
        evidence: typeof body.evidence === 'string' ? body.evidence.slice(0, 8000) : '',
        meta: {
          userMessageId: source.record.userMessageId,
          assistantMessageId: source.turn.closing.messageId,
          auxModel: aux,
          resultExcerpt: source.turn.closing.text.slice(0, 500),
          toolCalls: source.turn.toolCalls,
          toolErrors: source.turn.toolErrors,
        },
      }),
    }
  }

  return async function handler(req, res) {
    const lifetime = new AbortController()
    const onClose = () => {
      if (!res.writableEnded) lifetime.abort()
    }
    res.on('close', onClose)
    try {
      if (!trustedLocalRequest(req)) {
        sendJson(res, 403, { ok: false, code: 'FORBIDDEN', error: '只接受本机会话中的同源请求' })
        return
      }
      const url = new URL(req.url || '/', 'http://127.0.0.1')
      if (!url.pathname.startsWith(ROUTE_PREFIX)) {
        sendJson(res, 404, { ok: false, code: 'NOT_FOUND', error: '未知的提示词增强接口' })
        return
      }
      const path = url.pathname.slice(ROUTE_PREFIX.length) || '/'
      const method = req.method || 'GET'

      if (method === 'GET' && path === '/archive') {
        const view = store.archiveView()
        sendJson(res, 200, {
          ok: true, ...view,
          summary: `模型理解档案 · ${view.target.label} · 当前 v${view.activeVersion}`,
        })
        return
      }
      if (method === 'GET' && path === '/settings') {
        sendJson(res, 200, { ok: true, settings: store.getSettings() })
        return
      }
      if (method === 'GET' && path === '/aux-preview') {
        const sessionId = checkSessionId(url.searchParams.get('sessionId'))
        const events = await readEvents(ctx, sessionId, lifetime.signal)
        const primary = primaryRoute(sessionId, events)
        const auxModel = await previewAuxiliary({
          ctx, slot, primary: primary ?? undefined, signal: lifetime.signal, timeoutMs: AUX_PREVIEW_TIMEOUT_MS,
        })
        sendJson(res, 200, { ok: true, auxModel })
        return
      }
      if (method === 'GET' && path === '/turns-status') {
        const sessionId = checkSessionId(url.searchParams.get('sessionId'))
        const events = await readEvents(ctx, sessionId, lifetime.signal)
        const turns = parseTurns(events)
        sendJson(res, 200, { ok: true, ...store.turnStatuses(sessionId, turns) })
        return
      }
      if (method === 'GET' && path === '/turn-status') {
        const sessionId = checkSessionId(url.searchParams.get('sessionId'))
        const turn = checkTurn(Number(url.searchParams.get('turn')))
        const events = await readEvents(ctx, sessionId, lifetime.signal)
        const turns = parseTurns(events)
        sendJson(res, 200, { ok: true, ...store.turnStatus(sessionId, turns, turn) })
        return
      }
      if (method !== 'POST') {
        sendJson(res, 405, { ok: false, code: 'METHOD_NOT_ALLOWED', error: '不支持的请求方法' })
        return
      }
      assertTypeOfRequest(req)
      const body = await readJsonBody(req)

      if (path === '/archive/rollback') {
        if (!Number.isInteger(body.version) || body.version < 1) throw badRequest('缺少有效的版本号')
        const result = store.rollback(body.version)
        sendJson(res, 200, { ok: true, ...result })
        return
      }
      if (path === '/records') {
        const sessionId = checkSessionId(body.sessionId)
        if (typeof body.original !== 'string' || typeof body.enhanced !== 'string' || body.enhanced.trim() === '') {
          throw badRequest('增强记录内容无效')
        }
        const record = store.addAppliedRecord({
          sessionId,
          original: body.original,
          enhanced: body.enhanced,
          archiveVersion: Number.isInteger(body.archiveVersion) ? body.archiveVersion : null,
          archiveApplied: body.archiveApplied === true,
        })
        sendJson(res, 200, { ok: true, ...record })
        return
      }
      if (path === '/settings') {
        if (typeof body.autoPredict !== 'boolean') throw badRequest('缺少有效的预测开关值', 'BAD_SETTINGS')
        const settings = store.updateSettings({ autoPredict: body.autoPredict })
        if (!settings.autoPredict) predictionEngine.cancelAll()
        sendJson(res, 200, { ok: true, settings })
        return
      }
      if (path === '/predict') {
        const sessionId = checkSessionId(body.sessionId)
        const turn = checkTurn(body.turn)
        const endSeq = checkOptionalEndSeq(body.endSeq)
        const step = checkOptionalStep(body.step)
        const assistantText = checkAssistantText(body.assistantText)
        if (assistantText && (step === null || endSeq !== null)) throw badRequest('缺少有效的进行中预测参数')
        const result = await predictionEngine.predict({ sessionId, turn, endSeq, step, assistantText, signal: lifetime.signal })
        sendJson(res, 200, result)
        return
      }
      if (path === '/enhance') {
        sendJson(res, 200, await enhanceRoute(body, lifetime.signal))
        return
      }
      if (path === '/calibrate/preview') {
        sendJson(res, 200, await calibratePreviewRoute(body, lifetime.signal))
        return
      }
      if (path === '/calibrate/apply') {
        sendJson(res, 200, await calibrateApplyRoute(body))
        return
      }
      sendJson(res, 404, { ok: false, code: 'NOT_FOUND', error: '未知的提示词增强接口' })
    } catch (error) {
      if (error instanceof EnhanceError && error.aborted) return
      if (lifetime.signal.aborted && !(error instanceof EnhanceError)) return
      if (error instanceof EnhanceError) {
        if (error.status >= 500) log('warn', `request failed (${error.code})`, error)
        sendJson(res, error.status || 400, { ok: false, code: error.code, error: error.message })
        return
      }
      log('error', 'unexpected request failure', error instanceof Error ? error : new Error(String(error)))
      sendJson(res, 500, { ok: false, code: codeOf(error) || 'INTERNAL', error: '提示词增强服务内部错误，请稍后重试' })
    } finally {
      res.off('close', onClose)
    }
  }
}
