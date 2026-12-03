'use client'

/**
 * The signed-in person's own preferences: admin interface language (saved to
 * their own user record), light/dark/system theme (the same localStorage-backed
 * preference the sidebar toggle uses) and a button to replay the admin tour.
 */

import React from 'react'

import { type ThemePref, useTheme } from '@/admin/context/ThemeContext'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { AdminLanguagePicker } from '@/admin/ui/AdminLanguagePicker'
import { SidebarLayoutEditor } from '@/admin/ui/SidebarLayoutEditor'
import { EditorDockLayoutEditor } from '@/admin/ui/EditorDockLayoutEditor'
import type { LayoutGroupView } from '@/features/adminNav/navLayout'
import type { DockTabView } from '@/features/editorDock/dockLayout'
import { ProfileNamePhoto } from '@/admin/ui/ProfileNamePhoto'
import { ADMIN_TOUR_START_EVENT } from '@/features/adminTour/steps'

const THEME_CHOICES: { value: ThemePref; labelKey: 'profile.themeLight' | 'profile.themeDark' | 'profile.themeSystem' }[] = [
  { value: 'light', labelKey: 'profile.themeLight' },
  { value: 'dark', labelKey: 'profile.themeDark' },
  { value: 'auto', labelKey: 'profile.themeSystem' },
]

export function MyPreferencesClient({
  userId,
  adminLanguage,
  displayName,
  photoUrl,
  sidebar,
  editorTabs,
}: {
  userId: number | string | null | undefined
  adminLanguage: string | null | undefined
  displayName?: string | null
  photoUrl?: string | null
  sidebar?: LayoutGroupView<{ slug: string; label: string }>[]
  editorTabs?: DockTabView[]
}) {
  const t = useAdminT()
  const { setTheme, theme } = useTheme()

  return (
    <div className="my-prefs">
      <section className="my-prefs__card">
        <h2>{t('profile.nameTitle')}</h2>
        <p>{t('profile.nameHelp')}</p>
        <ProfileNamePhoto displayName={displayName} photoUrl={photoUrl} userId={userId} />
      </section>

      <section className="my-prefs__card">
        <h2>{t('profile.interfaceLanguage')}</h2>
        <p>{t('profile.interfaceLanguageHelp')}</p>
        <AdminLanguagePicker current={adminLanguage} userId={userId} />
      </section>

      <section className="my-prefs__card">
        <h2>{t('profile.themeTitle')}</h2>
        <p>{t('profile.themeHelp')}</p>
        <div aria-label={t('profile.themeTitle')} className="my-prefs__choices" role="radiogroup">
          {THEME_CHOICES.map((choice) => (
            <label className="my-prefs__choice" key={choice.value}>
              <input
                checked={theme === choice.value}
                name="admin-theme"
                onChange={() => setTheme(choice.value)}
                type="radio"
                value={choice.value}
              />
              {t(choice.labelKey)}
            </label>
          ))}
        </div>
      </section>

      {sidebar && sidebar.length > 0 ? (
        <section className="my-prefs__card">
          <h2>{t('profile.sidebarTitle')}</h2>
          <p>{t('profile.sidebarHelp')}</p>
          <SidebarLayoutEditor initial={sidebar} />
        </section>
      ) : null}

      {editorTabs && editorTabs.length > 0 ? (
        <section className="my-prefs__card">
          <h2>{t('profile.editorTabsTitle')}</h2>
          <p>{t('profile.editorTabsHelp')}</p>
          <EditorDockLayoutEditor initial={editorTabs} />
        </section>
      ) : null}

      <section className="my-prefs__card">
        <h2>{t('profile.tourTitle')}</h2>
        <p>{t('profile.tourHelp')}</p>
        <button className="btn" onClick={() => window.dispatchEvent(new CustomEvent(ADMIN_TOUR_START_EVENT))} type="button">
          {t('profile.tourReplay')}
        </button>
      </section>
    </div>
  )
}

export default MyPreferencesClient
