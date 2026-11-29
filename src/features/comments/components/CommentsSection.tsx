'use client'

import React, { useCallback, useEffect, useState } from 'react'

import { PlaceCaptcha } from '@/features/security/PlaceCaptcha'

import { initials, MAX_CONTENT, type CommentNode, type RefType } from '../core'

type Loaded = { comments: CommentNode[]; count: number; closed: boolean; page: number; pages: number; gravatar: boolean; allowOwnEdit: boolean }

type ThreadProps = {
  nodes: CommentNode[]
  onReply: (id: number) => void
  closed: boolean
  gravatar: boolean
  onAct: (action: 'edit' | 'delete' | 'report', id: number, content?: string) => Promise<string>
}

const Avatar: React.FC<{ c: CommentNode; gravatar: boolean }> = ({ c, gravatar }) => {
  const box: React.CSSProperties = { display: 'inline-block', width: '1.75rem', height: '1.75rem', lineHeight: '1.75rem', textAlign: 'center', borderRadius: '50%', background: 'var(--color-line, #ddd)', marginRight: '0.5rem', fontSize: '0.75rem', verticalAlign: 'middle' }
  if (gravatar && c.avatar) {
    // Gravatar shows a picture for the hash, or its own default (mystery person) when the person has none.
    return <img src={`https://www.gravatar.com/avatar/${c.avatar}?s=56&d=mp`} alt="" width={28} height={28} loading="lazy" style={{ ...box, background: 'none' }} />
  }
  return (
    <span aria-hidden="true" style={box}>
      {initials(c.name)}
    </span>
  )
}

const Item: React.FC<ThreadProps & { c: CommentNode }> = ({ c, onReply, closed, gravatar, onAct }) => {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(c.content)
  const [note, setNote] = useState('')
  return (
    <li id={`comment-${c.id}`} itemScope itemType="https://schema.org/Comment" style={{ margin: '1rem 0', paddingLeft: '0.75rem', borderLeft: '2px solid var(--color-line, #ddd)' }}>
      <p style={{ margin: 0 }}>
        <Avatar c={c} gravatar={gravatar} />
        <span itemProp="author" itemScope itemType="https://schema.org/Person">
          <strong itemProp="name">{c.name}</strong>
        </span>
        {c.fromTeam ? ' (site team)' : ''}{' '}
        <a href={`#comment-${c.id}`} style={{ color: 'inherit' }}>
          <time itemProp="dateCreated" dateTime={c.createdAt}>{c.createdAt.slice(0, 10)}</time>
        </a>
        {c.edited ? ' (edited)' : ''}
      </p>
      {editing ? (
        <div style={{ display: 'grid', gap: '0.5rem', maxWidth: '36rem' }}>
          <label>
            <span className="visually-hidden">Edit your comment</span>
            <textarea rows={4} maxLength={MAX_CONTENT} value={text} onChange={(e) => setText(e.target.value)} style={{ width: '100%' }} />
          </label>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" className="btn btn--primary" onClick={async () => { const msg = await onAct('edit', c.id, text); if (msg) setNote(msg); else setEditing(false) }}>
              Save
            </button>
            <button type="button" className="btn" onClick={() => { setEditing(false); setText(c.content) }}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <p itemProp="text" style={{ whiteSpace: 'pre-line', margin: '0.25rem 0' }}>{c.content}</p>
      )}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {!closed && (
          <button type="button" className="btn" onClick={() => onReply(c.id)}>
            Reply
          </button>
        )}
        {c.mine && !editing && (
          <>
            <button type="button" className="btn" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button type="button" className="btn" onClick={async () => { const msg = await onAct('delete', c.id); if (msg) setNote(msg) }}>
              Delete
            </button>
          </>
        )}
        {!c.mine && !c.fromTeam && (
          <button type="button" className="btn" onClick={async () => setNote(await onAct('report', c.id) || 'Thanks, we will take a look.')}>
            Report
          </button>
        )}
      </div>
      {note && <p role="status">{note}</p>}
      {c.replies.length > 0 && (
        <div style={{ marginLeft: '1rem' }}>
          <Thread nodes={c.replies} onReply={onReply} closed={closed} gravatar={gravatar} onAct={onAct} />
        </div>
      )}
    </li>
  )
}

const Thread: React.FC<ThreadProps> = (props) => (
  <ul style={{ listStyle: 'none', paddingLeft: 0, margin: 0 }}>
    {props.nodes.map((c) => (
      <Item key={c.id} c={c} {...props} />
    ))}
  </ul>
)

