// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { isScannerPath, scannerResponse } from '@/features/speed/scannerPaths'

describe('isScannerPath', () => {
  it.each(['/wp-login.php', '/wp-admin/setup-config.php', '/.env', '/.git/config', '/xmlrpc.php', '/a/b/shell.PHP', '/backup.sql', '/%2eenv', '/phpmyadmin/', '/wordpress/'])('blocks %s', (path) => {
    expect(isScannerPath(path)).toBe(true)
  })

  it.each(['/', '/about', '/blog/php-tips', '/shop/env-friendly', '/admin', '/api/pages', '/.well-known/security.txt', '/sitemap.xml', '/%E0%A4%A'])('lets %s through', (path) => {
    expect(isScannerPath(path)).toBe(false)
  })

  it('answers a cacheable plain 404', () => {
    const res = scannerResponse()
    expect(res.status).toBe(404)
    expect(res.headers.get('cache-control')).toContain('s-maxage=3600')
  })
})
