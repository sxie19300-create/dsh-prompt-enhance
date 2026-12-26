import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { Store } from '../src/host/store.js'
import {
  buildContextDigest, buildPredictionContext, findTurn, latestPrimaryRoute, parseTurns, toolActivityForTurn,
} from '../src/host/session.js'
import {
  buildEnhanceMessages, buildPredictionMessages, ENHANCE_MAX_TOKENS, MAX_DRAFT_CHARS,
  parseCalibrationOutput, parseEnhanceOutput, parsePredictionOutput, PREDICT_MAX_TOKENS,
} from '../src/host/prompts.js'
import { invokeAuxiliary } from '../src/host/llm.js'
import { createHandler, ROUTE_PREFIX } from '../src/host/server.js'

let seq = 0
function ev(type, data, extra = {}) {
  seq += 1
  return { type, seq, time: 1_700_000_000_000 + seq, data, ...extra }
}
function user(text, source = { kind: 'user' }) {
  return ev('user/message', { id: `u-${seq + 1}`, role: 'user', content: [{ type: 'text', text }], source })
}
function assistant(text, turn, step = 1, id = `a-${seq + 1}`) {
  return ev('assistant/message', {
    turn, step,
    message: {
      id, role: 'assistant', content: text ? [{ type: 'text', text }] : [{ type: 'tool-call', id: 'c', name: 'pwsh', arguments: '{}' }],
      source: { kind: 'model', provider: 'example-provider', model: 'deepseek-v4.1-flash' },
    },
  })
}
function history() {
  const events = [
    ev('turn/start', { turn: 1 }, { surfaceOp: 'append' }),
    user('先给项目做个概览'),
    user('<system-reminder>INJECTED-REMINDER</system-reminder>', { kind: 'runtime-context' }),
    assistant('好的，概览如下：这是一个空工作区。', 1, 1, 'a1'),
    ev('turn/end', { turn: 1, reason: { kind: 'completed' } }, { surfaceOp: 'append' }),
    ev('turn/start', { turn: 2 }, { surfaceOp: 'append' }),
    user('请检查工作区当前状态，并只汇报发现，不要修改文件。'),
    ev('tool/call', { turn: 2, step: 1, callId: 'c1', name: 'pwsh', arguments: '{"command":"Get-ChildItem"}' }),
    ev('tool/result', { turn: 2, step: 1, message: { id: 'r1', role: 'tool', content: [{ type: 'text', text: 'empty directory' }], source: { kind: 'tool', callId: 'c1' }, toolCallId: 'c1' } }),
    assistant('检查完成：工作区为空，没有修改文件。', 2, 2, 'a2'),
    ev('turn/end', { turn: 2, reason: { kind: 'completed' } }, { surfaceOp: 'append' }),
    ev('turn/start', { turn: 3 }, { surfaceOp: 'append' }),
    user('普通问题（未增强）'),
    assistant('普通回答', 3, 1, 'a3'),
    ev('turn/end', { turn: 3, reason: { kind: 'completed' } }, { surfaceOp: 'append' }),
  ]
  return events
}

test('parseTurns binds human prompts, injected reminders, closing replies and tool counts', () => {
  const events = history()
  const turns = parseTurns(events)
  assert.equal(turns.length, 3)
  assert.equal(turns[0].prompt.text, '先给项目做个概览')
  assert.equal(turns[0].closing.messageId, 'a1')
  assert.equal(turns[0].completed, true)
  assert.equal(turns[1].prompt.text, '请检查工作区当前状态，并只汇报发现，不要修改文件。')
  assert.equal(turns[1].toolCalls, 1)
  assert.equal(turns[1].toolResults, 1)
  assert.equal(turns[1].toolErrors, 0)
  assert.equal(turns[1].closing.messageId, 'a2')
  const digest = toolActivityForTurn(events, turns[1])
  assert.match(digest.text, /pwsh/)
  assert.match(digest.text, /empty directory/)
  assert.equal(turns[2].completed, true)
})

test('aborted or tool-only closing turns are not calibration eligible', () => {
  const events = [
    ev('turn/start', { turn: 1 }), user('do it'),
    assistant('', 1, 1, 'x'), ev('turn/end', { turn: 1, reason: { kind: 'completed' } }),
    ev('turn/start', { turn: 2 }), user('do it 2'), assistant('partial', 2, 1, 'y'),
    ev('turn/end', { turn: 2, reason: { kind: 'aborted', reason: { kind: 'user' } } }),
  ]
  const turns = parseTurns(events)
  assert.equal(turns[0].completed, false)
  assert.equal(turns[1].completed, false)
  assert.equal(findTurn(events, 2).endReason, 'aborted')
})

test('context digest is recency-weighted, excludes injected reminders, and stops at the budget', () => {
  const digest = buildContextDigest(history())
  assert.match(digest, /普通问题（未增强）/)
  assert.match(digest, /先给项目做个概览/)
  assert.doesNotMatch(digest, /INJECTED-REMINDER/)
  const long = []
  for (let i = 0; i < 24; i += 1) long.push({ seq: i + 1, role: i % 2 ? 'assistant' : 'user', text: `MSG${i}-` + 'x'.repeat(460) })
  const events = []
  long.forEach((item, index) => {
    events.push({ type: item.role === 'user' ? 'user/message' : 'assistant/message', seq: index + 1, time: 1, data: item.role === 'user'
      ? { id: `u${index}`, role: 'user', content: [{ type: 'text', text: item.text }], source: { kind: 'user' } }
      : { message: { id: `a${index}`, content: [{ type: 'text', text: item.text }], source: { kind: 'model' } } } })
  })
  const budgeted = buildContextDigest(events, { budget: 1800 })
  assert.ok(budgeted.length < 2400, `digest should be bounded, got ${budgeted.length}`)
  assert.match(budgeted, /MSG23-/)
  assert.match(budgeted, /MSG23-[x]+/, 'newest item is retained')
  assert.ok(!budgeted.includes('MSG0-'), 'oldest item should be omitted')
  const idxNew = budgeted.indexOf('MSG23-')
  const idxOld = budgeted.indexOf('MSG12-')
  if (idxOld >= 0) {
    const lastNew = budgeted.indexOf('MSG23-') + budgeted.slice(idxNew).indexOf('\n') - 1
    const lastOld = budgeted.indexOf('MSG12-') + budgeted.slice(idxOld).indexOf('\n') - 1
    assert.ok(lastNew - idxNew > lastOld - idxOld, 'newer items keep more text than older ones')
  }
})

