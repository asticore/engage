import { resolveD1Binding } from '@/cms/db/connect'
import { linkPage } from '@/features/email/linkPage'
import { verifyStopToken } from '@/features/rewards/nudgeSend'
import { saveNudgeChoice } from '@/features/rewards/nudgeStore'
import { directionFor, loadStrings, resolveAdminUiLocale, translateWith, type UiStringKey } from '@/features/uiStrings'

export const dynamic = 'force-dynamic'

/**
 * The stop link of the weekly note "Your site this week". The signed token names one person, so no sign-in is needed.
 * GET shows a button and changes nothing (mail scanners follow links). POST stops the note: the button, the
 * unsubscribe button of a mail app and the "Stop" action on a push notification all send it.
 */
async function handle(request: Request): Promise<Response> {
  const userId = await verifyStopToken(process.env.ENGAGE_SECRET ?? '', new URL(request.url).searchParams.get('t') ?? '')
  const db = await resolveD1Binding()
  const user = userId ? await db.prepare('SELECT admin_language AS language FROM eg_users WHERE id = ?1').bind(userId).first<{ language: string | null }>() : null
  const { locale } = resolveAdminUiLocale({ stored: user?.language ?? null, acceptLanguage: request.headers.get('accept-language') })
  const dict = await loadStrings(locale)
  const t = (key: UiStringKey): string => translateWith(dict, key)
  const page = { lang: locale, dir: directionFor(locale) }

  if (!userId || !user) return linkPage(t('nudge.title'), t('nudge.badLink'), { ...page, status: 400 })
  if (request.method !== 'POST') return linkPage(t('nudge.title'), t('nudge.stopAsk'), { ...page, button: t('nudge.stop') })
  await saveNudgeChoice(db, userId, 'off')
  return linkPage(t('nudge.title'), t('nudge.stopped'), page)
}

export const GET = handle
export const POST = handle
