'use client'

import { createContext, useContext, type ReactNode } from 'react'

import { translateLabel, type LabelDictionary, type LabelKind } from './labelText'

const LabelTextsContext = createContext<LabelDictionary | null>(null)

/** Gives the translated category, tag and attribute names to client components below it. */
export function LabelTextsProvider({ value, children }: { value: LabelDictionary; children: ReactNode }) {
  return <LabelTextsContext.Provider value={value}>{children}</LabelTextsContext.Provider>
}

/** `useLabel()('attribute-name', 'Colour')`. Without a provider the name comes back unchanged. */
export function useLabel(): (kind: LabelKind, name: string) => string {
  const dictionary = useContext(LabelTextsContext)
  return (kind, name) => translateLabel(dictionary, kind, name)
}
