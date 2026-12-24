// Module-factory smoke test (not a renderer): evaluates client.js with a tiny React/ctx stub,
// checks the returned plugin injects services and registers the expected slots and dictionaries.
import assert from 'node:assert/strict'

let factory = null
globalThis.window = {
  __ModuleLoader__: {
    load(definition) { factory = definition.factory },
  },
}
const reactStub = {
  createElement() { return null },
  useReducer(init) { return [init, () => {}] },
  useState(init) { return [init, () => {}] },
  useEffect() {},
  useRef(value) { return { current: value } },
  useMemo(fn) { return fn() },
  useCallback(fn) { return fn },
}
await import(new URL('../client.js', import.meta.url).href)
assert.equal(typeof factory, 'function', 'factory registered')
const plugin = factory((id) => {
  if (id === 'react') return reactStub
  throw new Error('unexpected require: ' + id)
})
assert.deepEqual(plugin.inject, ['slots', 'locale'])

const cleanups = []
const registrations = []
const injects = []
let localeRegistration = null
const ctx = {
  effect(fn, label) {
    const result = fn()
    if (typeof result === 'function') cleanups.push({ label, fn: result })
    return result
  },
  locale: {
    register(ns, dicts) {
      localeRegistration = { ns, dicts }
      return () => {}
    },
  },
  slots: {
    inject(name, callback) { injects.push(name); return callback() },
    register(options, component) {
      assert.equal(typeof component, 'function')
      registrations.push(options)
      return () => {}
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
assert.ok(zhKeys.length > 80)
for (const cleanup of cleanups) cleanup.fn()
console.log('client module smoke OK:', registrations.length, 'slots,', zhKeys.length, 'i18n keys')
