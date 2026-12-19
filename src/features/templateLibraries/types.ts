/**
 * Template libraries: GitHub folders that hold ready-made sections and pages for the visual editor
 * and the Templates hub. Types only; nothing here touches the network or the database.
 *
 * A library is added by its GitHub address. The folder it points at holds a `library.json` file
 * (format `engage-library`) and the item files it lists. Older template repositories (a `manifest.json`
 * with `templates`, see src/features/templateRepos) are read as well, so they keep working.
 */

import type { ManifestTemplate, TemplateRepoConfig } from '@/features/templateRepos/types'

export type LibraryKind = 'page' | 'section'

/** One item of a library, as listed in its manifest. Same shape as a repository template entry. */
/** Search facts read from the library's catalog.json (all optional). */
export type LibraryItem = ManifestTemplate & { effects?: string[]; description?: string }

/** A parsed library manifest. `format` says which file it came from. */
export type LibraryManifest = {
  format: 'library' | 'legacy'
  name: string
  /** Languages the item text is written in (library.json `languages`, default English only). */
  languages: string[]
  items: LibraryItem[]
}

/** One saved library row, validated. `config` is null when the saved address is not valid. */
export type LibraryRow = {
  /** True for the library every install ships with: it can be switched off but not removed. */
  builtIn?: boolean
  id: string
  label: string
  url: string
  enabled: boolean
  config: TemplateRepoConfig | null
  error: string | null
}

/** A library as the admin screens show it: its row plus what its manifest contained (or why it could not be read). */
export type LibrarySummary = Omit<LibraryRow, 'config'> & {
  name: string | null
  itemCount: number
  /** Languages the library's item text is written in. */
  languages: string[]
  error: string | null
}

/** One item of the combined list used by the hub and the visual editor. */
export type LibraryItemRow = {
  key: string
  libraryId: string
  libraryLabel: string
  slug: string
  title: string
  kind: LibraryKind
  category: string
  tags: string[]
  previewUrl: string
  /** Optional metadata for the picker filters (see LibraryItem). */
  type: string
  industry: string
  style: string
  theme: 'light' | 'dark' | 'both'
  /** Set when the item ships a dark preview picture. */
  previewDarkUrl: string
  /** Motion and effect names from the catalog (animated, tilt, charts...), or none. */
  effects?: string[]
  description?: string
  /** Slug of the same design in the other theme, or ''. */
  pairWith: string
  /** Site templates and loops: the Templates hub kind the item creates, or ''. */
  siteKind: string
}

/** The library every install lists by default (reference/references.json, id `engage-examples`). */
export const DEFAULT_LIBRARY_ID = 'engage-examples'
export const DEFAULT_LIBRARY_URL = 'https://github.com/asticore/engage-examples'
/** The default library's id and URL before the repo was renamed to engage-examples; saved rows with these move over. */
export const LEGACY_LIBRARY_ID = 'engage-templates'
export const LEGACY_LIBRARY_URL = 'https://github.com/asticore/engage-templates'
export const DEFAULT_LIBRARY_LABEL = 'Engage templates'

export const LIBRARY_LIMITS = {
  maxLibraries: 20,
  maxItems: 5000,
  maxImports: 2000,
  urlMaxLength: 300,
  labelMaxLength: 80,
  tokenMaxLength: 400,
  cacheTtlMs: 5 * 60 * 1000,
} as const
