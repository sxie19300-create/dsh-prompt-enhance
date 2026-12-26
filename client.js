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
      'prediction.keys': 'Tab 采纳 · Esc 取消',
      'prediction.accept': '采纳',
      'prediction.acceptTitle': '采纳预测的下一轮提示词（Tab 采纳，Esc 取消）',
      'prediction.dismissAria': '忽略预测',
      'prediction.barLabel': '下一轮提示词预测',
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
      'preview.subtitle': '辅助模型已理解草稿并生成增强稿。替换前，不会改动原文。',
      'preview.viewAria': '切换增强稿的显示方式',
      'preview.viewCompare': '对照',
      'preview.viewOriginal': '原文',
      'preview.viewEnhanced': '增强稿',
      'preview.bodyAria': '增强预览内容',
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
      'settings.summary': '下一轮提示词预测 · 模型理解档案与回滚',
      'settings.predictTitle': '下一轮提示词预测',
      'settings.predictToggle': '自动预测下一轮提示词',
      'settings.predictDesc': '助手回复完成后，自动生成一条可能的后续消息。按 Tab 接受，按 Esc 忽略。',
      'settings.predictPrivacy': '开启后，每轮回复结束会将部分会话内容发送给所选辅助模型，可能产生额外费用。预测结果仅保存在内存中，不写入会话日志或理解档案。',
      'settings.predictModelHint': '可在下方 DSH 原生的「提示词预测」任务行单独选择响应更快、成本更低的辅助模型与较低推理等级。',
      'settings.predictSaving': '正在保存设置…',
      'settings.predictError': '保存预测设置失败',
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
      'prediction.keys': 'Tab to accept · Esc to dismiss',
      'prediction.accept': 'Accept',
      'prediction.acceptTitle': 'Accept the predicted next prompt (Tab to accept, Esc to dismiss)',
      'prediction.dismissAria': 'Dismiss prediction',
      'prediction.barLabel': 'Next-turn prompt prediction',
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
      'preview.subtitle': 'The auxiliary model has read your draft and written an enhanced prompt. Nothing changes until you apply it.',
      'preview.viewAria': 'Choose how to show the enhanced prompt',
      'preview.viewCompare': 'Compare',
      'preview.viewOriginal': 'Original',
      'preview.viewEnhanced': 'Enhanced',
      'preview.bodyAria': 'Enhancement preview content',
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
      'settings.summary': 'Next-turn prompt prediction · model profile & rollback',
      'settings.predictTitle': 'Next-turn prompt prediction',
      'settings.predictToggle': 'Auto-predict next prompt',
      'settings.predictDesc': 'After the assistant finishes replying, automatically suggest a likely follow-up message. Press Tab to accept or Esc to dismiss.',
      'settings.predictPrivacy': 'When enabled, part of the conversation is sent to your chosen auxiliary model after each completed turn and may incur charges. Predictions stay in memory only and are never written to the session log or profile.',
      'settings.predictModelHint': 'Choose a fast, low-cost model and lower reasoning effort on the native DSH “Prompt prediction” task row below.',
      'settings.predictSaving': 'Saving setting…',
      'settings.predictError': 'Failed to save prediction setting',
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

    // ───────────────────────────── conversation UI: Prompt Atelier presentation layer ─────────────────────────────
    // Visual tokens, springs and pointer-effect parameters mirror docs/ui-redesign (final demo code + README).
    // Everything below is presentation-only: no store, API, draft or calibration behaviour is changed here.
    const PE_VIEWS = ['compare', 'original', 'enhanced']
    const PE_VIEW_KEYS = { compare: 'preview.viewCompare', original: 'preview.viewOriginal', enhanced: 'preview.viewEnhanced' }
    const PE_ICON_PATHS = {
      undo: 'M4.2 9.5A8.2 8.2 0 1 1 4 14.8M4.2 4.8v4.8H9',
      refresh: 'M20 12a8 8 0 0 1-13.7 5.6M4 12a8 8 0 0 1 13.6-5.7M4 4v5h5M20 20v-5h-5',
      shield: 'M12 3.5 19 6v5.3c0 4.4-2.7 7.6-7 9.3-4.3-1.7-7-4.9-7-9.3V6l7-2.5ZM8.8 12l2.2 2.2 4.2-4.4',
      arrowRight: 'M4.8 12h14M13 6.2l5.8 5.8L13 17.8',
      check: 'm5 12.6 4.4 4.4L19 6.8',
      info: 'M12 10.7v5.1M12 7.8h.01M12 3.4a8.6 8.6 0 1 0 0 17.2 8.6 8.6 0 0 0 0-17.2Z',
    }

    function PeIcon(props) {
      return h('svg', {
        className: 'dshpe-pe-ic', width: props.size || 14, height: props.size || 14, viewBox: '0 0 24 24',
        fill: 'none', stroke: 'currentColor', strokeWidth: props.strokeWidth || 1.8,
        strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', focusable: 'false',
      }, h('path', { d: PE_ICON_PATHS[props.name] || '' }))
    }

    function pePrefersReducedMotion() {
      try {
        return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
          && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      } catch { return false }
    }

    function PeStage(props) {
      const rootRef = React.useRef(null)
      const fx = usePePointerFX(rootRef)
      const tone = props.tone || 'panel'
      const kids = Array.isArray(props.children) ? props.children : [props.children]
      return h('div', {
        ref: rootRef, className: 'dshpe-pe-stage dshpe-pe-stage--' + tone, 'data-dshpe-stage': tone,
        onPointerMove: fx.onPointerMove, onPointerLeave: fx.onPointerLeave, onPointerCancel: fx.onPointerCancel,
      },
        ...kids,
        h('span', { className: 'dshpe-pe-base', 'data-dshpe-fx': 'base', 'data-dshpe-tilt': '0.75', 'aria-hidden': props.baseNote ? undefined : 'true' },
          h('span', { className: 'dshpe-pe-glow', 'aria-hidden': 'true' }),
          h('span', { className: 'dshpe-pe-rim', 'aria-hidden': 'true' }),
          props.baseNote ? h('span', { className: 'dshpe-pe-base-note' }, props.baseNote) : null))
    }

    function PeGlass(props) {
      const Tag = props.as || 'section'
      const tagProps = { ...props }
      delete tagProps.as
      delete tagProps.className
      delete tagProps.fxTilt
      delete tagProps.children
      const kids = Array.isArray(props.children) ? props.children : [props.children]
      return h(Tag, {
        ...tagProps,
        className: 'dshpe-pe-glass' + (props.className ? ' ' + props.className : ''),
        'data-dshpe-fx': 'surface',
        'data-dshpe-tilt': String(typeof props.fxTilt === 'number' ? props.fxTilt : 1.25),
      },
        h('span', { className: 'dshpe-pe-glow', 'aria-hidden': 'true' }),
        h('span', { className: 'dshpe-pe-rim', 'aria-hidden': 'true' }),
        ...kids)
    }

    // Wrapper for calibration states after the tail entry: the stage owns the warm background + dark base.
    function PeCalFrame(props) {
      const panelProps = {
        as: 'section', className: 'dshpe-pe-panel', 'aria-label': props.label, fxTilt: 1.0,
      }
      if (props.role) panelProps.role = props.role
      if (props.busy) panelProps['aria-busy'] = 'true'
      const kids = Array.isArray(props.children) ? props.children : [props.children]
      return h('div', { className: 'dshpe-pe-turn' },
        h(PeStage, { tone: 'panel' }, h(PeGlass, panelProps, ...kids)))
    }

    // Same two-spring model as the demo: center K=300 / C=21, width K=360 / C=25,
    // stretch = min(44px, |velocity| × 0.042) added to the new tab width while moving.
    class PeCapsuleSpring {
      constructor(track, pill, tabs) {
        this.track = track
        this.pill = pill
        this.tabs = tabs
        this.K_POSITION = 300
        this.C_POSITION = 21
        this.K_WIDTH = 360
        this.C_WIDTH = 25
        this.STRETCH_PER_VELOCITY = 0.042
        this.MAX_STRETCH = 44
        this.center = 0
        this.velocity = 0
        this.width = 0
        this.widthVelocity = 0
        this.targetCenter = 0
        this.targetWidth = 0
        this.activeWidth = 0
        this.raf = 0
        this.lastTime = 0
        this.running = false
        this.tick = this.tick.bind(this)
      }
      measure(index) {
        const tab = this.tabs[index]
        return { center: tab.offsetLeft + tab.offsetWidth / 2, width: tab.offsetWidth }
      }
      jumpTo(index) {
        const metrics = this.measure(index)
        this.stop()
        this.center = this.targetCenter = metrics.center
        this.width = this.activeWidth = this.targetWidth = metrics.width
        this.paint()
      }
      moveTo(index) {
        if (!(index >= 0 && index < this.tabs.length)) return
        const metrics = this.measure(index)
        this.targetCenter = metrics.center
        this.targetWidth = metrics.width
        this.activeWidth = metrics.width
        if (pePrefersReducedMotion()) { this.jumpTo(index); return }
        if (!this.running) {
          this.running = true
          this.lastTime = performance.now()
          this.raf = requestAnimationFrame(this.tick)
        }
      }
      stop() {
        if (this.raf) cancelAnimationFrame(this.raf)
        this.raf = 0
        this.running = false
        this.velocity = 0
        this.widthVelocity = 0
      }
      paint() {
        this.pill.style.width = this.width.toFixed(2) + 'px'
        this.pill.style.transform = 'translate3d(' + (this.center - this.width / 2).toFixed(2) + 'px, 0, 0)'
      }
      tick(now) {
        if (!this.running) return
        let seconds = (now - this.lastTime) / 1000
        this.lastTime = now
        if (!(seconds > 0)) seconds = 1 / 60
        seconds = Math.min(seconds, 0.032)
        const steps = Math.max(1, Math.ceil(seconds / 0.004))
        const hStep = seconds / steps
        for (let step = 0; step < steps; step += 1) {
          const stretch = Math.min(this.MAX_STRETCH, Math.abs(this.velocity) * this.STRETCH_PER_VELOCITY)
          const widthTarget = this.activeWidth + stretch
          const centerAccel = -this.K_POSITION * (this.center - this.targetCenter) - this.C_POSITION * this.velocity
          this.velocity += centerAccel * hStep
          this.center += this.velocity * hStep
          const widthAccel = -this.K_WIDTH * (this.width - widthTarget) - this.C_WIDTH * this.widthVelocity
          this.widthVelocity += widthAccel * hStep
          this.width += this.widthVelocity * hStep
        }
        this.width = Math.max(12, this.width)
        this.paint()
        const settled = Math.abs(this.center - this.targetCenter) < 0.12
          && Math.abs(this.width - this.activeWidth) < 0.12
          && Math.abs(this.velocity) < 1.2
          && Math.abs(this.widthVelocity) < 1.2
        if (settled) {
          this.center = this.targetCenter
          this.width = this.activeWidth
          this.velocity = 0
          this.widthVelocity = 0
          this.running = false
          this.raf = 0
          this.paint()
          return
        }
        this.raf = requestAnimationFrame(this.tick)
      }
    }

    const usePeLayoutEffect = React.useLayoutEffect || React.useEffect
    const usePeId = typeof React.useId === 'function' ? React.useId : function fallbackPeId() { return 'dshpe-pe' }

    // View layers are absolutely positioned in a JS-sized stack, so hidden layers never add height or blank scroll space.
    // - Narrow containers (the container query sets --dshpe-view-mode:narrow) flow naturally without the inner 60vh
    //   scroll; the stack follows the active layer height and animates with a CSS height transition.
    // - Wide containers reserve the comparison layer height for every view when it fits the surface max-height
    //   (so switching 对照 → 原文 → 增强稿 causes no card-height change). When a long result exceeds that max-height,
    //   the stack follows the active layer so single views do not leave a large blank area; the height transition
    //   keeps that card-height change smooth.
    function usePeViewStackHeight(stackRef, view) {
      usePeLayoutEffect(() => {
        const stack = stackRef.current
        if (!stack) return undefined
        const layers = Array.from(stack.children).filter(el => typeof el.className === 'string' && el.className.indexOf('dshpe-pe-view-layer') !== -1)
        const apply = () => {
          const active = layers.find(el => el.classList.contains('is-active'))
          if (!active) return
          let target = Math.ceil(active.getBoundingClientRect().height)
          const narrow = window.getComputedStyle(stack).getPropertyValue('--dshpe-view-mode').trim() === 'narrow'
          if (!narrow) {
            const compare = layers.find(el => el.classList.contains('is-layer-compare'))
            const body = stack.closest('.dshpe-pe-body')
            const surface = stack.closest('.dshpe-pe-surface')
            if (compare && body && surface) {
              const compareHeight = Math.ceil(compare.getBoundingClientRect().height)
              const gap = Number.parseFloat(window.getComputedStyle(body).rowGap) || 0
              const viewWrap = stack.parentElement
              const otherChildren = Array.from(body.children).filter(el => el !== viewWrap)
              const otherHeight = otherChildren.reduce((sum, el) => sum + el.getBoundingClientRect().height, 0)
                + gap * Math.max(0, body.children.length - 1)
              const fixedOutside = surface.getBoundingClientRect().height - body.getBoundingClientRect().height
              const maxHeight = Number.parseFloat(window.getComputedStyle(surface).maxHeight)
              const compareFits = !Number.isFinite(maxHeight) || fixedOutside + otherHeight + compareHeight <= maxHeight + 1
              if (compareFits) target = compareHeight
            }
          }
          stack.style.height = target + 'px'
        }
        apply()
        let observer = null
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(apply)
          layers.forEach(el => observer.observe(el))
        }
        window.addEventListener('resize', apply)
        return () => {
          if (observer) observer.disconnect()
          window.removeEventListener('resize', apply)
        }
      }, [view])
    }

    function PeViewTabs(props) {
      const { active, onChange, t, baseId } = props
      const menuRef = React.useRef(null)
      const pillRef = React.useRef(null)
      const tabsRef = React.useRef([])
      const springRef = React.useRef(null)
      const prevRef = React.useRef(active)
      const indexOf = value => { const i = PE_VIEWS.indexOf(value); return i < 0 ? 0 : i }

      usePeLayoutEffect(() => {
        const track = menuRef.current
        const pill = pillRef.current
        const tabs = tabsRef.current.filter(Boolean)
        if (!track || !pill || tabs.length !== PE_VIEWS.length) return undefined
        const spring = new PeCapsuleSpring(track, pill, tabs)
        springRef.current = spring
        spring.jumpTo(indexOf(prevRef.current))
        let observer = null
        let onResize = null
        const position = () => {
          const current = springRef.current
          if (!current) return
          if (current.running) current.moveTo(indexOf(prevRef.current))
          else current.jumpTo(indexOf(prevRef.current))
        }
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(position)
          observer.observe(track)
          tabs.forEach(tab => observer.observe(tab))
        } else if (typeof window !== 'undefined') {
          onResize = position
          window.addEventListener('resize', onResize)
        }
        return () => {
          if (observer) observer.disconnect()
          if (onResize) window.removeEventListener('resize', onResize)
          if (springRef.current) springRef.current.stop()
          springRef.current = null
        }
      }, [])

      usePeLayoutEffect(() => {
        if (prevRef.current === active) return
        prevRef.current = active
        if (springRef.current) springRef.current.moveTo(indexOf(active))
      }, [active])

      const handleKeyDown = (event, index) => {
        let next = null
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % PE_VIEWS.length
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + PE_VIEWS.length) % PE_VIEWS.length
        else if (event.key === 'Home') next = 0
        else if (event.key === 'End') next = PE_VIEWS.length - 1
        if (next === null) return
        event.preventDefault()
        if (PE_VIEWS[next] !== active) onChange(PE_VIEWS[next])
        const nextTab = tabsRef.current[next]
        if (nextTab) nextTab.focus({ preventScroll: true })
      }

      return h('div', { ref: menuRef, className: 'dshpe-pe-menu', role: 'tablist', 'aria-label': t('preview.viewAria') },
        h('span', { ref: pillRef, className: 'dshpe-pe-pill', 'aria-hidden': 'true' }),
        PE_VIEWS.map((view, index) => h('button', {
          key: view, ref: el => { tabsRef.current[index] = el }, id: baseId + '-tab-' + view, type: 'button', role: 'tab',
          'aria-selected': active === view ? 'true' : 'false', 'aria-controls': baseId + '-view',
          tabIndex: active === view ? 0 : -1, className: 'dshpe-pe-tab' + (active === view ? ' is-active' : ''),
          onClick: () => { if (active !== view) onChange(view) }, onKeyDown: event => handleKeyDown(event, index),
        }, h('span', { className: 'dshpe-pe-tab-dot', 'aria-hidden': 'true' }), t(PE_VIEW_KEYS[view]))))
    }

    // Pointer FX on the real components: follow glow, a size-aware masked rim highlight, subtle 3D tilt and a smooth return.
    function usePePointerFX(rootRef) {
      const fxRef = React.useRef(null)
      React.useEffect(() => {
        const root = rootRef.current
        if (!root) { fxRef.current = null; return undefined }
        const cards = Array.from(root.querySelectorAll('[data-dshpe-fx]')).map(el => ({
          el, isBase: el.getAttribute('data-dshpe-fx') === 'base',
          tiltMax: Number.parseFloat(el.getAttribute('data-dshpe-tilt') || '2') || 2,
          glow: el.querySelector('.dshpe-pe-glow'), rim: el.querySelector('.dshpe-pe-rim'),
          nx: 0, ny: 0, tx: 0, ty: 0, lift: 0, targetLift: 0, rimOpacity: 0, targetRim: 0, hovering: false, rimRadius: 0,
        })).filter(card => card.glow && card.rim)
        if (!cards.length) { fxRef.current = null; return undefined }
        const TILT_IN = 0.17, TILT_OUT = 0.085, LIFT_IN = 0.15, LIFT_OUT = 0.10, RIM_IN = 0.26, RIM_OUT = 0.11, NEAR_RADIUS = 150
        const state = { root, cards, raf: 0, last: 0 }
        for (const card of cards) card.rim.style.opacity = '0'

        const writeTransform = card => {
          if (card.nx === 0 && card.ny === 0 && card.lift === 0) { card.el.style.transform = ''; return }
          card.el.style.transform = 'perspective(1200px) rotateX(' + (-card.ny * card.tiltMax).toFixed(3)
            + 'deg) rotateY(' + (card.nx * card.tiltMax).toFixed(3)
            + 'deg) translate3d(0, ' + (-card.lift).toFixed(2) + 'px, 0)'
        }
        const sendToRest = card => {
          card.tx = 0; card.ty = 0; card.targetLift = 0; card.targetRim = 0
          if (card.hovering) { card.hovering = false; card.el.classList.remove('is-hover') }
        }
        const frame = now => {
          let frames = (now - state.last) / 16.667
          state.last = now
          if (!(frames > 0)) frames = 1
          frames = Math.min(frames, 2.5)
          let active = false
          for (const card of cards) {
            const easeTilt = 1 - Math.pow(1 - (card.hovering ? TILT_IN : TILT_OUT), frames)
            const easeLift = 1 - Math.pow(1 - (card.hovering ? LIFT_IN : LIFT_OUT), frames)
            const easeRim = 1 - Math.pow(1 - (card.targetRim > card.rimOpacity ? RIM_IN : RIM_OUT), frames)
            card.nx += (card.tx - card.nx) * easeTilt
            card.ny += (card.ty - card.ny) * easeTilt
            card.lift += (card.targetLift - card.lift) * easeLift
            card.rimOpacity += (card.targetRim - card.rimOpacity) * easeRim
            if (Math.abs(card.tx - card.nx) < 0.0008) card.nx = card.tx
            if (Math.abs(card.ty - card.ny) < 0.0008) card.ny = card.ty
            if (Math.abs(card.targetLift - card.lift) < 0.02) card.lift = card.targetLift
            if (Math.abs(card.targetRim - card.rimOpacity) < 0.002) card.rimOpacity = card.targetRim
            if (card.nx !== card.tx || card.ny !== card.ty || card.lift !== card.targetLift || card.rimOpacity !== card.targetRim) active = true
            writeTransform(card)
            card.rim.style.opacity = card.rimOpacity.toFixed(3)
          }
          if (active) { state.raf = requestAnimationFrame(frame); return }
          state.raf = 0
          for (const card of cards) {
            card.nx = card.tx; card.ny = card.ty; card.lift = card.targetLift; card.rimOpacity = card.targetRim
            writeTransform(card)
            card.rim.style.opacity = card.rimOpacity.toFixed(3)
          }
        }
        const kick = () => {
          if (state.raf || pePrefersReducedMotion()) return
          state.last = performance.now()
          state.raf = requestAnimationFrame(frame)
        }
        const handleMove = event => {
          if (!event || event.pointerType === 'touch') return
          if (pePrefersReducedMotion()) { for (const card of cards) sendToRest(card); return }
          const targetEl = event.target && event.target.closest ? event.target.closest('[data-dshpe-fx]') : null
          const hitCard = cards.find(card => card.el === targetEl) || null
          const x = event.clientX, y = event.clientY
          for (const card of cards) {
            const rect = card.el.getBoundingClientRect()
            const rimRadius = Math.round((Math.max(rect.width, rect.height) / 2) * 1.35)
            if (card.rimRadius !== rimRadius) {
              card.rimRadius = rimRadius
              card.el.style.setProperty('--rim-r', rimRadius + 'px')
            }
            if (card === hitCard) {
              if (!card.hovering) { card.hovering = true; card.el.classList.add('is-hover') }
              card.tx = Math.max(-1, Math.min(1, (x - (rect.left + rect.width / 2)) / (rect.width / 2)))
              card.ty = Math.max(-1, Math.min(1, (y - (rect.top + rect.height / 2)) / (rect.height / 2)))
              card.targetLift = card.isBase ? 0 : 2.25
              card.targetRim = 1
              card.el.style.setProperty('--rim-x', (x - rect.left).toFixed(1) + 'px')
              card.el.style.setProperty('--rim-y', (y - rect.top).toFixed(1) + 'px')
              card.el.style.setProperty('--mx', (x - rect.left).toFixed(1) + 'px')
              card.el.style.setProperty('--my', (y - rect.top).toFixed(1) + 'px')
              continue
            }
            if (card.hovering) { card.hovering = false; card.el.classList.remove('is-hover') }
            card.tx = 0; card.ty = 0; card.targetLift = 0
            if (card.isBase) { card.targetRim = 0; continue }
            const dx = x < rect.left ? rect.left - x : x > rect.right ? x - rect.right : 0
            const dy = y < rect.top ? rect.top - y : y > rect.bottom ? y - rect.bottom : 0
            const distance = Math.hypot(dx, dy)
            if (distance < NEAR_RADIUS) {
              const strength = 1 - distance / NEAR_RADIUS
              card.targetRim = 0.68 * strength * strength
              card.el.style.setProperty('--rim-x', (Math.max(rect.left, Math.min(rect.right, x)) - rect.left).toFixed(1) + 'px')
              card.el.style.setProperty('--rim-y', (Math.max(rect.top, Math.min(rect.bottom, y)) - rect.top).toFixed(1) + 'px')
            } else {
              card.targetRim = 0
            }
          }
          kick()
        }
        const handleLeave = () => {
          for (const card of cards) sendToRest(card)
          kick()
        }
        const handleBlur = () => {
          if (!cards.some(card => card.hovering)) return
          for (const card of cards) sendToRest(card)
          kick()
        }
        state.handleMove = handleMove
        state.handleLeave = handleLeave
        if (typeof window !== 'undefined') window.addEventListener('blur', handleBlur)
        fxRef.current = state
        return () => {
          if (typeof window !== 'undefined') window.removeEventListener('blur', handleBlur)
          if (state.raf) cancelAnimationFrame(state.raf)
          for (const card of cards) {
            card.el.classList.remove('is-hover')
            card.el.style.transform = ''
            for (const prop of ['--mx', '--my', '--rim-r', '--rim-x', '--rim-y']) card.el.style.removeProperty(prop)
            card.rim.style.opacity = '0'
          }
          if (fxRef.current === state) fxRef.current = null
        }
      })
      return {
        onPointerMove(event) { const state = fxRef.current; if (state && state.handleMove) state.handleMove(event) },
        onPointerLeave() { const state = fxRef.current; if (state && state.handleLeave) state.handleLeave() },
        onPointerCancel() { const state = fxRef.current; if (state && state.handleLeave) state.handleLeave() },
      }
    }

    function PePane(props) {
      const enhanced = props.kind === 'enhanced'
      return h('article', { className: 'dshpe-pe-pane dshpe-pe-pane--' + (enhanced ? 'enhanced' : 'original') + (props.single ? ' dshpe-pe-pane--single' : '') },
        h('header', { className: 'dshpe-pe-pane-head' },
          h('span', { className: 'dshpe-pe-pane-label' },
            h('span', { className: 'dshpe-pe-index' + (enhanced ? ' is-accent' : '') }, enhanced ? '02' : '01'),
            props.label),
          enhanced ? h('span', { className: 'dshpe-pe-flag', 'aria-hidden': 'true' }, h(SparkleIcon, { size: 11 })) : null),
        h('pre', { className: 'dshpe-pe-copy' }, props.text))
    }

    function EnhancePreview(props) {
      const { result, metaChips, t, onApply, onRegenerate, onCancel } = props
      const [view, setView] = React.useState('compare')
      const baseId = 'dshpe-pe-' + String(usePeId()).replace(/[^a-zA-Z0-9_-]/g, '')
      const bodyRef = React.useRef(null)
      const stackRef = React.useRef(null)
      usePeViewStackHeight(stackRef, view)
      usePeLayoutEffect(() => { if (bodyRef.current) bodyRef.current.scrollTop = 0 }, [view])
      const layer = (name, content) => h('div', {
        key: name, className: 'dshpe-pe-view-layer is-layer-' + name + (view === name ? ' is-active' : ''),
        'aria-hidden': view === name ? undefined : 'true',
      }, content)
      const pane = (kind, single) => h(PePane, {
        kind, single, label: t(kind === 'original' ? 'preview.original' : 'preview.enhanced'),
        text: kind === 'original' ? result.original : result.enhanced,
      })
      return h('div', { className: 'dshpe-dock-wrap' },
        h(PeStage, {
          tone: 'preview',
          baseNote: h(React.Fragment, null,
            h(PeIcon, { name: 'shield', size: 14 }),
            h('span', null, t('preview.applyHint')),
            h('span', { className: 'dshpe-pe-base-mark', 'aria-hidden': 'true' }, h(SparkleIcon, { size: 13 }))),
        },
          h(PeGlass, { as: 'section', className: 'dshpe-pe-surface', 'aria-label': t('preview.title'), fxTilt: 1.25 },
            h('header', { className: 'dshpe-pe-head' },
              h('div', { className: 'dshpe-pe-heading' },
                h('div', { className: 'dshpe-pe-title-row' },
                  h('span', { className: 'dshpe-pe-title-mark', 'aria-hidden': 'true' }, h(SparkleIcon, { size: 16 })),
                  h('h2', { className: 'dshpe-pe-title' }, t('preview.title')),
                  h('span', { className: 'dshpe-pe-state' }, h('i', { 'aria-hidden': 'true' }), h('span', null, t('preview.enhancedBadge')))),
                h('p', { className: 'dshpe-pe-subtitle' }, t('preview.subtitle'))),
              h(PeViewTabs, { active: view, onChange: setView, t, baseId })),
            h('div', { ref: bodyRef, className: 'dshpe-pe-body', tabIndex: 0, role: 'group', 'aria-label': t('preview.bodyAria') },
              h('div', { className: 'dshpe-pe-insight' },
                h('span', { className: 'dshpe-pe-insight-icon', 'aria-hidden': 'true' }, h(SparkleIcon, { size: 15 })),
                h('div', { className: 'dshpe-pe-insight-copy' },
                  h('p', { className: 'dshpe-pe-micro' }, t('preview.understanding')),
                  h('p', { className: 'dshpe-pe-insight-text' }, result.understanding))),
              h('div', { id: baseId + '-view', role: 'tabpanel', 'aria-labelledby': baseId + '-tab-' + view, className: 'dshpe-pe-view' },
                h('div', { ref: stackRef, className: 'dshpe-pe-view-stack is-view-' + view },
                  layer('compare', h('div', { className: 'dshpe-pe-compare' },
                    pane('original', false),
                    h('span', { className: 'dshpe-pe-arrow', 'aria-hidden': 'true' }, h(PeIcon, { name: 'arrowRight', size: 15 })),
                    pane('enhanced', false))),
                  layer('original', pane('original', true)),
                  layer('enhanced', pane('enhanced', true)))),
              h('ul', { className: 'dshpe-pe-meta' }, metaChips)),
            h('footer', { className: 'dshpe-pe-foot' },
              h('div', { className: 'dshpe-pe-actions' },
                h('button', { type: 'button', className: 'dshpe-pe-btn dshpe-pe-btn--primary', onClick: onApply },
                  h(SparkleIcon, { size: 15 }), t('action.apply')),
                h('button', { type: 'button', className: 'dshpe-pe-btn dshpe-pe-btn--glass', onClick: onRegenerate },
                  h(PeIcon, { name: 'refresh', size: 14 }), t('preview.regenerate')),
                h('button', { type: 'button', className: 'dshpe-pe-btn dshpe-pe-btn--quiet', onClick: onCancel },
                  t('preview.cancel')))))))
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

    // ───────────────────────────── plugin settings store (shared across sessions) ─────────────────────────────
    const PREDICT_DEBOUNCE_MS = 300
    const PREDICT_WATCHDOG_MS = 12_000
    const MAX_ATTEMPTED_KEYS = 200
    const PLACEHOLDER = 'conversation.input.placeholder'
    const predictionStores = new Map()

    function createSettingsStore() {
      const listeners = new Set()
      let state = { loaded: false, loading: false, saving: false, autoPredict: false, error: null }
      let inflight = null
      const emit = () => { for (const fn of [...listeners]) { try { fn() } catch { /* ignore */ } } }
      const set = patch => { state = { ...state, ...patch }; emit() }
      const stopPredictionsIfDisabled = enabled => {
        if (enabled) return
        for (const ps of predictionStores.values()) {
          try { ps.dismiss() } catch { /* ignore */ }
          try { ps.cancelPrefetch() } catch { /* ignore */ }
        }
      }
      const store = {
        getState: () => state,
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
        ensureLoaded() {
          if (state.loaded || inflight) return inflight || Promise.resolve(state)
          return store.reload()
        },
        reload() {
          if (inflight) return inflight
          set({ loading: true, error: null })
          inflight = apiRequest('/settings').then(data => {
            const autoPredict = Boolean(data && data.settings && data.settings.autoPredict === true)
            set({ loaded: true, loading: false, autoPredict, error: null })
            stopPredictionsIfDisabled(autoPredict)
            return state
          }).catch(error => {
            set({ loaded: true, loading: false, error: error || { code: 'ERROR' } })
            return state
          }).finally(() => { inflight = null })
          return inflight
        },
        async setAutoPredict(next) {
          const desired = Boolean(next)
          set({ saving: true, error: null })
          try {
            const data = await apiRequest('/settings', { method: 'POST', body: { autoPredict: desired } })
            const autoPredict = Boolean(data && data.settings && data.settings.autoPredict === true)
            set({ loaded: true, saving: false, autoPredict, error: null })
            stopPredictionsIfDisabled(autoPredict)
            return true
          } catch (error) {
            set({ saving: false, error: error || { code: 'ERROR' } })
            return false
          }
        },
        reset() {
          inflight = null
          listeners.clear()
          state = { loaded: false, loading: false, saving: false, autoPredict: false, error: null }
        },
      }
      return store
    }
    const settingsStore = createSettingsStore()
    function useSettingsStore() {
      const [, force] = React.useReducer(n => n + 1, 0)
      React.useEffect(() => settingsStore.subscribe(force), [])
      return settingsStore.getState()
    }

    // ───────────────────────────── next-turn prediction store (per session, memory-only) ─────────────────────────────
    function blocksText(blocks) {
      if (typeof blocks === 'string') return blocks
      if (!Array.isArray(blocks)) return ''
      let out = ''
      for (const b of blocks) {
        if (b && (b.type === 'text' || b.kind === 'text') && typeof b.text === 'string') out += b.text
      }
      return out
    }

    function extractLatestTurn(chat, sessionId) {
      if (!chat || typeof chat !== 'object') return null
      const order = Array.isArray(chat.order) ? chat.order : []
      const getNode = key => (typeof chat.nodes?.get === 'function' ? chat.nodes.get(key) : chat.nodes?.[key])
      let latestNo = -1
      let latestLoc = null
      const turnOrder = chat.timeline && Array.isArray(chat.timeline.turnOrder) ? chat.timeline.turnOrder : null
      if (turnOrder && turnOrder.length > 0) {
        const tail = turnOrder[turnOrder.length - 1]
        if (typeof tail === 'number' && tail >= 1) {
          latestNo = tail
          latestLoc = typeof chat.timeline.turns?.get === 'function'
            ? chat.timeline.turns.get(tail)
            : chat.timeline.turns?.[tail]
        } else if (tail && typeof tail === 'object' && typeof tail.turn === 'number') {
          latestNo = tail.turn
          latestLoc = tail
        }
      }
      for (let i = order.length - 1; i >= 0 && (latestNo < 1 || !latestLoc); i -= 1) {
        const node = getNode(order[i])
        const loc = node && node.location && node.location.turn
        if (loc && typeof loc.turn === 'number' && loc.turn >= 1) {
          if (latestNo < 1 || loc.turn > latestNo) { latestNo = loc.turn; latestLoc = loc }
          else if (loc.turn === latestNo && !latestLoc) { latestLoc = loc }
        }
      }
      if (latestNo < 1) return null
      const status = (latestLoc && latestLoc.status) || 'unknown'
      const turnNodes = []
      for (const key of order) {
        const node = getNode(key)
        if (node && node.location && node.location.turn && node.location.turn.turn === latestNo) turnNodes.push(node)
      }
      const stepOfNode = (node, data) => {
        if (data && Number.isInteger(data.step)) return data.step
        if (node && node.location && Number.isInteger(node.location.step)) return node.location.step
        return null
      }
      const blocksOfAssistant = (data, fn) => {
        if (fn && Array.isArray(fn.blocks) && fn.blocks.length) return fn.blocks
        if (fn && Array.isArray(fn.content) && fn.content.length) return fn.content
        if (data && Array.isArray(data.blocks)) return data.blocks
        return []
      }
      let runningNode = null
      for (let i = turnNodes.length - 1; i >= 0; i -= 1) {
        const node = turnNodes[i]
        if (node.kind === 'assistant-step' && node.data && node.data.status === 'running') { runningNode = node; break }
      }
      let activeStep = null
      let streamingStep = null
      let streamingText = ''
      if (runningNode) {
        activeStep = stepOfNode(runningNode, runningNode.data)
        const blocks = Array.isArray(runningNode.data.blocks) ? runningNode.data.blocks : []
        const hasToolCall = blocks.some(b => b && (b.kind === 'tool-call' || b.type === 'tool-call'))
        const text = blocksText(blocks).trim()
        if (!hasToolCall && text) { streamingStep = activeStep; streamingText = text }
      }
      if (status !== 'closed') {
        return { turn: latestNo, status, endReason: null, endSeq: null, completed: false, key: null,
          activeStep, streamingStep, streamingText, closingStep: null }
      }
      const endEvent = latestLoc && latestLoc.end
      const endReason = endEvent && endEvent.data && endEvent.data.reason ? endEvent.data.reason.kind : null
      let endSeq = endEvent && Number.isInteger(endEvent.seq) ? endEvent.seq : null
      let hasUserPrompt = false
      let closing = null
      for (const node of turnNodes) {
        if (node.kind === 'user') {
          const src = node.data && node.data.source
          if ((!src || src.kind === 'user') && blocksText(node.data && node.data.content).trim()) hasUserPrompt = true
        } else if (node.kind === 'assistant-step') {
          const d = node.data || {}
          const fn = d && d.finalNode
          const settled = Boolean(d && (d.status === 'settled' || fn)) && !(fn && fn.interrupted)
          const txt = blocksText(blocksOfAssistant(d, fn)).trim()
          if (settled && txt) {
            closing = { blocks: blocksOfAssistant(d, fn), finalNode: fn || { seq: null, step: stepOfNode(node, d) }, step: stepOfNode(node, d) }
          }
        } else if (node.kind === 'turn-tail') {
          const candidate = node.data && node.data.closing
          const fn = candidate && candidate.finalNode
          const txt = blocksText(blocksOfAssistant(candidate, fn)).trim()
          if (candidate && fn && !fn.interrupted && txt) {
            closing = { blocks: blocksOfAssistant(candidate, fn), finalNode: fn, step: Number.isInteger(fn.step) ? fn.step : stepOfNode(node, candidate) }
          }
        }
      }
      const closingSeq = closing && closing.finalNode && Number.isInteger(closing.finalNode.seq) ? closing.finalNode.seq : null
      if (endSeq === null) endSeq = closingSeq
      const closingStep = closing ? (Number.isInteger(closing.step) ? closing.step : (Number.isInteger(closing.finalNode?.step) ? closing.finalNode.step : null)) : null
      const hasAssistantReply = Boolean(closing)
      const key = Number.isInteger(endSeq) ? `${sessionId}:${latestNo}:${endSeq}` : null
      const completed = Boolean(status === 'closed' && endReason === 'completed' && hasUserPrompt && hasAssistantReply && key)
      return { turn: latestNo, status, endReason, endSeq, completed, key, activeStep: null,
        streamingStep: null, streamingText: '', closingStep, closingSeq }
    }

    function getPredictionStore(sessionId) {
      let store = predictionStores.get(sessionId)
      if (!store) { store = createPredictionStore(sessionId); predictionStores.set(sessionId, store) }
      return store
    }

    function createPredictionStore(sessionId) {
      const listeners = new Set()
      const attemptedKeys = new Set()
      const prefetches = new Map()
      const prefetchAttempted = new Set()
      let armed = false
      let armedBaselineKey = null
      let requestSeq = 0
      let debounceTimer = null
      let watchdogTimer = null
      let controller = null
      let state = { status: 'idle', turnKey: null, turn: null, endSeq: null, text: null, draftRev: null, span: null }
      const emit = () => { for (const fn of [...listeners]) { try { fn() } catch { /* ignore */ } } }
      const setState = next => { state = next; emit() }
      const clearTimers = () => {
        if (debounceTimer !== null) { clearTimeout(debounceTimer); debounceTimer = null }
        if (watchdogTimer !== null) { clearTimeout(watchdogTimer); watchdogTimer = null }
      }
      const abortActive = () => {
        clearTimers()
        if (controller) { const ac = controller; controller = null; try { ac.abort() } catch { /* ignore */ } }
      }
      const markAttempted = key => {
        if (!key) return
        attemptedKeys.add(key)
        if (attemptedKeys.size > MAX_ATTEMPTED_KEYS) {
          const oldest = attemptedKeys.values().next().value
          if (oldest !== undefined) attemptedKeys.delete(oldest)
        }
      }
      const store = {
        sessionId,
        getState: () => state,
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
        isArmed: () => armed,
        getBaselineKey: () => armedBaselineKey,
        hasAttempted: key => Boolean(key && attemptedKeys.has(key)),
        noteActive(currentCompletedKey) {
          if (!armed) { armed = true; armedBaselineKey = currentCompletedKey || null }
          if (state.status === 'scheduled' || state.status === 'predicting' || state.status === 'suggested') {
            store.dismiss()
          }
        },
        consumeWithoutPredict(turnKey) {
          armed = false
          armedBaselineKey = null
          markAttempted(turnKey)
        },
        getPrefetch(turn, step) {
          if (!Number.isInteger(turn) || !Number.isInteger(step)) return null
          return prefetches.get(`${turn}:s${step}`) || null
        },
        prefetch({ turn, step, assistantText }) {
          if (!Number.isInteger(turn) || !Number.isInteger(step) || typeof assistantText !== 'string') return
          const text = assistantText.trim()
          if (!text) return
          const key = `${turn}:s${step}`
          if (prefetchAttempted.has(key) || prefetches.has(key)) return
          prefetchAttempted.add(key)
          if (prefetchAttempted.size > MAX_ATTEMPTED_KEYS) {
            const oldest = prefetchAttempted.values().next().value
            if (oldest !== undefined) prefetchAttempted.delete(oldest)
          }
          for (const [otherKey, other] of prefetches) {
            if (otherKey !== key && otherKey.startsWith(`${turn}:s`) && other.status === 'pending' && other.controller) {
              try { other.controller.abort() } catch { /* ignore */ }
            }
          }
          const ac = new AbortController()
          const entry = { status: 'pending', text: null, controller: ac, promise: null }
          prefetches.set(key, entry)
          if (prefetches.size > 64) {
            const oldestKey = prefetches.keys().next().value
            if (oldestKey && oldestKey !== key) {
              const old = prefetches.get(oldestKey)
              if (old && old.status === 'pending' && old.controller) { try { old.controller.abort() } catch { /* ignore */ } }
              prefetches.delete(oldestKey)
            }
          }
          const watchdog = setTimeout(() => { try { ac.abort() } catch { /* ignore */ } }, PREDICT_WATCHDOG_MS)
          entry.promise = apiRequest('/predict', {
            method: 'POST', body: { sessionId, turn, endSeq: null, step, assistantText: text }, signal: ac.signal,
          }).then(data => {
            const predicted = data && typeof data.prediction === 'string' ? data.prediction.trim() : ''
            entry.text = predicted || null
          }).catch(() => {
            entry.text = null
          }).finally(() => {
            clearTimeout(watchdog)
            if (entry.status === 'pending') entry.status = 'done'
            entry.controller = null
          })
        },
        abortPrefetch(turn, step) {
          if (!Number.isInteger(turn) || !Number.isInteger(step)) return
          const entry = prefetches.get(`${turn}:s${step}`)
          if (entry && entry.status === 'pending' && entry.controller) {
            try { entry.controller.abort() } catch { /* ignore */ }
          }
        },
        cancelPrefetch() {
          for (const entry of prefetches.values()) {
            if (entry.status === 'pending' && entry.controller) {
              try { entry.controller.abort() } catch { /* ignore */ }
            }
          }
        },
        adoptPrefetch({ turn, step, turnKey, draftRev, canStillPredict, captureSpan }) {
          const entry = prefetches.get(`${turn}:s${step}`)
          if (!entry) return false
          const show = value => {
            const text = typeof value === 'string' ? value.trim() : ''
            if (!text || !canStillPredict()) return false
            abortActive()
            requestSeq += 1
            armed = false
            armedBaselineKey = null
            markAttempted(turnKey)
            const captured = typeof captureSpan === 'function' ? captureSpan() : null
            setState({ status: 'suggested', turnKey, turn, endSeq: null, text, draftRev: captured?.draftRev ?? draftRev, span: captured })
            return true
          }
          if (entry.status === 'done') return show(entry.text)
          if (entry.status !== 'pending') return false
          abortActive()
          requestSeq += 1
          const mySeq = requestSeq
          setState({ status: 'scheduled', turnKey, turn, endSeq: null, text: null, draftRev, span: null })
          entry.promise.then(() => {
            if (requestSeq !== mySeq || state.status !== 'scheduled') return
            if (!show(entry.text)) {
              setState({ status: 'idle', turnKey: null, turn: null, endSeq: null, text: null, draftRev: null, span: null })
            }
          })
          return true
        },
        schedule({ turn, endSeq, turnKey, draftRev, canStillPredict, captureSpan, delayMs = PREDICT_DEBOUNCE_MS }) {
          armed = false
          armedBaselineKey = null
          if (!turnKey || attemptedKeys.has(turnKey)) return
          markAttempted(turnKey)
          abortActive()
          requestSeq += 1
          const mySeq = requestSeq
          setState({ status: 'scheduled', turnKey, turn, endSeq, text: null, draftRev, span: null })
          const run = async () => {
            debounceTimer = null
            if (requestSeq !== mySeq || state.status !== 'scheduled') return
            if (!canStillPredict()) { setState({ status: 'dismissed', turnKey, turn, endSeq, text: null, draftRev: null, span: null }); return }
            const ac = new AbortController()
            controller = ac
            watchdogTimer = setTimeout(() => { try { ac.abort() } catch { /* ignore */ } }, PREDICT_WATCHDOG_MS)
            setState({ status: 'predicting', turnKey, turn, endSeq, text: null, draftRev, span: null })
            try {
              const data = await apiRequest('/predict', { method: 'POST', body: { sessionId, turn, endSeq }, signal: ac.signal })
              if (requestSeq !== mySeq || controller !== ac) return
              clearTimers(); controller = null
              const text = data && typeof data.prediction === 'string' ? data.prediction.trim() : ''
              if (!text || !canStillPredict()) {
                setState({ status: 'idle', turnKey: null, turn: null, endSeq: null, text: null, draftRev: null, span: null })
                return
              }
              const captured = typeof captureSpan === 'function' ? captureSpan() : null
              setState({ status: 'suggested', turnKey, turn, endSeq, text, draftRev: captured?.draftRev ?? draftRev, span: captured })
            } catch {
              if (requestSeq !== mySeq) return
              clearTimers(); if (controller === ac) controller = null
              setState({ status: 'idle', turnKey: null, turn: null, endSeq: null, text: null, draftRev: null, span: null })
            }
          }
          if (delayMs > 0) debounceTimer = setTimeout(run, delayMs)
          else void run()
        },
        accept(insertFn) {
          if (state.status !== 'suggested' || !state.text) return false
          const current = state
          if (!insertFn(current.text, current.span, current.draftRev)) {
            setState({ status: 'dismissed', turnKey: current.turnKey, turn: current.turn, endSeq: current.endSeq, text: null, draftRev: null, span: null })
            return false
          }
          setState({ status: 'accepted', turnKey: current.turnKey, turn: current.turn, endSeq: current.endSeq, text: null, draftRev: null, span: null })
          return true
        },
        dismiss() {
          const hadActive = state.status === 'scheduled' || state.status === 'predicting' || state.status === 'suggested'
          abortActive()
          requestSeq += 1
          if (hadActive) {
            setState({ status: 'dismissed', turnKey: state.turnKey, turn: state.turn, endSeq: state.endSeq, text: null, draftRev: null, span: null })
          }
        },
        dispose() {
          abortActive()
          store.cancelPrefetch()
          requestSeq += 1
          listeners.clear()
        },
      }
      return store
    }
    function usePredictionStore(sessionId) {
      const store = getPredictionStore(sessionId)
      const [, force] = React.useReducer(n => n + 1, 0)
      React.useEffect(() => store.subscribe(force), [store])
      return { store, state: store.getState() }
    }

    function useLayout(fn, deps) {
      return (React.useLayoutEffect || React.useEffect)(fn, deps)
    }

    function hasNativePlaceholder(slots, shortcuts, inputActions) {
      return Boolean(
        slots && slots.spec?.(PLACEHOLDER)?.kind === 'chain'
        && shortcuts && typeof shortcuts.observeFixedInput === 'function'
        && inputActions && typeof inputActions.captureInsertion === 'function'
        && typeof inputActions.insertText === 'function'
      )
    }

    function PredictionPlaceholder({ matched }) {
      const marker = React.useRef(null)
      useLayout(() => {
        const { shortcuts, accept, dismiss } = matched
        const el = marker.current
        if (!el || !shortcuts || typeof shortcuts.observeFixedInput !== 'function') return
        const scroll = el.closest?.('[data-input-scroll]')
        const card = el.closest?.('[data-composer-card]')
        const editor = matched.editor
          || scroll?.querySelector?.('[data-composer-input]')
          || card?.querySelector?.('[data-composer-input]')
        // Only the elected, mounted placeholder may consume a key. DSH arbitrates
        // completion menus and composition before dispatching fixed shortcuts.
        if (!editor || !editor.closest?.('[data-input-scroll]')?.contains?.(el)) return
        return shortcuts.observeFixedInput(input => {
          if (input.type !== 'keydown') return
          const { context, gesture } = input
          if (context.target !== editor || context.modal !== null || context.region !== 'editable'
            || gesture.defaultPrevented || gesture.composing || gesture.repeat || gesture.shift
            || gesture.control || gesture.alt || gesture.meta || !editor.isContentEditable
            || editor.hasAttribute('data-composer-composing') || !el.isConnected) return
          if (gesture.code !== 'Tab' && gesture.code !== 'Escape') return
          if (gesture.code === 'Tab') {
            if (!accept()) return
            input.consume()
            return
          }
          input.consume()
          dismiss()
        })
      }, [matched])
      return h('span', { ref: marker, className: 'dshpe-prediction' },
        h('span', null, matched.text), h('small', null, matched.keys))
    }

    function PredictionController(props) {
      const { sessionId, draft, draftRev, eligible, enhanceBusy, inputActions, slots, shortcuts, t, useSession, useChat } = props
      const chat = typeof useChat === 'function' ? useChat(s => s) : null
      const sessionBusy = typeof useSession === 'function'
        ? useSession(s => Boolean(s.running || s.removed || (s.pendingSubmissions && s.pendingSubmissions.length > 0)))
        : false
      const sessionRemoved = typeof useSession === 'function' ? useSession(s => Boolean(s.removed)) : false
      const settings = useSettingsStore()
      const { store: predStore, state: predState } = usePredictionStore(sessionId)
      const latestTurn = React.useMemo(() => extractLatestTurn(chat, sessionId), [chat, sessionId])
      const nativePlaceholder = hasNativePlaceholder(slots, shortcuts, inputActions)
      const liveRef = React.useRef(null)
      liveRef.current = { eligible, draft, draftRev, autoPredict: settings.autoPredict, sessionBusy, enhanceBusy }

      React.useEffect(() => { void settingsStore.ensureLoaded() }, [])
      React.useEffect(() => () => { predStore.dismiss() }, [predStore])

      React.useEffect(() => {
        if (sessionRemoved || !settings.autoPredict || enhanceBusy || !eligible
          || (predState.status === 'suggested' && (draft !== '' || (predState.draftRev !== null && draftRev !== predState.draftRev)))) {
          predStore.dismiss()
          if (sessionRemoved || !settings.autoPredict || enhanceBusy || !eligible) predStore.cancelPrefetch()
        }
        if (sessionBusy || (latestTurn && latestTurn.status === 'open')) {
          predStore.noteActive(latestTurn && latestTurn.completed ? latestTurn.key : null)
          if (settings.loaded && settings.autoPredict && eligible && !enhanceBusy && !sessionRemoved
            && latestTurn && latestTurn.status !== 'closed') {
            if (latestTurn.streamingText && Number.isInteger(latestTurn.streamingStep)) {
              predStore.prefetch({
                turn: latestTurn.turn, step: latestTurn.streamingStep, assistantText: latestTurn.streamingText,
              })
            } else if (Number.isInteger(latestTurn.activeStep)) {
              predStore.abortPrefetch(latestTurn.turn, latestTurn.activeStep)
            }
          }
          return
        }
        if (predStore.isArmed() && latestTurn && latestTurn.status === 'closed' && latestTurn.key !== predStore.getBaselineKey()) {
          const pendingForTurn = (predState.status === 'scheduled' || predState.status === 'predicting' || predState.status === 'suggested')
            && predState.turnKey === latestTurn.key
          if (settings.loaded && settings.autoPredict && latestTurn.completed && eligible && !enhanceBusy && !sessionRemoved
            && !predStore.hasAttempted(latestTurn.key) && !pendingForTurn) {
            const expectedRev = draftRev
            const canStillPredict = () => {
              const c = liveRef.current
              return Boolean(c && c.autoPredict && c.eligible && !c.sessionBusy && !c.enhanceBusy
                && c.draft === '' && c.draftRev === expectedRev)
            }
            const captureSpan = () => (inputActions && typeof inputActions.captureInsertion === 'function'
              ? inputActions.captureInsertion() : null)
            const prefetched = Number.isInteger(latestTurn.closingStep)
              ? predStore.getPrefetch(latestTurn.turn, latestTurn.closingStep) : null
            if (prefetched && predStore.adoptPrefetch({
              turn: latestTurn.turn, step: latestTurn.closingStep, turnKey: latestTurn.key,
              draftRev: expectedRev, canStillPredict, captureSpan,
            })) return
            predStore.schedule({
              turn: latestTurn.turn, endSeq: latestTurn.endSeq, turnKey: latestTurn.key, draftRev: expectedRev,
              canStillPredict, captureSpan,
            })
          } else {
            predStore.consumeWithoutPredict(latestTurn.key)
          }
        }
      }, [predStore, predState.status, predState.draftRev, settings.loaded, settings.autoPredict,
        sessionBusy, sessionRemoved, eligible, enhanceBusy, latestTurn, draft, draftRev, inputActions, predState.turnKey])

      const acceptPrediction = React.useCallback(() => predStore.accept((text, span, expectedRev) => {
        const live = liveRef.current
        if (!live || live.draft !== '' || (expectedRev !== null && live.draftRev !== expectedRev)) return false
        if (span && inputActions && typeof inputActions.insertText === 'function') {
          return Boolean(inputActions.insertText(text, span))
        }
        if (inputActions && typeof inputActions.setDraft === 'function') {
          inputActions.setDraft(text)
          return true
        }
        return false
      }), [predStore, inputActions])

      const showing = predState.status === 'suggested' && Boolean(predState.text)
        && eligible && !sessionBusy && !enhanceBusy && settings.autoPredict
      useLayout(() => {
        if (!nativePlaceholder || !showing) return undefined
        const matched = {
          text: predState.text, keys: t('prediction.keys'), shortcuts,
          accept: acceptPrediction, dismiss: () => predStore.dismiss(),
        }
        return slots.inject(PLACEHOLDER, () => slots.register({
          name: PLACEHOLDER, select: owner => owner.sessionId === sessionId ? matched : null,
        }, PredictionPlaceholder))
      }, [nativePlaceholder, showing, predState.text, slots, shortcuts, sessionId, t, acceptPrediction, predStore])

      if (!nativePlaceholder || !showing) return null
      return h('button', {
        type: 'button', className: 'dshpe-trigger dshpe-pred-accept',
        title: t('prediction.acceptTitle'), 'aria-label': t('prediction.acceptTitle'),
        onClick: event => {
          if (acceptPrediction()) {
            const editor = event.currentTarget?.closest?.('[data-composer-card]')?.querySelector?.('[data-composer-input]')
            editor?.focus?.({ preventScroll: true })
          }
        },
      }, h(SparkleIcon, { size: 12 }), h('span', null, t('prediction.accept')))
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
      const queued = useInput(s => s.queue?.length > 0)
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
      const eligibleForPredict = kind === 'empty' && draft === '' && !queued && phase === 'plain'
      const enhanceBusy = state.status !== 'idle' || Boolean(state.applied)
      return h('span', { className: 'dshpe-trigger-wrap' },
        h(PredictionController, {
          ...props, draft, draftRev, eligible: eligibleForPredict, enhanceBusy,
        }),
        h('button', {
          type: 'button', className: 'dshpe-trigger', disabled,
          title, 'aria-label': ariaLabel, 'aria-busy': loading ? 'true' : undefined,
          onClick: () => { if (!disabled) void runEnhance(store, draft, draftRev) },
        }, h(SparkleIcon, { size: 14 }), h('span', null, loading ? t('trigger.loading') : t('trigger.label'))),
        shortReason ? h('span', { className: 'dshpe-block-hint', title: blockedReason }, shortReason) : null)
    }

    // ───────────────────────────── preview card above the composer ─────────────────────────────
    function PredictionFallbackBar(props) {
      const { text, onAccept, onDismiss, shortcuts, t } = props
      const barRef = React.useRef(null)
      React.useEffect(() => {
        if (shortcuts && typeof shortcuts.observeFixedInput === 'function') {
          return shortcuts.observeFixedInput(input => {
            if (input.type !== 'keydown') return
            const { context, gesture } = input
            if (context.modal !== null || context.region !== 'editable'
              || gesture.defaultPrevented || gesture.composing || gesture.repeat
              || gesture.shift || gesture.control || gesture.alt || gesture.meta) return
            if (gesture.code === 'Tab') { if (onAccept()) input.consume(); return }
            if (gesture.code === 'Escape') { input.consume(); onDismiss() }
          })
        }
        if (typeof document === 'undefined') return undefined
        const onKeyDown = event => {
          if (event.defaultPrevented || event.isComposing || event.repeat
            || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return
          const target = event.target
          if (!target || !target.isContentEditable || !target.hasAttribute?.('data-composer-input')) return
          if (target.hasAttribute('data-composer-composing')) return
          if (event.code === 'Tab' || event.key === 'Tab') {
            if (onAccept()) { event.preventDefault(); event.stopPropagation() }
          } else if (event.code === 'Escape' || event.key === 'Escape') {
            event.preventDefault(); event.stopPropagation(); onDismiss()
          }
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => document.removeEventListener('keydown', onKeyDown, true)
      }, [shortcuts, onAccept, onDismiss])
      return h('div', { ref: barRef, className: 'dshpe-dock-wrap' },
        h('div', { className: 'dshpe-pred-bar', role: 'region', 'aria-label': t('prediction.barLabel') },
          h(SparkleIcon, { size: 13 }),
          h('span', { className: 'dshpe-pred-bar-text' }, text),
          h('button', { type: 'button', className: 'dshpe-btn dshpe-pred-bar-accept', onClick: onAccept }, t('prediction.accept')),
          h('button', { type: 'button', className: 'dshpe-linkbtn dshpe-pred-bar-close', 'aria-label': t('prediction.dismissAria'), onClick: onDismiss }, '×')))
    }
    function AppliedStrip(props) {
      const { onRevert, t } = props
      return h('div', { className: 'dshpe-dock-wrap' },
        h(PeStage, { tone: 'applied' },
          h(PeGlass, { as: 'div', role: 'status', 'aria-live': 'polite', className: 'dshpe-pe-applied', fxTilt: 1.2 },
            h('span', { className: 'dshpe-pe-applied-dot', 'aria-hidden': 'true' }),
            h('span', { className: 'dshpe-pe-applied-text' }, t('applied.status')),
            h('span', { className: 'dshpe-pe-applied-spacer' }),
            h('button', { type: 'button', className: 'dshpe-pe-revert', onClick: onRevert },
              h(PeIcon, { name: 'undo', size: 13 }), t('action.revert')))))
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
      const { store: predStore, state: predState } = usePredictionStore(sessionId)
      const queued = useInput(s => s.queue?.length > 0)
      const nativePlaceholder = hasNativePlaceholder(props.slots, props.shortcuts, inputActions)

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
          h(PeStage, { tone: 'loading' },
            h(PeGlass, { as: 'section', className: 'dshpe-pe-surface dshpe-pe-surface--compact', 'aria-label': t('preview.title'), 'aria-busy': 'true', fxTilt: 1.0 },
              h('div', { className: 'dshpe-pe-compact-head' },
                h('span', { className: 'dshpe-pe-title-mark', 'aria-hidden': 'true' }, h(SparkleIcon, { size: 15 })),
                h('span', { className: 'dshpe-pe-compact-title' }, t('preview.title'))),
              h('div', { className: 'dshpe-pe-loading' },
                h(Spinner),
                h('div', { className: 'dshpe-pe-loading-copy' },
                  h('p', { className: 'dshpe-pe-loading-title' }, t('preview.loadingTitle')),
                  h('p', { className: 'dshpe-pe-loading-sub' }, t('preview.loadingHint'))),
                h('button', { type: 'button', className: 'dshpe-pe-btn dshpe-pe-btn--glass', onClick: () => store.cancel() }, t('preview.cancel'))))))
      }

      if (state.status === 'error') {
        const kindNow = classifyDraft({ draft, phase, claim, attachmentIds, occurrences })
        const retryable = kindNow === 'plain'
        return h('div', { className: 'dshpe-dock-wrap' },
          h(PeStage, { tone: 'error' },
            h(PeGlass, { as: 'section', role: 'alert', className: 'dshpe-pe-surface dshpe-pe-surface--compact', 'aria-label': t('preview.title'), fxTilt: 1.0 },
              h('div', { className: 'dshpe-pe-compact-head' },
                h('span', { className: 'dshpe-pe-title-mark', 'aria-hidden': 'true' }, h(PeIcon, { name: 'info', size: 15 })),
                h('span', { className: 'dshpe-pe-compact-title' }, t('error.title'))),
              h('p', { className: 'dshpe-pe-error-text' }, errorText(state.error, t)),
              h('div', { className: 'dshpe-pe-foot dshpe-pe-foot--end' },
                h('div', { className: 'dshpe-pe-actions' },
                  retryable ? h('button', { type: 'button', className: 'dshpe-pe-btn dshpe-pe-btn--primary', onClick: () => { void runEnhance(store, draft, draftRev) } }, t('error.retry')) : null,
                  h('button', { type: 'button', className: 'dshpe-pe-btn dshpe-pe-btn--glass', onClick: () => store.dismiss() }, t('error.close')))))))
      }

      if (state.status === 'preview' && state.result && !stale) {
        const result = state.result
        const meta = result.meta || {}
        const aux = meta.auxModel || {}
        const auxLabel = [aux.provider, aux.model].filter(Boolean).join('/') + (aux.reasoningEffort ? ' · ' + aux.reasoningEffort : '')
        const metaChips = []
        metaChips.push(h('li', { key: 'archive', className: 'dshpe-pe-chipmeta' },
          meta.archiveApplied
            ? tr(t, meta.archiveKind === 'baseline' ? 'preview.metaArchiveBaseline' : 'preview.metaArchive', { version: meta.archiveVersion ?? '?' })
            : t('preview.metaGeneric')))
        if (meta.targetModel) metaChips.push(h('li', { key: 'target', className: 'dshpe-pe-chipmeta' }, tr(t, 'preview.metaTarget', { target: meta.targetModel })))
        if (auxLabel) metaChips.push(h('li', { key: 'aux', className: 'dshpe-pe-chipmeta', title: auxLabel }, tr(t, 'preview.metaAux', { model: auxLabel })))
        return h(EnhancePreview, {
          result, metaChips, t,
          onApply: applyResult,
          onRegenerate: () => { void runEnhance(store, result.original, result.rev) },
          onCancel: () => store.dismiss(),
        })
      }

      if (applied && applied.rev !== null && draft === applied.enhanced && draftRev === applied.rev) {
        return h(AppliedStrip, { applied, onRevert: revert, t })
      }
      const emptyNow = draft === '' && phase === 'plain' && !claim && !queued
        && !(attachmentIds && attachmentIds.length) && !(occurrences && occurrences.length)
      if (!nativePlaceholder && state.status === 'idle' && predState.status === 'suggested' && predState.text && emptyNow) {
        const acceptFallback = () => {
          predStore.accept((text, span, expectedRev) => {
            if (draft !== '' || (expectedRev !== null && draftRev !== expectedRev)) return false
            if (span && inputActions && typeof inputActions.insertText === 'function') return Boolean(inputActions.insertText(text, span))
            if (inputActions && typeof inputActions.setDraft === 'function') { inputActions.setDraft(text); return true }
            return false
          })
        }
        return h(PredictionFallbackBar, {
          text: predState.text, shortcuts: props.shortcuts, t, onAccept: acceptFallback, onDismiss: () => predStore.dismiss(),
        })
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
          return h('div', { className: 'dshpe-pe-turn' },
            h(PeStage, { tone: 'tail' },
              h(PeGlass, { as: 'div', role: 'status', 'aria-live': 'polite', className: 'dshpe-pe-tail', fxTilt: 1.2 },
                h('span', { className: 'dshpe-pe-tail-mark dshpe-pe-tail-mark--done', 'aria-hidden': 'true' }, h(PeIcon, { name: 'check', size: 15 })),
                h('div', { className: 'dshpe-pe-tail-copy' },
                  h('strong', { className: 'dshpe-pe-tail-title' }, tr(t, 'calibration.done', { version: status.calibratedVersion })),
                  h('span', { className: 'dshpe-pe-tail-sub' }, status.calibratedIsCurrent
                    ? t('calibration.doneCurrent')
                    : tr(t, 'calibration.doneNotCurrent', { active: activeVersion }))))))
        }
        return h('div', { className: 'dshpe-pe-turn' },
          h(PeStage, { tone: 'tail' },
            h(PeGlass, { as: 'div', className: 'dshpe-pe-tail', fxTilt: 1.2 },
              h('span', { className: 'dshpe-pe-tail-mark', 'aria-hidden': 'true' }, h(SparkleIcon, { size: 15 })),
              h('div', { className: 'dshpe-pe-tail-copy' },
                h('strong', { className: 'dshpe-pe-tail-title' }, tr(t, 'calibration.usedEnhanced', { version: variant }))),
              h('button', {
                type: 'button', className: 'dshpe-pe-tail-cta', title: t('calibration.openTitle'),
                onClick: () => { setPhase('confirm'); requestAuxPreview() },
              }, h('span', null, t('calibration.open')), h(PeIcon, { name: 'arrowRight', size: 14 })))))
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
        return h(PeCalFrame, { label: t('calibration.confirmTitle') },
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
        return h(PeCalFrame, { label: t('calibration.running'), busy: true },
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
          return h(PeCalFrame, { label: t('calibration.draftTitle') },
            h('div', { className: 'dshpe-head' },
              h('div', { className: 'dshpe-cal-title' }, h(SparkleIcon, { size: 14 }), t('calibration.draftTitle')),
              h('div', { className: 'dshpe-meta' }, chips)),
            h('div', { className: 'dshpe-warn' }, t('calibration.noChange')),
            h('div', { className: 'dshpe-section' }, h('div', { className: 'dshpe-label' }, t('calibration.note')), h('pre', { className: 'dshpe-explain', tabIndex: 0 }, proposal.note || '')),
            h('div', { className: 'dshpe-section' }, h('div', { className: 'dshpe-label' }, t('calibration.evidence')), h('pre', { className: 'dshpe-explain', tabIndex: 0 }, proposal.evidence || '')),
            h('div', { className: 'dshpe-foot' },
              h('button', { type: 'button', className: 'dshpe-primary', onClick: discard }, t('calibration.noChangeClose'))))
        }
        return h(PeCalFrame, { label: t('calibration.draftTitle') },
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
        return h(PeCalFrame, { label: t('calibration.errTitle'), role: 'alert' },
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

    // ───────────────────────────── bundle settings page: prediction + profile + versions ─────────────────────────────
    function SettingsPanel(props) {
      if (props.view === 'summary') return h('span', null, props.t('settings.summary'))
      return h('div', { className: 'dshpe-settings-stack' },
        h(PredictionSettingsSection, { t: props.t }),
        h(SettingsPage, { t: props.t }))
    }

    function PredictionSettingsSection(props) {
      const { t } = props
      const settings = useSettingsStore()
      React.useEffect(() => { void settingsStore.ensureLoaded() }, [])
      const disabled = settings.loading || settings.saving
      const checked = settings.autoPredict === true
      return h('section', { className: 'dshpe-settings', 'aria-label': t('settings.predictTitle'), 'aria-busy': disabled ? 'true' : undefined },
        h('div', { className: 'dshpe-settings-row dshpe-settings-toggle-row' },
          h('div', { className: 'dshpe-settings-toggle-copy' },
            h('h3', null, t('settings.predictTitle')),
            h('div', { className: 'dshpe-settings-toggle-label' }, t('settings.predictToggle')),
            h('p', { className: 'dshpe-note' }, t('settings.predictDesc'))),
          h('button', {
            type: 'button', role: 'switch', 'aria-checked': checked ? 'true' : 'false',
            'aria-label': t('settings.predictToggle'),
            className: 'dshpe-switch' + (checked ? ' is-on' : ''), disabled,
            onClick: () => { if (!disabled) void settingsStore.setAutoPredict(!checked) },
          }, h('span', { className: 'dshpe-switch-thumb', 'aria-hidden': 'true' }))),
        h('div', { className: 'dshpe-warn' }, t('settings.predictPrivacy')),
        h('p', { className: 'dshpe-note' }, t('settings.predictModelHint')),
        settings.saving ? h('div', { className: 'dshpe-note' }, t('settings.predictSaving')) : null,
        settings.error ? h('div', { className: 'dshpe-error-text', role: 'alert' },
          t('settings.predictError') + '：' + errorText(settings.error, t)) : null)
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
.dshpe-prediction{display:flex;align-items:baseline;gap:12px;min-width:0}
.dshpe-prediction>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshpe-prediction>small{flex:none;font-size:12px;opacity:.75}
.dshpe-pred-accept{padding:0 8px}
.dshpe-pred-bar{display:flex;align-items:center;gap:8px;padding:6px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg,10px);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:1.45}
.dshpe-pred-bar .dshpe-spark{color:var(--dsw-alias-brand-primary,#FF7A3D)}
.dshpe-pred-bar-text{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary)}
.dshpe-pred-bar-accept{min-height:24px;padding:0 8px;font-size:11.5px}
.dshpe-pred-bar-close{min-height:24px;padding:0 6px;font-size:14px;line-height:1}
.dshpe-settings-stack{display:flex;flex-direction:column;gap:12px;width:100%}
.dshpe-settings-toggle-row{align-items:center}
.dshpe-settings-toggle-copy{flex:1 1 240px;min-width:0;display:flex;flex-direction:column;gap:3px}
.dshpe-settings-toggle-label{font-size:12.5px;font-weight:500;color:var(--dsw-alias-label-primary)}
.dshpe-switch{position:relative;flex:none;width:40px;height:22px;padding:0;border:1px solid var(--dsw-alias-border-l2,var(--dsw-alias-border-l1));border-radius:999px;background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base));cursor:pointer;transition:background-color .18s ease,border-color .18s ease}
.dshpe-switch.is-on{background:var(--dsw-alias-brand-primary,#FF7A3D);border-color:var(--dsw-alias-brand-primary,#FF7A3D)}
.dshpe-switch:disabled{opacity:.5;cursor:not-allowed}
.dshpe-switch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#FF7A3D);outline-offset:2px}
.dshpe-switch-thumb{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-label-primary-inverted,#fff);box-shadow:0 1px 3px rgba(0,0,0,.22);transition:transform .18s ease}
.dshpe-switch.is-on .dshpe-switch-thumb{transform:translateX(18px)}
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

/* ── Prompt Atelier conversation UI: preview dock, applied strip, calibration tail ── */
.dshpe-trigger .dshpe-spark{color:#FF7A3D}
.dshpe-trigger:focus-visible{outline-color:#FF7A3D}
.dshpe-pe-stage{--dshpe-accent:#FF7A3D;--dshpe-accent-rgb:255,122,61;--dshpe-ink:#2b1a12;--dshpe-ink-soft:rgba(48,29,18,.9);--dshpe-ink-muted:rgba(52,31,20,.86);--dshpe-ink-faint:rgba(62,38,23,.74);--dshpe-radius:28px;--dshpe-base-top:60%;color-scheme:light;position:relative;box-sizing:border-box;width:100%;max-width:860px;margin:0 auto;padding:10px 14px 34px;overflow:hidden;isolation:isolate;container-type:inline-size;container-name:dshpe-stage;border-radius:var(--dshpe-radius);color:var(--dshpe-ink);background:radial-gradient(110% 120% at 8% -12%,#fff2e7 0%,rgba(255,235,219,0) 62%),radial-gradient(92% 110% at 102% 6%,#ffc4a0 0%,rgba(255,196,160,0) 62%),radial-gradient(110% 130% at 50% 112%,#ffad7e 0%,rgba(255,173,126,0) 66%),linear-gradient(135deg,#ffe3cf 0%,#f7be9e 46%,#ffcead 100%);box-shadow:0 30px 64px -36px rgba(55,22,8,.62),0 8px 22px -16px rgba(55,22,8,.3),inset 0 1px 0 rgba(255,255,255,.62);font-family:"Segoe UI Variable Text","Segoe UI","PingFang SC","HarmonyOS Sans SC","Microsoft YaHei UI","Microsoft YaHei","Noto Sans SC",sans-serif;font-size:13px;line-height:1.5;letter-spacing:normal;text-align:left}
.dshpe-pe-stage--applied,.dshpe-pe-stage--tail{--dshpe-base-top:40%}
.dshpe-pe-stage--loading,.dshpe-pe-stage--error{--dshpe-base-top:44%}
.dshpe-pe-stage--panel{--dshpe-base-top:57%}
.dshpe-pe-stage--preview{--dshpe-base-top:calc(100% - 96px);padding-bottom:52px}
.dshpe-pe-stage::before,.dshpe-pe-stage::after{content:"";position:absolute;z-index:0;border-radius:50%;pointer-events:none;filter:blur(34px);opacity:.78}
.dshpe-pe-stage::before{width:420px;height:320px;left:-140px;top:-180px;background:radial-gradient(circle at 45% 45%,rgba(255,249,241,.97),rgba(255,222,198,.62) 50%,rgba(255,212,180,0) 72%)}
.dshpe-pe-stage::after{width:320px;height:280px;right:-110px;top:12%;background:radial-gradient(circle at 42% 42%,rgba(255,193,150,.82),rgba(255,168,121,.34) 48%,rgba(255,168,121,0) 72%);opacity:.62}
.dshpe-pe-stage--preview::before{animation:dshpe-pe-drift-a 26s ease-in-out infinite alternate}
.dshpe-pe-stage--preview::after{animation:dshpe-pe-drift-b 32s ease-in-out infinite alternate}
@keyframes dshpe-pe-drift-a{from{transform:translate3d(0,0,0) scale(1)}to{transform:translate3d(28px,16px,0) scale(1.08)}}
@keyframes dshpe-pe-drift-b{from{transform:translate3d(0,0,0) scale(1.04)}to{transform:translate3d(-24px,14px,0) scale(.94)}}
.dshpe-pe-base{position:absolute;z-index:1;left:4px;right:4px;top:var(--dshpe-base-top);bottom:4px;overflow:hidden;border-radius:var(--dshpe-radius);border:1px solid rgba(255,255,255,.13);background:radial-gradient(60% 160% at 8% 112%,rgba(255,122,61,.24) 0%,rgba(255,122,61,0) 66%),radial-gradient(45% 130% at 96% 0%,rgba(255,176,125,.13) 0%,rgba(255,176,125,0) 72%),linear-gradient(135deg,#34231b 0%,#21140e 50%,#2c1a13 100%);box-shadow:0 26px 48px -26px rgba(46,19,4,.66),inset 0 1px 0 rgba(255,255,255,.16);transition:box-shadow .45s cubic-bezier(.2,.8,.2,1),border-color .45s ease}
.dshpe-pe-glass{position:relative;z-index:2;box-sizing:border-box;min-width:0;border-radius:var(--dshpe-radius);border:1px solid rgba(255,255,255,.78);color:var(--dshpe-ink);background:linear-gradient(140deg,rgba(255,255,255,.7) 0%,rgba(255,248,242,.52) 48%,rgba(255,247,240,.6) 100%);box-shadow:0 30px 64px -36px rgba(113,52,23,.46),0 8px 22px -14px rgba(115,54,25,.17),inset 0 1px 0 rgba(255,255,255,.84);-webkit-backdrop-filter:blur(26px) saturate(145%);backdrop-filter:blur(26px) saturate(145%);transition:box-shadow .45s cubic-bezier(.2,.8,.2,1),border-color .45s ease}
.dshpe-pe-glass.is-hover{border-color:rgba(255,255,255,.95);box-shadow:0 38px 72px -34px rgba(105,46,19,.44),0 14px 30px -18px rgba(115,53,23,.22),inset 0 1px 0 rgba(255,255,255,.92)}
.dshpe-pe-base.is-hover{border-color:rgba(255,255,255,.23);box-shadow:0 30px 58px -26px rgba(45,19,4,.74),inset 0 1px 0 rgba(255,255,255,.2)}
[data-dshpe-fx] > .dshpe-pe-glow{position:absolute;inset:0;z-index:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .36s ease;background:radial-gradient(260px circle at var(--mx,50%) var(--my,50%),rgba(255,255,255,.9) 0%,rgba(255,222,196,.52) 24%,rgba(255,122,61,.18) 50%,rgba(255,122,61,0) 74%)}
[data-dshpe-fx].is-hover > .dshpe-pe-glow{opacity:1}
[data-dshpe-fx] > .dshpe-pe-rim{position:absolute;inset:0;z-index:5;padding:1.4px;border-radius:inherit;pointer-events:none;opacity:0;background:radial-gradient(var(--rim-r,260px) circle at var(--rim-x,50%) var(--rim-y,50%),rgba(255,255,255,1) 0%,rgba(255,238,222,.98) 20%,rgba(255,255,255,.78) 44%,rgba(255,255,255,0) 78%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude}
.dshpe-pe-base > .dshpe-pe-glow{background:radial-gradient(320px circle at var(--mx,50%) var(--my,50%),rgba(255,176,128,.26) 0%,rgba(255,122,61,.11) 42%,rgba(255,122,61,0) 72%)}
.dshpe-pe-base > .dshpe-pe-rim{background:radial-gradient(240px circle at var(--rim-x,50%) var(--rim-y,50%),rgba(255,221,194,.98) 0%,rgba(255,166,112,.58) 27%,rgba(255,255,255,0) 72%)}
.dshpe-pe-base > .dshpe-pe-base-note{position:absolute;z-index:2;left:28px;right:28px;bottom:13px;display:flex;align-items:center;gap:8px;color:rgba(255,243,233,.9);font-family:"Segoe UI Variable Text","Segoe UI","PingFang SC","HarmonyOS Sans SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif;font-size:11.5px;font-weight:500;line-height:1.45;letter-spacing:.01em;white-space:normal;pointer-events:none}
.dshpe-pe-base-note .dshpe-pe-ic{flex:none;color:var(--dshpe-accent)}
.dshpe-pe-base-mark{flex:none;margin-left:auto;display:inline-flex;color:var(--dshpe-accent);opacity:.8}
[data-dshpe-fx] > :not(.dshpe-pe-glow):not(.dshpe-pe-rim):not(.dshpe-pe-base-note){position:relative;z-index:1}
.dshpe-pe-surface{--dshpe-surface-pb:22px;display:flex;flex-direction:column;max-height:min(60vh,760px);overflow:hidden;padding:22px 26px var(--dshpe-surface-pb);font-size:13px}
.dshpe-pe-stage--preview .dshpe-pe-surface{--dshpe-surface-pb:46px}
.dshpe-pe-surface--compact{max-height:none;padding:17px 22px 18px;background:linear-gradient(140deg,rgba(255,255,255,.84) 0%,rgba(255,248,242,.72) 48%,rgba(255,247,240,.78) 100%)}
.dshpe-pe-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px 16px;flex:none}
.dshpe-pe-heading{flex:1 1 340px;min-width:0}
.dshpe-pe-title-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-width:0}
.dshpe-pe-title-mark{width:28px;height:28px;flex:none;display:grid;place-items:center;border-radius:var(--dshpe-radius);background:var(--dshpe-accent);color:var(--dshpe-ink);box-shadow:0 7px 14px -7px rgba(var(--dshpe-accent-rgb),.72),inset 0 1px 0 rgba(255,255,255,.4)}
.dshpe-pe-title-mark .dshpe-spark{color:var(--dshpe-ink)}
.dshpe-pe-title{margin:0;padding:0;color:var(--dshpe-ink);font-size:18px;font-weight:650;line-height:1.3;letter-spacing:-.015em;white-space:nowrap}
.dshpe-pe-state{display:inline-flex;align-items:center;gap:5px;min-height:24px;padding:0 9px;border-radius:var(--dshpe-radius);border:1px solid rgba(255,255,255,.6);background:rgba(255,255,255,.28);color:var(--dshpe-ink-muted);font-size:10.3px;font-weight:600;line-height:1;white-space:nowrap}
.dshpe-pe-state i{width:6px;height:6px;flex:none;border-radius:50%;background:var(--dshpe-accent);box-shadow:0 0 0 3px rgba(var(--dshpe-accent-rgb),.13)}
.dshpe-pe-subtitle{max-width:510px;margin:7px 0 0;color:var(--dshpe-ink-muted);font-size:12.2px;line-height:1.55}
.dshpe-pe-compact-head{display:flex;align-items:center;gap:8px;min-width:0}
.dshpe-pe-compact-title{color:var(--dshpe-ink);font-size:15px;font-weight:650;line-height:1.35;letter-spacing:-.01em;white-space:nowrap}
.dshpe-pe-menu{position:relative;flex:none;display:inline-flex;align-items:center;max-width:100%;padding:4px;overflow:hidden;isolation:isolate;border-radius:var(--dshpe-radius);border:1px solid rgba(255,255,255,.6);background:rgba(255,247,240,.28);box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 10px 24px -18px rgba(112,54,26,.32);-webkit-backdrop-filter:blur(16px) saturate(130%);backdrop-filter:blur(16px) saturate(130%)}
.dshpe-pe-pill{position:absolute;z-index:0;top:4px;left:0;width:0;height:calc(100% - 8px);border-radius:var(--dshpe-radius);border:1px solid rgba(255,255,255,.95);background:linear-gradient(145deg,rgba(255,255,255,.86) 0%,rgba(255,250,246,.5) 52%,rgba(255,255,255,.62) 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.96),inset 0 -1px 0 rgba(255,255,255,.22),0 8px 18px -10px rgba(108,52,24,.38);-webkit-backdrop-filter:blur(18px) saturate(145%);backdrop-filter:blur(18px) saturate(145%);pointer-events:none;will-change:transform,width}
.dshpe-pe-tab{position:relative;z-index:1;height:44px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 15px;border:0;border-radius:var(--dshpe-radius);background:transparent;color:var(--dshpe-ink-muted);font:inherit;font-size:12.8px;font-weight:600;line-height:1;letter-spacing:.01em;white-space:nowrap;cursor:pointer;transition:color .26s ease;-webkit-tap-highlight-color:transparent}
.dshpe-pe-tab:hover,.dshpe-pe-tab.is-active{color:var(--dshpe-ink)}
.dshpe-pe-tab-dot{width:5px;height:5px;flex:none;border-radius:50%;background:var(--dshpe-accent);opacity:0;transform:scale(.3);transition:opacity .25s ease,transform .38s cubic-bezier(.34,1.56,.64,1)}
.dshpe-pe-tab.is-active .dshpe-pe-tab-dot{opacity:1;transform:scale(1)}
.dshpe-pe-body{flex:1 1 auto;display:flex;flex-direction:column;gap:12px;min-height:0;margin-top:14px;padding-right:3px;overflow-y:auto;outline:none;scrollbar-width:thin;scrollbar-color:rgba(140,82,48,.35) transparent}
.dshpe-pe-insight{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border-radius:var(--dshpe-radius);border:1px solid rgba(255,255,255,.6);background:linear-gradient(112deg,rgba(255,255,255,.44),rgba(255,235,221,.34) 54%,rgba(var(--dshpe-accent-rgb),.09));box-shadow:inset 0 1px 0 rgba(255,255,255,.55)}
.dshpe-pe-insight-icon{width:30px;height:30px;flex:none;display:grid;place-items:center;border-radius:var(--dshpe-radius);border:1px solid rgba(255,255,255,.56);background:rgba(var(--dshpe-accent-rgb),.12);color:var(--dshpe-accent);box-shadow:inset 0 1px 0 rgba(255,255,255,.45)}
.dshpe-pe-insight-icon .dshpe-spark{color:var(--dshpe-accent)}
.dshpe-pe-insight-copy{flex:1;min-width:0}
.dshpe-pe-micro{margin:0 0 2px;color:var(--dshpe-ink-muted);font-size:10.5px;font-weight:600;line-height:1.4;letter-spacing:.06em}
.dshpe-pe-insight-text{margin:0;color:var(--dshpe-ink-soft);font-size:12.6px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
.dshpe-pe-view{min-width:0}
.dshpe-pe-view-stack{--dshpe-view-mode:wide;position:relative;display:block;min-width:0;height:auto;overflow:hidden;transition:height .32s cubic-bezier(.2,.8,.2,1)}
.dshpe-pe-view-layer{position:absolute;top:0;left:0;right:0;min-width:0;visibility:hidden;opacity:0;pointer-events:none}
.dshpe-pe-view-layer.is-active{visibility:visible;opacity:1;pointer-events:auto;animation:dshpe-pe-rise .32s cubic-bezier(.2,.8,.2,1) both}
@keyframes dshpe-pe-rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
.dshpe-pe-compare{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:26px;align-items:stretch}
.dshpe-pe-pane{box-sizing:border-box;min-width:0;display:flex;flex-direction:column;padding:11px 13px 12px;border-radius:var(--dshpe-radius);border:1px solid rgba(255,255,255,.56);background:rgba(255,255,255,.22);box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}
.dshpe-pe-pane--enhanced{border-color:rgba(255,255,255,.82);background:linear-gradient(155deg,rgba(255,255,255,.55) 0%,rgba(255,243,235,.4) 52%,rgba(var(--dshpe-accent-rgb),.1) 100%);box-shadow:0 12px 26px -20px rgba(114,53,22,.36),inset 0 1px 0 rgba(255,255,255,.78)}
.dshpe-pe-pane--single{border-color:rgba(255,255,255,.78);background:linear-gradient(155deg,rgba(255,255,255,.54),rgba(255,247,241,.38));box-shadow:0 12px 26px -22px rgba(114,53,22,.32),inset 0 1px 0 rgba(255,255,255,.72)}
.dshpe-pe-pane--original.dshpe-pe-pane--single{background:linear-gradient(155deg,rgba(255,255,255,.46),rgba(255,247,241,.3))}
.dshpe-pe-pane-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}
.dshpe-pe-pane-label{display:inline-flex;align-items:center;gap:6px;color:var(--dshpe-ink-soft);font-size:11px;font-weight:650;line-height:1.3;letter-spacing:.02em}
.dshpe-pe-index{width:25px;height:19px;flex:none;display:inline-grid;place-items:center;border-radius:var(--dshpe-radius);border:1px solid rgba(255,255,255,.58);background:rgba(255,255,255,.36);color:var(--dshpe-ink-muted);font-family:"Cascadia Code","Segoe UI Mono",Consolas,monospace;font-size:8.8px;font-weight:600;line-height:1;letter-spacing:.02em}
.dshpe-pe-index.is-accent{border-color:rgba(255,255,255,.4);background:var(--dshpe-accent);color:var(--dshpe-ink);box-shadow:0 5px 10px -6px rgba(var(--dshpe-accent-rgb),.72)}
.dshpe-pe-flag{display:inline-flex;align-items:center;gap:4px;color:var(--dshpe-accent);opacity:.95}
.dshpe-pe-copy{margin:0;color:var(--dshpe-ink-soft);font-family:inherit;font-size:12.8px;font-weight:400;line-height:1.66;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
.dshpe-pe-pane--original .dshpe-pe-copy{color:var(--dshpe-ink-muted)}
.dshpe-pe-pane--enhanced .dshpe-pe-copy,.dshpe-pe-pane--single.dshpe-pe-pane--enhanced .dshpe-pe-copy{color:var(--dshpe-ink);font-weight:450}
.dshpe-pe-arrow{position:absolute;z-index:2;left:50%;top:50%;width:28px;height:28px;display:grid;place-items:center;border-radius:var(--dshpe-radius);border:1px solid rgba(255,255,255,.92);background:rgba(255,249,244,.8);color:var(--dshpe-ink);box-shadow:0 8px 16px -10px rgba(101,49,23,.36),inset 0 1px 0 rgba(255,255,255,.9);transform:translate(-50%,-50%);pointer-events:none}
.dshpe-pe-meta{display:flex;flex-wrap:wrap;gap:6px 7px;margin:0;padding:0;list-style:none}
.dshpe-pe-chipmeta{display:inline-flex;align-items:center;max-width:100%;padding:5px 9px;border-radius:var(--dshpe-radius);border:1px solid rgba(255,255,255,.43);background:rgba(255,255,255,.19);color:var(--dshpe-ink-muted);font-size:10.2px;line-height:1.35;white-space:normal;overflow-wrap:anywhere}
.dshpe-pe-foot{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:9px 12px;flex:none;margin-top:14px}
.dshpe-pe-foot--end{justify-content:flex-end}
.dshpe-pe-hint{display:inline-flex;align-items:center;gap:6px;margin:0;color:var(--dshpe-ink-muted);font-size:10.8px;line-height:1.4}
.dshpe-pe-hint .dshpe-pe-ic{color:var(--dshpe-accent)}
.dshpe-pe-actions{display:flex;align-items:center;flex-wrap:wrap;gap:7px;margin-left:auto}
.dshpe-pe-ic{display:block;flex:none}
.dshpe-pe-btn{box-sizing:border-box;height:38px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 15px;border-radius:var(--dshpe-radius);border:1px solid transparent;color:var(--dshpe-ink);font:inherit;font-size:12.2px;font-weight:600;line-height:1;white-space:nowrap;cursor:pointer;transition:transform .25s cubic-bezier(.2,.8,.2,1),background-color .25s ease,border-color .25s ease,box-shadow .25s ease;-webkit-tap-highlight-color:transparent}
.dshpe-pe-btn:hover:not(:disabled){transform:translateY(-1px)}
.dshpe-pe-btn:active:not(:disabled){transform:translateY(0) scale(.97)}
.dshpe-pe-btn:disabled{opacity:.45;cursor:not-allowed;transform:none;box-shadow:none}
.dshpe-pe-btn--primary{padding:0 17px 0 15px;border-color:rgba(255,255,255,.36);background-color:var(--dshpe-accent);color:var(--dshpe-ink);font-weight:650;box-shadow:0 12px 24px -12px rgba(var(--dshpe-accent-rgb),.72),inset 0 1px 0 rgba(255,255,255,.36)}
.dshpe-pe-btn--primary:hover:not(:disabled){background-color:var(--dshpe-accent);background-image:linear-gradient(rgba(255,255,255,.1),rgba(255,255,255,.1));box-shadow:0 15px 28px -12px rgba(var(--dshpe-accent-rgb),.78),inset 0 1px 0 rgba(255,255,255,.42)}
.dshpe-pe-btn--primary .dshpe-spark,.dshpe-pe-btn--primary .dshpe-pe-ic{color:var(--dshpe-ink);transition:transform .35s cubic-bezier(.34,1.56,.64,1)}
.dshpe-pe-btn--primary:hover:not(:disabled) .dshpe-spark{transform:rotate(-12deg) scale(1.12)}
.dshpe-pe-btn--glass{border-color:rgba(255,255,255,.7);background:rgba(255,255,255,.32);box-shadow:inset 0 1px 0 rgba(255,255,255,.52)}
.dshpe-pe-btn--glass:hover:not(:disabled){border-color:rgba(255,255,255,.9);background:rgba(255,255,255,.56)}
.dshpe-pe-btn--glass .dshpe-pe-ic{color:var(--dshpe-ink-muted)}
.dshpe-pe-btn--quiet{padding:0 10px;background:transparent;color:var(--dshpe-ink-muted)}
.dshpe-pe-btn--quiet:hover:not(:disabled){background:rgba(255,255,255,.32);color:var(--dshpe-ink)}
.dshpe-pe-loading{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin-top:12px}
.dshpe-pe-loading-copy{flex:1 1 200px;min-width:0}
.dshpe-pe-loading-title{margin:0;color:var(--dshpe-ink);font-size:12.8px;font-weight:600;line-height:1.5}
.dshpe-pe-loading-sub{margin:3px 0 0;color:var(--dshpe-ink-muted);font-size:11.5px;line-height:1.55}
.dshpe-pe-error-text{margin:12px 0 0;color:#8f2f1a;font-size:12.6px;line-height:1.6;overflow-wrap:anywhere}
.dshpe-pe-stage .dshpe-spinner{width:16px;height:16px;border:2px solid rgba(var(--dshpe-accent-rgb),.24);border-top-color:var(--dshpe-accent);border-radius:50%}
.dshpe-pe-applied{display:flex;align-items:center;flex-wrap:wrap;gap:9px;min-height:56px;padding:14px 16px;font-size:13px}
.dshpe-pe-applied-dot{width:7px;height:7px;flex:none;border-radius:50%;background:var(--dshpe-accent);box-shadow:0 0 0 3px rgba(var(--dshpe-accent-rgb),.14)}
.dshpe-pe-applied-text{color:var(--dshpe-ink);font-size:12.8px;font-weight:600;line-height:1.4}
.dshpe-pe-applied-spacer{flex:1}
.dshpe-pe-revert{box-sizing:border-box;height:32px;display:inline-flex;align-items:center;gap:5px;padding:0 11px;border-radius:var(--dshpe-radius);border:1px solid rgba(var(--dshpe-accent-rgb),.32);background:rgba(255,255,255,.36);color:var(--dshpe-ink);font:inherit;font-size:11.5px;font-weight:600;line-height:1;white-space:nowrap;cursor:pointer;transition:background-color .22s ease,border-color .22s ease,transform .22s cubic-bezier(.2,.8,.2,1)}
.dshpe-pe-revert:hover{background:rgba(255,255,255,.62);border-color:rgba(var(--dshpe-accent-rgb),.5);transform:translateY(-1px)}
.dshpe-pe-revert .dshpe-pe-ic{color:var(--dshpe-ink)}
.dshpe-pe-turn{box-sizing:border-box;width:100%;max-width:840px;margin:4px 0 2px}
.dshpe-pe-turn > .dshpe-pe-stage{max-width:100%}
.dshpe-pe-tail{display:flex;align-items:center;flex-wrap:wrap;gap:10px 11px;padding:12px 13px 12px 14px;font-size:13px}
.dshpe-pe-tail-mark{width:34px;height:34px;flex:none;display:grid;place-items:center;border-radius:var(--dshpe-radius);background:var(--dshpe-accent);color:var(--dshpe-ink);box-shadow:0 7px 14px -8px rgba(var(--dshpe-accent-rgb),.72),inset 0 1px 0 rgba(255,255,255,.35)}
.dshpe-pe-tail-mark .dshpe-spark{color:var(--dshpe-ink)}
.dshpe-pe-tail-mark--done{border:1px solid rgba(255,255,255,.55);background:rgba(var(--dshpe-accent-rgb),.18);color:var(--dshpe-ink);box-shadow:none}
.dshpe-pe-tail-copy{flex:1 1 200px;min-width:0;display:flex;flex-direction:column;gap:2px}
.dshpe-pe-tail-title{color:var(--dshpe-ink);font-size:12.6px;font-weight:650;line-height:1.4}
.dshpe-pe-tail-sub{color:var(--dshpe-ink-muted);font-size:10.8px;line-height:1.45}
.dshpe-pe-tail-cta{box-sizing:border-box;flex:none;height:34px;display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:0 11px 0 13px;border-radius:var(--dshpe-radius);border:1px solid rgba(var(--dshpe-accent-rgb),.48);background:rgba(255,255,255,.46);color:var(--dshpe-ink);font:inherit;font-size:11px;font-weight:650;line-height:1;white-space:nowrap;cursor:pointer;box-shadow:0 7px 15px -11px rgba(101,45,18,.36),inset 0 1px 0 rgba(255,255,255,.7);transition:background-color .25s ease,transform .25s cubic-bezier(.2,.8,.2,1),border-color .25s ease,box-shadow .25s ease;-webkit-tap-highlight-color:transparent}
.dshpe-pe-tail-cta:hover{border-color:rgba(var(--dshpe-accent-rgb),.7);background:rgba(255,255,255,.72);box-shadow:0 10px 18px -11px rgba(101,45,18,.42),inset 0 1px 0 rgba(255,255,255,.8);transform:translateY(-1px)}
.dshpe-pe-tail-cta:active{transform:scale(.97)}
.dshpe-pe-tail-cta .dshpe-pe-ic{color:var(--dshpe-ink)}
.dshpe-pe-panel{display:flex;flex-direction:column;gap:11px;padding:22px 26px;font-size:13px;line-height:1.55;min-width:0;overflow-wrap:anywhere;background:linear-gradient(140deg,rgba(255,255,255,.84) 0%,rgba(255,248,242,.70) 48%,rgba(255,247,240,.77) 100%)}
.dshpe-pe-panel .dshpe-cal-title{display:inline-flex;align-items:center;gap:7px;color:var(--dshpe-ink);font-size:15px;font-weight:650;line-height:1.35}
.dshpe-pe-panel .dshpe-cal-title .dshpe-spark{color:var(--dshpe-accent)}
.dshpe-pe-panel .dshpe-cal-lead{margin:0;color:var(--dshpe-ink-soft);font-size:12.8px;line-height:1.6}
.dshpe-pe-panel .dshpe-list{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:4px;color:var(--dshpe-ink-muted);font-size:12.2px;line-height:1.58}
.dshpe-pe-panel .dshpe-list li::marker{color:var(--dshpe-accent)}
.dshpe-pe-panel .dshpe-li-error,.dshpe-pe-panel .dshpe-error-text{color:#8f2f1a}
.dshpe-pe-panel .dshpe-li-loading{color:var(--dshpe-ink-muted)}
.dshpe-pe-panel .dshpe-warn{padding:9px 12px;border:1px solid rgba(255,255,255,.42);border-radius:var(--dshpe-radius);background:rgba(255,255,255,.2);color:var(--dshpe-ink-muted);font-size:11.5px;line-height:1.6}
.dshpe-pe-panel .dshpe-note{margin:0;color:var(--dshpe-ink-muted);font-size:11.5px;line-height:1.55}
.dshpe-pe-panel .dshpe-section{display:flex;flex-direction:column;min-width:0;gap:4px}
.dshpe-pe-panel .dshpe-label{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:0 0 3px;color:var(--dshpe-ink-muted);font-size:10.2px;font-weight:600;line-height:1.35;letter-spacing:.06em}
.dshpe-pe-panel .dshpe-meta{display:flex;align-items:center;flex-wrap:wrap;gap:5px;min-width:0;margin-top:4px}
.dshpe-pe-panel .dshpe-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 10px}
.dshpe-pe-panel .dshpe-chipmeta{display:inline-flex;align-items:center;max-width:100%;padding:4px 8px;border-radius:var(--dshpe-radius);border:1px solid rgba(255,255,255,.46);background:rgba(255,255,255,.22);color:var(--dshpe-ink-muted);font-size:10px;line-height:1.4;white-space:normal;overflow-wrap:anywhere}
.dshpe-pe-panel .dshpe-loading{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
.dshpe-pe-panel .dshpe-loading-text{flex:1 1 200px;min-width:0;color:var(--dshpe-ink);font-size:12.5px;line-height:1.5}
.dshpe-pe-panel .dshpe-loading-sub{display:block;margin-top:2px;color:var(--dshpe-ink-muted);font-size:11.5px;line-height:1.55}
.dshpe-pe-panel .dshpe-text,.dshpe-pe-panel .dshpe-explain,.dshpe-pe-panel .dshpe-archive-text{margin:0;padding:9px 11px;border:1px solid rgba(255,255,255,.5);border-radius:var(--dshpe-radius);background:rgba(255,255,255,.2);color:var(--dshpe-ink-soft);font-family:inherit;font-size:12.2px;line-height:1.62;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
.dshpe-pe-panel .dshpe-explain{max-height:150px;overflow:auto}
.dshpe-pe-panel .dshpe-diff{margin:0;padding:6px 0;max-height:min(36vh,300px);overflow:auto;border:1px solid rgba(255,255,255,.5);border-radius:var(--dshpe-radius);background:rgba(255,255,255,.18);font-family:inherit;font-size:12px;line-height:1.6;user-select:text}
.dshpe-pe-panel .dshpe-diff-line{display:flex;gap:6px;padding:0 10px;white-space:pre-wrap;overflow-wrap:anywhere}
.dshpe-pe-panel .dshpe-diff-sign{flex:none;width:12px;font-weight:600;color:var(--dshpe-ink-faint);user-select:none}
.dshpe-pe-panel .dshpe-diff-text{min-width:0;flex:1 1 auto}
.dshpe-pe-panel .dshpe-diff-line.is-add{background:rgba(var(--dshpe-accent-rgb),.12);box-shadow:inset 2px 0 0 var(--dshpe-accent);color:var(--dshpe-ink)}
.dshpe-pe-panel .dshpe-diff-line.is-del{box-shadow:inset 2px 0 0 var(--dshpe-ink-faint);color:var(--dshpe-ink-muted)}
.dshpe-pe-panel .dshpe-diff-line.is-same{color:var(--dshpe-ink-muted)}
.dshpe-pe-panel .dshpe-diff-line.is-gap{padding:2px 10px;color:var(--dshpe-ink-faint);font-size:10.5px}
.dshpe-pe-panel .dshpe-details{margin:0}
.dshpe-pe-panel .dshpe-details summary{display:inline-flex;align-items:center;min-height:28px;padding:0 4px;box-sizing:border-box;cursor:pointer;font-size:11.5px;color:var(--dshpe-ink-muted);border-radius:var(--dshpe-radius)}
.dshpe-pe-panel .dshpe-details summary:hover{color:var(--dshpe-ink)}
.dshpe-pe-panel .dshpe-details .dshpe-text,.dshpe-pe-panel .dshpe-details .dshpe-explain{margin-top:6px;max-height:220px;overflow:auto}
.dshpe-pe-panel .dshpe-foot{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:3px}
.dshpe-pe-panel .dshpe-primary,.dshpe-pe-panel .dshpe-btn{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:0 15px;border-radius:var(--dshpe-radius);border:1px solid rgba(255,255,255,.7);background:rgba(255,255,255,.32);color:var(--dshpe-ink);font:inherit;font-size:12.2px;font-weight:600;line-height:1;cursor:pointer;white-space:nowrap;transition:background-color .25s ease,border-color .25s ease,transform .25s cubic-bezier(.2,.8,.2,1),box-shadow .25s ease}
.dshpe-pe-panel .dshpe-primary{padding:0 17px;border-color:rgba(255,255,255,.36);background-color:var(--dshpe-accent);color:var(--dshpe-ink);font-weight:650;box-shadow:0 12px 24px -12px rgba(var(--dshpe-accent-rgb),.72),inset 0 1px 0 rgba(255,255,255,.36)}
.dshpe-pe-panel .dshpe-primary:hover:not(:disabled){background-color:var(--dshpe-accent);background-image:linear-gradient(rgba(255,255,255,.1),rgba(255,255,255,.1));transform:translateY(-1px)}
.dshpe-pe-panel .dshpe-btn:hover:not(:disabled){background:rgba(255,255,255,.56);border-color:rgba(255,255,255,.9);transform:translateY(-1px)}
.dshpe-pe-panel .dshpe-primary:active:not(:disabled),.dshpe-pe-panel .dshpe-btn:active:not(:disabled){transform:translateY(0) scale(.97)}
.dshpe-pe-panel .dshpe-primary:disabled,.dshpe-pe-panel .dshpe-btn:disabled{opacity:.45;cursor:not-allowed;transform:none;box-shadow:none}
.dshpe-pe-panel .dshpe-linkbtn{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:30px;padding:0 9px;border:0;border-radius:var(--dshpe-radius);background:transparent;color:rgba(54,33,22,.78);font:inherit;font-size:11.5px;line-height:1.2;cursor:pointer;white-space:nowrap}
.dshpe-pe-panel .dshpe-linkbtn:hover:not(:disabled){background:rgba(255,255,255,.36);color:var(--dshpe-ink)}
.dshpe-pe-panel .dshpe-linkbtn:disabled{opacity:.45;cursor:not-allowed}
.dshpe-pe-stage button:focus-visible,.dshpe-pe-stage summary:focus-visible,.dshpe-pe-stage [tabindex]:focus-visible{outline:2px solid rgba(var(--dshpe-accent-rgb),.95);outline-offset:3px}
.dshpe-pe-stage .dshpe-pe-tab:focus-visible{outline:none;box-shadow:inset 0 0 0 2px rgba(var(--dshpe-accent-rgb),.85)}
.dshpe-pe-body:focus-visible{outline:2px solid rgba(var(--dshpe-accent-rgb),.82);outline-offset:-2px;border-radius:18px}
.dshpe-pe-stage .dshpe-diff:focus-visible,.dshpe-pe-stage .dshpe-explain:focus-visible,.dshpe-pe-stage .dshpe-text:focus-visible,.dshpe-pe-stage .dshpe-archive-text:focus-visible{outline:2px solid rgba(var(--dshpe-accent-rgb),.85);outline-offset:1px}
@container dshpe-stage (max-width: 660px){
.dshpe-pe-surface{padding:18px 16px var(--dshpe-surface-pb)}
.dshpe-pe-surface--compact{padding:15px 17px 16px}
.dshpe-pe-surface{max-height:none}
.dshpe-pe-body{flex:0 0 auto;overflow:visible;padding-right:0}
.dshpe-pe-view-stack{--dshpe-view-mode:narrow}
.dshpe-pe-view-layer.is-active{animation:none}
.dshpe-pe-panel{padding:18px 16px}
.dshpe-pe-head{align-items:stretch;gap:12px}
.dshpe-pe-heading{flex-basis:100%}
.dshpe-pe-title{font-size:17px}
.dshpe-pe-subtitle{max-width:none;margin-top:6px;font-size:12px}
.dshpe-pe-menu{display:flex;width:100%}
.dshpe-pe-tab{flex:1 1 0;min-width:0;height:43px;padding:0 8px;gap:5px;font-size:12.2px}
.dshpe-pe-compare{display:flex;flex-direction:column;gap:7px}
.dshpe-pe-arrow{position:static;align-self:center;transform:rotate(90deg);margin:-1px 0}
.dshpe-pe-pane{width:100%}
.dshpe-pe-copy{font-size:12.5px}
.dshpe-pe-foot{align-items:stretch;flex-direction:column;gap:10px}
.dshpe-pe-foot--end{align-items:stretch}
.dshpe-pe-hint{white-space:normal}
.dshpe-pe-actions{width:100%;margin-left:0}
.dshpe-pe-actions .dshpe-pe-btn{flex:1 1 0;height:40px;padding:0 10px}
.dshpe-pe-actions .dshpe-pe-btn--quiet{flex:0 0 auto}
.dshpe-pe-compact-title{white-space:normal}
.dshpe-pe-applied{padding:12px 13px;gap:8px}
.dshpe-pe-applied-spacer{display:none}
.dshpe-pe-applied-text{flex:1 1 auto}
.dshpe-pe-tail{padding:11px 12px;gap:9px}
.dshpe-pe-tail-copy{flex-basis:calc(100% - 46px)}
.dshpe-pe-tail-cta{width:100%;margin-top:1px}
.dshpe-pe-body{margin-top:12px;gap:10px}
.dshpe-pe-base-note{left:24px;right:24px}
}
@container dshpe-stage (max-width: 420px){
.dshpe-pe-surface{padding:16px 13px var(--dshpe-surface-pb)}
.dshpe-pe-surface--compact{padding:14px 14px 14px}
.dshpe-pe-panel{padding:16px 14px}
.dshpe-pe-title{font-size:16px}
.dshpe-pe-tab{padding:0 5px;gap:4px;font-size:11.6px}
.dshpe-pe-tab-dot{width:4px;height:4px}
.dshpe-pe-state{min-height:22px;padding:0 8px;font-size:9.8px}
.dshpe-pe-applied{padding:11px 12px}
.dshpe-pe-revert{padding:0 9px;font-size:11px}
.dshpe-pe-tail{padding:11px}
.dshpe-pe-panel .dshpe-primary,.dshpe-pe-panel .dshpe-btn{padding-left:12px;padding-right:12px;font-size:11.5px}
.dshpe-pe-base-note{left:22px;right:22px;bottom:12px;gap:6px;font-size:11px}
}
@supports not ((-webkit-backdrop-filter:blur(1px)) or (backdrop-filter:blur(1px))){
.dshpe-pe-glass{background:rgba(255,248,242,.92)}
.dshpe-pe-pill{background:rgba(255,255,255,.88)}
}
@media (prefers-reduced-motion:reduce){
.dshpe-pe-stage::before,.dshpe-pe-stage::after,.dshpe-pe-view-layer{animation:none!important}
.dshpe-pe-view-stack{transition:none!important}
.dshpe-pe-tab,.dshpe-pe-tab-dot,.dshpe-pe-btn,.dshpe-pe-btn--primary .dshpe-spark,.dshpe-pe-revert,.dshpe-pe-tail-cta,.dshpe-pe-panel .dshpe-primary,.dshpe-pe-panel .dshpe-btn,.dshpe-pe-glass,.dshpe-pe-base{transition:none!important}
.dshpe-pe-btn:hover:not(:disabled),.dshpe-pe-btn:active:not(:disabled),.dshpe-pe-tail-cta:hover,.dshpe-pe-tail-cta:active,.dshpe-pe-revert:hover,.dshpe-pe-btn--primary:hover .dshpe-spark,.dshpe-pe-panel .dshpe-primary:hover:not(:disabled),.dshpe-pe-panel .dshpe-btn:hover:not(:disabled){transform:none!important}
[data-dshpe-fx] > .dshpe-pe-glow,[data-dshpe-fx] > .dshpe-pe-rim{display:none!important}
}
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

        function ComposerTrigger(props) {
          return h(Trigger, { ...props, slots, shortcuts: ctx.get?.('shortcuts') })
        }
        function ComposerDock(props) {
          return h(PreviewDock, { ...props, slots, shortcuts: ctx.get?.('shortcuts') })
        }
        ctx.effect(() => slots.inject('conversation.input.right', () => slots.register({
          name: 'conversation.input.right', id: 'prompt-enhance-trigger', order: 120, locale: NS,
        }, ComposerTrigger)), 'prompt-enhance: trigger')
        ctx.effect(() => slots.inject('conversation.input.dock', () => slots.register({
          name: 'conversation.input.dock', id: 'prompt-enhance-dock', order: 60, locale: NS,
        }, ComposerDock)), 'prompt-enhance: preview dock')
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
          for (const pred of predictionStores.values()) {
            try { pred.dispose() } catch { /* ignore */ }
          }
          predictionStores.clear()
          settingsStore.reset()
        }, 'prompt-enhance: dispose stores')
      },
    }
  },
})
