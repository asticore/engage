'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { toast } from '@/admin/ui/toast'
import { PAUSES_MAX, SHOP_ITEMS, type ShopItem } from '@/features/rewards/catalogue'
import type { Inventory } from '@/features/rewards/inventory'

export type Shop = { total: number; inventory: Inventory }

const NAMES = {
  'theme:sunset': 'rewards.themeSunset',
  'theme:ocean': 'rewards.themeOcean',
  'theme:neon': 'rewards.themeNeon',
  'theme:forest': 'rewards.themeForest',
  'frame:bronze': 'rewards.frameBronze',
  'frame:silver': 'rewards.frameSilver',
  'frame:gold': 'rewards.frameGold',
  pause: 'rewards.shopPause',
} as const

/** My preferences > Rewards shop: spend points on palettes, photo frames and pause weeks. */
export function RewardsShop({ initial }: { initial: Shop }) {
  const t = useAdminT()
  const router = useRouter()
  const [inventory, setInventory] = useState(initial.inventory)
  const [saving, setSaving] = useState(false)
  const left = Math.max(0, initial.total - inventory.spent)

  const send = async (body: unknown) => {
    setSaving(true)
    try {
      const res = await fetch('/api/admin-rewards-shop', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      if (!res.ok) throw new Error(String(res.status))
      setInventory(((await res.json()) as { inventory: Inventory }).inventory)
      toast({ text: t('profile.nameSaved') })
      router.refresh()
    } catch {
      toast({ text: t('profile.nameError'), error: true })
    } finally {
      setSaving(false)
    }
  }

  const action = (item: ShopItem) => {
    const name = item.id.split(':')[1]
    if (item.kind !== 'pause' && inventory.unlocks.includes(item.id)) {
      const worn = inventory[item.kind] === name
      return (
        <button aria-pressed={worn} className="btn" disabled={saving} onClick={() => void send({ wear: { kind: item.kind, name: worn ? '' : name } })} type="button">
          {t(worn ? 'rewards.shopRemove' : 'rewards.shopWear')}
        </button>
      )
    }
    const full = item.kind === 'pause' && inventory.pauses >= PAUSES_MAX
    return (
      <button className="btn" disabled={saving || full || left < item.price} onClick={() => void send({ buy: item.id })} type="button">
        {t('rewards.shopBuy', { price: item.price })}
      </button>
    )
  }

  return (
    <section className="my-prefs__card">
      <h2>{t('rewards.shopTitle')}</h2>
      <p>{t('rewards.shopHelp', { points: left })}</p>
      <ul className="my-prefs__shop">
        {SHOP_ITEMS.map((item) => (
          <li key={item.id}>
            {item.kind === 'pause' ? null : <span aria-hidden="true" className="my-prefs__swatch" data-item={item.id} />}
            <span>
              {t(NAMES[item.id as keyof typeof NAMES])}
              {item.kind === 'pause' && inventory.pauses > 0 ? ` (${t('rewards.shopPauses', { count: inventory.pauses })})` : ''}
            </span>
            {action(item)}
          </li>
        ))}
      </ul>
    </section>
  )
}
