// Module-factory smoke + prediction lifecycle test (no DOM/DSH/model needed):
// evaluates client.js with a stateful React hook harness and mocked fetch.
import assert from 'node:assert/strict'

let factory = null
globalThis.window = {
  __ModuleLoader__: {
    load(definition) { factory = definition.factory },
  },
}

// Tiny stateful React hook runner per component instance key.
const instances = new Map()
let currentInst = null
let hookIdx = 0

function resetInstance(id) {
  const inst = instances.get(id)
  if (!inst) return
  for (const c of inst.cleanups) { if (typeof c === 'function') c() }
  instances.delete(id)
}

function renderComponent(id, fn, props) {
  let inst = instances.get(id)
  if (!inst) {
    inst = { states: [], refs: [], effects: [], cleanups: [] }
    instances.set(id, inst)
  }
  currentInst = inst
  hookIdx = 0
  const pendingEffects = []
  inst._pendingEffects = pendingEffects
  const tree = fn(props)
  currentInst = null
  for (const item of pendingEffects) {
    const prev = inst.cleanups[item.idx]
    if (typeof prev === 'function') prev()
    inst.cleanups[item.idx] = item.fn()
  }
  return tree
}

function depsChanged(prev, next) {
  if (!prev || !next || prev.length !== next.length) return true
  for (let i = 0; i < next.length; i += 1) {
    if (!Object.is(prev[i], next[i])) return true
  }
  return false
}

const reactStub = {
  Fragment: Symbol('Fragment'),
  createElement(type, props, ...children) { return { type, props: props || {}, children: children.flat() } },
  useReducer(reducer, init) {
    const inst = currentInst; const i = hookIdx++
    if (!(i in inst.states)) inst.states[i] = init
    return [inst.states[i], action => { inst.states[i] = reducer(inst.states[i], action) }]
  },
  useState(init) {
    const inst = currentInst; const i = hookIdx++
    if (!(i in inst.states)) inst.states[i] = typeof init === 'function' ? init() : init
    return [inst.states[i], next => { inst.states[i] = typeof next === 'function' ? next(inst.states[i]) : next }]
  },
  useRef(value) {
    const inst = currentInst; const i = hookIdx++
    if (!(i in inst.refs)) inst.refs[i] = { current: value }
    return inst.refs[i]
  },
  useMemo(fn, deps) {
    const inst = currentInst; const i = hookIdx++
    const prev = inst.states[i]
    if (!prev || depsChanged(prev.deps, deps)) inst.states[i] = { deps, value: fn() }
    return inst.states[i].value
  },
  useCallback(fn) { return fn },
  useEffect(fn, deps) {
    const inst = currentInst; const i = hookIdx++
    if (!inst.effects[i] || depsChanged(inst.effects[i], deps)) {
      inst.effects[i] = deps || null
      inst._pendingEffects.push({ idx: i, fn })
    }
  },
  useLayoutEffect(fn, deps) { reactStub.useEffect(fn, deps) },
}

await import(new URL('../client.js', import.meta.url).href)
assert.equal(typeof factory, 'function', 'factory registered')
const plugin = factory(id => {
  if (id === 'react') return reactStub
  throw new Error('unexpected require: ' + id)
})
assert.deepEqual(plugin.inject, ['slots', 'locale'])

