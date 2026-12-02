/**
 * Crawlers that collect pages to train AI models. Search engine crawlers (Googlebot, Bingbot, ...) are
 * deliberately not here. Edit this one list to add or remove a crawler.
 */
export const AI_TRAINING_CRAWLERS = [
  'GPTBot',
  'ClaudeBot',
  'anthropic-ai',
  'Google-Extended',
  'CCBot',
  'PerplexityBot',
  'Bytespider',
  'Applebot-Extended',
  'Meta-ExternalAgent',
  'cohere-ai',
  'Amazonbot',
  'Diffbot',
] as const

/** One group per crawler, so each is matched by its own User-agent line. */
export const aiTrainingBlock = (): string =>
  ['# Ask AI companies not to train on this site', ...AI_TRAINING_CRAWLERS.flatMap((agent) => [`User-agent: ${agent}`, 'Disallow: /', ''])]
    .join('\n')
    .trimEnd()
