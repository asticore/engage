import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Ratchet (Task 16 / 35d): public components must not grow new literal English sentences in JSX; visitor text
 * belongs in the store text table so it translates. Existing literals are counted per file below. A file may
 * lower its count (good, update the number); it may not exceed it, and a new file may not add any.
 */
const SENTENCE = />\s*[A-Z][a-z]+( [a-z]+){2,}[.!?]?\s*</g
const ROOTS = ['src/components', 'src/blocks']
const SKIP = /admin/i

function walk(dir: string, out: string[] = []): string[] {
  let names: string[] = []
  try {
    names = readdirSync(dir)
  } catch {
    return out
  }
  for (const n of names) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (p.endsWith('.tsx') && !SKIP.test(p)) out.push(p)
  }
  return out
}

function count(): Record<string, number> {
  const found: Record<string, number> = {}
  for (const root of ROOTS)
    for (const f of walk(root)) {
      const n = (readFileSync(f, 'utf8').match(SENTENCE) ?? []).length
      if (n) found[relative('.', f)] = n
    }
  return found
}

const BASELINE: Record<string, number> = {
  "src/components/BackInStockForm.tsx": 2,
  "src/components/CartCrossSells.tsx": 1,
  "src/components/CartNoteBox.tsx": 1,
  "src/components/CartParts.tsx": 4,
  "src/components/CheckoutExtras.tsx": 2,
  "src/components/CheckoutForm.tsx": 1,
  "src/components/CompositePicker.tsx": 1,
  "src/components/EventCard.tsx": 1,
  "src/components/EventSeries.tsx": 1,
  "src/components/GiftCardForm.tsx": 2,
  "src/components/MiniCart.tsx": 1,
  "src/components/OfflinePaymentOptions.tsx": 1,
  "src/components/ProductPurchase.tsx": 3,
  "src/components/ProductRecommendations.tsx": 1,
  "src/components/ProductReviewForm.tsx": 1,
  "src/components/QtyPriceFields.tsx": 1,
  "src/components/SavedForLater.tsx": 1,
  "src/components/WishlistHeart.tsx": 1,
  "src/components/WishlistList.tsx": 1,
  "src/components/blocks/elements/AffiliateServer.tsx": 2,
  "src/components/blocks/elements/ArchiveFilter.tsx": 1,
  "src/components/blocks/elements/CalendarClient.tsx": 3,
  "src/components/blocks/elements/CountdownElement.tsx": 1,
  "src/components/blocks/elements/EmbedCodeFrame.tsx": 1,
  "src/components/blocks/elements/LayoutElements.tsx": 1,
  "src/components/blocks/elements/MapServer.tsx": 1,
  "src/components/blocks/elements/MarketingElements.tsx": 1,
  "src/components/blocks/elements/SearchSuggest.tsx": 1,
  "src/components/blocks/elements/TextElements.tsx": 1,
  "src/components/blocks/elements/Wave36Elements.tsx": 1,
  "src/components/blocks/elements/Wave37Elements.tsx": 1,
  "src/components/blocks/elements/Wave38Elements.tsx": 1,
  "src/components/blocks/elements/Wave49Elements.tsx": 1,
  "src/components/blocks/elements/Wave64Elements.tsx": 5,
  "src/components/blocks/elements/Wave67Server.tsx": 1,
  "src/components/blocks/elements/Wave70Elements.tsx": 1,
  "src/components/blocks/elements/Wave73Elements.tsx": 1
}

describe('hard-coded English in public components', () => {
  it('adds no new literal sentences beyond the baseline', () => {
    const found = count()
    const worse = Object.entries(found).filter(([f, n]) => n > (BASELINE[f] ?? 0))
    expect(worse, 'Move new visitor text into the store text table (storeTexts), or lower the baseline').toEqual([])
  })
})