const cleanups = []
const registrations = []
const components = new Map()
const injects = []
let localeRegistration = null
let placeholderEnabled = true
let keyListener = null
const shortcuts = {
  observeFixedInput(fn) { keyListener = fn; return () => { if (keyListener === fn) keyListener = null } },
}
const ctx = {
  get: name => (name === 'shortcuts' ? shortcuts : undefined),
  effect(fn, label) {
    const result = fn()
    if (typeof result === 'function') cleanups.push({ label, fn: result })
    return result
  },
  locale: {
    register(ns, dicts) { localeRegistration = { ns, dicts }; return () => {} },
  },
  slots: {
    spec: name => (placeholderEnabled && name === 'conversation.input.placeholder' ? { kind: 'chain' } : undefined),
    inject(name, callback) { injects.push(name); return callback() },
    register(options, component) {
      assert.equal(typeof component, 'function')
      registrations.push(options)
      components.set(options.name, { options, component })
      return () => { if (components.get(options.name)?.options === options) components.delete(options.name) }
    },
  },
}
plugin.apply(ctx)
assert.deepEqual(injects, ['conversation.input.right', 'conversation.input.dock', 'conversation.chat.turnTail', 'plugins.bundle.config'])
assert.deepEqual(registrations.map(item => item.name), injects)
assert.deepEqual(registrations.slice(0, 3).map(item => item.id), ['prompt-enhance-trigger', 'prompt-enhance-dock', 'prompt-enhance-calibration'])
assert.equal(registrations[3].key, '@local/dsh-prompt-enhance')
assert.ok(registrations.every(item => item.locale === localeRegistration.ns))
const zhKeys = Object.keys(localeRegistration.dicts.zh).sort()
const enKeys = Object.keys(localeRegistration.dicts.en).sort()
assert.deepEqual(zhKeys, enKeys, 'zh and en dictionaries must expose identical keys')
assert.ok(zhKeys.length > 90)
console.log('client module smoke OK:', registrations.length, 'slots,', zhKeys.length, 'i18n keys')

// Mock fetch for /settings and /predict
let serverAutoPredict = false
let nextPrediction = '运行测试，检查是否存在回归问题。'
let predictionQueue = []
let predictGate = null
const predictRequests = []
globalThis.fetch = async (url, opts = {}) => {
  const path = String(url).replace(/^.*\/dsh-prompt-enhance-api/, '')
  const body = opts.body ? JSON.parse(opts.body) : null
  if (path === '/settings' && (!opts.method || opts.method === 'GET')) {
    return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, settings: { autoPredict: serverAutoPredict } }) }
  }
  if (path === '/settings' && opts.method === 'POST') {
    serverAutoPredict = Boolean(body.autoPredict)
    return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, settings: { autoPredict: serverAutoPredict } }) }
  }
  if (path === '/predict' && opts.method === 'POST') {
    predictRequests.push(body)
    if (predictGate) await predictGate
    const prediction = predictionQueue.length ? predictionQueue.shift() : nextPrediction
    return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, prediction, turn: body.turn, endSeq: body.endSeq }) }
  }
  throw new Error('unexpected fetch: ' + path)
}

const t = key => localeRegistration.dicts.zh[key]
const wait = ms => new Promise(r => setTimeout(r, ms))
function findEl(node, pred) {
  if (!node || typeof node !== 'object') return null
  if (pred(node)) return node
  for (const ch of (node.children || [])) {
    const hit = findEl(ch, pred)
    if (hit) return hit
  }
  return null
}

function makeChat(turns) {
  const order = []
  const nodes = new Map()
  const turnOrder = []
  const turnMap = new Map()
  for (const item of turns) {
    const loc = {
      turn: item.turn,
      status: item.status,
      end: item.status === 'closed' ? { seq: item.endSeq, data: { turn: item.turn, reason: { kind: item.endReason || 'completed' } } } : undefined,
    }
    turnOrder.push(item.turn)
    turnMap.set(item.turn, loc)
    const uKey = `u-${item.turn}`
    order.push(uKey)
    nodes.set(uKey, { kind: 'user', location: { kind: 'turn', turn: loc }, data: { content: [{ type: 'text', text: item.user || 'hello' }], source: { kind: 'user' } } })
    if (item.assistant) {
      const aKey = `a-${item.turn}`
      const step = item.step || 1
      const assistantBlocks = item.blocks || [{ kind: 'text', text: item.assistant }]
      order.push(aKey)
      nodes.set(aKey, { kind: 'assistant-step', location: { kind: 'step', turn: loc, step: 1 },
        data: { status: item.status === 'closed' ? 'settled' : 'running', step, blocks: assistantBlocks,
          finalNode: item.status === 'closed' ? { seq: item.endSeq - 1, step, blocks: assistantBlocks } : undefined } })
    }
  }
  return { order, nodes, timeline: { turnOrder, turns: turnMap } }
}