test('compaction summary replaces shadowed history in the digest', () => {
  const events = [
    ev('turn/start', { turn: 1 }), user('OLD-HUMAN-MSG'), assistant('OLD-ANSWER', 1), ev('turn/end', { turn: 1, reason: { kind: 'completed' } }),
    ev('compaction/summary', { summary: [{ type: 'text', text: 'SUMMARY-OF-OLD' }], shadowedRange: { start: 1, end: 4 } }),
    ev('user/message', { id: 'cmp', role: 'user', content: [{ type: 'text', text: 'compact checkpoint' }], source: { kind: 'compact-checkpoint' } }),
    ev('turn/start', { turn: 2 }), user('NEW-HUMAN-MSG'), assistant('NEW-ANSWER', 2), ev('turn/end', { turn: 2, reason: { kind: 'completed' } }),
  ]
  events[4].data.shadowedRange = { start: events[0].seq, end: events[3].seq }
  const digest = buildContextDigest(events)
  assert.match(digest, /SUMMARY-OF-OLD/)
  assert.match(digest, /NEW-HUMAN-MSG/)
  assert.doesNotMatch(digest, /OLD-HUMAN-MSG/)
  assert.doesNotMatch(digest, /compact checkpoint/)
})

test('latestPrimaryRoute prefers a recorded request route and normalizes provider-qualified selections', () => {
  const events = [
    ev('request/header', { reason: 'initial', header: { config: { provider: 'opencode-go', model: 'deepseek-v4.1-flash' } } }),
    ev('model/selection', { provider: 'opencode-go', model: 'opencode-go/deepseek-v4.1-flash' }),
  ]
  assert.deepEqual(latestPrimaryRoute(events), { provider: 'opencode-go', model: 'deepseek-v4.1-flash' })
})

