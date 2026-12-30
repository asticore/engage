import { readAiKey } from './keys'
import { AI_PROVIDERS, type AiProvider } from './models'
import { readProviderConfig } from './providerStore'

/** The provider to use when the person did not choose one: the admin's default if it has a key, else the first with one. */
export async function pickAiProvider(): Promise<AiProvider | null> {
  const preferred = (await readProviderConfig().catch((): null => null))?.preferred
  const order = preferred ? [preferred, ...AI_PROVIDERS.filter((p) => p !== preferred)] : AI_PROVIDERS
  for (const provider of order) if (await readAiKey(provider).catch((): null => null)) return provider
  return null
}
