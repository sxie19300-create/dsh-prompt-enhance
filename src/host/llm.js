/** One auxiliary-model call over the DSH LLM service, with cancellation, timeout and text-only assembly. */
import { EnhanceError, codeOf } from './errors.js'

/**
 * Normalize model-service failures into user-safe EnhanceErrors.
 * @param {unknown} error
 * @param {{ signal: AbortSignal, timeoutSignal: AbortSignal, timeoutMs: number }} context
 */
function normalizeModelError(error, context) {
  if (error instanceof EnhanceError) return error
  if (context.timeoutSignal.aborted) {
    return new EnhanceError('TIMEOUT',
      `辅助模型在 ${Math.round(context.timeoutMs / 1000)} 秒内没有完成，请重试或换用更快的辅助模型`, 504)
  }
  if (context.signal.aborted) {
    const cancelled = new EnhanceError('CANCELLED', '请求已取消', 499)
    cancelled.aborted = true
    return cancelled
  }
  const code = codeOf(error)
  const raw = error instanceof Error ? error.message : String(error)
  switch (code) {
    case 'AUXILIARY_MODEL_UNAVAILABLE':
      return new EnhanceError(code,
        '尚未配置可用的辅助模型：请在插件设置页的「提示词增强」行选择模型，或在 设置 → 模型 中配置辅助模型', 503)
    case 'UNSUPPORTED_REASONING_EFFORT':
      return new EnhanceError(code,
        '所选模型不支持设置的推理等级，请在插件设置页的「提示词增强」行调整推理等级或模型', 400)
    case 'AUXILIARY_TASK_CONFLICT':
      return new EnhanceError(code, '辅助模型任务声明冲突，请检查插件配置', 500)
    default:
      break
  }
  if (error?.name === 'AbortError') {
    return new EnhanceError('ABORTED', '辅助模型调用被中断，请重试', 502)
  }
  const detail = raw.length > 280 ? raw.slice(0, 280) + '…' : raw
  return new EnhanceError(code || 'MODEL_ERROR', `辅助模型调用失败：${detail}`, 502)
}

function collectText(blocks, deltas) {
  const indexes = new Set([...blocks.keys(), ...deltas.keys()])
  return [...indexes].sort((a, b) => a - b).map(index => {
    if (blocks.has(index)) return blocks.get(index)
    return deltas.get(index) ?? ''
  }).join('')
}

/**
 * Resolve which auxiliary route and reasoning effort a call would use, without sending a request.
 * @param {object} input
 * @param {import('@deepseek-ai/cordis').Context} input.ctx
 * @param {{ resolve: Function }} input.slot
 * @param {unknown} input.primary
 * @param {AbortSignal} input.signal
 * @param {number} input.timeoutMs
 * @returns {Promise<{ provider: string, model: string, reasoningEffort: string|null }>}
 */
export async function previewAuxiliary(input) {
  const { signal, timeoutMs } = input
  const timeoutSignal = AbortSignal.timeout(timeoutMs)
  const combined = AbortSignal.any([signal, timeoutSignal])
  try {
    const selection = await input.slot.resolve(input.primary, combined)
    combined.throwIfAborted()
    const llm = input.ctx.get('llm')
    if (!llm) throw new EnhanceError('LLM_UNAVAILABLE', 'LLM 服务当前不可用', 503)
    const prepared = await llm.prepareCall({ ...selection.route }, combined, selection.configure)
    return {
      provider: selection.route.provider,
      model: selection.route.model,
      reasoningEffort: prepared.config.reasoningEffort ?? selection.requestedEffort ?? null,
    }
  } catch (error) {
    throw normalizeModelError(error, { signal, timeoutSignal, timeoutMs })
  }
}

/**
 * Call the selected auxiliary model through the plugin's task slot.
 * @param {object} input
 * @param {import('@deepseek-ai/cordis').Context} input.ctx
 * @param {{ resolve: (primary: unknown, signal: AbortSignal) => Promise<any> }} input.slot
 * @param {(() => Promise<{provider: string, model: string}|undefined>) | {provider: string, model: string} | undefined} input.primary
 * @param {string} input.system
 * @param {string} input.prompt
 * @param {number} input.maxTokens
 * @param {string} input.purpose
 * @param {AbortSignal} input.signal
 * @param {number} input.timeoutMs
 * @returns {Promise<{ text: string, meta: { provider: string, model: string, reasoningEffort: string|null } }>}
 */
