/** Sends the weekly note "Your site this week" (a step of the built-in automation in noteAutomation.ts). Words: nudge.ts. Saved data: nudgeStore.ts. */

import { pickNextStep } from '@/views/dashboard/nextStep'
import type { Engine } from '@/engine'
import { dayKeyIn } from '@/features/calendar/model'
import { sendEmail } from '@/features/email'
import { renderEmailHtml } from '@/features/email/design/render'
import { renderEmailText } from '@/features/email/design/renderText'
import { brandFromStored } from '@/features/email/designRender'
import { loadEmailColours } from '@/features/email/themeColours'
import { linkSignature, sameSignature } from '@/features/email/unsubscribe'
import { visibleHomeTasks } from '@/features/gettingStarted/homeTasks'
import { pushToAll } from '@/features/push/send'
import { listSubscriptions, loadVapidKeys, removeSubscription } from '@/features/push/store'
import { attachCustomRole } from '@/features/roles/customRoleCache'
import type { LockUser } from '@/features/roles/locks'
import { can, type Action, type Resource } from '@/features/roles/permissions'
import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { loadSiteDetails } from '@/features/site/details'
import { isStaging } from '@/features/site/staging'
import { canFixPart, scoreDaysAgo, type SiteScore } from '@/features/siteScore/model'
import { loadSiteScore } from '@/features/siteScore/store'
import { minutesSavedThisMonth } from '@/features/timeSaved/store'
import { readHomeCards, type HomeTask } from '@/features/taskboard/homeTasks'
import { loadStrings, translateWith, type UiStringKey, type UiStringVars } from '@/features/uiStrings'
import { getFeatureFlags } from '@/utilities/features'
import { configuredSiteOrigin } from '@/utilities/siteOrigin'

import { readRewardsSettings, rewardsOn } from './gate'
import { buildNudge, nudgeEmail, type NudgeFacts } from './nudge'
import { addNoteTask } from './noteAutomation'
import { claimNudge, peopleToNudge } from './nudgeStore'
import { loadRecap } from './recap'
import { weekOf } from './streak'
import { loadStreak } from './streakStore'

/** The most people handled in one run. */
const PER_RUN = 500
const STOP_PURPOSE = 'site-nudge-stop'

export const signStopToken = async (secret: string, userId: number): Promise<string> => `${userId}.${await linkSignature(secret, STOP_PURPOSE, String(userId))}`

/** The person a stop link was made for, or null when the link was changed. */
export async function verifyStopToken(secret: string, token: string): Promise<number | null> {
  const [id = '', signature = '', ...rest] = token.split('.')
  if (!secret || rest.length > 0 || !/^[1-9]\d{0,14}$/.test(id)) return null
  return sameSignature(await linkSignature(secret, STOP_PURPOSE, id), signature) ? Number(id) : null
}

type Translate = (key: UiStringKey, vars?: UiStringVars) => string

/** The first task on Home, else the place where the site score loses most. */
function nextStepFor(tasks: HomeTask[], score: SiteScore | null, me: { id: number; isAdmin: boolean; can: unknown }, today: string, t: Translate): NudgeFacts['step'] {
  const task = pickNextStep(tasks, me, today)
  if (task) return task
  const gap = score?.gaps.find((g) => canFixPart(me, g.key))
  return gap ? { title: t(`siteScore.part.${gap.key}` as UiStringKey), description: '', href: gap.path } : null
}

