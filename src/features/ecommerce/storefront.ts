/**
 * What the product page and listing need from a product, in a plain serialisable shape. Pure, no
 * I/O: the server page builds it once and the client variation picker only reads it. Prices come
 * from `effectivePrice` so the sale schedule applies everywhere the same way.
 */

import { variationLabel, variationPriceFields, type CatalogueProduct } from './catalogue'
import { priceInfo } from './pricing'
import { canPurchase, computeStockStatus, stockMessage, type StockFields, type StockStatus } from './stock'
import { decodeAttributeValues, resolveAttributes, splitValues, type ProductAttributeRow, type VariationRow } from './variations'
import { PREORDER_STOCK_MESSAGE, preorderInfo, type PreorderInfo } from './lib/preorder'
import { normaliseAddOnDefs, type AddOnView } from './lib/addOns'
import { serviceDetails } from './lib/service'
import { donationView, withDonationAddOns, type DonationView } from './lib/donations'
import { effectivePackaging, packagingLimits } from './lib/packaging'

export type VariationView = {
  id: string
  attributes: Record<string, string>
  label: string
  price: number | null
  regular: number | null
  onSale: boolean
  stockStatus: StockStatus
  stockMessage: string
  purchasable: boolean
  sku: string | null
  imageUrl: string | null
  preorder: PreorderInfo
  /** Set when this option has its own carton or pallet packaging: the quantity box uses it instead of the product's. */
  qtyLimits?: { min: number; max: number | null; step: number }
}

import { outboundHref } from './outboundShared'

export type ProductView = {
  type: 'simple' | 'variable' | 'grouped' | 'external' | 'giftcard' | 'bundle' | 'composite'
  price: number | null
  regular: number | null
  onSale: boolean
  /** Whole-number percentage off while on sale. */
  salePercent: number | null
  priceMin: number | null
  priceMax: number | null
  stockStatus: StockStatus
  stockMessage: string
  purchasable: boolean
  sku: string | null
  /** Attributes to pick from (variable products), in the order they were defined. */
  options: Array<{ name: string; values: string[] }>
  /** Visible attributes that are information only. */
  details: Array<{ name: string; values: string[] }>
  variations: VariationView[]
  external: { url: string; direct: string; label: string; disclosure: string | null } | null
  /** Fewest and most the buyer can order at once (max null means no limit). */
  qtyLimits: { min: number; max: number | null; step: number }
  /** Name your price (simple products): suggested and minimum amounts in whole dollars. */
  buyerPrice: { enabled: boolean; suggested: number | null; minimum: number | null }
  /** Set for a donation product: suggested amounts, largest amount, campaign, goal and the anonymous option. */
  donation: DonationView | null
  /** Pre-order state now: the button label, the ships-from date and the note. */
  preorder: PreorderInfo
  /** Questions the buyer answers before adding to the cart (empty when the shop switch is off). */
  addOns: AddOnView[]
  /** Live pricing rule offers to show under the quantity box (for example "Buy 10 or more and get 10% off."). */
  pricingNotes: string[]
}

export type BuildOptions = {
  /** The shop-wide pre-order switch. On unless false. */
  preorders?: boolean
  /** Storefront text lookup for the visitor's language (service rows). English when absent. */
  t?: import('./lib/service').ServiceT
  /** The shop-wide add-on switch. On unless false. */
  addOnsOn?: boolean
  /** Product page notes from the live pricing rules (lib/pricingRules.ts productPageNotes). */
  pricingNotes?: string[]
}

type ProductInput = CatalogueProduct & {
  attributes?: ProductAttributeRow[] | null
  /** Add-on questions (collections/productAddOns.ts). */
  addOns?: unknown
  externalUrl?: string | null
  buttonText?: string | null
}

const imageUrlOf = (image: VariationRow['image'], media: Map<number, string>): string | null => {
  if (!image) return null
  if (typeof image === 'object') return (image as { url?: string | null }).url ?? media.get(image.id) ?? null
  return media.get(image) ?? null
}

const percentOff = (regular: number | null, price: number | null): number | null =>
  regular && price !== null && price < regular ? Math.round(((regular - price) / regular) * 100) : null

/** Only http(s) links are ever offered as a Buy button. */
const safeUrl = (url: string | null | undefined): string | null => (url && /^https?:\/\/\S+$/i.test(url.trim()) ? url.trim() : null)