export async function invokeAuxiliary(input) {
  const { signal, timeoutMs } = input
  const timeoutSignal = AbortSignal.timeout(timeoutMs)
  const combined = AbortSignal.any([signal, timeoutSignal])
  try {
    const selection = await input.slot.resolve(input.primary, combined)
    combined.throwIfAborted()
    const llm = input.ctx.get('llm')
    if (!llm) throw new EnhanceError('LLM_UNAVAILABLE', 'LLM 服务当前不可用', 503)
    const prepared = await llm.prepareCall(
      { ...selection.route, maxTokens: input.maxTokens }, combined, selection.configure)
    combined.throwIfAborted()
    const options = {
      ...prepared.config,
      purpose: input.purpose,
      system: input.system,
      messages: [{ role: 'user', content: [{ type: 'text', text: input.prompt }] }],
      signal: combined,
    }
    const textBlocks = new Map()
    const deltas = new Map()
    let finish
    for await (const chunk of prepared.stream(options)) {
      if (!chunk || typeof chunk !== 'object') continue
      if (chunk.type === 'block-end') {
        if (chunk.block && chunk.block.type === 'text') {
          textBlocks.set(chunk.index, typeof chunk.block.text === 'string' ? chunk.block.text : '')
        } else if (chunk.block && chunk.block.type === 'tool-call') {
          throw new EnhanceError('INVALID_MODEL_OUTPUT', '辅助模型尝试调用工具而不是返回文本，请换用其他辅助模型', 502)
        }
      } else if (chunk.type === 'text-delta') {
        deltas.set(chunk.index, (deltas.get(chunk.index) ?? '') + (typeof chunk.text === 'string' ? chunk.text : ''))
      } else if (chunk.type === 'reasoning-delta' || chunk.type === 'block-start' || chunk.type === 'usage') {
        // Reasoning tokens and bookkeeping are not part of the user-visible result.
      } else if (chunk.type === 'finish') {
        finish = chunk.reason
      }
    }
    combined.throwIfAborted()
    if (!finish) throw new EnhanceError('INCOMPLETE_MODEL_OUTPUT', '辅助模型没有正常结束生成，请重试', 502)
    if (finish.kind === 'error') {
      const detail = finish.failure?.message ? `：${String(finish.failure.message).slice(0, 260)}` : ''
      throw new EnhanceError(finish.failure?.code || 'MODEL_ERROR', `辅助模型调用失败${detail}`, 502)
    }
    if (finish.kind === 'aborted') {
      throw new EnhanceError('ABORTED', '辅助模型调用被中断，请重试', 502)
    }
    if (finish.kind === 'max-tokens') {
      throw new EnhanceError('OUTPUT_TRUNCATED',
        '辅助模型输出达到长度上限而中断，请缩短草稿或降低推理等级后重试；也可以换用输出上限更高的辅助模型', 502)
    }
    if (finish.kind === 'tool-calls') {
      throw new EnhanceError('INVALID_MODEL_OUTPUT', '辅助模型返回了工具调用而不是文本，请换用其他辅助模型', 502)
    }
    if (finish.kind !== 'stop') {
      throw new EnhanceError('VALIDATION_FAILED', '辅助模型没有正常完成输出，请重试', 502)
    }
    const text = collectText(textBlocks, deltas).trim()
    if (!text) throw new EnhanceError('EMPTY_MODEL_OUTPUT', '辅助模型返回了空内容，请重试或换用其他辅助模型', 502)
    return {
      text,
      meta: {
        provider: selection.route.provider,
        model: selection.route.model,
        reasoningEffort: prepared.config.reasoningEffort ?? selection.requestedEffort ?? null,
      },
    }
  } catch (error) {
    throw normalizeModelError(error, { signal, timeoutSignal, timeoutMs })
  }
}
