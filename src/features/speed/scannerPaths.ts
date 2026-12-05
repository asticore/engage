/**
 * Paths that only vulnerability scanners and bots request (PHP, WordPress, dotfiles, database dumps).
 * This app serves none of them, so the Worker answers 404 itself and skips the Next.js render, which
 * costs far more CPU than the Workers Free plan allows (10 ms per request).
 */
const SCANNER_PATH = /(?:\.(?:php\d?|asp|aspx|jsp|cgi|env|sql|bak|old|swp|ini|log)$)|(?:^\/(?:wp-[^/]*|wordpress|\.env[^/]*|\.git|\.aws|\.ssh|phpmyadmin|pma|xmlrpc|cgi-bin|vendor\/phpunit|actuator|server-status)(?:\/|$))/i

export function isScannerPath(pathname: string): boolean {
  let path = pathname
  try {
    path = decodeURIComponent(pathname)
  } catch {
    // A malformed escape is matched as written.
  }
  return SCANNER_PATH.test(path)
}

/** Plain 404 with a long shared-cache lifetime, so repeat probes are answered at the edge. */
export function scannerResponse(): Response {
  return new Response('Not found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=3600', 'x-edge-cache': 'SCANNER' },
  })
}
