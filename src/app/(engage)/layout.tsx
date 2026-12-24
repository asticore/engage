import { RootLayout } from '@/engine/next/layouts'
import { headers } from 'next/headers'
import React from 'react'

import { RpcProvider } from '@/features/rpc/RpcProvider'
import { readAdminAccentCss } from '@/features/themeStyles/adminAccentStore'

// The admin's one font is Open Sans from the jsDelivr CDN (no font package is bundled): see buildBuiltInFontCss.
import { buildBuiltInFontCss } from '@/features/fonts/builtIn'
import './admin.css'
import '@/styles/public-components.css'

const ADMIN_FONT_CSS = buildBuiltInFontCss(['opensans'])

export const generateViewport = async () => {
  const headersList = await headers()
  const userAgent = headersList.get('user-agent') ?? ''
  const isIPhone = /iPhone/i.test(userAgent)

  return {
    initialScale: 1,
    width: 'device-width',
    ...(isIPhone ? { maximumScale: 1 } : {}),
  }
}

type Args = {
  children: React.ReactNode
}

// The owner's admin accent (Settings > Design > Theme). Empty unless a passing pick is saved; never throws.
const Layout = async ({ children }: Args) => (
  <RootLayout>
    <style dangerouslySetInnerHTML={{ __html: ADMIN_FONT_CSS }} />
    <style dangerouslySetInnerHTML={{ __html: await readAdminAccentCss() }} />
    <RpcProvider />
    {children}
  </RootLayout>
)

export default Layout
