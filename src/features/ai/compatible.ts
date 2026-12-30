/**
 * Providers that speak OpenAI's chat completions format. Pure data: the address and models are defaults an admin
 * can change on Settings, Integrations, because vendors rename models often. Prices (US dollars per million tokens)
 * only feed the spend estimate; where a list price was not confirmed, a deliberately high one is used.
 */

export type CompatibleProvider = {
  name: string
  url: string
  model: string
  strong: string
  inPerM: number
  outPerM: number
  /** MiniMax and Moonshot want `max_completion_tokens` in place of `max_tokens`. */
  maxParam?: 'max_completion_tokens'
  /** Shown under the fields: where the key comes from, or what else is needed. */
  hint: string
}

const HIGH = { inPerM: 3, outPerM: 15 }

export const COMPATIBLE_PROVIDERS = {
  copilot: { name: 'Microsoft Copilot (Azure AI)', url: '', model: '', strong: '', ...HIGH, hint: 'Copilot itself has no API key. Use an Azure AI Foundry key, set the address to https://YOUR-RESOURCE.openai.azure.com/openai/v1/chat/completions and the model to your deployment name.' },
  deepseek: { name: 'DeepSeek', url: 'https://api.deepseek.com/chat/completions', model: 'deepseek-flash', strong: 'deepseek-v4-pro', inPerM: 1.32, outPerM: 3.96, hint: 'Key from platform.deepseek.com.' },
  xai: { name: 'xAI Grok', url: 'https://api.x.ai/v1/chat/completions', model: 'grok-4.7', strong: 'grok-4.7', inPerM: 2, outPerM: 6, hint: 'Key from console.x.ai.' },
  perplexity: { name: 'Perplexity', url: 'https://api.perplexity.ai/chat/completions', model: 'sonar', strong: 'sonar-pro', ...HIGH, hint: 'Key from your Perplexity API settings.' },
  meta: { name: 'Meta Llama', url: 'https://api.llama.com/compat/v1/chat/completions', model: 'Llama-3.3-8B-Instruct', strong: 'Llama-4-Maverick-17B-128E-Instruct-FP8', ...HIGH, hint: 'Key from Meta. Check the address and model against Meta’s current documentation.' },
  huggingface: { name: 'Hugging Face', url: 'https://router.huggingface.co/v1/chat/completions', model: 'deepseek-ai/DeepSeek-V4.1-Flash', strong: 'deepseek-ai/DeepSeek-V4.1-Flash', ...HIGH, hint: 'A token from huggingface.co with permission to call Inference Providers.' },
  moonshot: { name: 'Moonshot Kimi', url: 'https://api.moonshot.ai/v1/chat/completions', model: 'kimi-k2.6', strong: 'kimi-k3', ...HIGH, maxParam: 'max_completion_tokens', hint: 'Key from platform.kimi.ai.' },
  qwen: { name: 'Alibaba Qwen', url: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions', model: 'qwen3.8-flash', strong: 'qwen4-max', ...HIGH, hint: 'Key from Alibaba Cloud Model Studio (international).' },
  tencent: { name: 'Tencent Hunyuan', url: 'https://api.hunyuan.cloud.tencent.com/v1/chat/completions', model: 'hunyuan-turbos-latest', strong: 'hunyuan-turbos-latest', ...HIGH, hint: 'Key from Tencent Cloud. Check the address and model against Tencent’s current documentation.' },
  zai: { name: 'Z.ai', url: 'https://api.z.ai/api/paas/v4/chat/completions', model: 'glm-5.3-flash', strong: 'glm-5.4', inPerM: 1.4, outPerM: 4.4, hint: 'Key from z.ai.' },
  minimax: { name: 'MiniMax', url: 'https://api.minimax.io/v1/chat/completions', model: 'MiniMax-M3.1-Flash', strong: 'MiniMax-M3', inPerM: 0.3, outPerM: 1.2, maxParam: 'max_completion_tokens', hint: 'Key from platform.minimax.io.' },
  mistral: { name: 'Mistral', url: 'https://api.mistral.ai/v1/chat/completions', model: 'mistral-small-latest', strong: 'mistral-large-latest', ...HIGH, hint: 'Key from console.mistral.ai.' },
  amazon: { name: 'Amazon Bedrock', url: 'https://bedrock-runtime.us-east-1.amazonaws.com/openai/v1/chat/completions', model: 'openai.gpt-oss-120b', strong: 'openai.gpt-oss-120b', ...HIGH, hint: 'A Bedrock API key. Change us-east-1 in the address to your region.' },
} satisfies Record<string, CompatibleProvider>

export type CompatibleId = keyof typeof COMPATIBLE_PROVIDERS

export const COMPATIBLE_IDS = Object.keys(COMPATIBLE_PROVIDERS) as CompatibleId[]

export const isCompatible = (provider: string): provider is CompatibleId => Object.prototype.hasOwnProperty.call(COMPATIBLE_PROVIDERS, provider)

/** A model id typed by an admin: no spaces or quotes. */
export const isModelId = (value: unknown): value is string => typeof value === 'string' && /^[\w.:/@-]{1,120}$/.test(value)

const each = <T,>(value: (p: CompatibleProvider) => T): Record<CompatibleId, T> =>
  Object.fromEntries(COMPATIBLE_IDS.map((id) => [id, value(COMPATIBLE_PROVIDERS[id])])) as Record<CompatibleId, T>

export const COMPATIBLE_MODELS = each((p) => p.model)
export const COMPATIBLE_BUILDER_MODELS = each((p) => p.strong)
export const COMPATIBLE_NAMES = each((p) => p.name)
export const COMPATIBLE_OPTIONS = each((p) =>
  [...new Set([p.strong, p.model])].filter(Boolean).map((value) => ({ value, label: value, inPerM: p.inPerM, outPerM: p.outPerM })),
)
