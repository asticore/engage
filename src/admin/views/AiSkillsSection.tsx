'use client'

import React, { useEffect, useState } from 'react'

import { SKILL_NAME_MAX, SKILL_TEXT_MAX, SKILLS_MAX, type AiSkill } from '@/features/ai/writing/skills'

export function AiSkillsSection() {
  const [skills, setSkills] = useState<AiSkill[]>([])
  const [status, setStatus] = useState<'loading' | 'idle' | 'saving' | 'saved' | 'error'>('loading')
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    fetch('/api/admin-ai-skills')
      .then(async (r) => {
        if (!r.ok) throw new Error()
        const d = (await r.json()) as { skills?: AiSkill[] }
        if (!live) return
        setSkills(d.skills ?? [])
        setStatus('idle')
      })
      .catch(() => {
        // Stay disabled: saving an unloaded list would wipe the stored skills.
        if (live) setError('Could not load the skills. Reload the page.')
      })
    return () => {
      live = false
    }
  }, [])

  const change = (next: AiSkill[]) => {
    setSkills(next)
    setStatus('idle')
    setError('')
  }
  const edit = (i: number, patch: Partial<AiSkill>) => change(skills.map((s, j) => (j === i ? { ...s, ...patch } : s)))

  const save = async () => {
    setStatus('saving')
    setError('')
    try {
      const res = await fetch('/api/admin-ai-skills', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ skills }) })
      const data = (await res.json().catch((): null => null)) as { error?: string; skills?: AiSkill[] } | null
      if (!res.ok) throw new Error(data?.error ?? 'Could not save.')
      setSkills(data?.skills ?? skills)
      setStatus('saved')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.')
      setStatus('error')
    }
  }

  const busy = status === 'loading' || status === 'saving'

  return (
    <div style={{ maxWidth: 760, padding: '1rem' }}>
      <h2>AI skills</h2>
      <p>
        Teach the AI how your business does a task, such as writing a product description or answering a refund question. It follows a skill when a request
        matches. The public chatbot gets them too, so do not put anything private here.
      </p>
      {skills.map((skill, i) => (
        <fieldset key={i} style={{ marginBottom: '1rem' }}>
          <legend>{skill.name || `Skill ${i + 1}`}</legend>
          <label htmlFor={`ai-skill-name-${i}`}>Name</label>
          <input id={`ai-skill-name-${i}`} value={skill.name} maxLength={SKILL_NAME_MAX} onChange={(e) => edit(i, { name: e.target.value })} style={{ width: '100%' }} disabled={busy} />
          <label htmlFor={`ai-skill-text-${i}`}>Instructions</label>
          <textarea
            id={`ai-skill-text-${i}`}
            value={skill.instructions}
            maxLength={SKILL_TEXT_MAX}
            rows={6}
            onChange={(e) => edit(i, { instructions: e.target.value })}
            style={{ width: '100%', fontFamily: 'inherit' }}
            disabled={busy}
          />
          <label>
            <input type="checkbox" checked={skill.enabled} onChange={(e) => edit(i, { enabled: e.target.checked })} disabled={busy} /> On
          </label>{' '}
          <button type="button" onClick={() => change(skills.filter((_, j) => j !== i))} disabled={busy}>
            Remove
          </button>
        </fieldset>
      ))}
      <p>
        <button type="button" onClick={() => change([...skills, { name: '', instructions: '', enabled: true }])} disabled={busy || skills.length >= SKILLS_MAX}>
          Add skill
        </button>{' '}
        <button type="button" onClick={save} disabled={busy}>
          {status === 'saving' ? 'Saving...' : 'Save skills'}
        </button>{' '}
        <span role="status">{status === 'saved' ? 'Saved.' : error}</span>
      </p>
    </div>
  )
}
