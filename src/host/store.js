/** Plugin-owned persistence: model-understanding archive versions and applied-enhancement records. */
import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { EnhanceError } from './errors.js'

/** Stable identity of the model understanding profile in v1. */
export const ARCHIVE_TARGET = Object.freeze({
  id: 'deepseek-v4.1-flash-1214',
  label: 'deepseek-v4.1-flash-1214',
  matchModelIds: ['deepseek-v4.1-flash-1214', 'deepseek-v4.1-flash'],
})

const SCHEMA = 1
const MAX_RECORDS = 500
const MAX_ARCHIVE_CHARS = 80_000
const MAX_RECORD_TEXT_CHARS = 20_000

const nowIso = () => new Date().toISOString()

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function normalizePrompt(text) {
  return String(text).replace(/\r\n?/g, '\n').trim()
}

/** True when a session's primary model route matches the profile's target model. */
export function matchesArchive(route, target = ARCHIVE_TARGET) {
  return Boolean(route && typeof route.model === 'string' && target.matchModelIds.includes(route.model))
}

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value))
}

export class Store {
  /**
   * @param {object} options
   * @param {string} options.dir - plugin data directory.
   * @param {string} options.baselineText - fixed v1 baseline markdown.
   * @param {{ warn?: Function, error?: Function, info?: Function }} [options.logger]
   */
  constructor({ dir, baselineText, logger }) {
    this.dir = dir
    this.logger = logger ?? {}
    this.archivePath = path.join(dir, 'archive.json')
    this.recordsPath = path.join(dir, 'applied.json')
    this.settingsPath = path.join(dir, 'settings.json')
    this.baselineText = String(baselineText ?? '').trim()
    this.baselineHash = createHash('sha256').update(this.baselineText).digest('hex').slice(0, 16)
    fs.mkdirSync(dir, { recursive: true })
    this.archive = this.loadArchive()
    this.records = this.loadRecords()
    this.settings = this.loadSettings()
  }

  log(level, message, error) {
    const fn = this.logger[level]
    if (typeof fn !== 'function') return
    const text = `[prompt-enhance] ${message}${error ? ': ' + (error.message ?? String(error)) : ''}`
    try { fn.call(this.logger, text) } catch { /* logging must not break the request */ }
  }