/** Comments under a post, page or product: the list and the form. English only. */
export const CommentsSection: React.FC<{ postId: number; refType?: RefType }> = ({ postId, refType = 'post' }) => {
  const [data, setData] = useState<Loaded | null>(null)
  const [parent, setParent] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const [attempts, setAttempts] = useState(0)
  const [sort, setSort] = useState<'' | 'newest' | 'oldest'>('')
  const [page, setPage] = useState(1)

  const load = useCallback(async () => {
    const res = await fetch(`/api/comments?post=${postId}&type=${refType}&page=${page}${sort ? `&sort=${sort}` : ''}`)
    if (!res.ok) return
    setData((await res.json().catch((): null => null)) as Loaded | null)
  }, [postId, refType, page, sort])
  useEffect(() => {
    void load()
  }, [load])

  const act = async (action: 'edit' | 'delete' | 'report', id: number, content?: string): Promise<string> => {
    const res = await fetch('/api/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, id, content }) })
    const out = (await res.json().catch((): null => null)) as { ok?: boolean; error?: string } | null
    if (!res.ok || !out?.ok) return out?.error ?? 'That did not work. Please try again.'
    if (action !== 'report') await load()
    return ''
  }

  if (!data) return null
  return (
    <section aria-labelledby="comments-title" style={{ marginTop: '3rem' }}>
      <h2 id="comments-title">Comments ({data.count})</h2>
      {data.count > 1 && (
        <label>
          Sort by{' '}
          <select value={sort || 'default'} onChange={(e) => { setSort(e.target.value === 'newest' ? 'newest' : e.target.value === 'oldest' ? 'oldest' : ''); setPage(1) }}>
            <option value="default">Default order</option>
            <option value="oldest">Oldest first</option>
            <option value="newest">Newest first</option>
          </select>
        </label>
      )}
      <Thread nodes={data.comments} onReply={setParent} closed={data.closed} gravatar={data.gravatar} onAct={act} />
      {data.pages > 1 && (
        <nav aria-label="Comment pages" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <button type="button" className="btn" disabled={data.page <= 1} onClick={() => setPage(data.page - 1)}>
            Previous
          </button>
          <span>
            Page {data.page} of {data.pages}
          </span>
          <button type="button" className="btn" disabled={data.page >= data.pages} onClick={() => setPage(data.page + 1)}>
            Next
          </button>
        </nav>
      )}
      {data.closed ? (
        <p>Comments are closed here.</p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            setMessage('')
            const form = e.currentTarget
            const values = Object.fromEntries(new FormData(form))
            const res = await fetch('/api/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...values, post: postId, type: refType, parent, path: window.location.pathname }) })
            const out = (await res.json().catch((): null => null)) as { ok?: boolean; status?: string; error?: string } | null
            setBusy(false)
            setAttempts((n) => n + 1)
            setFailed(!res.ok || !out?.ok)
            if (!res.ok || !out?.ok) return setMessage(out?.error ?? 'That did not work. Please try again.')
            form.reset()
            setParent(null)
            setMessage(out.status === 'approved' ? 'Thanks, your comment is up.' : 'Thanks. Your comment will appear once it has been approved.')
            if (out.status === 'approved') void load()
          }}
          style={{ display: 'grid', gap: '0.75rem', maxWidth: '36rem', marginTop: '1.5rem' }}
        >
          <h3>{parent ? 'Write a reply' : 'Leave a comment'}</h3>
          {parent ? (
            <button type="button" className="btn" onClick={() => setParent(null)}>
              Cancel reply
            </button>
          ) : null}
          <label>
            Your name
            <br />
            <input name="name" required maxLength={60} autoComplete="name" />
          </label>
          <label>
            Email (never shown)
            <br />
            <input name="email" type="email" required maxLength={200} autoComplete="email" />
          </label>
          <label>
            Comment
            <br />
            <textarea name="content" required rows={5} maxLength={MAX_CONTENT} />
          </label>
          <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }}>
            <label>
              Website
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <PlaceCaptcha place="comments" refreshKey={attempts} />
          <button type="submit" className="btn btn--primary" disabled={busy}>
            Post comment
          </button>
          {message && <p role={failed ? 'alert' : 'status'}>{message}</p>}
        </form>
      )}
    </section>
  )
}