export function buildProductView(product: ProductInput, now: Date = new Date(), media: Map<number, string> = new Map(), buildOptions: BuildOptions = {}): ProductView {
  const type = product.productType ?? 'simple'
  const own = priceInfo(product, now)
  const preorder = preorderInfo(product, now, buildOptions.preorders !== false)
  const variations: VariationView[] =
    type === 'variable'
      ? (product.variations ?? [])
          .filter((variation) => variation.enabled !== false && variation.id)
          .map((variation) => {
            const stock: StockFields = variation.manageStock ? variation : product.manageStock ? product : variation
            const info = priceInfo(variationPriceFields(product, variation), now)
            return {
              id: variation.id as string,
              attributes: decodeAttributeValues(variation.attributeValues),
              label: variationLabel(variation),
              price: info.price,
              regular: info.regular,
              onSale: info.onSale,
              stockStatus: computeStockStatus(stock),
              stockMessage: preorder.active ? PREORDER_STOCK_MESSAGE : stockMessage(stock),
              purchasable: info.price !== null && (canPurchase(stock, 1) || preorder.active),
              sku: variation.sku || product.sku || null,
              imageUrl: imageUrlOf(variation.image, media),
              preorder,
              ...(hasOwnPackaging(variation)
                ? {
                    qtyLimits: {
                      ...packagingLimits(effectivePackaging(product, variation), typeof product.minQty === 'number' && product.minQty >= 1 ? Math.floor(product.minQty) : 1),
                      max: typeof product.maxQty === 'number' && product.maxQty >= 1 ? Math.floor(product.maxQty) : null,
                    },
                  }
                : {}),
            }
          })
      : []

  const prices = variations.map((variation) => variation.price).filter((price): price is number => price !== null)
  const options = resolveAttributes(product.attributes).map((attribute) => ({
    name: attribute.name,
    // Only values some enabled variation actually uses can be chosen.
    values: attribute.values.filter((value) => variations.some((variation) => (variation.attributes[attribute.name] ?? '').toLowerCase() === value.toLowerCase())),
  }))
  const details = (product.attributes ?? [])
    .filter((row) => row.visible !== false && !row.forVariations)
    .map((row) => ({
      name: (row.name || (row.attribute && typeof row.attribute === 'object' ? row.attribute.name : '') || '').trim(),
      values: splitValues(row.values) as string[],
    }))
    .filter((row) => row.name && row.values.length > 0)
  details.unshift(...serviceDetails(product as never, buildOptions.t))

  const price = type === 'variable' && prices.length > 0 ? Math.min(...prices) : own.price
  return {
    type,
    price,
    regular: own.regular,
    onSale: type === 'variable' ? variations.some((variation) => variation.onSale) : own.onSale,
    salePercent: type === 'variable' ? null : percentOff(own.regular, own.price),
    priceMin: prices.length > 0 ? Math.min(...prices) : own.price,
    priceMax: prices.length > 0 ? Math.max(...prices) : own.price,
    stockStatus: computeStockStatus(product),
    stockMessage: type === 'variable' ? '' : preorder.active ? PREORDER_STOCK_MESSAGE : stockMessage(product),
    // A name-your-price product has no fixed price to show, so it is purchasable whenever it is in stock.
    // A pre-order is purchasable while out of stock.
    purchasable: (type === 'simple' || type === 'bundle' || type === 'composite') && (own.price !== null || product.nameYourPrice === true || product.isDonation === true) && (canPurchase(product, 1) || preorder.active),
    sku: product.sku || null,
    options: options.filter((option) => option.values.length > 0),
    details,
    variations,
    external: type === 'external' && safeUrl(product.externalUrl) ? { url: outboundHref((product as { id?: number }).id, safeUrl(product.externalUrl) as string, true), direct: safeUrl(product.externalUrl) as string, label: (product.buttonText || 'Buy').slice(0, 40), disclosure: null } : null,
    qtyLimits: { ...packagingLimits(product, typeof product.minQty === 'number' && product.minQty >= 1 ? Math.floor(product.minQty) : 1), max: typeof product.maxQty === 'number' && product.maxQty >= 1 ? Math.floor(product.maxQty) : null },
    buyerPrice: {
      enabled: type === 'simple' && (product.nameYourPrice === true || product.isDonation === true),
      suggested: typeof product.suggestedPrice === 'number' ? product.suggestedPrice : (type === 'simple' ? (donationView(product)?.amounts[0] ?? null) : null),
      minimum: typeof product.minPrice === 'number' && product.minPrice > 0 ? product.minPrice : null,
    },
    preorder,
    addOns: withDonationAddOns(product, buildOptions.addOnsOn === false ? [] : normaliseAddOnDefs(product.addOns)),
    donation: type === 'simple' ? donationView(product) : null,
    pricingNotes: buildOptions.pricingNotes ?? [],
  }
}

/** The view with every price taken out, for visitors who may not see prices (wholesale mode). Nothing price-like reaches the browser. */
export function withoutPrices(view: ProductView): ProductView {
  return {
    ...view,
    price: null,
    regular: null,
    onSale: false,
    salePercent: null,
    priceMin: null,
    priceMax: null,
    purchasable: false,
    variations: view.variations.map((v): VariationView => ({ ...v, price: null, regular: null, onSale: false, purchasable: false })),
    buyerPrice: { enabled: false, suggested: null, minimum: null },
    donation: null,
    addOns: view.addOns.map((a) => ({ ...a })),
    pricingNotes: [],
  }
}

/** schema.org Offer(s) for a product view, for JSON-LD. */
export function offersJsonLd(view: ProductView, currency = 'AUD', url?: string): Record<string, unknown> | null {
  if (view.price === null) return null
  const availability = (status: StockStatus): string => (status === 'outofstock' ? 'https://schema.org/OutOfStock' : status === 'onbackorder' ? 'https://schema.org/BackOrder' : 'https://schema.org/InStock')
  if (view.type === 'variable' && view.priceMin !== null && view.priceMax !== null && view.priceMin !== view.priceMax) {
    return { '@type': 'AggregateOffer', priceCurrency: currency, lowPrice: view.priceMin, highPrice: view.priceMax, offerCount: view.variations.length, ...(url ? { url } : {}) }
  }
  const status = view.preorder?.active ? 'https://schema.org/PreOrder' : availability(view.stockStatus)
  return { '@type': 'Offer', priceCurrency: currency, price: view.price, availability: status, ...(url ? { url } : {}) }
}

/** True when a variation sets any packaging of its own. */
function hasOwnPackaging(variation: VariationRow): boolean {
  return Boolean(variation.unitsPerCarton || variation.cartonsPerPallet || variation.minCartons || variation.roundUp || (variation.sellInMultiplesOf && variation.sellInMultiplesOf !== 'inherit'))
}