  writeJson(file, value) {
    const tmp = `${file}.${process.pid}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8')
    fs.renameSync(tmp, file)
  }

  quarantine(file, error) {
    try {
      const backup = `${file}.corrupt-${Date.now()}`
      fs.copyFileSync(file, backup)
      this.log('warn', `kept corrupt data file as ${path.basename(backup)}`, error)
    } catch (copyError) {
      this.log('warn', 'could not back up corrupt data file', copyError)
    }
  }

  initialArchive() {
    const now = nowIso()
    return {
      schema: SCHEMA,
      target: clone(ARCHIVE_TARGET),
      baselineHash: this.baselineHash,
      activeVersion: 1,
      versions: [{
        version: 1,
        kind: 'baseline',
        createdAt: now,
        note: '初始基线：基于 DSH 主智能体设定与可观察交互的工作假设',
        text: this.baselineText,
        evidence: '',
        source: null,
      }],
      history: [],
    }
  }

  validArchive(value) {
    if (!isObject(value) || value.schema !== SCHEMA) return false
    if (!Array.isArray(value.versions) || value.versions.length === 0) return false
    if (typeof value.activeVersion !== 'number') return false
    if (!value.versions.some(v => v && v.version === value.activeVersion && typeof v.text === 'string')) return false
    return Array.isArray(value.history)
  }

  loadArchive() {
    if (!fs.existsSync(this.archivePath)) {
      const archive = this.initialArchive()
      this.writeJson(this.archivePath, archive)
      return archive
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.archivePath, 'utf8'))
      if (!this.validArchive(parsed)) throw new Error('archive file has an unsupported shape')
      // While the profile is pristine (no calibration ever saved), keep the baseline in
      // sync with the packaged seed so the user can review and refine v1 before locking it.
      const pristine = parsed.versions.length === 1
        && parsed.versions[0].version === 1
        && parsed.versions[0].kind === 'baseline'
        && parsed.activeVersion === 1
        && parsed.history.length === 0
      if (pristine && parsed.baselineHash !== this.baselineHash && this.baselineText) {
        parsed.versions[0].text = this.baselineText
        parsed.baselineHash = this.baselineHash
        this.writeJson(this.archivePath, parsed)
      }
      return parsed
    } catch (error) {
      this.quarantine(this.archivePath, error)
      const archive = this.initialArchive()
      this.writeJson(this.archivePath, archive)
      return archive
    }
  }

  loadRecords() {
    if (!fs.existsSync(this.recordsPath)) {
      return { schema: SCHEMA, records: [] }
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.recordsPath, 'utf8'))
      if (!isObject(parsed) || parsed.schema !== SCHEMA || !Array.isArray(parsed.records)) {
        throw new Error('records file has an unsupported shape')
      }
      return parsed
    } catch (error) {
      this.quarantine(this.recordsPath, error)
      return { schema: SCHEMA, records: [] }
    }
  }

  saveArchive() {
    this.writeJson(this.archivePath, this.archive)
  }

  saveRecords() {
    this.writeJson(this.recordsPath, this.records)
  }

  defaultSettings() {
    return { schema: SCHEMA, autoPredict: false }
  }

  loadSettings() {
    if (!fs.existsSync(this.settingsPath)) {
      return this.defaultSettings()
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.settingsPath, 'utf8'))
      if (!isObject(parsed) || parsed.schema !== SCHEMA || typeof parsed.autoPredict !== 'boolean') {
        throw new Error('settings file has an unsupported shape')
      }
      return { schema: SCHEMA, autoPredict: parsed.autoPredict }
    } catch (error) {
      this.quarantine(this.settingsPath, error)
      return this.defaultSettings()
    }
  }

  saveSettings() {
    this.writeJson(this.settingsPath, this.settings)
  }

  getSettings() {
    return { autoPredict: this.settings.autoPredict === true }
  }

  updateSettings(patch) {
    if (!isObject(patch) || typeof patch.autoPredict !== 'boolean') {
      throw new EnhanceError('BAD_SETTINGS', '设置参数无效', 400)
    }
    this.settings = { schema: SCHEMA, autoPredict: patch.autoPredict }
    this.saveSettings()
    return this.getSettings()
  }

  /** Return pre-enhancement original text if a turn reliably matches an applied record. */
  findOriginalForTurn(sessionId, turnNumber, promptText) {
    if (!sessionId) return null
    const bound = this.records.records.find(r => r.sessionId === sessionId && r.turn === turnNumber)
    if (bound && typeof bound.original === 'string' && bound.original.trim()) return bound.original
    const normalized = typeof promptText === 'string' ? normalizePrompt(promptText) : ''
    if (!normalized) return null
    const matched = this.records.records.find(r =>
      r.sessionId === sessionId && normalizePrompt(r.enhanced) === normalized)
    return matched && typeof matched.original === 'string' && matched.original.trim() ? matched.original : null
  }

  activeEntry() {
    return this.archive.versions.find(v => v.version === this.archive.activeVersion)
  }

  target() {
    return this.archive.target && Array.isArray(this.archive.target.matchModelIds)
      ? this.archive.target
      : ARCHIVE_TARGET
  }

  /** Current archive with all versions, newest first. */
  archiveView() {
    return {
      target: clone(this.target()),
      activeVersion: this.archive.activeVersion,
      activeKind: this.activeEntry()?.kind ?? 'baseline',
      versions: this.archive.versions
        .slice()
        .sort((a, b) => b.version - a.version)
        .map(v => clone(v)),
      history: this.archive.history.slice(-20),
    }
  }

  /** Roll back the active pointer to an existing version; versions stay immutable. */
  rollback(version) {
    const target = this.archive.versions.find(v => v.version === version)
    if (!target) throw new EnhanceError('VERSION_NOT_FOUND', `找不到理解档案版本 v${version}`, 404)
    if (version === this.archive.activeVersion) {
      throw new EnhanceError('VERSION_ALREADY_ACTIVE', `v${version} 已经是当前生效版本`, 400)
    }
    const previous = this.archive.activeVersion
    this.archive.activeVersion = version
    this.archive.history.push({ at: nowIso(), action: 'rollback', from: previous, to: version })
    this.saveArchive()
    return { activeVersion: version }
  }

  /**
   * Register a prompt replacement that may be sent next.
   * @param {{ sessionId: string, original: string, enhanced: string, archiveVersion: number|null, archiveApplied: boolean }} input
   */
  addAppliedRecord(input) {
    const { sessionId, original, enhanced } = input
    if (typeof original !== 'string' || typeof enhanced !== 'string' || enhanced.trim() === '') {
      throw new EnhanceError('BAD_RECORD', '增强记录内容无效', 400)
    }
    if (original.length > MAX_RECORD_TEXT_CHARS || enhanced.length > MAX_RECORD_TEXT_CHARS) {
      throw new EnhanceError('TEXT_TOO_LONG', '增强记录超过长度上限', 400)
    }
    const createdAt = nowIso()
    const duplicate = this.records.records.find(record =>
      record.sessionId === sessionId
      && record.original === original
      && record.enhanced === enhanced
      && Date.now() - Date.parse(record.createdAt) < 60_000)
    if (duplicate) return { id: duplicate.id }

    const record = {
      id: randomUUID(),
      sessionId,
      original,
      enhanced,
      archiveVersion: typeof input.archiveVersion === 'number' ? input.archiveVersion : null,
      archiveApplied: input.archiveApplied === true,
      createdAt,
      turn: null,
      userMessageId: null,
      assistantMessageId: null,
      boundAt: null,
    }
    this.records.records.push(record)
    if (this.records.records.length > MAX_RECORDS) {
      this.records.records.splice(0, this.records.records.length - MAX_RECORDS)
    }
    this.saveRecords()
    return { id: record.id }
  }

  /**
   * Monotonically bind unbound applied records to completed turns whose first human
   * prompt has exactly the enhanced text. `turns` must be in chronological order.
   * @param {string} sessionId
   * @param {Array<object>} turns - parsed turns from session events.
   * @returns {Map<number, object>} bound record by turn number for this session.
   */
  bindAppliedTurns(sessionId, turns) {
    const bound = new Map()
    const sessionRecords = this.records.records.filter(record =>
      record.sessionId === sessionId && record.archiveApplied === true && typeof record.archiveVersion === 'number')
    let changed = false
    for (const turn of turns) {
      if (!turn || !turn.completed || !turn.prompt || !turn.closing) continue
      const prompt = normalizePrompt(turn.prompt.text)
      if (prompt === '') continue
      const existing = sessionRecords.find(record => record.turn === turn.turn)
      if (existing) {
        bound.set(turn.turn, existing)
        continue
      }
      const candidate = sessionRecords.find(record =>
        record.turn === null && normalizePrompt(record.enhanced) === prompt)
      if (!candidate) continue
      candidate.turn = turn.turn
      candidate.userMessageId = turn.prompt.id ?? null
      candidate.assistantMessageId = turn.closing.messageId ?? null
      candidate.boundAt = nowIso()
      changed = true
      bound.set(turn.turn, candidate)
    }
    if (changed) this.saveRecords()
    return bound
  }

  /** Highest calibration version whose provenance is this session turn, if any. */
  calibratedVersionForTurn(sessionId, turn) {
    const matches = this.archive.versions.filter(v =>
      v.kind === 'calibration' && v.source && v.source.sessionId === sessionId && v.source.turn === turn)
    return matches.length ? matches[matches.length - 1].version : null
  }

  /**
   * Eligibility and state for the result-after calibration entry of one turn.
   * @param {string} sessionId
   * @param {Array<object>} turns
   * @param {number} turnNumber
   */
  turnStatus(sessionId, turns, turnNumber) {
    const bound = this.bindAppliedTurns(sessionId, turns)
    const record = bound.get(turnNumber)
    const turn = turns.find(t => t.turn === turnNumber)
    const eligible = Boolean(record && turn && turn.completed && turn.closing)
    const calibratedVersion = this.calibratedVersionForTurn(sessionId, turnNumber)
    return {
      eligible,
      calibratedVersion,
      calibratedIsCurrent: calibratedVersion !== null && calibratedVersion === this.archive.activeVersion,
      archiveActiveVersion: this.archive.activeVersion,
      archiveVersion: eligible ? record.archiveVersion : null,
      promptChars: turn?.prompt ? turn.prompt.text.length : 0,
      resultChars: turn?.closing ? turn.closing.text.length : 0,
      toolCalls: turn?.toolCalls ?? 0,
      toolErrors: turn?.toolErrors ?? 0,
    }
  }

  /**
   * Compact status for all turns that either used the enhanced prompt or were
   * already calibrated in this session. Other turns need no entry in the UI.
   */
  turnStatuses(sessionId, turns) {
    const bound = this.bindAppliedTurns(sessionId, turns)
    const out = []
    for (const turn of turns) {
      const record = bound.get(turn.turn)
      const recordOk = Boolean(record && turn.completed && turn.closing)
      const calibratedVersion = this.calibratedVersionForTurn(sessionId, turn.turn)
      if (!recordOk && calibratedVersion === null) continue
      out.push({
        turn: turn.turn,
        eligible: recordOk,
        archiveVersion: recordOk ? record.archiveVersion : null,
        calibratedVersion,
        calibratedIsCurrent: calibratedVersion !== null && calibratedVersion === this.archive.activeVersion,
        promptChars: turn.prompt ? turn.prompt.text.length : 0,
        resultChars: turn.closing ? turn.closing.text.length : 0,
        toolCalls: turn.toolCalls,
        toolErrors: turn.toolErrors,
      })
    }
    return {
      archiveActiveVersion: this.archive.activeVersion,
      archiveActiveKind: this.activeEntry()?.kind ?? 'baseline',
      turns: out,
    }
  }

  /**
   * Resolve the source of one calibration: bound enhanced turn + active archive.
   * @throws {EnhanceError} when the turn did not use an enhanced prompt under the archive.
   */
  calibrationSource(sessionId, turns, turnNumber) {
    const bound = this.bindAppliedTurns(sessionId, turns)
    const record = bound.get(turnNumber)
    const turn = turns.find(t => t.turn === turnNumber)
    if (!record || !turn || !turn.completed || !turn.closing) {
      throw new EnhanceError('NOT_ENHANCED_TURN', '本轮不是用替换后的增强稿发送的正常完成回合，不能用于校准', 400)
    }
    const active = this.activeEntry()
    return { record, turn, archiveVersion: active.version, archiveText: active.text, target: this.target() }
  }

  /**
   * Save a calibration draft as the next immutable version. Compare-and-set on the
   * active version so two concurrent previews cannot silently overwrite each other.
   */
  saveCalibration(input) {
    const { sessionId, turn, baseVersion, proposedText, note, evidence, meta } = input
    if (typeof proposedText !== 'string' || proposedText.trim() === '') {
      throw new EnhanceError('EMPTY_PROPOSAL', '档案草案为空，未保存', 400)
    }
    if (proposedText.length > MAX_ARCHIVE_CHARS) {
      throw new EnhanceError('TEXT_TOO_LONG', '档案草案超过长度上限，未保存', 400)
    }
    if (baseVersion !== this.archive.activeVersion) {
      throw new EnhanceError('VERSION_CONFLICT',
        `理解档案已更新为 v${this.archive.activeVersion}，请基于当前版本重新生成校准草案`, 409)
    }
    const current = this.activeEntry()
    if (normalizePrompt(proposedText) === normalizePrompt(current.text)) {
      throw new EnhanceError('UNCHANGED', '草案与当前档案一致，无需保存', 400)
    }
    const next = Math.max(...this.archive.versions.map(v => v.version)) + 1
    const version = {
      version: next,
      kind: 'calibration',
      createdAt: nowIso(),
      note: typeof note === 'string' && note.trim() ? note.trim() : '基于本轮结果校准',
      evidence: typeof evidence === 'string' ? evidence.trim() : '',
      text: proposedText,
      source: {
        sessionId,
        turn,
        userMessageId: meta?.userMessageId ?? null,
        assistantMessageId: meta?.assistantMessageId ?? null,
        auxModel: meta?.auxModel ?? null,
        resultExcerpt: typeof meta?.resultExcerpt === 'string' ? meta.resultExcerpt.slice(0, 500) : '',
        toolCalls: Number.isFinite(meta?.toolCalls) ? meta.toolCalls : 0,
        toolErrors: Number.isFinite(meta?.toolErrors) ? meta.toolErrors : 0,
      },
    }
    this.archive.versions.push(version)
    this.archive.activeVersion = next
    this.saveArchive()
    return { activeVersion: next, version: clone({ ...version, text: undefined }) }
  }
}
