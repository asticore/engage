import React from 'react'

import { getFeatureFlags } from '@/utilities/features'

import type { RefType } from '../core'
import { CommentsSection } from './CommentsSection'

/** Shows the comments block under a post, page or product only when the Comments section is switched on. The spam challenge is drawn by the form itself when the Comments place asks for it. */
export async function PostComments({ postId, refType = 'post' }: { postId: number; refType?: RefType }) {
  if (!(await getFeatureFlags()).comments) return null
  return <CommentsSection postId={postId} refType={refType} />
}
