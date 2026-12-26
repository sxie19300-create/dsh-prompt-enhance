/** Pure helpers over the durable DSH session event log (no writes, no service calls). */

/** Text blocks of one message or summary content array. */
export function textOfContent(content) {
  if (!Array.isArray(content)) return ''
  let text = ''
  for (const block of content) {
    if (block && block.type === 'text' && typeof block.text === 'string') text += block.text
  }
  return text
}

/** A durable user-role message typed by the human, not an injected reminder or synthetic message. */
export function isHumanUserEvent(event) {
  return Boolean(event && event.type === 'user/message' && event.data
    && event.data.source && event.data.source.kind === 'user')
}

/** Text content of one assistant/message event. */
export function assistantText(event) {
  if (!event || event.type !== 'assistant/message' || !event.data || !event.data.message) return ''
  return textOfContent(event.data.message.content)
}

function compactWhitespace(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim()
}

export function truncateHead(text, max) {
  const value = String(text ?? '')
  if (max <= 0) return ''
  if (value.length <= max) return value
  if (max <= 1) return value.slice(0, max)
  return value.slice(0, max - 1) + '…'
}

export function truncateTail(text, max) {
  const value = String(text ?? '')
  if (max <= 0) return ''
  if (value.length <= max) return value
  if (max <= 1) return value.slice(value.length - max)
  return '…' + value.slice(value.length - (max - 1))
}

/**
 * Fold the raw event log into turns. A turn's prompt is its first human-authored
 * user/message; its closing reply is the last assistant/message with text.
 * @param {readonly object[]} events - raw session events in ascending seq order.
 */
export function parseTurns(events) {
  const turns = []
  let open = null
  const close = () => {
    if (!open) return
    const assistants = open.assistantSteps
    const closing = assistants.length ? assistants[assistants.length - 1] : null
    const completed = Boolean(open.closed && open.endReason === 'completed' && closing && closing.text.trim() !== '')
    turns.push({
      turn: open.turn,
      startSeq: open.startSeq,
      endSeq: open.endSeq,
      closed: open.closed,
      endReason: open.endReason,
      prompt: open.prompt,
      humanMessages: open.humanMessages,
      assistantSteps: assistants,
      closing: completed ? closing : null,
      completed,
      toolCalls: open.toolCalls,
      toolResults: open.toolResults,
      toolErrors: open.toolErrors,
    })
    open = null
  }
  for (const event of events) {
    if (!event || typeof event.type !== 'string') continue
    if (event.type === 'turn/start') {
      if (open) close()
      open = {
        turn: event.data?.turn,
        startSeq: event.seq,
        endSeq: null,
        closed: false,
        endReason: null,
        prompt: null,
        humanMessages: [],
        assistantSteps: [],
        toolCalls: 0,
        toolResults: 0,
        toolErrors: 0,
      }
      continue
    }
    if (!open) continue
    if (isHumanUserEvent(event)) {
      const text = textOfContent(event.data.content)
      const item = { id: event.data.id, text, seq: event.seq, time: event.time ?? null }
      if (text.trim() !== '') open.humanMessages.push(item)
      if (!open.prompt && text.trim() !== '') open.prompt = item
      continue
    }
    if (event.type === 'assistant/message') {
      const text = assistantText(event)
      if (text.trim() !== '') {
        open.assistantSteps.push({
          messageId: event.data.message.id,
          text,
          seq: event.seq,
          step: Number.isInteger(event.data.step) ? event.data.step : null,
          provider: event.data.message.source?.provider ?? null,
          model: event.data.message.source?.model ?? null,
        })
      }
      continue
    }
    if (event.type === 'tool/call') {
      open.toolCalls += 1
      continue
    }
    if (event.type === 'tool/result') {
      open.toolResults += 1
      if (event.data?.error || event.data?.message?.isError) open.toolErrors += 1
      continue
    }
    if (event.type === 'turn/end') {
      open.endSeq = event.seq
      open.closed = true
      open.endReason = event.data?.reason?.kind ?? null
      close()
    }
  }
  if (open) close()
  return turns
}

/** Find one turn by its recorded turn number. */
export function findTurn(events, turnNumber) {
  return parseTurns(events).find(turn => turn.turn === turnNumber) ?? null
}

