import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { redirect } from 'next/navigation'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { getAdminUi } from '@/admin/i18n/serverUi'
import { resolvePermittedNavGroups } from '@/components/admin/nav/resolveNavGroups'
import { applyNavLayout } from '@/features/adminNav/navLayout'
import { readNavLayout } from '@/features/adminNav/store'
import { AdminLink } from '@/admin/adminRoute/AdminLink'
import { resolveD1Binding } from '@/cms/db/connect'
import { cheerLevel } from '@/features/rewards/cheers'
import { readFeatureFlags } from '@/components/admin/shared/resolveEntities'
import { loadBadges, loadTrophyStats } from '@/features/rewards/badgeStore'
import { ownRewardsChoice } from '@/features/rewards/gate'
import { hasPushDevice, readNudgeChoice } from '@/features/rewards/nudgeStore'
import { readInventory } from '@/features/rewards/inventory'
import { totalPoints, type RewardsD1 } from '@/features/rewards/store'
import { readHolidays } from '@/features/rewards/streakStore'
import { BadgeSection } from '@/features/rewards/ui/BadgeSection'
import type { LockUser } from '@/features/roles/locks'
import type { OwnRewards } from '@/admin/ui/RewardsPreferences'
import { MyPreferencesClient } from '@/admin/ui/MyPreferencesClient'

/** Personal security screens: they act on the signed-in person's own account, so they live here and not in site settings. */
const MY_SECURITY_LINKS = [
  { label: 'Two-step sign-in', href: '/security/two-factor', description: 'Set up an authenticator app and backup codes for your own account.' },
  { label: 'Signed-in devices', href: '/security/sessions', description: 'See where your account is signed in and sign out a device.' },
  { label: 'Passkeys', href: '/security/passkeys', description: 'Register a passkey on your own account.' },
  { label: 'Connected accounts', href: '/security/social', description: 'Connect or disconnect Google, GitHub and other sign-in providers on your own account.' },
]

/**
 * Settings > My preferences: personal settings for whoever is signed in (interface language,
 * theme, replay the tour). Open to every user with admin panel access; it only ever reads and
 * writes the signed-in person's own user record.
 */
export async function MyPreferencesView() {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', await getAdminRoot()))

  const ui = await getAdminUi()
  const user = context.user as { id?: number | string; adminLanguage?: string | null; displayName?: string | null; photo?: number | string | { id?: number | string; url?: string | null } | null } | null
  let photoUrl: string | null = null
  const photoRef = user?.photo
  if (photoRef && typeof photoRef === 'object') photoUrl = photoRef.url ?? null
  else if (photoRef !== null && photoRef !== undefined && photoRef !== '') {
    const media = await context.engine.findByID({ collection: 'media', id: photoRef as number, depth: 0, overrideAccess: true }).catch((): null => null)
    photoUrl = (media as { url?: string | null } | null)?.url ?? null
  }

  const permitted = await resolvePermittedNavGroups({
    engine: context.engine,
    i18n: context.i18n,
    permissions: context.permissions,
    visibleEntities: context.visibleEntities,
    user: context.user,
  })
  const layout = await readNavLayout(context.engine, context.user)
  const sidebar = applyNavLayout(permitted, layout, true).map((group) => ({
    label: group.label,
    entities: group.entities.map((entity) => ({ slug: entity.slug, label: entity.label, hidden: entity.hidden })),
  }))

  const person = context.user as LockUser
  const choice = await ownRewardsChoice(person)
  const rewards = choice && person?.id ? await loadOwnRewards(person.id, choice.on) : undefined
  const badges = choice?.on ? await loadBadges(person, Boolean((await readFeatureFlags(context.engine as never)).ecommerce)) : null
  const trophies = badges ? await loadTrophyStats(person) : null

  let shop
  if (choice?.on && person?.id) {
    const db = await resolveD1Binding()
    const [total, inventory] = await Promise.all([totalPoints(db as unknown as RewardsD1, person.id), readInventory(db, person.id)])
    shop = { total, inventory }
  }

  return (
    <div className="list-view">
      <div className="list-header">
        <h1>{ui.t('profile.title')}</h1>
      </div>
      <p>{ui.t('profile.description')}</p>
      <MyPreferencesClient adminLanguage={user?.adminLanguage} badges={badges ? <BadgeSection all badges={badges} stats={trophies} ui={ui} /> : null} displayName={user?.displayName} photoUrl={photoUrl} rewards={rewards} shop={shop} sidebar={sidebar} userId={user?.id} />
      <section className="settings-page__links" aria-label="Your sign-in and security">
        {MY_SECURITY_LINKS.map((link) => (
          <AdminLink key={link.href} path={link.href} className="settings-page__link-card">
            <div className="settings-page__link-card-content">
              <h3 className="settings-page__link-card-title">{link.label}</h3>
              <p className="settings-page__link-card-description">{link.description}</p>
            </div>
            <div className="settings-page__link-card-icon">→</div>
          </AdminLink>
        ))}
      </section>
    </div>
  )
}

async function loadOwnRewards(userId: number, on: boolean): Promise<OwnRewards> {
  const db = await resolveD1Binding()
  const [celebrate, holidays, nudge, canPush] = await Promise.all([cheerLevel(db, userId).catch((): 'all' => 'all'), readHolidays(userId).catch((): [] => []), readNudgeChoice(db, userId), hasPushDevice(db, userId)])
  return { on, celebrate, holidays, nudge, canPush }
}

export default MyPreferencesView