export async function sendSiteNudges(engine: Engine, d1: D1Database, now: Date): Promise<string> {
  // The switch first: with the game layer off nothing else is read.
  const settings = await readRewardsSettings()
  if (!settings.on || isStaging()) return 'off'
  const { timezone } = await loadSiteDetails()

  const today = dayKeyIn(now.toISOString(), timezone)
  const week = weekOf(today)
  const people = await peopleToNudge(d1, settings.roles, week, PER_RUN)
  if (people.length === 0) return 'sent 0'

  const secret = process.env.ENGAGE_SECRET ?? ''
  const origin = configuredSiteOrigin()
  // Without these no note can carry its stop link.
  if (!secret || !origin) return 'needs SITE_URL and ENGAGE_SECRET'

  const [flags, cards, score, adminRoot, subscriptions] = await Promise.all([
    getFeatureFlags(),
    readHomeCards(d1 as never).catch((): null => null),
    loadSiteScore().catch((): null => null),
    getAdminRoot(),
    pushDevices(d1),
  ])
  const savedMinutes = await minutesSavedThisMonth(d1, now).catch((): number => 0)
  const scoreFacts = score ? { now: score.score, before: scoreDaysAgo(score.history, 7, today) } : null
  const loadBrand = once(async () => brandFromStored(await engine.findGlobal({ slug: 'email-brand', depth: 1, overrideAccess: true } as never), await loadEmailColours()))

  let sent = 0
  for (const person of people) {
    try {
      const found = (await engine.findByID({ collection: 'users', id: person.id, depth: 0, overrideAccess: true } as never)) as unknown as Record<string, unknown>
      const user = (await attachCustomRole(engine as never, found)) as unknown as NonNullable<LockUser> & { email?: string; adminLanguage?: string | null }
      if (!(await rewardsOn(user))) continue

      const me = {
        id: person.id,
        isAdmin: Boolean(user.roles?.includes('admin')),
        can: (resource: Resource, action: Action) => can(user as never, resource, action, user.customRolePermissions as never),
      }
      const dict = await loadStrings(user.adminLanguage)
      const t: Translate = (key, vars) => translateWith(dict, key, vars)
      const step = nextStepFor(visibleHomeTasks(cards ?? [], me, flags), score, me, today, t)
      const recap = await loadRecap(user).catch((): null => null)
      const nudge = buildNudge({ streak: await loadStreak(user), score: scoreFacts, step, recap, savedMinutes }, t)
      if (!nudge) continue

      // The chosen phone or computer, else email: never both.
      const devices = person.choice === 'push' ? subscriptions.filter((s) => s.userId === person.id) : []
      if (devices.length === 0 && (!flags.email || !user.email)) continue
      if (!(await claimNudge(d1, person.id, week))) continue

      if (nudge.step) await addNoteTask(d1 as never, person.id, week, nudge.step, now).catch((error: unknown) => console.error('Could not add the weekly note task:', error))

      const stopPath = `/api/site-nudge-stop?t=${await signStopToken(secret, person.id)}`
      const stepPath = adminHref(nudge.step?.href ?? '', adminRoot)
      if (devices.length > 0) {
        const body = [...nudge.lines, ...(nudge.step ? [`${t('home.nextStep')}: ${nudge.step.title}`] : [])].join('\n')
        const message = { title: nudge.subject, body, url: stepPath, stop: { url: stopPath, label: t('nudge.stop') } }
        const result = await pushToAll(devices, message, await loadVapidKeys(d1 as never, now.toISOString()), `mailto:noreply@${new URL(origin).hostname}`)
        for (const endpoint of result.removed) await removeSubscription(d1 as never, endpoint)
        if (result.sent > 0) sent += 1
      } else {
        const stopUrl = origin + stopPath
        const { blocks, vars } = nudgeEmail(nudge, { step: origin + stepPath, stop: stopUrl }, t)
        const brand = await loadBrand()
        const result = await sendEmail({
          to: user.email!,
          subject: nudge.subject,
          html: renderEmailHtml(blocks, brand, { vars }),
          text: renderEmailText(blocks, brand, vars),
          template: 'site.weekly-note',
          bulk: true,
          unsubscribeUrl: stopUrl,
        })
        if (result.ok) sent += 1
      }
    } catch (error) {
      // One person's problem must not stop the rest.
      console.error('The weekly note could not be sent:', error)
    }
  }
  return `sent ${sent}`
}

function once<T>(load: () => Promise<T>): () => Promise<T> {
  let value: Promise<T> | undefined
  return () => (value ??= load())
}

async function pushDevices(d1: D1Database) {
  const owners = await d1.prepare('SELECT id, user_id FROM eg_push_subscriptions WHERE user_id IS NOT NULL').bind().all<{ id: number; user_id: number }>().catch((): null => null)
  const ownerOf = new Map((owners?.results ?? []).map((row) => [row.id, row.user_id]))
  return ownerOf.size === 0 ? [] : (await listSubscriptions(d1 as never)).map((s) => ({ ...s, userId: ownerOf.get(s.id) }))
}