test('Store: pristine baseline sync, duplicate records, binding, conflict, rollback and immutability', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-pe-store-'))
  try {
    const s1 = new Store({ dir, baselineText: '# B v1' })
    assert.equal(s1.archiveView().activeVersion, 1)
    const s2 = new Store({ dir, baselineText: '# B v2' })
    assert.equal(s2.activeEntry().text, '# B v2', 'pristine baseline follows packaged seed')
    const r1 = s2.addAppliedRecord({ sessionId: 's1', original: 'draft', enhanced: 'ENHANCED-A', archiveVersion: 1, archiveApplied: true })
    const r2 = s2.addAppliedRecord({ sessionId: 's1', original: 'draft', enhanced: 'ENHANCED-A', archiveVersion: 1, archiveApplied: true })
    assert.equal(r1.id, r2.id, 'identical replacement within 60s is deduped')
    s2.addAppliedRecord({ sessionId: 's1', original: 'draft2', enhanced: 'ENHANCED-B', archiveVersion: 1, archiveApplied: true })
    s2.addAppliedRecord({ sessionId: 's1', original: 'generic', enhanced: 'ENHANCED-GENERIC', archiveVersion: null, archiveApplied: false })
    const events = [
      ev('turn/start', { turn: 1 }), user('ENHANCED-A'), assistant('ok A', 1, 1, 'mA'), ev('turn/end', { turn: 1, reason: { kind: 'completed' } }),
      ev('turn/start', { turn: 2 }), user('ENHANCED-B'), assistant('ok B', 2, 1, 'mB'), ev('turn/end', { turn: 2, reason: { kind: 'completed' } }),
      ev('turn/start', { turn: 3 }), user('ENHANCED-A'), assistant('ok A again', 3, 1, 'mC'), ev('turn/end', { turn: 3, reason: { kind: 'completed' } }),
      ev('turn/start', { turn: 4 }), user('ENHANCED-GENERIC'), assistant('ok G', 4, 1, 'mD'), ev('turn/end', { turn: 4, reason: { kind: 'completed' } }),
    ]
    const turns = parseTurns(events)
    const st1 = s2.turnStatus('s1', turns, 1)
    assert.equal(st1.eligible, true)
    assert.equal(st1.archiveVersion, 1)
    assert.equal(s2.turnStatus('s1', turns, 2).eligible, true)
    assert.equal(s2.turnStatus('s1', turns, 3).eligible, false, 'one record binds only the first identical send')
    assert.equal(s2.turnStatus('s1', turns, 4).eligible, false, 'generic enhancement is not calibration eligible')
    const source = s2.calibrationSource('s1', turns, 1)
    assert.equal(source.turn.prompt.text, 'ENHANCED-A')
    const saved = s2.saveCalibration({
      sessionId: 's1', turn: 1, baseVersion: 1, proposedText: '# B v2\n- calibrated', note: '新增一条', evidence: '证据',
      meta: { userMessageId: 'u', assistantMessageId: 'mA', auxModel: { provider: 'p', model: 'm' }, toolCalls: 0, toolErrors: 0 },
    })
    assert.equal(saved.activeVersion, 2)
    assert.throws(() => s2.saveCalibration({ sessionId: 's1', turn: 1, baseVersion: 1, proposedText: '# x' }),
      error => error.code === 'VERSION_CONFLICT')
    assert.throws(() => s2.saveCalibration({ sessionId: 's1', turn: 1, baseVersion: 2, proposedText: '# B v2\n- calibrated' }),
      error => error.code === 'UNCHANGED')
    assert.equal(s2.turnStatus('s1', turns, 1).calibratedVersion, 2)
    assert.equal(s2.turnStatus('s1', turns, 1).calibratedIsCurrent, true)
    const snapshot = s2.archiveView()
    assert.deepEqual(snapshot.versions.map(v => v.version), [2, 1])
    assert.equal(s2.rollback(1).activeVersion, 1)
    assert.equal(s2.archiveView().activeKind, 'baseline')
    assert.throws(() => s2.rollback(1), error => error.code === 'VERSION_ALREADY_ACTIVE')
    assert.throws(() => s2.rollback(99), error => error.code === 'VERSION_NOT_FOUND')
    assert.equal(s2.activeEntry().text, '# B v2', 'rollback does not mutate version text')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('prompt parsing tolerates fences and rejects empty or invalid outputs', () => {
  assert.deepEqual(parseEnhanceOutput('```json\n{"understanding":" 理解 ","enhanced":" 增强稿 "}\n```'), { understanding: '理解', enhanced: '增强稿' })
  assert.throws(() => parseEnhanceOutput('not json'), error => error.code === 'INVALID_MODEL_OUTPUT')
  assert.throws(() => parseEnhanceOutput('{"understanding":"x","enhanced":""}'), error => error.code === 'INVALID_MODEL_OUTPUT')
  const unchanged = parseCalibrationOutput('{"proposedText":"same text","note":"","evidence":"","changed":true}', 'same text')
  assert.equal(unchanged.changed, false)
  const changed = parseCalibrationOutput('前言 {"proposedText":"new text","note":"n","evidence":"e","changed":true} 后记', 'old')
  assert.equal(changed.changed, true)
  assert.equal(changed.note, 'n')
  const messages = buildEnhanceMessages({ draft: 'draft', digest: 'digest', archiveText: 'ARCHIVE-BODY', archiveVersion: 3, targetLabel: 'p/m' })
  assert.match(messages.prompt, /ARCHIVE-BODY/)
  assert.match(messages.system, /理解摘要/)
  const generic = buildEnhanceMessages({ draft: 'd', digest: '', archiveText: null, archiveVersion: null, targetLabel: 'other/x' })
  assert.match(generic.prompt, /未使用内置档案/)
})

test('invokeAuxiliary: streams text, ignores reasoning, maps finish errors and timeouts', async () => {
  const slot = { resolve: async () => ({ route: { provider: 'p', model: 'm' }, requestedEffort: 'high', configure: c => c }) }
  const makeCtx = (streamFactory) => ({
    get(name) {
      if (name !== 'llm') return undefined
      return {
        prepareCall: async (config) => ({
          config: { ...config, reasoningEffort: 'high' },
          stream: streamFactory,
        }),
      }
    },
  })
  let captured
  const ok = makeCtx(async function* (options) {
    captured = options
    yield { type: 'reasoning-delta', index: 1, text: 'hidden' }
    yield { type: 'text-delta', index: 0, text: '你' }
    yield { type: 'text-delta', index: 0, text: '好' }
    yield { type: 'block-end', index: 0, block: { type: 'text', text: '你好' } }
    yield { type: 'finish', reason: { kind: 'stop' } }
  })
  const result = await invokeAuxiliary({ ctx: ok, slot, primary: { provider: 'x', model: 'y' }, system: 's', prompt: 'p', maxTokens: 100, purpose: 'test', signal: new AbortController().signal, timeoutMs: 5000 })
  assert.equal(result.text, '你好')
  assert.deepEqual(result.meta, { provider: 'p', model: 'm', reasoningEffort: 'high' })
  assert.equal(captured.purpose, 'test')
  assert.equal(captured.maxTokens, 100)
  const errorCtx = makeCtx(async function* () { yield { type: 'finish', reason: { kind: 'error', failure: { code: 'RATE', message: 'limit' } } } })
  await assert.rejects(() => invokeAuxiliary({ ctx: errorCtx, slot, system: 's', prompt: 'p', maxTokens: 10, purpose: 't', signal: new AbortController().signal, timeoutMs: 5000 }),
    error => error.code === 'RATE' && /limit/.test(error.message))
  const truncCtx = makeCtx(async function* () { yield { type: 'finish', reason: { kind: 'max-tokens' } } })
  await assert.rejects(() => invokeAuxiliary({ ctx: truncCtx, slot, system: 's', prompt: 'p', maxTokens: 10, purpose: 't', signal: new AbortController().signal, timeoutMs: 5000 }),
    error => error.code === 'OUTPUT_TRUNCATED')
  const slowCtx = makeCtx(async function* () { await new Promise(resolve => setTimeout(resolve, 200)) })
  await assert.rejects(() => invokeAuxiliary({ ctx: slowCtx, slot, system: 's', prompt: 'p', maxTokens: 10, purpose: 't', signal: new AbortController().signal, timeoutMs: 30 }),
    error => error.code === 'TIMEOUT')
  const unavailable = { resolve: async () => { const e = new Error('none'); e.code = 'AUXILIARY_MODEL_UNAVAILABLE'; throw e } }
  await assert.rejects(() => invokeAuxiliary({ ctx: ok, slot: unavailable, system: 's', prompt: 'p', maxTokens: 10, purpose: 't', signal: new AbortController().signal, timeoutMs: 5000 }),
    error => error.code === 'AUXILIARY_MODEL_UNAVAILABLE' && /辅助模型/.test(error.message))
})

test('HTTP handler end-to-end: enhance -> record -> turn status -> calibration preview/apply -> rollback', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-pe-http-'))
  const baseline = '# 模型理解档案 · 测试基線\n\n1. 目标导向。'
  const ENHANCED = '请检查工作区当前状态，并只汇报发现，不要修改文件。'
  const store = new Store({ dir, baselineText: baseline })
  const events = history()
  const calls = []
  const llm = {
    prepareCall: async (config, signal, configure) => {
      const controls = typeof configure === 'function' ? configure(config, { reasoning: { efforts: [{ id: 'high' }] } }) : config
      return {
        config: { ...config, ...controls, maxTokens: config.maxTokens, reasoningEffort: 'high' },
        stream: async function* (options) {
          calls.push(options)
          let payload
          if (options.purpose === 'prompt-enhance') {
            payload = JSON.stringify({ understanding: '用户想先了解现状，再决定下一步；没有要求修改。', enhanced: ENHANCED })
          } else {
            const current = store.activeEntry().text
            payload = '```json\n' + JSON.stringify({
              proposedText: current + '\n9. 新规律（来自差点误改文件后没有改的回合）：显式禁止修改能有效约束它。',
              note: '补充一条关于显式禁止修改的规律',
              evidence: '助手只汇报了检查结果，没有修改文件。',
              changed: true,
            }) + '\n```'
          }
          yield { type: 'reasoning-delta', index: 1, text: 'hidden reasoning' }
          yield { type: 'text-delta', index: 0, text: payload.slice(0, 5) }
          yield { type: 'text-delta', index: 0, text: payload.slice(5) }
          yield { type: 'block-end', index: 0, block: { type: 'text', text: payload } }
          yield { type: 'finish', reason: { kind: 'stop' } }
        },
      }
    },
  }
  const ctx = {
    get(name) {
      if (name === 'llm') return llm
      if (name === 'sessionQuery') return { readSession: async (id) => { if (id !== 's1') throw new Error('missing'); return { events } } }
      if (name === 'agents') return { get: (id) => id === 's1' ? { model: { current: () => ({ provider: 'example-provider', model: 'deepseek-v4.1-flash' }) } } : undefined }
      if (name === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'default', model: 'm' }) }
      return undefined
    },
  }
  const resolved = []
  const slot = { resolve: async (primary, signal) => { resolved.push({ primary, aborted: signal.aborted }); return { route: { provider: 'opencode-go', model: 'deepseek-v4.1-flash' }, requestedEffort: 'high', configure: c => c } } }
  const handler = createHandler({ ctx, store, slot })
  const server = http.createServer((req, res) => { handler(req, res) })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  const post = async (p, body, headers = {}) => {
    const res = await fetch(base + ROUTE_PREFIX + p, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) })
    return { status: res.status, body: await res.json() }
  }
  const get = async (p) => {
    const res = await fetch(base + ROUTE_PREFIX + p)
    return { status: res.status, body: await res.json() }
  }
  try {
    const auxPreview = await get('/aux-preview?sessionId=s1')
    assert.equal(auxPreview.status, 200, JSON.stringify(auxPreview.body))
    assert.deepEqual(auxPreview.body.auxModel, { provider: 'opencode-go', model: 'deepseek-v4.1-flash', reasoningEffort: 'high' })
    assert.equal(calls.length, 0, 'model preview must not invoke the model')
    const enhanced = await post('/enhance', { sessionId: 's1', draft: '帮我看看现在怎么样了' })
    assert.equal(enhanced.status, 200, JSON.stringify(enhanced.body))
    assert.equal(enhanced.body.understanding, '用户想先了解现状，再决定下一步；没有要求修改。')
    assert.equal(enhanced.body.enhanced, ENHANCED)
    assert.equal(enhanced.body.meta.archiveApplied, true)
    assert.equal(enhanced.body.meta.archiveVersion, 1)
    assert.equal(enhanced.body.meta.archiveKind, 'baseline')
    assert.equal(enhanced.body.meta.contextIncluded, true)
    assert.deepEqual(enhanced.body.meta.auxModel, { provider: 'opencode-go', model: 'deepseek-v4.1-flash', reasoningEffort: 'high' })
    assert.equal(resolved[0].primary.model, 'deepseek-v4.1-flash')
    const promptOf = options => options.messages?.[0]?.content?.[0]?.text ?? ''
    const enhanceOptions = calls[0]
    assert.match(enhanceOptions.system, /提示词增强器/)
    assert.match(promptOf(enhanceOptions), /1\. 目标导向/)
    assert.match(promptOf(enhanceOptions), /先给项目做个概览/)
    assert.doesNotMatch(promptOf(enhanceOptions), /INJECTED-REMINDER/)
    assert.match(promptOf(enhanceOptions), /帮我看看现在怎么样了/)

    const rec = await post('/records', { sessionId: 's1', original: '帮我看看现在怎么样了', enhanced: ENHANCED, archiveVersion: 1, archiveApplied: true })
    assert.equal(rec.status, 200)
    assert.ok(rec.body.id)
    assert.equal((await get('/turn-status?sessionId=s1&turn=2')).body.eligible, true)
    assert.equal((await get('/turn-status?sessionId=s1&turn=3')).body.eligible, false)
    assert.equal((await get('/turn-status?sessionId=s1&turn=1')).body.eligible, false)
    const statusList = await get('/turns-status?sessionId=s1')
    assert.equal(statusList.status, 200, JSON.stringify(statusList.body))
    assert.equal(statusList.body.archiveActiveVersion, 1)
    assert.equal(statusList.body.archiveActiveKind, 'baseline')
    assert.deepEqual(statusList.body.turns.map(item => item.turn), [1, 2].filter(t => t === 2))
    assert.equal(statusList.body.turns[0].eligible, true)
    assert.equal(statusList.body.turns[0].promptChars, ENHANCED.length)
    assert.ok(statusList.body.turns[0].toolCalls >= 1)
    assert.equal(statusList.body.turns.some(item => item.turn === 3), false)

    const preview = await post('/calibrate/preview', { sessionId: 's1', turn: 2 })
    assert.equal(preview.status, 200, JSON.stringify(preview.body))
    assert.equal(preview.body.baseVersion, 1)
    assert.equal(preview.body.changed, true)
    assert.match(preview.body.proposedText, /9\. 新规律/)
    assert.equal(preview.body.meta.auxModel.model, 'deepseek-v4.1-flash')
    assert.equal(preview.body.meta.toolCalls, 1)
    assert.ok(preview.body.meta.resultChars > 0)
    const calOptions = calls[1]
    assert.match(promptOf(calOptions), /<result>/)
    assert.match(promptOf(calOptions), /工作区为空/)
    assert.match(promptOf(calOptions), /empty directory/)
    assert.match(calOptions.system, /校准器/)
    assert.equal(store.archiveView().activeVersion, 1, 'preview must not save')

    const applied = await post('/calibrate/apply', {
      sessionId: 's1', turn: 2, baseVersion: preview.body.baseVersion,
      proposedText: preview.body.proposedText, note: preview.body.note, evidence: preview.body.evidence,
      auxModel: preview.body.meta.auxModel,
    })
    assert.equal(applied.status, 200, JSON.stringify(applied.body))
    assert.equal(applied.body.activeVersion, 2)
    const archive = await get('/archive')
    assert.equal(archive.body.activeVersion, 2)
    assert.equal(archive.body.versions.length, 2)
    assert.equal(archive.body.versions[0].kind, 'calibration')
    assert.equal(archive.body.versions[0].source.turn, 2)
    assert.equal(archive.body.versions[0].source.auxModel.provider, 'opencode-go')
    const statusAfter = await get('/turn-status?sessionId=s1&turn=2')
    assert.equal(statusAfter.body.calibratedVersion, 2)
    assert.equal(statusAfter.body.calibratedIsCurrent, true)
    const statusListAfter = await get('/turns-status?sessionId=s1')
    assert.equal(statusListAfter.body.archiveActiveVersion, 2)
    assert.equal(statusListAfter.body.archiveActiveKind, 'calibration')
    assert.equal(statusListAfter.body.turns[0].calibratedVersion, 2)
    assert.equal(statusListAfter.body.turns[0].calibratedIsCurrent, true)

    const preview2 = await post('/calibrate/preview', { sessionId: 's1', turn: 2 })
    assert.equal(preview2.status, 200)
    assert.equal(preview2.body.baseVersion, 2)
    assert.match(promptOf(calls[2]), /9\. 新规律/)
    const conflict = await post('/calibrate/apply', { sessionId: 's1', turn: 2, baseVersion: 1, proposedText: '# other', note: '', evidence: '' })
    assert.equal(conflict.status, 409)
    assert.equal(conflict.body.code, 'VERSION_CONFLICT')

    const rolled = await post('/archive/rollback', { version: 1 })
    assert.equal(rolled.status, 200)
    assert.equal(rolled.body.activeVersion, 1)
    assert.equal((await get('/archive')).body.activeVersion, 1)
    assert.equal((await post('/archive/rollback', { version: 1 })).status, 400)
    const statusListRolled = await get('/turns-status?sessionId=s1')
    assert.equal(statusListRolled.body.archiveActiveVersion, 1)
    assert.equal(statusListRolled.body.archiveActiveKind, 'baseline')
    assert.equal(statusListRolled.body.turns[0].calibratedVersion, 2)
    assert.equal(statusListRolled.body.turns[0].calibratedIsCurrent, false)

    const badDraft = await post('/enhance', { sessionId: 's1', draft: '   ' })
    assert.equal(badDraft.status, 400)
    const longDraft = await post('/enhance', { sessionId: 's1', draft: 'x'.repeat(MAX_DRAFT_CHARS + 1) })
    assert.equal(longDraft.body.code, 'DRAFT_TOO_LONG')
    const badOrigin = await post('/enhance', { sessionId: 's1', draft: 'hi' }, { Origin: 'http://evil.example' })
    assert.equal(badOrigin.status, 403)
    const badType = await post('/enhance', { sessionId: 's1', draft: 'hi' }, { 'Content-Type': 'text/plain' })
    assert.equal(badType.status, 415)
    const missingSession = await post('/enhance', { sessionId: 'missing', draft: 'hi' })
    assert.equal(missingSession.status, 404)
    assert.equal(missingSession.body.code, 'SESSION_READ_FAILED')
    const second = await post('/calibrate/preview', { sessionId: 's1', turn: 3 })
    assert.equal(second.status, 400)
    assert.equal(second.body.code, 'NOT_ENHANCED_TURN')
  } finally {
    await new Promise(resolve => server.close(resolve))
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('Store: settings default false, persist across reload, quarantine corrupt file, and resolve original text', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-pe-settings-'))
  try {
    const s1 = new Store({ dir, baselineText: '# B' })
    assert.deepEqual(s1.getSettings(), { autoPredict: false })
    assert.equal(fs.existsSync(path.join(dir, 'settings.json')), false, 'no file created until user changes settings')
    assert.throws(() => s1.updateSettings({ autoPredict: 'yes' }), error => error.code === 'BAD_SETTINGS')
    assert.deepEqual(s1.updateSettings({ autoPredict: true }), { autoPredict: true })
    const s2 = new Store({ dir, baselineText: '# B' })
    assert.deepEqual(s2.getSettings(), { autoPredict: true })

    fs.writeFileSync(path.join(dir, 'settings.json'), '{corrupt', 'utf8')
    const s3 = new Store({ dir, baselineText: '# B' })
    assert.deepEqual(s3.getSettings(), { autoPredict: false })
    assert.ok(fs.readdirSync(dir).some(f => f.startsWith('settings.json.corrupt-')))

    s3.addAppliedRecord({ sessionId: 's1', original: '先看看项目', enhanced: '请先通览项目结构并输出方案。', archiveVersion: 1, archiveApplied: true })
    assert.equal(s3.findOriginalForTurn('s1', 2, '请先通览项目结构并输出方案。'), '先看看项目')
    assert.equal(s3.findOriginalForTurn('s1', 2, '普通输入'), null)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('buildPredictionContext keeps reply head+tail, excludes reminders/tools, and parsePredictionOutput validates output', () => {
  const longReply = 'HEAD-SUMMARY-' + 'a'.repeat(3000) + '-TAIL-NEXT-STEP'
  const events = [
    ...history(),
    ev('turn/start', { turn: 4 }),
    user('请先只分析，不要改文件。'),
    user('<system-reminder>SECRET-INJECTED</system-reminder>', { kind: 'runtime-context' }),
    ev('tool/call', { turn: 4, step: 1, callId: 't4', name: 'pwsh', arguments: '{"cmd":"RAW-TOOL-ARG"}' }),
    ev('tool/result', { turn: 4, step: 1, message: { id: 'tr4', role: 'tool', content: [{ type: 'text', text: 'RAW-TOOL-OUT' }], source: { kind: 'tool' } } }),
    assistant(longReply, 4, 2, 'a4'),
    ev('turn/end', { turn: 4, reason: { kind: 'completed' } }),
  ]
  const turns = parseTurns(events)
  const ctx = buildPredictionContext(events, turns[3], {
    resolveOriginal: t => (t.turn === 4 ? '先分析别改文件' : null),
  })
  assert.match(ctx.latestAssistant, /HEAD-SUMMARY/)
  assert.match(ctx.latestAssistant, /TAIL-NEXT-STEP/)
  assert.ok(ctx.latestAssistant.length <= 2460)
  assert.match(ctx.latestUser, /先分析别改文件/)
  assert.match(ctx.styleSamples, /先分析别改文件/)
  assert.doesNotMatch(ctx.priorDigest + ctx.latestUser + ctx.latestAssistant + ctx.styleSamples, /SECRET-INJECTED|RAW-TOOL-ARG|RAW-TOOL-OUT/)
  const built = buildPredictionMessages(ctx)
  assert.match(built.system, /用户下一轮提示词预测器/)
  assert.match(built.prompt, /TAIL-NEXT-STEP/)

  // Live formal-answer text overrides the missing closing reply while a turn is still streaming.
  const liveEvents = [
    ...history(),
    ev('turn/start', { turn: 4 }),
    user('请整理最终方案'),
    ev('tool/call', { turn: 4, step: 1, callId: 'live-tool', name: 'pwsh', arguments: '{"cmd":"LIVE-RAW-ARG"}' }),
    ev('tool/result', { turn: 4, step: 1, message: { id: 'tr-live', role: 'tool', content: [{ type: 'text', text: 'LIVE-RAW-RESULT' }], source: { kind: 'tool' } } }),
    ev('step/start', { turn: 4, step: 2 }),
  ]
  const openTurn = parseTurns(liveEvents).at(-1)
  assert.equal(openTurn.closed, false)
  const liveCtx = buildPredictionContext(liveEvents, openTurn, {
    resolveOriginal: t => (t.turn === 4 ? '整理最终方案' : null),
    liveAssistantText: 'LIVE-HEAD-' + 'b'.repeat(3000) + '-LIVE-TAIL',
  })
  assert.match(liveCtx.latestAssistant, /LIVE-HEAD/)
  assert.match(liveCtx.latestAssistant, /LIVE-TAIL/)
  assert.ok(liveCtx.latestAssistant.length <= 2460)
  assert.match(liveCtx.latestUser, /整理最终方案/)
  assert.doesNotMatch(liveCtx.priorDigest + liveCtx.latestUser + liveCtx.latestAssistant + liveCtx.styleSamples, /LIVE-RAW-ARG|LIVE-RAW-RESULT/)
  const liveBuilt = buildPredictionMessages(liveCtx)
  assert.match(liveBuilt.prompt, /LIVE-TAIL/)

  assert.deepEqual(parsePredictionOutput('```json\n{"prediction":"  继续完成\\n第二阶段。  "}\n```'), { prediction: '继续完成 第二阶段。' })
  assert.deepEqual(parsePredictionOutput('{"prediction":null}'), { prediction: null })
  assert.deepEqual(parsePredictionOutput('{"prediction":""}'), { prediction: null })
  assert.deepEqual(parsePredictionOutput(JSON.stringify({ prediction: '字'.repeat(101) })), { prediction: null })
  assert.deepEqual(parsePredictionOutput('{"prediction":"用户：继续"}'), { prediction: null })
  assert.throws(() => parsePredictionOutput('plain prose without json'), error => error.code === 'INVALID_MODEL_OUTPUT')
})

test('HTTP /settings and /predict: opt-in, dedicated slot, dedupe/cache, turn validation, silent failure', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-pe-pred-'))
  const store = new Store({ dir, baselineText: '# B' })
  let events = history()
  const latestTurn = () => parseTurns(events).at(-1)
  let nextReply = JSON.stringify({ prediction: '运行测试，检查是否存在回归问题。' })
  let delayMs = 20
  let enhanceSlotCalls = 0
  let predictSlotCalls = 0
  const predictCalls = []

  const llm = {
    prepareCall: async (config) => ({
      config: { ...config, reasoningEffort: 'low' },
      stream: async function* (options) {
        predictCalls.push(options)
        if (delayMs > 0) await new Promise(r => setTimeout(r, delayMs))
        if (nextReply === '__ERROR__') {
          yield { type: 'finish', reason: { kind: 'error', failure: { code: 'RATE', message: 'busy' } } }
          return
        }
        yield { type: 'text-delta', index: 0, text: nextReply }
        yield { type: 'block-end', index: 0, block: { type: 'text', text: nextReply } }
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    }),
  }
  const ctx = {
    get(name) {
      if (name === 'llm') return llm
      if (name === 'sessionQuery') return { readSession: async id => (id === 's1' ? { events } : Promise.reject(new Error('404'))) }
      return undefined
    },
  }
  const slot = { resolve: async () => { enhanceSlotCalls += 1; return { route: { provider: 'p', model: 'enhance-m' }, configure: c => c } } }
  const predictSlot = { resolve: async () => { predictSlotCalls += 1; return { route: { provider: 'p', model: 'fast-m' }, configure: c => c } } }
  const handler = createHandler({ ctx, store, slot, predictSlot })
  const server = http.createServer((req, res) => { handler(req, res) })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  const post = async (p, body) => {
    const res = await fetch(base + ROUTE_PREFIX + p, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify(body) })
    return { status: res.status, body: await res.json() }
  }
  const get = async p => {
    const res = await fetch(base + ROUTE_PREFIX + p)
    return { status: res.status, body: await res.json() }
  }
  try {
    assert.deepEqual((await get('/settings')).body.settings, { autoPredict: false })
    const t3 = latestTurn()
    const disabled = await post('/predict', { sessionId: 's1', turn: t3.turn, endSeq: t3.endSeq })
    assert.equal(disabled.status, 200)
    assert.equal(disabled.body.prediction, null)
    assert.equal(disabled.body.disabled, true)
    assert.equal(predictCalls.length, 0)

    assert.equal((await post('/settings', { autoPredict: 'bad' })).status, 400)
    assert.deepEqual((await post('/settings', { autoPredict: true })).body.settings, { autoPredict: true })

    // Concurrent duplicate requests for the same normal (non-enhanced) turn trigger only 1 model call
    const [p1, p2] = await Promise.all([
      post('/predict', { sessionId: 's1', turn: t3.turn, endSeq: t3.endSeq }),
      post('/predict', { sessionId: 's1', turn: t3.turn, endSeq: t3.endSeq }),
    ])
    assert.equal(p1.status, 200)
    assert.equal(p1.body.prediction, '运行测试，检查是否存在回归问题。')
    assert.equal(p2.body.prediction, p1.body.prediction)
    assert.equal(predictCalls.length, 1)
    assert.equal(predictSlotCalls, 1)
    assert.equal(enhanceSlotCalls, 0, 'predict must use predictSlot, not enhance slot')
    assert.equal(predictCalls[0].purpose, 'prompt-predict')
    assert.equal(predictCalls[0].maxTokens, PREDICT_MAX_TOKENS)

    // Subsequent identical request uses memory cache (no extra model call)
    const p3 = await post('/predict', { sessionId: 's1', turn: t3.turn, endSeq: t3.endSeq })
    assert.equal(p3.body.prediction, p1.body.prediction)
    assert.equal(predictCalls.length, 1)

    // Non-latest turn & mismatched endSeq are ignored without calling model
    assert.equal((await post('/predict', { sessionId: 's1', turn: 1 })).body.prediction, null)
    assert.equal((await post('/predict', { sessionId: 's1', turn: t3.turn, endSeq: t3.endSeq + 99 })).body.prediction, null)
    assert.equal(predictCalls.length, 1)

    // Model failure silently yields null and does not retry automatically
    events = [...events, ev('turn/start', { turn: 4 }), user('收尾吧'), assistant('全部完成。', 4, 1, 'a4'), ev('turn/end', { turn: 4, reason: { kind: 'completed' } })]
    const t4 = latestTurn()
    nextReply = '__ERROR__'
    const failRes = await post('/predict', { sessionId: 's1', turn: t4.turn, endSeq: t4.endSeq })
    assert.equal(failRes.status, 200)
    assert.equal(failRes.body.prediction, null)
    assert.equal(predictCalls.length, 2)
    const noRetry = await post('/predict', { sessionId: 's1', turn: t4.turn, endSeq: t4.endSeq })
    assert.equal(noRetry.body.prediction, null)
    assert.equal(predictCalls.length, 2, 'failed turn must not auto-retry')

    // Aborted turn never calls model
    events = [...events, ev('turn/start', { turn: 5 }), user('停下'), assistant('部分输出', 5, 1, 'a5'), ev('turn/end', { turn: 5, reason: { kind: 'aborted', reason: { kind: 'user' } } })]
    const t5 = latestTurn()
    assert.equal((await post('/predict', { sessionId: 's1', turn: t5.turn, endSeq: t5.endSeq })).body.prediction, null)
    assert.equal(predictCalls.length, 2)

    // Turning autoPredict off stops predictions and leaves archive/applied untouched
    assert.deepEqual((await post('/settings', { autoPredict: false })).body.settings, { autoPredict: false })
    assert.equal(store.archiveView().versions.length, 1)
    assert.equal(fs.existsSync(path.join(dir, 'applied.json')), false)
  } finally {
    await new Promise(resolve => server.close(resolve))
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('HTTP /predict live streaming: accepts in-progress formal answer, dedupes per step, completion still works', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-pe-live-'))
  const store = new Store({ dir, baselineText: '# B' })
  let events = [
    ...history(),
    ev('turn/start', { turn: 4 }),
    user('请整理最终方案'),
    assistant('中间进度说明', 4, 1, 'mid4'),
    ev('tool/call', { turn: 4, step: 1, callId: 'c-live', name: 'pwsh', arguments: '{"command":"LIVE-TOOL-ARG"}' }),
    ev('tool/result', { turn: 4, step: 1, message: { id: 'tr-live', role: 'tool', content: [{ type: 'text', text: 'LIVE-TOOL-RESULT' }], source: { kind: 'tool' } } }),
    ev('step/start', { turn: 4, step: 2 }),
  ]
  const predictCalls = []
  let reply = JSON.stringify({ prediction: '继续执行方案。' })
  const llm = {
    prepareCall: async config => ({
      config,
      stream: async function* (options) {
        predictCalls.push(options)
        yield { type: 'text-delta', index: 0, text: reply }
        yield { type: 'block-end', index: 0, block: { type: 'text', text: reply } }
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    }),
  }
  const ctx = {
    get(name) {
      if (name === 'llm') return llm
      if (name === 'sessionQuery') return { readSession: async id => (id === 's1' ? { events } : Promise.reject(new Error('404'))) }
      return undefined
    },
  }
  const slot = { resolve: async () => ({ route: { provider: 'p', model: 'm' }, configure: c => c }) }
  const predictSlot = { resolve: async () => ({ route: { provider: 'p', model: 'fast-m' }, configure: c => c }) }
  const handler = createHandler({ ctx, store, slot, predictSlot })
  const server = http.createServer((req, res) => { handler(req, res) })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  const post = async (p, body) => {
    const res = await fetch(base + ROUTE_PREFIX + p, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify(body) })
    return { status: res.status, body: await res.json() }
  }
  try {
    assert.deepEqual((await post('/settings', { autoPredict: true })).body.settings, { autoPredict: true })

    // Live request requires step + assistantText and endSeq omitted/null.
    assert.equal((await post('/predict', { sessionId: 's1', turn: 4, endSeq: null, assistantText: '正在输出' })).status, 400)
    assert.equal((await post('/predict', { sessionId: 's1', turn: 4, endSeq: 10, step: 2, assistantText: '正在输出' })).status, 400)
    assert.equal(predictCalls.length, 0)

    const liveBody = { sessionId: 's1', turn: 4, endSeq: null, step: 2, assistantText: '正在输出最终方案：先做 A，再做 B。' }
    const [p1, p2] = await Promise.all([post('/predict', liveBody), post('/predict', liveBody)])
    assert.equal(p1.status, 200)
    assert.equal(p1.body.prediction, '继续执行方案。')
    assert.equal(p1.body.live, true)
    assert.equal(p1.body.step, 2)
    assert.equal(p1.body.endSeq, null)
    assert.equal(p2.body.prediction, p1.body.prediction)
    assert.equal(predictCalls.length, 1, 'concurrent live requests for the same step call the model once')
    assert.equal(predictCalls[0].purpose, 'prompt-predict')
    const promptOf = call => call.messages?.[0]?.content?.[0]?.text ?? ''
    assert.match(promptOf(predictCalls[0]), /正在输出最终方案/)
    assert.match(promptOf(predictCalls[0]), /整理最终方案/)
    assert.doesNotMatch(promptOf(predictCalls[0]), /LIVE-TOOL-ARG|LIVE-TOOL-RESULT/)

    // Same live step is served from memory cache.
    const p3 = await post('/predict', liveBody)
    assert.equal(p3.body.prediction, p1.body.prediction)
    assert.equal(predictCalls.length, 1)

    // Once the turn completes, the completed-turn endpoint still works independently.
    events = [
      ...events,
      assistant('完整最终方案：先做 A，再做 B，然后验证。', 4, 2, 'final4'),
      ev('turn/end', { turn: 4, reason: { kind: 'completed' } }),
    ]
    const completed = parseTurns(events).at(-1)
    assert.equal(completed.completed, true)
    assert.equal(completed.closing.step, 2)
    reply = JSON.stringify({ prediction: '验证结果。' })
    const done = await post('/predict', { sessionId: 's1', turn: 4, endSeq: completed.endSeq })
    assert.equal(done.body.prediction, '验证结果。')
    assert.equal(done.body.endSeq, completed.endSeq)
    assert.equal(predictCalls.length, 2)
    assert.match(promptOf(predictCalls[1]), /完整最终方案/)
    const doneCached = await post('/predict', { sessionId: 's1', turn: 4, endSeq: completed.endSeq })
    assert.equal(doneCached.body.prediction, '验证结果。')
    assert.equal(predictCalls.length, 2)
  } finally {
    await new Promise(resolve => server.close(resolve))
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