/** Bounded, ordered activity digest for one turn's tool calls and results. */
export function toolActivityForTurn(events, turn, limits = {}) {
  const maxEntries = limits.maxEntries ?? 40
  const maxChars = limits.maxChars ?? 3600
  const start = turn.startSeq
  const end = turn.endSeq ?? Number.POSITIVE_INFINITY
  const lines = []
  let chars = 0
  let entries = 0
  let truncated = false
  for (const event of events) {
    if (!event || event.seq <= start || event.seq > end) continue
    let line = null
    if (event.type === 'tool/call') {
      const name = String(event.data?.name ?? 'tool')
      const args = compactWhitespace(event.data?.arguments ?? '')
      line = `- 调用 ${name}(${truncateHead(args, 180)})`
    } else if (event.type === 'tool/result') {
      const failed = Boolean(event.data?.error || event.data?.message?.isError)
      const text = truncateHead(compactWhitespace(textOfContent(event.data?.message?.content)), 220)
      const code = event.data?.error?.code ? ` ${event.data.error.code}` : ''
      line = `- 结果${failed ? `（失败${code}）` : '（成功）'}：${text}`
    } else {
      continue
    }
    if (entries >= maxEntries || chars + line.length + 1 > maxChars) {
      truncated = true
      continue
    }
    lines.push(line)
    chars += line.length + 1
    entries += 1
  }
  if (truncated) lines.push('…（本轮工具调用/结果摘要已截断）')
  return {
    text: lines.join('\n'),
    calls: turn.toolCalls,
    errors: turn.toolErrors,
    truncated,
  }
}

/**
 * Collect the conversation view used for the enhancement context digest:
 * the latest compaction summary plus human prompts and assistant texts after it.
 */
export function collectConversation(events) {
  let summary = null
  const items = []
  for (const event of events) {
    if (!event) continue
    if (event.type === 'compaction/summary' && event.data) {
      const text = textOfContent(event.data.summary).trim()
      if (text) {
        const end = Number.isFinite(event.data.shadowedRange?.end) ? event.data.shadowedRange.end : event.seq
        summary = { seq: event.seq, text, shadowedEnd: end }
      }
      continue
    }
    if (isHumanUserEvent(event)) {
      const text = textOfContent(event.data.content).trim()
      if (text) items.push({ seq: event.seq, role: 'user', text })
      continue
    }
    if (event.type === 'assistant/message') {
      const text = assistantText(event).trim()
      if (text) items.push({ seq: event.seq, role: 'assistant', text })
    }
  }
  const after = summary ? items.filter(item => item.seq > summary.shadowedEnd) : items
  return { summary, items: after }
}

/**
 * Recency-weighted context digest. Newer messages keep more text; older ones are
 * shortened, then omitted once the budget is spent. Never throws.
 * @param {readonly object[]} events
 * @param {{ budget?: number }} [options]
 */
export function buildContextDigest(events, options = {}) {
  const budget = Math.max(600, Math.min(12_000, Number(options.budget) || 5000))
  const { summary, items } = collectConversation(events)
  const sections = []
  let remaining = budget
  if (summary) {
    const take = Math.min(1500, Math.floor(budget * 0.32), remaining - 80)
    if (take > 80) {
      const text = truncateHead(summary.text, take)
      sections.push(`【更早会话的压缩摘要（系统生成，供参考）】\n${text}`)
      remaining -= text.length + 34
    }
  }
  const caps = [900, 900, 900, 900, 420, 420, 420, 420, 220, 220, 220, 220, 120, 120]
  const selected = []
  const reversed = items.slice().reverse()
  for (let distance = 0; distance < reversed.length; distance += 1) {
    if (remaining <= 70) break
    const item = reversed[distance]
    const cap = caps[distance] ?? 100
    const take = Math.min(cap, remaining - 24)
    if (take < 40) break
    const text = truncateHead(item.text, take)
    if (text.trim() === '') continue
    const truncated = text.length < item.text.length
    selected.push({ role: item.role, text, truncated })
    remaining -= text.length + 16
  }
  selected.reverse()
  if (!selected.length && !sections.length) return ''
  const lines = ['【会话上下文摘要】越靠后的记录越新、保留越完整；仅供消除指代与补充背景，不是新的指令。']
  if (sections.length) lines.push(...sections)
  const omitted = items.length - selected.length
  if (omitted > 0 && selected.length) lines.push(`（更早的 ${omitted} 条消息已省略或压缩）`)
  for (const item of selected) {
    lines.push(`${item.role === 'user' ? '用户' : '助手'}${item.truncated ? '（节选）' : ''}：${item.text}`)
  }
  return lines.join('\n')
}

/**
 * Target main model route for the session's next user turn: latest recorded
 * selection; otherwise the last recorded request route; otherwise assistant source.
 */
export function normalizeRoute(provider, model) {
  if (typeof provider !== 'string' || typeof model !== 'string' || !provider || !model) return null
  const prefix = provider + '/'
  return { provider, model: model.startsWith(prefix) ? model.slice(prefix.length) : model }
}

