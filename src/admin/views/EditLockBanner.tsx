import React, { useEffect, useRef, useState } from 'react'

import { useCoEditing, type CoEditHandle } from '@/features/coEditing/useCoEditing'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'

export interface EditLockBannerProps {
  collectionSlug: string
  id?: number
  onLockedByOther?: (locked: boolean) => void
  /**
   * The co-editing room, when the caller (the visual editor) already joined it. Left out, the banner joins
   * the room itself so the plain form editor shows who else is in the document.
   */
  coEdit?: CoEditHandle
}

interface LockStatus {
  held: boolean
  by?: {
    userId: number
    label: string
  }
}

/**
 * Manages edit locks for a document. Shows warnings when another user is editing
 * and provides options to take over the lock.
 *
 * - On mount: POST acquire to claim/refresh the lock
 * - Every 20s: POST heartbeat to keep the lock alive
 * - On unmount/pagehide: POST release via sendBeacon or fetch keepalive
 * - When another user holds: show warning bar with "Take over" button
 * - Network errors: swallowed, retry on next tick
 */
export const EditLockBanner: React.FC<EditLockBannerProps> = (props) => {
  const own = useCoEditing({ collection: props.collectionSlug, id: props.id, enabled: !props.coEdit })
  return <EditLockBannerInner {...props} coEdit={props.coEdit ?? own} />
}

/**
 * With co-editing on (Site Settings, Features) the lock is not used: the bar reads "Also editing: X" and
 * nobody is blocked. With it off, or while that is still being checked, the lock works as described above.
 */
