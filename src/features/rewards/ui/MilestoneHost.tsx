'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { cheerCount, cheerKey, LATE_CHEERS, type Cheer } from '@/features/rewards/milestones'
import { levelName } from '@/features/rewards/levels'
import { downloadLevelCard } from './levelCard'
import { MilestoneToast } from './MilestoneToast'

/**
 * Mounted once in the admin layout, only when the person has celebrations on. Shows milestones one at a time: those that
 * happened while they were away (`waiting`), then those the points listener reports with `engage:celebrate`.
 */
export function MilestoneHost({ waiting }: { waiting: Cheer[] }) {
  const t = useAdminT()
  const [queue, setQueue] = useState<Cheer[]>([])
  const known = useRef(new Set<number>())

  const add = useCallback((cheer: Cheer) => {
    if (known.current.has(cheer.id) || !cheerKey(cheer.action, cheer.itemId)) return
    known.current.add(cheer.id)
    // The one on screen stays. A waiting one of the same kind makes way for the newer one.
    setQueue((list) => [...list.filter((item, i) => i === 0 || item.action !== cheer.action), cheer])
  }, [])

  useEffect(() => {
    waiting.forEach(add)
  }, [add, waiting])

  useEffect(() => {
    const onCelebrate = (event: Event) => add((event as CustomEvent<Cheer>).detail)
    window.addEventListener('engage:celebrate', onCelebrate)
    return () => window.removeEventListener('engage:celebrate', onCelebrate)
  }, [add])

  const shown = queue[0]
  useEffect(() => {
    if (!shown || !(LATE_CHEERS as readonly string[]).includes(shown.action)) return
    // When this fails, the milestone is shown once more on the next visit.
    fetch('/api/admin-rewards', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ seen: shown.id }) }).catch((): void => undefined)
  }, [shown])

  const key = shown && cheerKey(shown.action, shown.itemId)
  const count = shown ? cheerCount(shown.itemId) : 0
  const level = shown?.action === 'level.reach' ? levelName(count) : undefined
  const name = level ? t(level) : ''
  const title = key ? t(key, { count, name }) : ''
  return (
    <>
      <div className="points-sr" role="status">
        {title}
      </div>
      {shown ? <MilestoneToast download={level ? () => downloadLevelCard(count, t('rewards.level.share', { name }), name) : undefined} key={shown.id} title={title} onDone={() => setQueue((list) => list.filter((item) => item.id !== shown.id))} /> : null}
    </>
  )
}

export default MilestoneHost