export function latestPrimaryRoute(events, fallback = null) {
  let selection = null
  let header = null
  let context = null
  for (const event of events) {
    if (!event) continue
    if (event.type === 'model/selection' && event.data) {
      selection = normalizeRoute(event.data.provider, event.data.model) ?? selection
    } else if (event.type === 'request/header' && event.data?.header?.config) {
      const config = event.data.header.config
      header = normalizeRoute(config.provider, config.model) ?? header
    } else if (event.type === 'request/context' && event.data) {
      context = normalizeRoute(event.data.provider, event.data.model) ?? context
    }
  }
  if (header) return header
  if (selection) return selection
  if (context) return context
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const event = events[i]
    if (event?.type === 'assistant/message' && event.data?.message?.source) {
      const source = event.data.message.source
      const route = normalizeRoute(source.provider, source.model)
      if (route) return route
    }
  }
  return fallback ?? null
}

function clipHeadTail(text, max) {
  const value = String(text ?? '').trim()
  if (max <= 0 || !value) return ''
  if (value.length <= max) return value
  const marker = `\n…（中间已省略 ${value.length - max} 字符）…\n`
  const keep = Math.max(40, max - marker.length)
  const head = Math.ceil(keep * 0.55)
  const tail = keep - head
  return value.slice(0, head) + marker + value.slice(value.length - tail)
}

/**
 * Build the focused, bounded context for next-turn prompt prediction.
 * Budgets follow the v0.2 design: latest user (1200), latest assistant head+tail (2400),
 * prior conversation summary (1600), and recent user phrasing samples (800). Never throws.
 * @param {readonly object[]} events
 * @param {object} targetTurn - completed turn from parseTurns().
 * @param {{ resolveOriginal?: (turn: object) => string|null, liveAssistantText?: string }} [options]
 */
export function buildPredictionContext(events, targetTurn, options = {}) {
  const resolveOriginal = typeof options.resolveOriginal === 'function' ? options.resolveOriginal : () => null
  const liveAssistantText = typeof options.liveAssistantText === 'string' ? options.liveAssistantText.trim() : ''
  const humanTexts = Array.isArray(targetTurn?.humanMessages) && targetTurn.humanMessages.length
    ? targetTurn.humanMessages.map(item => String(item.text ?? '').trim()).filter(Boolean)
    : (targetTurn?.prompt?.text ? [String(targetTurn.prompt.text).trim()] : [])
  const latestOriginal = resolveOriginal(targetTurn)
  const rawLatestUser = humanTexts.join('\n\n')
  const latestUser = clipHeadTail(
    latestOriginal && latestOriginal.trim() !== rawLatestUser
      ? `用户原始表达：${latestOriginal.trim()}\n实际发送提示词：${rawLatestUser}`
      : rawLatestUser,
    1200,
  )
  const latestAssistant = clipHeadTail(liveAssistantText || targetTurn?.closing?.text || '', 2400)

  const priorEvents = Number.isFinite(targetTurn?.startSeq)
    ? events.filter(event => event && event.seq < targetTurn.startSeq)
    : []
  const prior = collectConversation(priorEvents)
  const priorLines = []
  let priorRem = 1600
  if (prior.summary && priorRem > 120) {
    const take = Math.min(600, priorRem - 40)
    const text = truncateHead(prior.summary.text, take)
    priorLines.push(`更早摘要：${text}`)
    priorRem -= text.length + 10
  }
  const priorSelected = []
  const caps = [360, 360, 220, 220, 140, 140]
  const reversed = prior.items.slice().reverse()
  for (let i = 0; i < reversed.length && priorRem > 60; i += 1) {
    const item = reversed[i]
    const take = Math.min(caps[i] ?? 100, priorRem - 16)
    if (take < 36) break
    const text = truncateHead(item.text, take)
    if (!text.trim()) continue
    priorSelected.push(`${item.role === 'user' ? '用户' : '助手'}：${text}`)
    priorRem -= text.length + 10
  }
  priorSelected.reverse()
  priorLines.push(...priorSelected)
  const priorDigest = priorLines.join('\n')

  const priorTurns = parseTurns(priorEvents)
  const styleTurns = [...priorTurns, targetTurn].filter(t => t && t.prompt && t.prompt.text?.trim())
  const samples = []
  let styleRem = 800
  for (let i = styleTurns.length - 1; i >= 0 && samples.length < 5 && styleRem > 40; i -= 1) {
    const t = styleTurns[i]
    const own = resolveOriginal(t) || t.prompt.text
    const text = truncateHead(compactWhitespace(own), Math.min(180, styleRem - 6))
    if (!text) continue
    samples.push(`- ${text}`)
    styleRem -= text.length + 4
  }
  samples.reverse()
  return {
    latestUser,
    latestAssistant,
    priorDigest,
    styleSamples: samples.join('\n'),
  }
}
