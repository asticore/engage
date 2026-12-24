'use client'

import { SkeletonRows } from '@/admin/ui/Skeleton'
import React from 'react'

/** Keeps one broken embedded screen from taking the whole settings page down. */
export class SettingsEmbedBoundary extends React.Component<{ href: string; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (this.state.failed) return <p className="settings-embed__error">This screen could not load. Open it on its own page: {this.props.href}</p>
    return this.props.children
  }
}

/** Shown in an embed card until its tab is opened and the screen has loaded. */
export const SettingsEmbedPending: React.FC = () => <div className="settings-embed__pending"><SkeletonRows count={4} /></div>