const EditLockBannerInner: React.FC<EditLockBannerProps & { coEdit: CoEditHandle }> = ({
  collectionSlug,
  id,
  onLockedByOther,
  coEdit,
}) => {
  const lockMode = coEdit.available === false
  const acquiredRef = useRef(false)
  const [lockedByOther, setLockedByOther] = useState(false)
  const [otherUserLabel, setOtherUserLabel] = useState<string | null>(null)
  const [takenOverByOther, setTakenOverByOther] = useState(false)
  const [takenOverLabel, setTakenOverLabel] = useState<string | null>(null)

  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const isMountedRef = useRef(true)

  // Helper to make API calls
  const callApi = async (method: 'GET' | 'POST', action?: string): Promise<LockStatus | null> => {
    try {
      if (method === 'GET') {
        const response = await fetch(
          `/api/admin-edit-lock?collection=${collectionSlug}&id=${id}`,
          { method: 'GET' }
        )
        if (!response.ok) return null
        return (await response.json()) as LockStatus
      }

      if (method === 'POST' && action) {
        const response = await fetch('/api/admin-edit-lock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            collection: collectionSlug,
            id,
            action,
          }),
        })
        if (!response.ok) return null
        return (await response.json()) as LockStatus
      }
    } catch (error) {
      // Swallow network errors - never break the editor
      console.debug('edit-lock network error:', error)
    }
    return null
  }

  // Acquire lock on mount
  useEffect(() => {
    if (!id || !lockMode) return

    const acquire = async () => {
      const status = await callApi('POST', 'acquire')
      if (status) acquiredRef.current = true
      if (isMountedRef.current && status) {
        if (status.held) {
          setLockedByOther(false)
          setTakenOverByOther(false)
          onLockedByOther?.(false)
        } else if (status.by) {
          setLockedByOther(true)
          setOtherUserLabel(status.by.label)
          onLockedByOther?.(true)
        }
      }
    }

    acquire()
  }, [id, collectionSlug, onLockedByOther, lockMode])

  // Heartbeat every 20s
  useEffect(() => {
    if (!id || !lockMode) return

    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current)
    }

    heartbeatIntervalRef.current = setInterval(async () => {
      const status = await callApi('POST', 'heartbeat')
      if (isMountedRef.current && status) {
        if (status.held) {
          // Still holding the lock
          if (takenOverByOther) {
            setTakenOverByOther(false)
            setTakenOverLabel(null)
          }
          setLockedByOther(false)
          onLockedByOther?.(false)
        } else if (status.by) {
          // Lock was taken from us
          if (!takenOverByOther) {
            setTakenOverByOther(true)
            setTakenOverLabel(status.by.label)
            onLockedByOther?.(true)
          }
        }
      }
    }, 20000)

    return () => {
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current)
      }
    }
  }, [id, collectionSlug, takenOverByOther, onLockedByOther, lockMode])

  // Release on unmount and pagehide
  useEffect(() => {
    if (!id) return

    const release = async () => {
      if (!acquiredRef.current) return
      // Try sendBeacon first (doesn't require await)
      const blob = new Blob(
        [JSON.stringify({ collection: collectionSlug, id, action: 'release' })],
        { type: 'application/json' }
      )
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/admin-edit-lock', blob)
      } else {
        // Fallback to fetch with keepalive
        try {
          await fetch('/api/admin-edit-lock', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              collection: collectionSlug,
              id,
              action: 'release',
            }),
            keepalive: true,
          })
        } catch {
          // Swallow errors on release
        }
      }
    }

    const handleUnmount = () => {
      isMountedRef.current = false
      release()
    }

    const handlePagehide = () => {
      isMountedRef.current = false
      release()
    }

    window.addEventListener('pagehide', handlePagehide)
    return () => {
      handleUnmount()
      window.removeEventListener('pagehide', handlePagehide)
    }
  }, [id, collectionSlug])

  if (!id) return null

  // Co-editing on: show who else is in the document instead of a lock warning.
  if (coEdit.available === true) return <CoEditPresence coEdit={coEdit} />

  // Show warning when another user holds the lock
  if (lockedByOther && !takenOverByOther) {
    return (
      <div className="edit-lock-banner edit-lock-banner--warning">
        <div className="edit-lock-banner__content">
          <span className="edit-lock-banner__text">
            Another user ({otherUserLabel}) is editing this document. Your changes could overwrite theirs.
          </span>
          <button
            className="edit-lock-banner__button"
            onClick={async () => {
              const status = await callApi('POST', 'takeover')
              if (isMountedRef.current && status?.held) {
                setLockedByOther(false)
                onLockedByOther?.(false)
              }
            }}
          >
            Take over editing
          </button>
        </div>
      </div>
    )
  }

  // Show "taken over" message when lock was stolen
  if (takenOverByOther) {
    return (
      <div className="edit-lock-banner edit-lock-banner--taken-over">
        <div className="edit-lock-banner__content">
          <span className="edit-lock-banner__text">
            Taken over by {takenOverLabel}
          </span>
          <button
            className="edit-lock-banner__button"
            onClick={async () => {
              const status = await callApi('POST', 'takeover')
              if (isMountedRef.current && status?.held) {
                setTakenOverByOther(false)
                setTakenOverLabel(null)
                onLockedByOther?.(false)
              }
            }}
          >
            Take back
          </button>
        </div>
      </div>
    )
  }

  // Nothing to show when lock is fine
  return null
}

/** "Also editing" bar: other people only. The same person in another tab or screen is kept in sync and not listed. */
const CoEditPresence: React.FC<{ coEdit: CoEditHandle }> = ({ coEdit }) => {
  const t = useAdminT()
  const people = coEdit.others.filter((m) => !m.self)
  if (people.length === 0) return null
  return (
    <div className="edit-lock-banner edit-lock-banner--presence" data-testid="co-edit-bar">
      <div className="edit-lock-banner__content">
        <span className="edit-lock-banner__text">
          {t('coEdit.alsoEditing')}{' '}
          {people.map((m, i) => (
            <span key={m.clientId} className="co-edit-chip" style={{ borderColor: m.color }}>
              <span className="co-edit-dot" style={{ background: m.color }} aria-hidden="true" />
              {m.label}
              {i < people.length - 1 ? ' ' : ''}
            </span>
          ))}
        </span>
      </div>
    </div>
  )
}
