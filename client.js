/**
 * Prompt enhancement — client half.
 * Hand-written ModuleLoader bundle (no build step). `id` must equal the npm package name.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-prompt-enhance',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'promptEnhance'
    const TARGET_LABEL = 'deepseek-v4.1-flash-1214'
    const REQUEST_WATCHDOG_MS = 150_000
    const MAX_DRAFT_CHARS = 12_000

    // ───────────────────────────── locale dictionaries (zh + en are required baseline) ─────────────────────────────
    const zh = {
      'trigger.label': '增强',
      'trigger.loading': '增强中…',
      'trigger.aria': '提示词增强',
      'trigger.title': '用辅助模型理解当前草稿，并增强为更易被目标智能体理解的提示词',
      'trigger.loadingAria': '正在增强提示词，请稍候',
      'trigger.loadingTitle': '辅助模型正在理解草稿并生成增强稿',
      'block.empty': '先输入提示词再增强',
      'block.busy': '当前正在提交或处理消息，稍后再增强',
      'block.short': '仅支持纯文本草稿',
      'block.command': 'v1 仅支持纯文本草稿：当前处于命令输入面板',
      'block.attachments': 'v1 仅支持纯文本草稿：草稿含附件',
      'block.references': 'v1 仅支持纯文本草稿：草稿含引用（@/文件）',
      'block.quote': 'v1 仅支持纯文本草稿：草稿含引用块（>）',
      'block.slash': 'v1 仅支持纯文本草稿：草稿以 / 开头（v1 会将其视为命令）',
      'block.tooLong': '草稿超过 {max} 字符上限，请缩短后再增强',
      'block.tooLongShort': '草稿超过长度上限',
      'error.title': '提示词增强失败',
      'error.retry': '重试',
      'error.close': '关闭',
      'error.network': '网络请求失败，请检查连接后重试',
      'error.clientTimeout': '等待辅助模型超时，请重试',
      'error.generic': '操作失败，请重试',
      'error.timeout': '辅助模型在限定时间内没有完成，请重试或换用更快的辅助模型',
      'error.aborted': '请求已取消或中断',
      'error.auxUnavailable': '尚未配置可用的辅助模型：请在插件设置页的「提示词增强」行选择模型，或在 设置 → 模型 中配置辅助模型',
      'error.unsupportedEffort': '所选模型不支持设置的推理等级，请在插件设置页的「提示词增强」行调整推理等级或模型',
      'error.auxConflict': '辅助模型任务声明冲突，请检查插件配置',
      'error.llmUnavailable': 'LLM 服务当前不可用，请稍后重试',
      'error.emptyModel': '辅助模型没有返回可用内容，请重试或换用其他辅助模型',
      'error.invalidOutput': '辅助模型返回的内容不符合约定格式，请重试或换用其他辅助模型',
      'error.outputTruncated': '辅助模型输出达到长度上限而中断，请缩短草稿或降低推理等级后重试，也可以换用输出上限更高的辅助模型',
      'error.outputTooLong': '输出超过长度上限，请缩短草稿或换用其他辅助模型',
      'error.incompleteOutput': '辅助模型没有正常结束生成，请重试',
      'error.modelFailed': '辅助模型调用失败，请稍后重试或换用其他辅助模型',
      'error.draftTooLong': '草稿超过 12,000 字符上限，请缩短后再增强',
      'error.structuredDraft': '草稿包含结构化引用或占位符，v1 只支持纯文本草稿',
      'error.notEnhancedTurn': '本轮不是用替换后的增强稿发送并正常完成的回合，不能用于校准',
      'error.versionConflict': '理解档案已更新为更新版本，请基于当前版本重新生成校准草案',
      'error.versionNotFound': '找不到该理解档案版本',
      'error.versionActive': '该版本已经是当前生效版本',
      'error.unchanged': '草案与当前档案一致，无需保存',
      'error.emptyProposal': '档案草案为空，未保存',
      'error.sessionRead': '找不到当前会话或读取会话记录失败，请刷新页面后重试',
      'error.forbidden': '只接受本机会话中的同源请求',
      'preview.title': '提示词增强',
      'preview.loadingTitle': '辅助模型正在理解草稿并生成增强稿…',
      'preview.loadingHint': '使用你在「提示词增强」任务行选择的辅助模型；可随时取消，不会改动草稿。',
      'preview.cancel': '取消',
      'preview.metaArchive': '理解档案 v{version}',
      'preview.metaArchiveBaseline': '理解档案 v{version} · 初始基线（工作假设）',
      'preview.metaGeneric': '通用增强原则（未匹配档案）',
      'preview.metaTarget': '目标主模型：{target}',
      'preview.metaAux': '辅助模型：{model}',
      'preview.understanding': '本轮理解摘要（目标智能体视角）',
      'preview.original': '原文',
      'preview.enhanced': '增强稿',
      'preview.enhancedBadge': '待应用',
      'preview.regenerate': '重新生成',
      'preview.applyHint': '替换后可点「还原原文」回退',
      'action.apply': '替换草稿',
      'action.revert': '还原原文',
      'applied.status': '已应用增强稿',
      'calibration.usedEnhanced': '本轮使用了增强稿（基于理解档案 v{version}）',
      'calibration.open': '用本轮校准理解档案',
      'calibration.openTitle': '由你决定是否让辅助模型对比本轮提示词与结果，生成 deepseek-v4.1-flash-1214 理解档案的修改草案。不会自动分析或保存。',
      'calibration.confirmTitle': '基于本轮对话优化理解档案？',
      'calibration.confirmLead': '将对比本轮实际发送的提示词与结果，为「{target}」理解档案生成修改草案；保存前会先给你看差异。',
      'calibration.scopeTarget': '档案：{target} · 当前生效 v{version}；本轮校准基于本会话第 {turn} 轮，保存后生成 v{next}',
      'calibration.scopeTargetBaseline': '档案：{target} · 当前生效 v{version}（初始基线 · 工作假设）；本轮校准基于本会话第 {turn} 轮，保存后生成 v{next}',
      'calibration.scopePrompt': '本会话第 {turn} 轮实际发送的提示词（增强稿，约 {chars} 字）及增强前原文',
      'calibration.scopeResult': '助手最终回复（约 {chars} 字）',
      'calibration.scopeTools': '本轮工具调用 {calls} 次（失败 {errors} 次）及执行摘要',
      'calibration.scopeAuxLabel': '辅助模型：{model}',
      'calibration.scopeAuxLoading': '正在解析本次将使用的辅助模型（不会发送任何内容）…',
      'calibration.scopeAuxEffort': ' · 推理等级 {effort}',
      'calibration.scopeAuxDefaultEffort': ' · 默认推理等级',
      'calibration.scopeAuxError': '无法解析辅助模型：{reason}（不会发送任何内容）',
      'calibration.retryAux': '重新解析',
      'calibration.privacy': '上述内容会发送给所选辅助模型提供方，可能产生费用；只有你点「保存为新版本」才会写入档案。',
      'calibration.start': '开始对比',
      'calibration.cancel': '取消',
      'calibration.running': '辅助模型正在对比本轮提示词与结果，生成档案修改草案…',
      'calibration.runningHint': '通常需要十几秒；取消不会影响对话，也不会保存任何内容。',
      'calibration.draftTitle': '理解档案校准草案',
      'calibration.draftMeta': '基准 v{base} → 草案 v{next} · 基于本会话第 {turn} 轮',
      'calibration.draftAux': '辅助模型：{model}',
      'calibration.noChange': '辅助模型认为本轮证据不足以更新档案，未生成新版本。',
      'calibration.note': '修改说明',
      'calibration.evidence': '依据',
      'calibration.diffTitle': '档案差异（当前 v{base} → 草案 v{next}）',
      'calibration.fullDraft': '查看完整草案',
      'calibration.save': '保存为新版本 v{next}',
      'calibration.saving': '正在保存 v{next}…',
      'calibration.discard': '放弃',
      'calibration.done': '本轮已用于校准 · 理解档案 v{version}',
      'calibration.doneCurrent': '当前生效',
      'calibration.doneNotCurrent': '当前生效为 v{active}，可在插件设置页切换版本',
      'calibration.errTitle': '校准未完成',
      'calibration.retryPreview': '重新对比',
      'calibration.retrySave': '重试保存',
      'calibration.conflictHint': '档案已在其他地方更新。请基于当前版本重新对比生成草案。',
      'calibration.noChangeClose': '关闭',
      'calibration.loadingModel': '（正在解析辅助模型…）',
      'diff.addedPrefix': '新增',
      'diff.removedPrefix': '删除',
      'diff.gap': '⋯ 省略 {count} 行未改动内容',
      'settings.summary': '模型理解档案 · 版本与回滚',
      'settings.loading': '正在读取模型理解档案…',
      'settings.title': '模型理解档案',
      'settings.target': '对象：{target}',
      'settings.current': '当前 v{version} · {kind}',
      'settings.kindBaseline': '基线',
      'settings.kindCalibration': '校准',
      'settings.currentBody': '当前生效正文',
      'settings.none': '（无正文）',
      'settings.hint': '执行增强的辅助模型与推理等级在下方 DSH 原生的「提示词增强」任务行中选择；共用默认在「设置 → 模型」中配置。v1 是随插件附带的待验证初始工作假设；只有在用了增强稿的回合正常结束后，由你在回复末尾触发校准并保存，才会产生新版本。切换版本只影响后续增强，历史版本都会保留。',
      'settings.historyTitle': '版本历史（{count}）',
      'settings.active': '当前生效',
      'settings.rollback': '设为当前',
      'settings.confirmRollback': '确认切换到 v{version}？',
      'settings.confirm': '确认',
      'settings.cancel': '取消',
      'settings.sourceBaseline': '初始基线',
      'settings.sourceCalibration': '基于本会话第 {turn} 轮',
      'settings.sourceCalibrationUnknown': '基于一次结果校准',
      'settings.aux': '辅助模型：{model}',
      'settings.opsTitle': '最近操作',
      'settings.opRollback': '从 v{from} 切换到 v{to}',
      'settings.refresh': '刷新',
      'settings.error': '读取模型理解档案失败',
      'settings.retry': '重试',
      'settings.savedAt': '保存于 {time}',
      'settings.initializedAt': '随插件初始化于 {time}',
      'settings.working': '处理中…',
      'settings.rollbackHint': '切换只改变后续增强使用的档案版本，历史版本都会保留。',
      'settings.evidence': '校准依据',
      'settings.expand': '展开正文',
      'settings.collapse': '收起正文',
    }
    const en = {
      'trigger.label': 'Enhance',
      'trigger.loading': 'Enhancing…',
      'trigger.aria': 'Enhance prompt',
      'trigger.title': 'Let the auxiliary model interpret the draft and rewrite it into a prompt the target agent understands more reliably',
      'trigger.loadingAria': 'Enhancing the prompt, please wait',
      'trigger.loadingTitle': 'The auxiliary model is reading the draft and writing the enhanced prompt',
      'block.empty': 'Type a prompt before enhancing',
      'block.busy': 'A message is being submitted or processed; try again shortly',
      'block.short': 'Plain-text drafts only',
      'block.command': 'v1 supports plain-text drafts only: the command panel is open',
      'block.attachments': 'v1 supports plain-text drafts only: the draft has attachments',
      'block.references': 'v1 supports plain-text drafts only: the draft has references (@/files)',
      'block.quote': 'v1 supports plain-text drafts only: the draft contains a block quote (>)',
      'block.slash': 'v1 supports plain-text drafts only: the draft starts with / (treated as a command in v1)',
      'block.tooLong': 'The draft exceeds {max} characters; shorten it before enhancing',
      'block.tooLongShort': 'Draft is too long',
      'error.title': 'Prompt enhancement failed',
      'error.retry': 'Retry',
      'error.close': 'Close',
      'error.network': 'Network request failed. Check your connection and try again.',
      'error.clientTimeout': 'Timed out waiting for the auxiliary model. Please retry.',
      'error.generic': 'Something went wrong. Please retry.',
      'error.timeout': 'The auxiliary model did not finish in time. Retry or choose a faster auxiliary model.',
      'error.aborted': 'The request was cancelled or interrupted.',
      'error.auxUnavailable': 'No usable auxiliary model is configured. Choose one on the “Prompt enhancement” task row in the plugin settings, or configure the shared auxiliary model in Settings → Models.',
      'error.unsupportedEffort': 'The selected model does not support the configured reasoning effort. Adjust the model or effort on the “Prompt enhancement” task row in the plugin settings.',
      'error.auxConflict': 'The auxiliary-model task declarations conflict. Check the plugin configuration.',
      'error.llmUnavailable': 'The LLM service is currently unavailable. Please retry later.',
      'error.emptyModel': 'The auxiliary model returned nothing usable. Retry or choose another auxiliary model.',
      'error.invalidOutput': 'The auxiliary model returned content in an unexpected format. Retry or choose another auxiliary model.',
      'error.outputTruncated': 'The auxiliary model output was cut off at its length limit. Shorten the draft, lower the reasoning effort, or choose a model with a larger output limit.',
      'error.outputTooLong': 'The output exceeds the length limit. Shorten the draft or choose another auxiliary model.',
      'error.incompleteOutput': 'The auxiliary model did not finish normally. Please retry.',
      'error.modelFailed': 'The auxiliary model call failed. Please retry later or choose another auxiliary model.',
      'error.draftTooLong': 'The draft exceeds the 12,000-character limit. Shorten it before enhancing.',
      'error.structuredDraft': 'The draft contains a structured reference or placeholder. v1 supports plain-text drafts only.',
      'error.notEnhancedTurn': 'This turn was not sent with an applied enhanced draft and completed normally, so it cannot be used for calibration.',
      'error.versionConflict': 'The profile was updated to a newer version. Regenerate the calibration draft from the current version.',
      'error.versionNotFound': 'The requested profile version was not found.',
      'error.versionActive': 'That version is already active.',
      'error.unchanged': 'The draft matches the active profile; nothing to save.',
      'error.emptyProposal': 'The profile draft is empty and was not saved.',
      'error.sessionRead': 'The session could not be found or read. Refresh the page and retry.',
      'error.forbidden': 'Only same-origin requests from this local session are accepted.',
      'preview.title': 'Prompt enhancement',
      'preview.loadingTitle': 'The auxiliary model is interpreting the draft and writing an enhanced prompt…',
      'preview.loadingHint': 'Uses the auxiliary model chosen on the “Prompt enhancement” task row. Cancel anytime; your draft is untouched.',
      'preview.cancel': 'Cancel',
      'preview.metaArchive': 'Profile v{version}',
      'preview.metaArchiveBaseline': 'Profile v{version} · initial baseline (working hypothesis)',
      'preview.metaGeneric': 'Generic principles (no matching profile)',
      'preview.metaTarget': 'Target model: {target}',
      'preview.metaAux': 'Auxiliary model: {model}',
      'preview.understanding': 'How the target agent reads this draft',
      'preview.original': 'Original',
      'preview.enhanced': 'Enhanced',
      'preview.enhancedBadge': 'Not yet applied',
      'preview.regenerate': 'Regenerate',
      'preview.applyHint': 'After applying, use “Restore original” to go back',
      'action.apply': 'Replace draft',
      'action.revert': 'Restore original',
      'applied.status': 'Enhanced draft applied',
      'calibration.usedEnhanced': 'This turn used the enhanced prompt (profile v{version})',
      'calibration.open': 'Calibrate profile with this turn',
      'calibration.openTitle': 'Decide whether the auxiliary model should compare this turn’s prompt and result to draft a change to the deepseek-v4.1-flash-1214 profile. Nothing runs or saves automatically.',
      'calibration.confirmTitle': 'Optimize the profile using this turn?',
      'calibration.confirmLead': 'The auxiliary model will compare the prompt actually sent this turn with its result and draft a change to the “{target}” profile. You will see the diff before anything is saved.',
      'calibration.scopeTarget': 'Profile: {target} · active v{version}; this calibration uses session turn {turn} and would create v{next}',
      'calibration.scopeTargetBaseline': 'Profile: {target} · active v{version} (initial baseline · working hypothesis); this calibration uses session turn {turn} and would create v{next}',
      'calibration.scopePrompt': 'Prompt actually sent in turn {turn} (enhanced draft, about {chars} chars) and the pre-enhancement original',
      'calibration.scopeResult': 'Assistant final reply (about {chars} chars)',
      'calibration.scopeTools': '{calls} tool calls in this turn ({errors} failed) and their activity summary',
      'calibration.scopeAuxLabel': 'Auxiliary model: {model}',
      'calibration.scopeAuxLoading': 'Resolving the auxiliary model for this comparison (nothing is sent yet)…',
      'calibration.scopeAuxEffort': ' · reasoning effort {effort}',
      'calibration.scopeAuxDefaultEffort': ' · default reasoning effort',
      'calibration.scopeAuxError': 'Could not resolve the auxiliary model: {reason} (nothing was sent)',
      'calibration.retryAux': 'Resolve again',
      'calibration.privacy': 'This content is sent to the selected auxiliary model provider and may incur charges. Nothing is written to the profile unless you click “Save as new version”.',
      'calibration.start': 'Start comparison',
      'calibration.cancel': 'Cancel',
      'calibration.running': 'The auxiliary model is comparing this turn’s prompt and result and drafting a profile change…',
      'calibration.runningHint': 'Usually takes 10–20 seconds. Cancelling affects neither the conversation nor the profile.',
      'calibration.draftTitle': 'Profile calibration draft',
      'calibration.draftMeta': 'Base v{base} → draft v{next} · session turn {turn}',
      'calibration.draftAux': 'Auxiliary model: {model}',
      'calibration.noChange': 'The auxiliary model found this turn’s evidence insufficient to change the profile; no new version was made.',
      'calibration.note': 'Change note',
      'calibration.evidence': 'Evidence',
      'calibration.diffTitle': 'Profile diff (current v{base} → draft v{next})',
      'calibration.fullDraft': 'View full draft',
      'calibration.save': 'Save as new version v{next}',
      'calibration.saving': 'Saving v{next}…',
      'calibration.discard': 'Discard',
      'calibration.done': 'This turn was used for calibration · profile v{version}',
      'calibration.doneCurrent': 'currently active',
      'calibration.doneNotCurrent': 'v{active} is active; switch versions on the plugin settings page',
      'calibration.errTitle': 'Calibration did not finish',
      'calibration.retryPreview': 'Compare again',
      'calibration.retrySave': 'Retry save',
      'calibration.conflictHint': 'The profile was updated elsewhere. Compare again to draft a change against the current version.',
      'calibration.noChangeClose': 'Close',
      'calibration.loadingModel': '(resolving auxiliary model…)',
      'diff.addedPrefix': 'Added',
      'diff.removedPrefix': 'Removed',
      'diff.gap': '⋯ {count} unchanged lines omitted',
      'settings.summary': 'Model understanding profile · versions and rollback',
      'settings.loading': 'Loading the model understanding profile…',
      'settings.title': 'Model understanding profile',
      'settings.target': 'Subject: {target}',
      'settings.current': 'Current v{version} · {kind}',
      'settings.kindBaseline': 'baseline',
      'settings.kindCalibration': 'calibration',
      'settings.currentBody': 'Currently active text',
      'settings.none': '(no text)',
      'settings.hint': 'Choose the auxiliary model and reasoning effort for enhancement on the native DSH “Prompt enhancement” task row below. The shared default lives in Settings → Models. v1 is an unverified initial working hypothesis bundled with the plugin; a new version is created only after a turn that used the enhanced draft completes normally and you trigger calibration at the end of the reply and save it. Switching versions only affects future enhancements; all versions are kept.',
      'settings.historyTitle': 'Version history ({count})',
      'settings.active': 'Active',
      'settings.rollback': 'Make active',
      'settings.confirmRollback': 'Switch to v{version}?',
      'settings.confirm': 'Confirm',
      'settings.cancel': 'Cancel',
      'settings.sourceBaseline': 'Initial baseline',
      'settings.sourceCalibration': 'From session turn {turn}',
      'settings.sourceCalibrationUnknown': 'From one result calibration',
      'settings.aux': 'Auxiliary model: {model}',
      'settings.opsTitle': 'Recent operations',
      'settings.opRollback': 'Switched from v{from} to v{to}',
      'settings.refresh': 'Refresh',
      'settings.error': 'Failed to load the model understanding profile',
      'settings.retry': 'Retry',
      'settings.savedAt': 'Saved at {time}',
      'settings.initializedAt': 'Initialized with the plugin at {time}',
      'settings.working': 'Working…',
      'settings.rollbackHint': 'Switching only changes which version future enhancements use; all versions are kept.',
      'settings.evidence': 'Calibration evidence',
      'settings.expand': 'Show text',
      'settings.collapse': 'Hide text',
    }

    // ───────────────────────────── helpers ─────────────────────────────
    function tr(t, key, vars) {
      let text = ''
      try { text = String(t(key)) } catch { text = key }
      if (!vars) return text
      return text.replace(/\{(\w+)\}/g, (match, name) => Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match)
    }

    const ERROR_KEYS = {
      NETWORK: 'error.network',
      CLIENT_TIMEOUT: 'error.clientTimeout',
      TIMEOUT: 'error.timeout',
      ABORTED: 'error.aborted',
      CANCELLED: 'error.aborted',
      AUXILIARY_MODEL_UNAVAILABLE: 'error.auxUnavailable',
      UNSUPPORTED_REASONING_EFFORT: 'error.unsupportedEffort',
      AUXILIARY_TASK_CONFLICT: 'error.auxConflict',
      LLM_UNAVAILABLE: 'error.llmUnavailable',
      EMPTY_MODEL_OUTPUT: 'error.emptyModel',
      INVALID_MODEL_OUTPUT: 'error.invalidOutput',
      VALIDATION_FAILED: 'error.invalidOutput',
      OUTPUT_TRUNCATED: 'error.outputTruncated',
      OUTPUT_TOO_LONG: 'error.outputTooLong',
      INCOMPLETE_MODEL_OUTPUT: 'error.incompleteOutput',
      MODEL_ERROR: 'error.modelFailed',
      DRAFT_TOO_LONG: 'error.draftTooLong',
      STRUCTURED_DRAFT: 'error.structuredDraft',
      NOT_ENHANCED_TURN: 'error.notEnhancedTurn',
      VERSION_CONFLICT: 'error.versionConflict',
      VERSION_NOT_FOUND: 'error.versionNotFound',
      VERSION_ALREADY_ACTIVE: 'error.versionActive',
      UNCHANGED: 'error.unchanged',
      EMPTY_PROPOSAL: 'error.emptyProposal',
      SESSION_READ_FAILED: 'error.sessionRead',
      SESSION_QUERY_UNAVAILABLE: 'error.sessionRead',
      FORBIDDEN: 'error.forbidden',
      BAD_REQUEST: 'error.generic',
      BAD_CONTENT_TYPE: 'error.generic',
      BAD_RESPONSE: 'error.generic',
      HTTP_ERROR: 'error.generic',
      METHOD_NOT_ALLOWED: 'error.generic',
      NOT_FOUND: 'error.generic',
      BODY_TOO_LARGE: 'error.generic',
      BAD_RECORD: 'error.generic',
      TEXT_TOO_LONG: 'error.generic',
      INTERNAL: 'error.generic',
    }
    /** Localize by stable error code; never show Chinese server text in another locale. */
    function errorText(error, t) {
      const code = error && typeof error.code === 'string' ? error.code : ''
      if (Object.prototype.hasOwnProperty.call(ERROR_KEYS, code)) return t(ERROR_KEYS[code])
      // Unknown provider/model codes (e.g. rate limits) are localized generically; keep the code as a diagnostic.
      if (code && /^[A-Z][A-Z0-9_]{1,40}$/.test(code) && !code.startsWith('HTTP_')) {
        return t('error.modelFailed') + ' (' + code + ')'
      }
      return t('error.generic')
    }

    function detectAppBase() {
      try {
        if (typeof document === 'undefined') return ''
        const scripts = document.querySelectorAll('script[src]')
        for (const script of scripts) {
          try {
            const pathname = new URL(script.src, document.baseURI || location.href).pathname
            const match = /^(.*?)\/plugins\//.exec(pathname)
            if (match) return match[1].replace(/\/+$/, '')
          } catch { /* keep probing */ }
        }
        const pathname = new URL(document.baseURI || location.href).pathname
        if (pathname.endsWith('/')) return pathname.replace(/\/+$/, '')
      } catch { /* default root */ }
      return ''
    }
    const APP_BASE = detectAppBase()
    const API_BASE = APP_BASE + '/dsh-prompt-enhance-api'

    class ApiError extends Error {
      constructor(message, code, status) {
        super(message || '')
        this.name = 'ApiError'
        this.code = code || 'HTTP_ERROR'
        this.status = status || 0
      }
    }

    async function apiRequest(path, options) {
      const opts = options || {}
      let response
      try {
        const headers = {}
        let body
        if (opts.body !== undefined) {
          headers['Content-Type'] = 'application/json'
          body = JSON.stringify(opts.body)
        }
        response = await fetch(API_BASE + path, {
          method: opts.method || 'GET', headers, body, signal: opts.signal, credentials: 'same-origin', cache: 'no-store',
        })
      } catch (error) {
        if (error && error.name === 'AbortError') throw error
        throw new ApiError('', 'NETWORK', 0)
      }
      let text = ''
      try { text = await response.text() } catch (error) {
        if (error && error.name === 'AbortError') throw error
        throw new ApiError('', 'NETWORK', 0)
      }
      let data = null
      try { data = text ? JSON.parse(text) : null } catch { data = null }
      if (!response.ok) {
        const message = data && typeof data === 'object' && (data.error || data.message) ? String(data.error || data.message) : ''
        throw new ApiError(message, data && data.code ? String(data.code) : 'HTTP_' + response.status, response.status)
      }
      if (!data || data.ok === false) {
        const message = data && typeof data === 'object' && (data.error || data.message) ? String(data.error || data.message) : ''
        throw new ApiError(message, data && data.code ? String(data.code) : 'BAD_RESPONSE', response.status)
      }
      return data
    }

    function SparkleIcon(props) {
      const size = (props && props.size) || 14
      return h('svg', {
        className: 'dshpe-spark', width: size, height: size, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': 'true', focusable: 'false',
      },
      h('path', { d: 'M7.1 1.1l1.5 4.15L12.75 6.8 8.6 8.35 7.1 12.5 5.6 8.35 1.45 6.8 5.6 5.25 7.1 1.1z' }),
      h('path', { d: 'M12.35 9.55l.72 1.85 1.85.72-1.85.72-.72 1.85-.72-1.85-1.85-.72 1.85-.72.72-1.85z', opacity: 0.82 }))
    }

    function Spinner() {
      return h('span', { className: 'dshpe-spinner', 'aria-hidden': 'true' })
    }

    // ───────────────────────────── draft classification ─────────────────────────────
    function classifyDraft(input) {
      const draft = typeof input.draft === 'string' ? input.draft : ''
      if (input.phase && input.phase !== 'plain') return 'busy'
      if (input.claim) return 'command'
      if (input.attachmentIds && input.attachmentIds.length > 0) return 'attachments'
      if (input.occurrences && input.occurrences.length > 0) return 'references'
      if (draft.trim() === '') return 'empty'
      if (/(^|\n)[ \t]*>[ \t]?/m.test(draft)) return 'quote'
      if (/^[ \t]*\/\S/.test(draft)) return 'slash'
      if (draft.length > MAX_DRAFT_CHARS) return 'tooLong'
      return 'plain'
    }

    function blockText(kind, t) {
      if (kind === 'tooLong') return tr(t, 'block.tooLong', { max: MAX_DRAFT_CHARS })
      if (kind === 'plain') return ''
      return t('block.' + kind)
    }

    // ───────────────────────────── plugin state stores (per session) ─────────────────────────────
    const stores = new Map()
    function getStore(sessionId) {
      let store = stores.get(sessionId)
      if (!store) { store = createEnhanceStore(sessionId); stores.set(sessionId, store) }
      return store
    }
    function createEnhanceStore(sessionId) {
      const listeners = new Set()
      let seq = 0
      let controller = null
      let watchdog = null
      let timedOut = false
      let state = { status: 'idle', pending: null, result: null, error: null, applied: null }
      const emit = () => { for (const fn of [...listeners]) { try { fn() } catch { /* subscriber failure must not break others */ } } }
      const setState = (patch) => { state = { ...state, ...patch }; emit() }
      const clearWatchdog = () => { if (watchdog !== null) { clearTimeout(watchdog); watchdog = null } }
      const abortActive = () => { clearWatchdog(); if (controller) { const current = controller; controller = null; try { current.abort() } catch { /* ignore */ } } }

      const store = {
        sessionId,
        getState: () => state,
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
        isCurrent(requestId) { return state.status === 'loading' && Boolean(state.pending) && state.pending.requestId === requestId },
        startRequest(draft, rev) {
          abortActive()
          seq += 1
          const requestId = seq
          timedOut = false
          const current = new AbortController()
          controller = current
          watchdog = setTimeout(() => {
            if (!store.isCurrent(requestId)) return
            timedOut = true
            try { current.abort() } catch { /* ignore */ }
          }, REQUEST_WATCHDOG_MS)
          setState({ status: 'loading', pending: { requestId, draft, rev }, result: null, error: null, applied: null })
          return { requestId, signal: current.signal }
        },
        didTimeOut() { return timedOut },
        succeed(requestId, result) {
          if (!store.isCurrent(requestId)) return false
          clearWatchdog(); controller = null
          setState({ status: 'preview', result, error: null })
          return true
        },
        fail(requestId, error) {
          if (!store.isCurrent(requestId)) return false
          clearWatchdog(); controller = null
          setState({ status: 'error', error })
          return true
        },
        cancel() {
          if (state.status !== 'loading') return
          abortActive(); seq += 1
          setState({ status: 'idle', pending: null, result: null, error: null })
        },
        dismiss() {
          if (state.status === 'loading') return
          setState({ status: 'idle', pending: null, result: null, error: null })
        },
        apply() {
          if (state.status !== 'preview' || !state.result) return null
          const result = state.result
          const applied = {
            original: result.original, enhanced: result.enhanced, rev: null,
            archiveVersion: result.meta && Number.isInteger(result.meta.archiveVersion) ? result.meta.archiveVersion : null,
            archiveApplied: Boolean(result.meta && result.meta.archiveApplied === true),
          }
          setState({ status: 'idle', pending: null, result: null, error: null, applied })
          return applied
        },
        lockAppliedRev(draft, rev) {
          if (state.applied && state.applied.rev === null && draft === state.applied.enhanced) {
            setState({ applied: { ...state.applied, rev } })
          }
        },
        revert() {
          if (!state.applied) return null
          const original = state.applied.original
          setState({ applied: null })
          return original
        },
        dispose() { abortActive(); listeners.clear() },
      }
      return store
    }

    async function runEnhance(store, draft, rev) {
      const { requestId, signal } = store.startRequest(draft, rev)
      try {
        const data = await apiRequest('/enhance', { method: 'POST', body: { sessionId: store.sessionId, draft }, signal })
        if (!store.isCurrent(requestId)) return
        if (typeof data.understanding !== 'string' || typeof data.enhanced !== 'string' || !data.enhanced.trim()) {
          store.fail(requestId, { code: 'INVALID_MODEL_OUTPUT', message: '' })
          return
        }
        store.succeed(requestId, {
          understanding: data.understanding, enhanced: data.enhanced, meta: data.meta || {}, original: draft, rev,
        })
      } catch (error) {
        if (!store.isCurrent(requestId)) return
        if (error && error.name === 'AbortError') {
          if (store.didTimeOut()) store.fail(requestId, { code: 'CLIENT_TIMEOUT', message: '' })
          else store.cancel()
          return
        }
        store.fail(requestId, { code: error && error.code ? error.code : 'ERROR', message: error && error.message ? error.message : '' })
      }
    }

    async function sendAppliedRecord(store, applied) {
      const payload = {
        sessionId: store.sessionId, original: applied.original, enhanced: applied.enhanced,
        archiveVersion: applied.archiveVersion, archiveApplied: applied.archiveApplied,
      }
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try { await apiRequest('/records', { method: 'POST', body: payload }); return } catch (error) {
          if (attempt === 1) return
          await new Promise(resolve => setTimeout(resolve, 900))
        }
      }
    }

    function useEnhanceStore(sessionId) {
      const store = getStore(sessionId)
      const [, force] = React.useReducer(n => n + 1, 0)
      React.useEffect(() => store.subscribe(force), [store])
      return { store, state: store.getState() }
    }

    // ───────────────────────────── status hub (per session, shared by all turn-tail entries) ─────────────────────────────
    const hubs = new Map()
    function getHub(sessionId) {
      let hub = hubs.get(sessionId)
      if (!hub) { hub = createStatusHub(sessionId); hubs.set(sessionId, hub) }
      return hub
    }
    function createStatusHub(sessionId) {
      const listeners = new Set()
      let snapshot = { loaded: false, loading: false, error: null, archiveActiveVersion: null, archiveActiveKind: null, turns: {} }
      let inflight = null
      const emit = () => { for (const fn of [...listeners]) { try { fn() } catch { /* ignore */ } } }
      const set = (next) => { snapshot = next; emit() }
      const hub = {
        getSnapshot: () => snapshot,
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
        refresh() {
          if (inflight) return inflight
          snapshot = { ...snapshot, loading: true }
          emit()
          inflight = apiRequest('/turns-status?sessionId=' + encodeURIComponent(sessionId)).then(data => {
            const map = {}
            for (const item of data.turns || []) map[item.turn] = item
            set({
              loaded: true, loading: false, error: null, archiveActiveVersion: data.archiveActiveVersion ?? null,
              archiveActiveKind: data.archiveActiveKind ?? null, turns: map,
            })
          }).catch(error => {
            if (error && error.name === 'AbortError') return
            set({ ...snapshot, loaded: true, loading: false, error: error || { code: 'ERROR' } })
          }).finally(() => { inflight = null })
          return inflight
        },
        updateTurn(turn, patch) {
          const prev = snapshot.turns[turn] || {}
          set({ ...snapshot, turns: { ...snapshot.turns, [turn]: { ...prev, ...patch } } })
        },
        dispose() { listeners.clear() },
      }
      return hub
    }
    function useStatusHub(sessionId) {
      const hub = getHub(sessionId)
      const [, force] = React.useReducer(n => n + 1, 0)
      React.useEffect(() => hub.subscribe(force), [hub])
      return { hub, snapshot: hub.getSnapshot() }
    }

    // ───────────────────────────── composer trigger ─────────────────────────────
    function Trigger(props) {
      const { useInput, sessionId, t } = props
      const draft = useInput(s => s.draft)
      const phase = useInput(s => s.phase)
      const claim = useInput(s => s.claim)
      const attachmentIds = useInput(s => s.attachmentIds)
      const occurrences = useInput(s => s.occurrences)
      const draftRev = useInput(s => s.draftRev)
      const { store, state } = useEnhanceStore(sessionId)
      const loading = state.status === 'loading'
      const kind = loading ? 'plain' : classifyDraft({ draft, phase, claim, attachmentIds, occurrences })
      const blockedReason = kind === 'plain' ? '' : blockText(kind, t)
      const disabled = loading || kind !== 'plain'
      const title = loading ? t('trigger.loadingTitle') : (kind === 'plain' ? t('trigger.title') : blockedReason)
      const ariaLabel = loading ? t('trigger.loadingAria') : (kind === 'plain' ? t('trigger.aria') : t('trigger.aria') + ': ' + blockedReason)
      let shortReason = ''
      if (!loading && kind !== 'plain') {
        if (kind === 'tooLong') shortReason = t('block.tooLongShort')
        else if (kind !== 'empty' && kind !== 'busy') shortReason = t('block.short')
      }
      return h('span', { className: 'dshpe-trigger-wrap' },
        h('button', {
          type: 'button', className: 'dshpe-trigger', disabled,
          title, 'aria-label': ariaLabel, 'aria-busy': loading ? 'true' : undefined,
          onClick: () => { if (!disabled) void runEnhance(store, draft, draftRev) },
        }, h(SparkleIcon, { size: 14 }), h('span', null, loading ? t('trigger.loading') : t('trigger.label'))),
        shortReason ? h('span', { className: 'dshpe-block-hint', title: blockedReason }, shortReason) : null)
    }

    // ───────────────────────────── preview card above the composer ─────────────────────────────
    function AppliedStrip(props) {
      const { applied, onRevert, t } = props
      return h('div', { className: 'dshpe-dock-wrap' },
        h('div', { className: 'dshpe-applied', role: 'status', 'aria-live': 'polite' },
          h('span', { className: 'dshpe-applied-dot', 'aria-hidden': 'true' }),
          h('span', null, t('applied.status')),
          h('button', { type: 'button', className: 'dshpe-linkbtn', onClick: onRevert }, t('action.revert'))))
    }

    function PreviewDock(props) {
      const { useInput, inputActions, sessionId, t } = props
      const draft = useInput(s => s.draft)
      const draftRev = useInput(s => s.draftRev)
      const phase = useInput(s => s.phase)
      const claim = useInput(s => s.claim)
      const attachmentIds = useInput(s => s.attachmentIds)
      const occurrences = useInput(s => s.occurrences)
      const { store, state } = useEnhanceStore(sessionId)

      const stale = state.status === 'preview' && state.result && (draft !== state.result.original || draftRev !== state.result.rev)
      React.useEffect(() => { if (stale) store.dismiss() }, [stale, store])
      const applied = state.applied
      React.useEffect(() => {
        if (applied && applied.rev === null && draft === applied.enhanced) store.lockAppliedRev(draft, draftRev)
      }, [applied, draft, draftRev, store])

      const applyResult = () => {
        if (state.status !== 'preview' || !state.result) return
        if (draft !== state.result.original || draftRev !== state.result.rev) return
        const enhanced = state.result.enhanced
        inputActions.setDraft(enhanced)
        const appliedNow = store.apply()
        if (appliedNow) void sendAppliedRecord(store, appliedNow)
      }
      const revert = () => {
        const original = store.revert()
        if (typeof original === 'string') inputActions.setDraft(original)
      }

      if (state.status === 'loading') {
        return h('div', { className: 'dshpe-dock-wrap' },
          h('section', { className: 'dshpe-card', 'aria-label': t('preview.title'), 'aria-busy': 'true' },
            h('div', { className: 'dshpe-loading' },
              h(Spinner),
              h('div', { className: 'dshpe-loading-text' },
                h('div', null, t('preview.loadingTitle')),
                h('span', { className: 'dshpe-loading-sub' }, t('preview.loadingHint'))),
              h('button', { type: 'button', className: 'dshpe-btn', onClick: () => store.cancel() }, t('preview.cancel')))))
      }

      if (state.status === 'error') {
        const kindNow = classifyDraft({ draft, phase, claim, attachmentIds, occurrences })
        const retryable = kindNow === 'plain'
        return h('div', { className: 'dshpe-dock-wrap' },
          h('section', { className: 'dshpe-card', role: 'alert', 'aria-label': t('preview.title') },
            h('div', { className: 'dshpe-head' }, h('div', { className: 'dshpe-title' }, h(SparkleIcon, { size: 14 }), t('error.title'))),
            h('div', { className: 'dshpe-error-text' }, errorText(state.error, t)),
            h('div', { className: 'dshpe-foot' },
              retryable ? h('button', { type: 'button', className: 'dshpe-primary', onClick: () => { void runEnhance(store, draft, draftRev) } }, t('error.retry')) : null,
              h('button', { type: 'button', className: 'dshpe-btn', onClick: () => store.dismiss() }, t('error.close')))))
      }

      if (state.status === 'preview' && state.result && !stale) {
        const result = state.result
        const meta = result.meta || {}
        const aux = meta.auxModel || {}
        const auxLabel = [aux.provider, aux.model].filter(Boolean).join('/') + (aux.reasoningEffort ? ' · ' + aux.reasoningEffort : '')
        const metaChips = []
        metaChips.push(h('span', { key: 'archive', className: 'dshpe-chipmeta' },
          meta.archiveApplied
            ? tr(t, meta.archiveKind === 'baseline' ? 'preview.metaArchiveBaseline' : 'preview.metaArchive', { version: meta.archiveVersion ?? '?' })
            : t('preview.metaGeneric')))
        if (meta.targetModel) metaChips.push(h('span', { key: 'target', className: 'dshpe-chipmeta' }, tr(t, 'preview.metaTarget', { target: meta.targetModel })))
        if (auxLabel) metaChips.push(h('span', { key: 'aux', className: 'dshpe-chipmeta', title: auxLabel }, tr(t, 'preview.metaAux', { model: auxLabel })))
        return h('div', { className: 'dshpe-dock-wrap' },
          h('section', { className: 'dshpe-card', 'aria-label': t('preview.title') },
            h('div', { className: 'dshpe-head' },
              h('div', { className: 'dshpe-title' }, h(SparkleIcon, { size: 14 }), t('preview.title')),
              h('div', { className: 'dshpe-meta' }, metaChips)),
            h('div', { className: 'dshpe-body', tabIndex: 0 },
              h('div', { className: 'dshpe-section' },
                h('div', { className: 'dshpe-label' }, t('preview.understanding')),
                h('div', { className: 'dshpe-understanding' }, result.understanding)),
              h('div', { className: 'dshpe-cols' },
                h('div', { className: 'dshpe-col' },
                  h('div', { className: 'dshpe-label' }, t('preview.original')),
                  h('pre', { className: 'dshpe-text' }, result.original)),
                h('div', { className: 'dshpe-col dshpe-col-enhanced' },
                  h('div', { className: 'dshpe-label' }, t('preview.enhanced'), h('span', { className: 'dshpe-badge' }, t('preview.enhancedBadge'))),
                  h('pre', { className: 'dshpe-text' }, result.enhanced)))),
            h('div', { className: 'dshpe-foot' },
              h('button', { type: 'button', className: 'dshpe-primary', onClick: applyResult }, t('action.apply')),
              h('button', { type: 'button', className: 'dshpe-btn', onClick: () => { void runEnhance(store, result.original, result.rev) } }, t('preview.regenerate')),
              h('button', { type: 'button', className: 'dshpe-linkbtn', onClick: () => store.dismiss() }, t('preview.cancel')),
              h('span', { className: 'dshpe-foot-hint' }, t('preview.applyHint')))))
      }

      if (applied && applied.rev !== null && draft === applied.enhanced && draftRev === applied.rev) {
        return h(AppliedStrip, { applied, onRevert: revert, t })
      }
      return null
    }

    // ───────────────────────────── result-after calibration entry (turn tail) ─────────────────────────────
    function splitLines(text) {
      const value = String(text == null ? '' : text).replace(/\r\n?/g, '\n')
      if (value === '') return ['']
      return value.replace(/\n+$/, '').split('\n')
    }

    function diffLines(oldText, newText) {
      const a = splitLines(oldText)
      const b = splitLines(newText)
      const n = a.length
      const m = b.length
      if (n * m > 250_000) {
        return [...a.map(text => ({ type: 'del', text })), ...b.map(text => ({ type: 'add', text }))]
      }
      const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1))
      for (let i = n - 1; i >= 0; i -= 1) {
        for (let j = m - 1; j >= 0; j -= 1) {
          dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
        }
      }
      const out = []
      let i = 0
      let j = 0
      while (i < n && j < m) {
        if (a[i] === b[j]) { out.push({ type: 'same', text: a[i] }); i += 1; j += 1 } else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ type: 'del', text: a[i] }); i += 1 } else { out.push({ type: 'add', text: b[j] }); j += 1 }
      }
      while (i < n) { out.push({ type: 'del', text: a[i] }); i += 1 }
      while (j < m) { out.push({ type: 'add', text: b[j] }); j += 1 }
      return out
    }

    function compactDiff(lines) {
      const out = []
      let i = 0
      while (i < lines.length) {
        if (lines[i].type !== 'same') { out.push(lines[i]); i += 1; continue }
        let j = i
        while (j < lines.length && lines[j].type === 'same') j += 1
        const run = j - i
        if (run <= 6) {
          for (let k = i; k < j; k += 1) out.push(lines[k])
        } else {
          out.push(lines[i], lines[i + 1], { type: 'gap', count: run - 4 }, lines[j - 2], lines[j - 1])
        }
        i = j
      }
      return out
    }

    function formatTime(value) {
      try { return new Date(value).toLocaleString() } catch { return String(value || '') }
    }

    function DiffView(props) {
      const { currentText, proposedText, baseVersion, nextVersion, t } = props
      const lines = React.useMemo(() => compactDiff(diffLines(currentText, proposedText)), [currentText, proposedText])
      if (lines.every(line => line.type === 'same')) {
        return h('div', { className: 'dshpe-note' }, t('calibration.noChange'))
      }
      return h('div', { className: 'dshpe-section' },
        h('div', { className: 'dshpe-label' }, tr(t, 'calibration.diffTitle', { base: baseVersion, next: nextVersion })),
        h('div', { className: 'dshpe-diff', tabIndex: 0, role: 'group', 'aria-label': tr(t, 'calibration.diffTitle', { base: baseVersion, next: nextVersion }) },
          lines.map((line, index) => {
            if (line.type === 'gap') {
              return h('div', { key: 'gap-' + index, className: 'dshpe-diff-line is-gap' }, tr(t, 'diff.gap', { count: line.count }))
            }
            const sign = line.type === 'add' ? '+' : line.type === 'del' ? '−' : ' '
            const cls = line.type === 'add' ? 'is-add' : line.type === 'del' ? 'is-del' : 'is-same'
            const sr = line.type === 'add' ? t('diff.addedPrefix') + '：' : line.type === 'del' ? t('diff.removedPrefix') + '：' : ''
            return h('div', { key: line.type + '-' + index, className: 'dshpe-diff-line ' + cls },
              h('span', { className: 'dshpe-diff-sign', 'aria-hidden': 'true' }, sign),
              h('span', { className: 'dshpe-diff-text' }, sr + line.text))
          })))
    }

    function CalibrationTail(props) {
      const { turn, sessionId, t } = props
      const turnNo = turn && typeof turn.turn === 'number' ? turn.turn : -1
      const closed = Boolean(turn && turn.status === 'closed')
      const { hub, snapshot } = useStatusHub(sessionId)
      const [phase, setPhase] = React.useState('idle')
      const [proposal, setProposal] = React.useState(null)
      const [error, setError] = React.useState(null)
      const [errorStage, setErrorStage] = React.useState(null)
      const [auxPreview, setAuxPreview] = React.useState({ status: 'idle', data: null, error: null })
      const abortRef = React.useRef(null)
      const auxAbortRef = React.useRef(null)
      const askedRef = React.useRef('')

      React.useEffect(() => {
        if (!closed || turnNo < 1) return
        const current = hub.getSnapshot()
        if (!current.loaded) {
          if (!current.loading) void hub.refresh()
          return
        }
        const key = sessionId + ':' + turnNo
        if (askedRef.current !== key) {
          askedRef.current = key
          if (!current.loading && !Object.prototype.hasOwnProperty.call(current.turns, turnNo)) void hub.refresh()
        }
      }, [hub, closed, turnNo, sessionId, snapshot.loaded])

      React.useEffect(() => () => {
        if (abortRef.current) {
          const current = abortRef.current
          abortRef.current = null
          try { current.abort() } catch { /* ignore */ }
        }
        if (auxAbortRef.current) {
          const current = auxAbortRef.current
          auxAbortRef.current = null
          try { current.abort() } catch { /* ignore */ }
        }
      }, [])

      const abortActive = () => {
        if (abortRef.current) { const current = abortRef.current; abortRef.current = null; try { current.abort() } catch { /* ignore */ } }
      }
      const abortAux = () => {
        if (auxAbortRef.current) { const current = auxAbortRef.current; auxAbortRef.current = null; try { current.abort() } catch { /* ignore */ } }
      }
      const requestAuxPreview = () => {
        abortAux()
        const ac = new AbortController()
        auxAbortRef.current = ac
        setAuxPreview({ status: 'loading', data: null, error: null })
        apiRequest('/aux-preview?sessionId=' + encodeURIComponent(sessionId), { signal: ac.signal }).then(data => {
          if (auxAbortRef.current !== ac) return
          auxAbortRef.current = null
          const aux = data.auxModel
          if (!aux || !aux.provider || !aux.model) {
            setAuxPreview({ status: 'error', data: null, error: { code: 'AUXILIARY_MODEL_UNAVAILABLE' } })
            return
          }
          setAuxPreview({ status: 'ready', data: aux, error: null })
        }).catch(err => {
          if (auxAbortRef.current !== ac) return
          auxAbortRef.current = null
          if (err && err.name === 'AbortError') return
          setAuxPreview({ status: 'error', data: null, error: err || { code: 'ERROR' } })
        })
      }
      const startPreview = async () => {
        abortActive()
        const ac = new AbortController()
        abortRef.current = ac
        setError(null); setErrorStage(null); setProposal(null); setPhase('loading')
        try {
          const data = await apiRequest('/calibrate/preview', { method: 'POST', body: { sessionId, turn: turnNo }, signal: ac.signal })
          if (abortRef.current !== ac) return
          abortRef.current = null
          setProposal(data); setPhase('result')
        } catch (err) {
          if (abortRef.current !== ac) return
          abortRef.current = null
          if (err && err.name === 'AbortError') { setPhase('idle'); return }
          setError(err); setErrorStage('preview'); setPhase('error')
        }
      }
      const saveDraft = async () => {
        if (!proposal) return
        abortActive()
        const ac = new AbortController()
        abortRef.current = ac
        setError(null); setErrorStage(null); setPhase('saving')
        try {
          const data = await apiRequest('/calibrate/apply', {
            method: 'POST',
            body: {
              sessionId, turn: turnNo, baseVersion: proposal.baseVersion, proposedText: proposal.proposedText,
              note: proposal.note || '', evidence: proposal.evidence || '', auxModel: (proposal.meta && proposal.meta.auxModel) || null,
            },
            signal: ac.signal,
          })
          if (abortRef.current !== ac) return
          abortRef.current = null
          hub.updateTurn(turnNo, {
            calibratedVersion: data.activeVersion, calibratedIsCurrent: true, archiveActiveVersion: data.activeVersion,
          })
          setProposal(null); setError(null); setPhase('idle')
          void hub.refresh()
        } catch (err) {
          if (abortRef.current !== ac) return
          abortRef.current = null
          if (err && err.name === 'AbortError') { setPhase('result'); return }
          setError(err); setErrorStage('save'); setPhase('error')
        }
      }
      const cancelPreview = () => { abortActive(); abortAux(); setError(null); setErrorStage(null); setProposal(null); setPhase('idle') }
      const discard = () => { abortActive(); abortAux(); setError(null); setErrorStage(null); setProposal(null); setPhase('idle') }

      const status = turnNo >= 1 && snapshot.turns ? snapshot.turns[turnNo] : null
      if (!status) return null

      const variant = status.archiveVersion != null ? status.archiveVersion : '?'
      const activeVersion = snapshot.archiveActiveVersion != null ? snapshot.archiveActiveVersion : (status.archiveVersion ?? '?')

      if (phase === 'idle') {
        if (status.calibratedVersion != null) {
          return h('div', { className: 'dshpe-tail', role: 'status', 'aria-live': 'polite' },
            h('span', { className: 'dshpe-tail-done' },
              h('span', { className: 'dshpe-done-tag' }, h(SparkleIcon, { size: 12 }), tr(t, 'calibration.done', { version: status.calibratedVersion })),
              status.calibratedIsCurrent
                ? h('span', null, t('calibration.doneCurrent'))
                : h('span', null, tr(t, 'calibration.doneNotCurrent', { active: activeVersion }))))
        }
        return h('div', { className: 'dshpe-tail' },
          h('span', { className: 'dshpe-tail-note' }, tr(t, 'calibration.usedEnhanced', { version: variant })),
          h('button', {
            type: 'button', className: 'dshpe-chip', title: t('calibration.openTitle'),
            onClick: () => { setPhase('confirm'); requestAuxPreview() },
          }, h(SparkleIcon, { size: 12 }), t('calibration.open')))
      }

      if (phase === 'confirm') {
        const aux = auxPreview.data
        const auxModel = aux
          ? aux.provider + '/' + aux.model + (aux.reasoningEffort
              ? tr(t, 'calibration.scopeAuxEffort', { effort: aux.reasoningEffort })
              : t('calibration.scopeAuxDefaultEffort'))
          : ''
        const auxReady = auxPreview.status === 'ready' && Boolean(aux)
        let auxItem
        if (auxReady) {
          auxItem = h('li', null, tr(t, 'calibration.scopeAuxLabel', { model: auxModel }))
        } else if (auxPreview.status === 'error') {
          auxItem = h('li', { className: 'dshpe-li-error' },
            tr(t, 'calibration.scopeAuxError', { reason: errorText(auxPreview.error, t) }), ' ',
            h('button', { type: 'button', className: 'dshpe-linkbtn', onClick: requestAuxPreview }, t('calibration.retryAux')))
        } else {
          auxItem = h('li', { className: 'dshpe-li-loading' }, t('calibration.scopeAuxLoading'))
        }
        return h('section', { className: 'dshpe-cal', 'aria-label': t('calibration.confirmTitle') },
          h('div', { className: 'dshpe-cal-title' }, h(SparkleIcon, { size: 14 }), t('calibration.confirmTitle')),
          h('p', { className: 'dshpe-cal-lead' }, tr(t, 'calibration.confirmLead', { target: TARGET_LABEL })),
          h('ul', { className: 'dshpe-list' },
            h('li', null, tr(t, snapshot.archiveActiveKind === 'baseline' ? 'calibration.scopeTargetBaseline' : 'calibration.scopeTarget', {
              target: TARGET_LABEL, version: activeVersion, turn: turnNo, next: (Number(activeVersion) || 0) + 1,
            })),
            h('li', null, tr(t, 'calibration.scopePrompt', { turn: turnNo, chars: status.promptChars ?? 0 })),
            h('li', null, tr(t, 'calibration.scopeResult', { chars: status.resultChars ?? 0 })),
            h('li', null, tr(t, 'calibration.scopeTools', { calls: status.toolCalls ?? 0, errors: status.toolErrors ?? 0 })),
            auxItem),
          h('div', { className: 'dshpe-warn' }, t('calibration.privacy')),
          h('div', { className: 'dshpe-foot' },
            h('button', {
              type: 'button', className: 'dshpe-primary', disabled: !auxReady,
              onClick: () => { if (auxReady) void startPreview() },
            }, t('calibration.start')),
            h('button', { type: 'button', className: 'dshpe-btn', onClick: cancelPreview }, t('calibration.cancel'))))
      }

      if (phase === 'loading') {
        return h('section', { className: 'dshpe-cal', 'aria-label': t('calibration.running'), 'aria-busy': 'true' },
          h('div', { className: 'dshpe-loading' },
            h(Spinner),
            h('div', { className: 'dshpe-loading-text' },
              h('div', null, t('calibration.running')),
              h('span', { className: 'dshpe-loading-sub' }, tr(t, 'calibration.draftMeta', { base: activeVersion, next: (Number(activeVersion) || 0) + 1, turn: turnNo }) + ' · ' + t('calibration.runningHint'))),
            h('button', { type: 'button', className: 'dshpe-btn', onClick: cancelPreview }, t('calibration.cancel'))))
      }

      if ((phase === 'result' || phase === 'saving') && proposal) {
        const next = proposal.baseVersion + 1
        const saving = phase === 'saving'
        const meta = proposal.meta || {}
        const aux = meta.auxModel || {}
        const auxLabel = [aux.provider, aux.model].filter(Boolean).join('/') + (aux.reasoningEffort ? ' · ' + aux.reasoningEffort : '')
        const chips = [h('span', { key: 'meta', className: 'dshpe-chipmeta' }, tr(t, 'calibration.draftMeta', { base: proposal.baseVersion, next, turn: turnNo }))]
        if (auxLabel) chips.push(h('span', { key: 'aux', className: 'dshpe-chipmeta' }, tr(t, 'calibration.draftAux', { model: auxLabel })))
        if (!proposal.changed) {
          return h('section', { className: 'dshpe-cal', 'aria-label': t('calibration.draftTitle') },
            h('div', { className: 'dshpe-head' },
              h('div', { className: 'dshpe-cal-title' }, h(SparkleIcon, { size: 14 }), t('calibration.draftTitle')),
              h('div', { className: 'dshpe-meta' }, chips)),
            h('div', { className: 'dshpe-warn' }, t('calibration.noChange')),
            h('div', { className: 'dshpe-section' }, h('div', { className: 'dshpe-label' }, t('calibration.note')), h('pre', { className: 'dshpe-explain', tabIndex: 0 }, proposal.note || '')),
            h('div', { className: 'dshpe-section' }, h('div', { className: 'dshpe-label' }, t('calibration.evidence')), h('pre', { className: 'dshpe-explain', tabIndex: 0 }, proposal.evidence || '')),
            h('div', { className: 'dshpe-foot' },
              h('button', { type: 'button', className: 'dshpe-primary', onClick: discard }, t('calibration.noChangeClose'))))
        }
        return h('section', { className: 'dshpe-cal', 'aria-label': t('calibration.draftTitle') },
          h('div', { className: 'dshpe-head' },
            h('div', { className: 'dshpe-cal-title' }, h(SparkleIcon, { size: 14 }), t('calibration.draftTitle')),
            h('div', { className: 'dshpe-meta' }, chips)),
          h('div', { className: 'dshpe-section' }, h('div', { className: 'dshpe-label' }, t('calibration.note')), h('pre', { className: 'dshpe-explain', tabIndex: 0 }, proposal.note || '')),
          h('div', { className: 'dshpe-section' }, h('div', { className: 'dshpe-label' }, t('calibration.evidence')), h('pre', { className: 'dshpe-explain', tabIndex: 0 }, proposal.evidence || '')),
          h(DiffView, { currentText: proposal.currentText || '', proposedText: proposal.proposedText || '', baseVersion: proposal.baseVersion, nextVersion: next, t }),
          h('details', { className: 'dshpe-details' },
            h('summary', null, t('calibration.fullDraft')),
            h('pre', { className: 'dshpe-text', tabIndex: 0 }, proposal.proposedText || '')),
          h('div', { className: 'dshpe-foot' },
            h('button', { type: 'button', className: 'dshpe-primary', disabled: saving, onClick: () => { void saveDraft() } }, saving ? tr(t, 'calibration.saving', { next }) : tr(t, 'calibration.save', { next })),
            h('button', { type: 'button', className: 'dshpe-btn', disabled: saving, onClick: discard }, t('calibration.discard'))))
      }

      if (phase === 'error') {
        const conflict = errorStage === 'save' && error && error.code === 'VERSION_CONFLICT'
        return h('section', { className: 'dshpe-cal', role: 'alert', 'aria-label': t('calibration.errTitle') },
          h('div', { className: 'dshpe-cal-title' }, t('calibration.errTitle')),
          h('div', { className: 'dshpe-error-text' }, errorText(error, t)),
          conflict ? h('p', { className: 'dshpe-note' }, t('calibration.conflictHint')) : null,
          h('div', { className: 'dshpe-foot' },
            errorStage === 'save' && !conflict
              ? h('button', { type: 'button', className: 'dshpe-primary', onClick: () => { void saveDraft() } }, t('calibration.retrySave'))
              : h('button', { type: 'button', className: 'dshpe-primary', onClick: () => { void startPreview() } }, t('calibration.retryPreview')),
            h('button', { type: 'button', className: 'dshpe-btn', onClick: discard }, t('calibration.cancel'))))
      }
      return null
    }

    // ───────────────────────────── bundle settings page: profile + versions ─────────────────────────────
    function SettingsPanel(props) {
      if (props.view === 'summary') return h('span', null, props.t('settings.summary'))
      return h(SettingsPage, { t: props.t })
    }

    function SettingsPage(props) {
      const { t } = props
      const [state, setState] = React.useState({ phase: 'loading', data: null, error: null })
      const [confirmVersion, setConfirmVersion] = React.useState(null)
      const [busyVersion, setBusyVersion] = React.useState(null)
      const [actionError, setActionError] = React.useState(null)
      const abortRef = React.useRef(null)

      const load = React.useCallback(async () => {
        if (abortRef.current) { try { abortRef.current.abort() } catch { /* ignore */ } }
        const ac = new AbortController()
        abortRef.current = ac
        setState(prev => ({ ...prev, phase: prev.data ? 'refreshing' : 'loading', error: null }))
        try {
          const data = await apiRequest('/archive', { signal: ac.signal })
          if (abortRef.current !== ac) return
          setState({ phase: 'ready', data, error: null })
          setActionError(null)
        } catch (error) {
          if (error && error.name === 'AbortError') return
          if (abortRef.current !== ac) return
          setState(prev => ({ ...prev, phase: prev.data ? 'ready' : 'error', error: error || { code: 'ERROR' } }))
        }
      }, [])

      React.useEffect(() => {
        void load()
        return () => { if (abortRef.current) { try { abortRef.current.abort() } catch { /* ignore */ } } }
      }, [load])

      const rollback = async (version) => {
        setBusyVersion(version); setActionError(null)
        try {
          await apiRequest('/archive/rollback', { method: 'POST', body: { version } })
          setConfirmVersion(null)
          await load()
        } catch (error) {
          setActionError(error || { code: 'ERROR' })
        } finally {
          setBusyVersion(null)
        }
      }

      if (state.phase === 'loading') {
        return h('section', { className: 'dshpe-settings', 'aria-busy': 'true' },
          h('div', { className: 'dshpe-loading' }, h(Spinner), h('div', { className: 'dshpe-loading-text' }, t('settings.loading'))))
      }
      if (state.phase === 'error' || !state.data) {
        return h('section', { className: 'dshpe-settings', role: 'alert' },
          h('h3', null, t('settings.title')),
          h('div', { className: 'dshpe-error-text' }, t('settings.error') + '：' + errorText(state.error, t)),
          h('div', { className: 'dshpe-foot' },
            h('button', { type: 'button', className: 'dshpe-primary', onClick: () => { void load() } }, t('settings.retry'))))
      }

      const data = state.data
      const versions = Array.isArray(data.versions) ? data.versions : []
      const active = versions.find(v => v.version === data.activeVersion)
      const activeText = active && typeof active.text === 'string' ? active.text : ''
      const activeKind = active && active.kind === 'calibration' ? t('settings.kindCalibration') : t('settings.kindBaseline')
      const refreshing = state.phase === 'refreshing'

      const kindLabel = v => v.kind === 'calibration' ? t('settings.kindCalibration') : t('settings.kindBaseline')
      const sourceLabel = v => {
        if (v.kind !== 'calibration') return t('settings.sourceBaseline')
        const turn = v.source && v.source.turn != null ? v.source.turn : null
        let label = turn != null ? tr(t, 'settings.sourceCalibration', { turn }) : t('settings.sourceCalibrationUnknown')
        const aux = v.source && v.source.auxModel
        if (aux && aux.provider && aux.model) label += ' · ' + tr(t, 'settings.aux', { model: aux.provider + '/' + aux.model })
        return label
      }

      return h('section', { className: 'dshpe-settings', 'aria-label': t('settings.title'), 'aria-busy': refreshing ? 'true' : undefined },
        h('div', { className: 'dshpe-settings-row' },
          h('div', null,
            h('h3', null, t('settings.title')),
            h('div', { className: 'dshpe-settings-meta' },
              h('span', { className: 'dshpe-chipmeta' }, tr(t, 'settings.current', { version: data.activeVersion, kind: activeKind })),
              h('span', { className: 'dshpe-chipmeta' }, tr(t, 'settings.target', { target: (data.target && data.target.label) || TARGET_LABEL })))),
          h('button', { type: 'button', className: 'dshpe-linkbtn', disabled: refreshing, onClick: () => { void load() } }, refreshing ? t('settings.working') : t('settings.refresh'))),
        h('p', { className: 'dshpe-note' }, t('settings.hint')),
        h('div', { className: 'dshpe-section' },
          h('div', { className: 'dshpe-label' }, t('settings.currentBody')),
          h('pre', { className: 'dshpe-archive-text', tabIndex: 0 }, activeText || t('settings.none'))),
        state.error ? h('div', { className: 'dshpe-error-text', role: 'alert' }, t('settings.error') + '：' + errorText(state.error, t)) : null,
        h('div', { className: 'dshpe-section' },
          h('div', { className: 'dshpe-label' }, tr(t, 'settings.historyTitle', { count: versions.length })),
          actionError ? h('div', { className: 'dshpe-error-text', role: 'alert' }, errorText(actionError, t)) : null,
          h('ul', { className: 'dshpe-versions' }, versions.map(v => {
            const isActive = v.version === data.activeVersion
            const updating = busyVersion !== null
            let actions = null
            if (!isActive) {
              if (confirmVersion === v.version) {
                actions = h('div', { className: 'dshpe-version-actions' },
                  h('button', { type: 'button', className: 'dshpe-btn', disabled: updating, onClick: () => setConfirmVersion(null) }, t('settings.cancel')),
                  h('button', { type: 'button', className: 'dshpe-primary', disabled: updating, onClick: () => { void rollback(v.version) } },
                    busyVersion === v.version ? t('settings.working') : t('settings.confirm')))
              } else {
                actions = h('button', { type: 'button', className: 'dshpe-btn', disabled: updating, onClick: () => { setActionError(null); setConfirmVersion(v.version) } }, t('settings.rollback'))
              }
            }
            return h('li', { key: v.version, className: 'dshpe-version' + (isActive ? ' is-active' : '') },
              h('div', { className: 'dshpe-version-head' },
                h('div', { className: 'dshpe-version-title' },
                  h('span', null, 'v' + v.version),
                  h('span', { className: 'dshpe-version-tag' + (isActive ? ' is-current' : '') }, kindLabel(v)),
                  isActive ? h('span', { className: 'dshpe-version-tag is-current' }, t('settings.active')) : null,
                  confirmVersion === v.version ? h('span', null, tr(t, 'settings.confirmRollback', { version: v.version })) : null),
                actions),
              confirmVersion === v.version ? h('div', { className: 'dshpe-note' }, t('settings.rollbackHint')) : null,
              h('div', { className: 'dshpe-version-meta' },
                tr(t, v.kind === 'baseline' ? 'settings.initializedAt' : 'settings.savedAt', { time: formatTime(v.createdAt) }) + ' · ' + sourceLabel(v)),
              v.note ? h('div', { className: 'dshpe-version-note' }, v.note) : null,
              v.evidence ? h('details', { className: 'dshpe-details' },
                h('summary', null, t('settings.evidence')),
                h('pre', { className: 'dshpe-explain', tabIndex: 0 }, v.evidence)) : null)
          }))),
        Array.isArray(data.history) && data.history.some(item => item.action === 'rollback')
          ? h('div', { className: 'dshpe-section' },
              h('div', { className: 'dshpe-label' }, t('settings.opsTitle')),
              h('ul', { className: 'dshpe-ops' }, data.history.slice().reverse().filter(item => item.action === 'rollback').map((item, index) =>
                h('li', { key: 'op-' + index }, formatTime(item.at) + ' · ' + tr(t, 'settings.opRollback', { from: item.from, to: item.to })))))
          : null)
    }

    // ───────────────────────────── styles (theme tokens only; plugin-owned classes) ─────────────────────────────
    const CSS_TEXT = `
.dshpe-trigger-wrap{display:inline-flex;align-items:center;gap:2px;min-width:0}
.dshpe-trigger{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 9px;margin-right:2px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:1;cursor:pointer;white-space:nowrap;box-sizing:border-box}
.dshpe-trigger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dshpe-trigger:disabled{opacity:.45;cursor:not-allowed}
.dshpe-block-hint{max-width:132px;margin-left:2px;color:var(--dsw-alias-label-secondary);font-size:11.5px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dshpe-spark{flex:none;display:block}
.dshpe-trigger .dshpe-spark,.dshpe-title .dshpe-spark,.dshpe-cal-title .dshpe-spark,.dshpe-chip .dshpe-spark,.dshpe-done-tag .dshpe-spark{color:var(--dsw-alias-brand-primary)}
.dshpe-dock-wrap{box-sizing:border-box;width:100%;max-width:var(--dsh-composer-card-max-width,860px);margin:0 auto}
.dshpe-card{box-sizing:border-box;width:100%;max-height:min(66vh,840px);overflow:hidden;display:flex;flex-direction:column;gap:8px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2,var(--dsw-alias-border-l1));border-radius:var(--dsw-radius-lg,12px);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.55}
.dshpe-head{flex:none;display:flex;align-items:center;justify-content:space-between;gap:6px 10px;flex-wrap:wrap}
.dshpe-body{display:flex;flex-direction:column;gap:8px;min-height:0;overflow-y:auto;padding-right:2px;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l2,var(--dsw-alias-border-l1)) transparent}
.dshpe-title{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}
.dshpe-meta{display:flex;align-items:center;flex-wrap:wrap;gap:5px;min-width:0}
.dshpe-chipmeta{display:inline-flex;align-items:center;max-width:100%;padding:2px 7px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base));border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:11.5px;line-height:1.5;white-space:normal;overflow-wrap:anywhere}
.dshpe-section{display:flex;flex-direction:column;min-width:0}
.dshpe-label{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:4px;font-size:11.5px;font-weight:600;color:var(--dsw-alias-label-secondary);letter-spacing:.01em}
.dshpe-badge{padding:1px 6px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base));border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));font-size:10.5px;font-weight:500}
.dshpe-understanding{margin:0;padding:8px 10px;border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-primary);font-size:12.5px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
.dshpe-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;min-width:0}
@media (max-width:720px){.dshpe-cols{grid-template-columns:minmax(0,1fr)}}
.dshpe-col{display:flex;flex-direction:column;min-width:0}
.dshpe-text{margin:0;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:12.5px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
.dshpe-col-enhanced .dshpe-text{border-color:var(--dsw-alias-border-l2,var(--dsw-alias-border-l1))}
.dshpe-body:focus-visible,.dshpe-diff:focus-visible,.dshpe-archive-text:focus-visible,.dshpe-explain:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dshpe-foot{flex:none;display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.dshpe-foot-hint{flex-basis:100%;margin-left:0;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));font-size:11.5px}
.dshpe-btn,.dshpe-primary{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:28px;padding:0 11px;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1.2;cursor:pointer;white-space:nowrap}
.dshpe-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.dshpe-primary{background:var(--dsw-alias-button-primary-fill);border-color:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-inverted,#fff);font-weight:600}
.dshpe-primary:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover);border-color:var(--dsw-alias-button-primary-hover)}
.dshpe-btn:disabled,.dshpe-primary:disabled{opacity:.45;cursor:not-allowed}
.dshpe-linkbtn{display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:28px;padding:0 8px;box-sizing:border-box;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:1.2;cursor:pointer;white-space:nowrap}
.dshpe-linkbtn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dshpe-linkbtn:disabled{opacity:.45;cursor:not-allowed}
.dshpe-trigger:focus-visible,.dshpe-btn:focus-visible,.dshpe-primary:focus-visible,.dshpe-linkbtn:focus-visible,.dshpe-chip:focus-visible,.dshpe-details summary:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dshpe-loading{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
.dshpe-loading-text{flex:1 1 200px;min-width:0;color:var(--dsw-alias-label-primary);font-size:12.5px;line-height:1.5}
.dshpe-loading-sub{display:block;margin-top:2px;color:var(--dsw-alias-label-secondary);font-size:11.5px;line-height:1.55}
.dshpe-spinner{flex:none;width:14px;height:14px;border-radius:50%;border:2px solid var(--dsw-alias-border-l2,var(--dsw-alias-border-l1));border-top-color:var(--dsw-alias-brand-primary);animation:dshpe-spin .8s linear infinite;box-sizing:border-box}
@keyframes dshpe-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.dshpe-spinner{animation:none}}
.dshpe-error-text{color:var(--dsw-alias-state-error-primary);font-size:12.5px;line-height:1.6;overflow-wrap:anywhere}
.dshpe-applied{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:6px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg,10px);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.4}
.dshpe-applied-dot{flex:none;width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-success-primary)}
.dshpe-tail{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:4px 0 2px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.5}
.dshpe-tail-note{display:inline-flex;align-items:center;gap:5px}
.dshpe-chip{display:inline-flex;align-items:center;gap:5px;min-height:28px;padding:0 10px;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1;cursor:pointer}
.dshpe-chip:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dshpe-tail-done{display:inline-flex;align-items:center;flex-wrap:wrap;gap:6px;color:var(--dsw-alias-label-secondary);font-size:12px}
.dshpe-done-tag{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary)}
.dshpe-cal{box-sizing:border-box;width:100%;max-width:840px;margin:6px 0 2px;padding:12px 14px;display:flex;flex-direction:column;gap:9px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg,12px);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.55}
.dshpe-cal-title{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}
.dshpe-cal-lead{margin:0;font-size:12.5px;color:var(--dsw-alias-label-primary);line-height:1.55}
.dshpe-list{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:3px;font-size:12.5px;color:var(--dsw-alias-label-secondary);line-height:1.55}
.dshpe-list li::marker{color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary))}
.dshpe-li-error{color:var(--dsw-alias-state-error-primary)}
.dshpe-li-loading{color:var(--dsw-alias-label-secondary)}
.dshpe-note{margin:0;font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.55}
.dshpe-warn{padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.55}
.dshpe-explain{margin:0;padding:8px 10px;max-height:150px;overflow:auto;border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-primary);font-family:inherit;font-size:12.5px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
.dshpe-diff{margin:0;padding:6px 0;max-height:min(36vh,300px);overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-base);font-family:inherit;font-size:12.5px;line-height:1.6;user-select:text}
.dshpe-diff-line{display:flex;gap:6px;padding:0 10px;white-space:pre-wrap;overflow-wrap:anywhere}
.dshpe-diff-sign{flex:none;width:12px;font-weight:600;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));user-select:none}
.dshpe-diff-text{min-width:0;flex:1 1 auto}
.dshpe-diff-line.is-add{background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base));box-shadow:inset 2px 0 0 var(--dsw-alias-state-success-primary);color:var(--dsw-alias-label-primary)}
.dshpe-diff-line.is-del{box-shadow:inset 2px 0 0 var(--dsw-alias-state-error-primary);color:var(--dsw-alias-label-secondary)}
.dshpe-diff-line.is-same{color:var(--dsw-alias-label-secondary)}
.dshpe-diff-line.is-gap{padding:2px 10px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));font-size:11px}
.dshpe-details{margin:0}
.dshpe-details summary{display:inline-flex;align-items:center;min-height:28px;padding:0 4px;box-sizing:border-box;cursor:pointer;font-size:12px;color:var(--dsw-alias-label-secondary);border-radius:var(--dsw-radius-sm,6px)}
.dshpe-details summary:hover{color:var(--dsw-alias-label-primary)}
.dshpe-details .dshpe-text,.dshpe-details .dshpe-explain{margin-top:6px;max-height:220px}
.dshpe-settings{box-sizing:border-box;width:100%;display:flex;flex-direction:column;gap:11px;padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg,12px);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.55}
.dshpe-settings h3{margin:0;font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}
.dshpe-settings-row{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap}
.dshpe-settings-meta{display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin-top:4px}
.dshpe-archive-text{margin:0;padding:10px 12px;max-height:min(42vh,380px);overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:12.5px;line-height:1.65;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
.dshpe-versions{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.dshpe-version{display:flex;flex-direction:column;gap:4px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-base)}
.dshpe-version.is-active{border-color:var(--dsw-alias-border-l2,var(--dsw-alias-border-l1))}
.dshpe-version-head{display:flex;align-items:center;justify-content:space-between;gap:6px 8px;flex-wrap:wrap}
.dshpe-version-title{display:flex;align-items:center;flex-wrap:wrap;gap:6px;font-weight:600;font-size:12.5px}
.dshpe-version-tag{padding:1px 6px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base));border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:10.5px;font-weight:500}
.dshpe-version-tag.is-current{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-brand-primary)}
.dshpe-version-meta{font-size:11.5px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.dshpe-version-note{font-size:12px;color:var(--dsw-alias-label-primary);white-space:pre-wrap;overflow-wrap:anywhere}
.dshpe-version-actions{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
.dshpe-ops{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px;font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.dshpe-card,.dshpe-cal,.dshpe-settings,.dshpe-applied{background:linear-gradient(var(--dsw-alias-bg-layer-1),var(--dsw-alias-bg-layer-1)),linear-gradient(var(--dsw-alias-bg-layer-1),var(--dsw-alias-bg-layer-1)),linear-gradient(var(--dsw-alias-bg-layer-1),var(--dsw-alias-bg-layer-1)),var(--dsw-alias-bg-base);-webkit-backdrop-filter:blur(14px) saturate(1.05);backdrop-filter:blur(14px) saturate(1.05)}
`

    // ───────────────────────────── plugin entry ─────────────────────────────
    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const slots = ctx.slots
        if (!slots) return
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'prompt-enhance: locale dictionaries')
        ctx.effect(() => {
          if (typeof document === 'undefined' || !document.head) return () => {}
          const style = document.createElement('style')
          style.setAttribute('data-dsh-prompt-enhance', '')
          style.textContent = CSS_TEXT
          document.head.appendChild(style)
          return () => { style.remove() }
        }, 'prompt-enhance: styles')

        ctx.effect(() => slots.inject('conversation.input.right', () => slots.register({
          name: 'conversation.input.right', id: 'prompt-enhance-trigger', order: 120, locale: NS,
        }, Trigger)), 'prompt-enhance: trigger')
        ctx.effect(() => slots.inject('conversation.input.dock', () => slots.register({
          name: 'conversation.input.dock', id: 'prompt-enhance-dock', order: 60, locale: NS,
        }, PreviewDock)), 'prompt-enhance: preview dock')
        ctx.effect(() => slots.inject('conversation.chat.turnTail', () => slots.register({
          name: 'conversation.chat.turnTail', id: 'prompt-enhance-calibration', order: 30, locale: NS,
        }, CalibrationTail)), 'prompt-enhance: calibration entry')
        ctx.effect(() => slots.inject('plugins.bundle.config', () => slots.register({
          name: 'plugins.bundle.config', key: '@local/dsh-prompt-enhance', locale: NS,
        }, SettingsPanel)), 'prompt-enhance: settings panel')

        ctx.effect(() => () => {
          for (const store of stores.values()) {
            try { store.dispose() } catch { /* ignore */ }
          }
          stores.clear()
          for (const hub of hubs.values()) {
            try { hub.dispose() } catch { /* ignore */ }
          }
          hubs.clear()
        }, 'prompt-enhance: dispose stores')
      },
    }
  },
})