const input = { phase: 'plain', draft: '', draftRev: 1, attachmentIds: [], occurrences: [], queue: [] }
const session = { running: false, removed: false, pendingSubmissions: [] }
let chat = makeChat([{ turn: 12, status: 'closed', endSeq: 120, user: 'old', assistant: 'old reply' }])
let sessionId = 'hist'
const inputActions = {
  captureInsertion: () => ({ start: 0, end: 0, draftRev: input.draftRev }),
  insertText(text, span) {
    if (!span || input.draftRev !== span.draftRev) return false
    input.draft = text
    input.draftRev += 1
    return true
  },
  setDraft(text) { input.draft = text; input.draftRev += 1 },
}
const baseProps = () => ({
  sessionId, t,
  useChat: select => select(chat),
  useSession: select => select(session),
  useInput: select => select(input),
  inputActions,
})

const triggerEntry = components.get('conversation.input.right').component
const dockEntry = components.get('conversation.input.dock').component
const settingsEntry = components.get('plugins.bundle.config').component

function renderComposer() {
  const outer = renderComponent('trigger-outer', triggerEntry, baseProps())
  const tree = renderComponent('trigger', outer.type, outer.props)
  const ctrlEl = tree.children[0]
  const ctrlTree = ctrlEl && typeof ctrlEl.type === 'function' ? renderComponent('pred-ctrl:' + sessionId, ctrlEl.type, ctrlEl.props) : null
  const dockOuter = renderComponent('dock-outer', dockEntry, baseProps())
  const dockTree = renderComponent('dock', dockOuter.type, dockOuter.props)
  return { tree, ctrlTree, dockTree }
}

// 1. Historical session opened while idle: must NOT call /predict
renderComposer()
await wait(360)
assert.equal(predictRequests.length, 0, 'opening a historical session must not trigger prediction')

// 2. Toggle autoPredict ON through SettingsPanel switch
const settingsTree = renderComponent('settings-wrap', settingsEntry, { view: 'page', t })
renderComponent('pred-settings', settingsTree.children[0].type, settingsTree.children[0].props)
await wait(10)
const predSec = renderComponent('pred-settings', settingsTree.children[0].type, settingsTree.children[0].props)
const sw = findEl(predSec, n => n.props?.role === 'switch')
assert.equal(sw.props['aria-checked'], 'false', 'autoPredict defaults to off')
await sw.props.onClick()
await wait(10)
const predSecAfter = renderComponent('pred-settings', settingsTree.children[0].type, settingsTree.children[0].props)
assert.equal(findEl(predSecAfter, n => n.props?.role === 'switch').props['aria-checked'], 'true')
assert.equal(serverAutoPredict, true)

const editor = {
  isContentEditable: true,
  hasAttribute: attr => attr === 'data-composer-composing' && editor._composing,
  _composing: false,
  focus() {},
  closest: () => ({ contains: el => Boolean(el && el.isConnected) }),
}
const markerNode = { isConnected: true, closest: () => ({ querySelector: () => editor }) }
function mountPlaceholder() {
  const reg = components.get('conversation.input.placeholder')
  assert.ok(reg, 'placeholder slot should be registered')
  assert.equal(reg.options.select({ sessionId: 'other' }), null, 'placeholder must be isolated by sessionId')
  const matched = reg.options.select({ sessionId })
  assert.ok(matched, 'placeholder must match active sessionId')
  const view = renderComponent('placeholder', reg.component, { matched })
  // Attach marker node and re-run layout effect
  view.props.ref.current = markerNode
  resetInstance('placeholder')
  const inst = { states: [], refs: [{ current: markerNode }], effects: [], cleanups: [] }
  instances.set('placeholder', inst)
  currentInst = inst; hookIdx = 0; inst._pendingEffects = []
  reg.component({ matched })
  currentInst = null
  for (const item of inst._pendingEffects) inst.cleanups[item.idx] = item.fn()
  return () => resetInstance('placeholder')
}
function sendKey(code, flags = {}, context = {}) {
  assert.ok(keyListener, 'shortcuts listener must be registered')
  let consumed = false
  keyListener({
    type: 'keydown', gesture: { code, ...flags },
    context: { region: 'editable', modal: null, target: editor, ...context },
    consume() { consumed = true },
  })
  return consumed
}
async function runLiveTurn(turn, endSeq, endReason = 'completed') {
  session.running = true
  chat = makeChat([{ turn, status: 'open', user: 'u' + turn }])
  renderComposer()
  session.running = false
  chat = makeChat([{ turn, status: 'closed', endSeq, endReason, user: 'u' + turn, assistant: 'reply ' + turn }])
  renderComposer()
  await wait(360)
  return renderComposer()
}

