'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { toast } from '@/admin/ui/toast'
import type { NudgeChoice } from '@/features/rewards/nudge'
import { CELEBRATE_LEVELS, type CelebrateLevel } from '@/features/rewards/milestones'
import type { Holiday } from '@/features/rewards/streak'

/** `canPush`: this person has switched notifications on in a browser. */
export type OwnRewards = { on: boolean; celebrate: CelebrateLevel; holidays: Holiday[]; nudge: NudgeChoice; canPush: boolean }

/** My preferences > Points and streak: the person's own on/off switch, the holidays that pause their streak and the weekly note. */
export function RewardsPreferences({ initial }: { initial: OwnRewards }) {
  const t = useAdminT()
  const router = useRouter()
  const [rewards, setRewards] = useState(initial)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [saving, setSaving] = useState(false)

  const send = async (body: unknown): Promise<boolean> => {
    setSaving(true)
    try {
      const res = await fetch('/api/admin-rewards-streak', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      if (!res.ok) {
        toast({ text: t(res.status === 400 ? 'rewards.holidayError' : 'profile.nameError'), error: true })
        return false
      }
      const saved = (await res.json()) as Partial<OwnRewards>
      setRewards((now) => ({ ...now, ...saved }))
      toast({ text: t('profile.nameSaved') })
      router.refresh()
      return true
    } catch {
      toast({ text: t('profile.nameError'), error: true })
      return false
    } finally {
      setSaving(false)
    }
  }

  const add = async (event: React.FormEvent) => {
    event.preventDefault()
    if (await send({ addHoliday: { from, to } })) {
      setFrom('')
      setTo('')
    }
  }

  return (
    <section className="my-prefs__card">
      <h2>{t('rewards.prefsTitle')}</h2>
      <p>{t('rewards.prefsHelp')}</p>
      <label className="my-prefs__choice">
        <input checked={rewards.on} disabled={saving} onChange={(e) => void send({ on: e.target.checked })} type="checkbox" />
        {t('rewards.prefsShow')}
      </label>
      {rewards.on ? (
        <>
          <fieldset className="my-prefs__levels" disabled={saving}>
            <legend>{t('rewards.prefsCelebrate')}</legend>
            {CELEBRATE_LEVELS.map((level) => (
              <label className="my-prefs__choice" key={level}>
                <input checked={rewards.celebrate === level} name="celebrate" onChange={() => void send({ celebrate: level })} type="radio" />
                {t(`rewards.celebrate.${level}`)}
              </label>
            ))}
          </fieldset>
          <h3>{t('rewards.holidayTitle')}</h3>
          <p>{t('rewards.holidayHelp')}</p>
          {rewards.holidays.length > 0 ? (
            <ul className="my-prefs__holidays">
              {rewards.holidays.map((h) => (
                <li key={h.from}>
                  <span>{h.from} - {h.to}</span>
                  <button aria-label={t('rewards.holidayRemove', h)} className="btn" disabled={saving} onClick={() => void send({ removeHoliday: h.from })} type="button">
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <form className="my-prefs__holiday-form" onSubmit={add}>
            <label>
              {t('rewards.holidayFrom')}
              <input onChange={(e) => setFrom(e.target.value)} required type="date" value={from} />
            </label>
            <label>
              {t('rewards.holidayTo')}
              <input min={from || undefined} onChange={(e) => setTo(e.target.value)} required type="date" value={to} />
            </label>
            <button className="btn" disabled={saving} type="submit">
              {t('rewards.holidayAdd')}
            </button>
          </form>
          <h3>{t('nudge.title')}</h3>
          <p>{t('nudge.prefsHelp')}</p>
          {(['email', 'push', 'off'] as const)
            .filter((choice) => choice !== 'push' || rewards.canPush || rewards.nudge === 'push')
            .map((choice) => (
              <label className="my-prefs__choice" key={choice}>
                <input checked={rewards.nudge === choice} disabled={saving} name="nudge" onChange={() => void send({ nudge: choice })} type="radio" />
                {t(`nudge.${choice}`)}
              </label>
            ))}
        </>
      ) : null}
    </section>
  )
}
