'use client'

/** The snippets and citation parts of the writing panel. */

import React, { useState } from 'react'

import { cite, CITE_STYLES, type CiteStyle, type Source } from './citations'
import type { Snippet } from './snippets'

type Props = { snippets: Snippet[]; selected: () => string; insert: (text: string) => void; save: (name: string, text: string) => Promise<void> }

const EMPTY: Source = { author: '', title: '', site: '', year: '', url: '' }

export function Extras({ snippets, selected, insert, save }: Props) {
  const [name, setName] = useState('')
  const [hint, setHint] = useState('')
  const [style, setStyle] = useState<CiteStyle>('APA')
  const [source, setSource] = useState<Source>(EMPTY)
  const citation = cite(style, source)

  const add = () => {
    const text = selected()
    if (!name.trim() || !text.trim()) return setHint('Select text in the box and give it a name.')
    setHint('')
    setName('')
    void save(name, text)
  }

  return (
    <>
      <details>
        <summary>Snippets</summary>
        {snippets.map((snippet) => (
          <div className="eg-writing__row" key={snippet.name}>
            <button type="button" className="btn" onClick={() => insert(snippet.text)}>{snippet.name}</button>
            <button type="button" className="btn" aria-label={`Delete snippet ${snippet.name}`} onClick={() => void save(snippet.name, '')}>×</button>
          </div>
        ))}
        <div className="eg-writing__row">
          <input type="text" aria-label="Snippet name" placeholder="Name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          <button type="button" className="btn" onClick={add}>Save selection</button>
        </div>
        {hint && <p role="alert">{hint}</p>}
      </details>
      <details>
        <summary>Citation</summary>
        <div className="eg-writing__row">
          <select aria-label="Citation style" value={style} onChange={(e) => setStyle(e.target.value as CiteStyle)}>
            {CITE_STYLES.map((option) => <option key={option}>{option}</option>)}
          </select>
          {(Object.keys(EMPTY) as (keyof Source)[]).map((key) => (
            <input type="text" key={key} aria-label={key} placeholder={key === 'url' ? 'Address' : key[0]!.toUpperCase() + key.slice(1)} value={source[key]} onChange={(e) => setSource({ ...source, [key]: e.target.value })} />
          ))}
        </div>
        {citation && (
          <>
            <p className="eg-writing__result">{citation}</p>
            <button type="button" className="btn" onClick={() => insert(citation)}>Insert at cursor</button>
          </>
        )}
      </details>
    </>
  )
}