// 3. Turn 1 completes -> auto prediction -> keyboard guards & Escape dismiss
sessionId = 'a'; input.draft = ''; input.draftRev = 1
let out = await runLiveTurn(1, 10)
assert.equal(predictRequests.length, 1)
assert.deepEqual(predictRequests[0], { sessionId: 'a', turn: 1, endSeq: 10 })
assert.ok(out.ctrlTree && out.ctrlTree.props.className.includes('dshpe-pred-accept'), 'toolbar accept button shown')
let unmountPh = mountPlaceholder()
for (const flag of ['shift', 'control', 'alt', 'meta', 'composing', 'repeat', 'defaultPrevented']) {
  assert.equal(sendKey('Tab', { [flag]: true }), false, 'must ignore Tab with ' + flag)
}
editor._composing = true
assert.equal(sendKey('Tab'), false, 'must ignore Tab during IME composition')
editor._composing = false
assert.equal(sendKey('Tab', {}, { target: {} }), false, 'wrong focus target')
assert.equal(sendKey('Escape', {}, { modal: 'dialog' }), false, 'modal open')
assert.equal(sendKey('Enter'), false, 'must never intercept Enter')
assert.equal(sendKey('Escape'), true, 'Esc dismisses prediction')
renderComposer(); unmountPh()
assert.equal(input.draft, '')
assert.equal(components.has('conversation.input.placeholder'), false)
// Re-rendering does NOT re-call /predict for turn 1
renderComposer(); await wait(350)
assert.equal(predictRequests.length, 1)

// 4. Turn 2 completes -> Tab accepts -> draft filled & Enhance button enabled
await runLiveTurn(2, 20)
assert.equal(predictRequests.length, 2)
unmountPh = mountPlaceholder()
assert.equal(sendKey('Tab'), true, 'Tab accepts prediction')
assert.equal(input.draft, nextPrediction)
out = renderComposer(); unmountPh()
assert.equal(components.has('conversation.input.placeholder'), false)
const enhanceBtn = findEl(out.tree, n => n.type === 'button' && n.props['aria-label'] === t('trigger.aria'))
assert.equal(enhanceBtn.props.disabled, false, 'accepted prediction can be manually enhanced')

// 5. Turn 3 completes -> typing cancels & deleting does not re-show
input.draft = ''; input.draftRev += 1
await runLiveTurn(3, 30)
assert.equal(components.has('conversation.input.placeholder'), true)
input.draft = 'x'; input.draftRev += 1; renderComposer()
assert.equal(components.has('conversation.input.placeholder'), false)
input.draft = ''; input.draftRev += 1; renderComposer()
assert.equal(components.has('conversation.input.placeholder'), false, 'clearing typed text must not re-show prediction')

// 6. Turn 4 completes -> stale draft rev rejects Tab without overwriting
await runLiveTurn(4, 40)
unmountPh = mountPlaceholder()
input.draftRev += 1; input.draft = 'typed while waiting'
assert.equal(sendKey('Tab'), false, 'stale draft must not be overwritten')
assert.equal(input.draft, 'typed while waiting')
renderComposer(); unmountPh()

// 7. Turn 5 aborted -> never calls /predict
input.draft = ''; input.draftRev += 1
const beforeAbort = predictRequests.length
await runLiveTurn(5, 50, 'aborted')
assert.equal(predictRequests.length, beforeAbort, 'aborted turn must not trigger prediction')

// 8. Fallback compact bar when host lacks conversation.input.placeholder
placeholderEnabled = false
nextPrediction = '继续完成下一阶段。'
out = await runLiveTurn(6, 60)
assert.ok(out.dockTree && typeof out.dockTree.type === 'function', 'fallback bar element renders when placeholder slot is absent')
const barTree = renderComponent('fallback-bar', out.dockTree.type, out.dockTree.props)
const bar = findEl(barTree, n => n.props?.className === 'dshpe-pred-bar')
assert.ok(bar, 'fallback bar markup renders')
const acceptBtn = findEl(bar, n => n.props?.className?.includes('dshpe-pred-bar-accept'))
acceptBtn.props.onClick()
assert.equal(input.draft, '继续完成下一阶段。')
resetInstance('fallback-bar')

