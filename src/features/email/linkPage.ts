import { escapeHtml } from './renderTemplate'

/**
 * The small page behind a stop link in an email. With `button` it asks first: the button sends the same address as a
 * POST, so a mail scanner that only follows links changes nothing. All text is escaped.
 */
export function linkPage(title: string, message: string, { status = 200, button = '', lang = 'en', dir = 'ltr' }: { status?: number; button?: string; lang?: string; dir?: string } = {}): Response {
  // No action: the form posts to the address of the page itself, token included.
  const form = button ? `<form method="post"><button type="submit" style="font:inherit;padding:.5rem 1rem;cursor:pointer">${escapeHtml(button)}</button></form>` : ''
  return new Response(
    `<!doctype html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title></head>` +
      `<body style="font-family:system-ui,sans-serif;line-height:1.5;max-width:36rem;margin:3rem auto;padding:0 16px"><h1 style="font-size:1.4rem">${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p>${form}</body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  )
}
