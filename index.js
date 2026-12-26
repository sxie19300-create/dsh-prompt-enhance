/** Host half of the prompt-enhance bundle: auxiliary task, LLM work, storage and same-origin routes. */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { AuxiliaryModel } from '@deepseek-ai/dsh-auxiliary-model'
import { Store } from './src/host/store.js'
import { createHandler, ROUTE_PREFIX } from './src/host/server.js'

export const name = 'prompt-enhance'
export const inject = ['llm', 'auxiliaryModel', 'webServer', 'sessionQuery']

const HERE = path.dirname(fileURLToPath(import.meta.url))
const BASELINE_PATH = path.join(HERE, 'data', 'understanding.deepseek-v4.1-flash-1214.md')
const FALLBACK_BASELINE = [
  '# 模型理解档案 · deepseek-v4.1-flash-1214',
  '',
  '基线文件缺失。请重新安装插件，或在插件数据目录中恢复初始档案。',
].join('\n')

const TASK_LABEL = {
  en: 'Prompt enhancement',
  zh: '提示词增强',
  ja: 'プロンプト強化',
  es: 'Mejora de prompts',
  fr: 'Amélioration de prompt',
  de: 'Prompt-Verbesserung',
  ru: 'Улучшение промпта',
  pt: 'Aprimoramento de prompt',
}

const PREDICT_TASK_LABEL = {
  en: 'Prompt prediction',
  zh: '提示词预测',
  ja: 'プロンプト予測',
  es: 'Predicción de prompts',
  fr: 'Prédiction de prompt',
  de: 'Prompt-Vorhersage',
  ru: 'Прогноз промпта',
  pt: 'Previsão de prompt',
}

export function apply(ctx) {
  let baselineText = ''
  try {
    baselineText = fs.readFileSync(BASELINE_PATH, 'utf8')
  } catch (error) {
    ctx.logger?.warn?.(`[prompt-enhance] baseline seed missing: ${error?.message ?? error}`)
  }
  if (!baselineText.trim()) baselineText = FALLBACK_BASELINE

  const dshHome = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  const dataDir = path.join(dshHome, 'prompt-enhance')
  const store = new Store({ dir: dataDir, baselineText, logger: ctx.logger })
  ctx.logger?.info?.(`[prompt-enhance] data directory: ${dataDir}`)

  const slot = AuxiliaryModel.bindSlot(ctx, {
    id: 'prompt-enhance',
    label: TASK_LABEL,
    defaultModel: 'auxiliary',
    defaultEffort: 'inherit',
  })

  const predictSlot = AuxiliaryModel.bindSlot(ctx, {
    id: 'prompt-predict',
    label: PREDICT_TASK_LABEL,
    defaultModel: 'auxiliary',
    defaultEffort: 'inherit',
  })

  const handler = createHandler({ ctx, store, slot, predictSlot, logger: ctx.logger })
  ctx.effect(
    () => ctx.webServer.register({ kind: 'prefix', path: ROUTE_PREFIX, handler, auth: 'required' }),
    'prompt-enhance: routes',
  )
}