// 9. Session switch cancels pending/visible prediction and isolates sessions
placeholderEnabled = true
input.draft = ''; input.draftRev += 1
await runLiveTurn(7, 70)
assert.equal(components.has('conversation.input.placeholder'), true)
const prevSession = sessionId
sessionId = 'b'
chat = makeChat([{ turn: 1, status: 'closed', endSeq: 5, user: 'other', assistant: 'other reply' }])
renderComposer()
resetInstance('pred-ctrl:' + prevSession)
assert.equal(components.has('conversation.input.placeholder'), false, 'switching sessions clears previous placeholder')

// 9b. Streaming formal answer prefetches before completion, then appears immediately with no second call
sessionId = 'a'; input.draft = ''; input.draftRev += 1
placeholderEnabled = true
nextPrediction = '继续检查测试结果。'
let releasePredict
predictGate = new Promise(resolve => { releasePredict = resolve })
const beforeStream = predictRequests.length
session.running = true
chat = makeChat([{ turn: 9, status: 'open', user: 'u9', step: 2, assistant: '正在输出正式答案',
  blocks: [{ kind: 'reasoning', text: '先思考' }, { kind: 'text', text: '正在输出正式答案' }] }])
renderComposer()
await wait(5)
assert.equal(predictRequests.length, beforeStream + 1, 'should call /predict while formal answer is streaming')
assert.deepEqual(predictRequests.at(-1), { sessionId: 'a', turn: 9, endSeq: null, step: 2, assistantText: '正在输出正式答案' })
assert.equal(components.has('conversation.input.placeholder'), false, 'must not show prediction while turn still running')
session.running = false
chat = makeChat([{ turn: 9, status: 'closed', endSeq: 90, user: 'u9', step: 2,
  assistant: '完成后的正式答案', blocks: [{ kind: 'text', text: '完成后的正式答案' }] }])
renderComposer()
await wait(5)
releasePredict(); predictGate = null
await wait(20)
renderComposer()
assert.equal(predictRequests.length, beforeStream + 1, 'completion must reuse prefetched result without another call')
assert.equal(components.has('conversation.input.placeholder'), true, 'prefetched prediction appears when turn closes')

// 9c. Empty live prediction falls back to the completed-turn request
sessionId = 'a'; input.draft = ''; input.draftRev += 1
predictionQueue = [null, '完成后补算的预测。']
const beforeFallback = predictRequests.length
session.running = true
chat = makeChat([{ turn: 10, status: 'open', user: 'u10', step: 1, assistant: '正式答案初稿',
  blocks: [{ kind: 'text', text: '正式答案初稿' }] }])
renderComposer()
await wait(15)
assert.equal(predictRequests.length, beforeFallback + 1)
session.running = false
chat = makeChat([{ turn: 10, status: 'closed', endSeq: 100, user: 'u10', step: 1, assistant: '正式答案完整版' }])
renderComposer()
await wait(380)
renderComposer()
assert.equal(predictRequests.length, beforeFallback + 2, 'null prefetch should fall back to completion call')
assert.deepEqual(predictRequests.at(-1), { sessionId: 'a', turn: 10, endSeq: 100 })
assert.equal(components.has('conversation.input.placeholder'), true, 'fallback prediction is shown')
predictionQueue = []

// 10. Turning off autoPredict immediately dismisses active prediction
sessionId = 'a'; input.draft = ''; input.draftRev += 1
await runLiveTurn(8, 80)
assert.equal(components.has('conversation.input.placeholder'), true)
const predSecOn = renderComponent('pred-settings', settingsTree.children[0].type, settingsTree.children[0].props)
await findEl(predSecOn, n => n.props?.role === 'switch').props.onClick()
await wait(10)
renderComposer()
assert.equal(components.has('conversation.input.placeholder'), false, 'disabling autoPredict clears visible prediction')

for (const id of [...instances.keys()]) resetInstance(id)
for (const cleanup of cleanups) cleanup.fn()
console.log('prediction e2e smoke OK: live streaming prefetch, completion reuse/fallback, history guard, Tab/Esc/IME/Enter/stale, fallback bar, settings toggle')
