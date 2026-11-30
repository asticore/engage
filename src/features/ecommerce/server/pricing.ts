import { customerStatsForEmail, NO_STATS } from './customerStats'
import { effectivePackaging, packagingStep } from '../lib/packaging'
import { resolveCartLine, type CatalogueProduct } from '../catalogue'
import { findVariation, type VariationRow } from '../variations'
import { resolveCheckoutFields, validateCheckoutValues, type CheckoutField } from '../lib/checkoutFields'
import { normalizeCode, type CouponDoc } from '../lib/coupons'
import { normalizeEmail } from '../lib/email'
import { toCents } from '../lib/money'
import { currencyFromShopSettings } from '../lib/shopCurrency'
import { cleanRecipient, giftAmountError, normaliseGiftCardSettings } from '../lib/storedValue'
import { PAID_STATUSES } from '../lib/orderStatus'
import { holdCouponUse } from './couponHold'
import { giftWrapFee, normaliseGiftWrap } from '../lib/giftWrap'
import { holdStock, normaliseStockHold, stockPool } from './stockHold'
import type { ShippingAddress, ShippingOption, ShippingZone } from '../lib/shipping'
import { DEFAULT_TAX_SETTINGS, type TaxClass, type TaxRate, type TaxSettings } from '../lib/tax'
import { fetchLiveRates, normaliseShippingConfig } from '../shipping/registry'
import { computeOrderTotals, type OrderTotals, type PricedLine } from '../lib/totals'
import { loadPreordersEnabled } from './shopExtra'
import { loadWholesaleConfig } from './wholesale'
import { DEFAULT_HIDDEN_PRICE_TEXT, minOrderShortfallCents, pricesHiddenFor, productAllowedFor } from '../lib/wholesale'
import { isNonShipping } from '../lib/service'
import { donationLine, withDonationAddOns } from '../lib/donations'
import { addOnSummary, parseAddOnInputs, priceAddOns, normaliseAddOnDefs, type AddOnChoice } from '../lib/addOns'
import { applyPricingRules } from '../lib/pricingRules'
import { loadShopRulesConfig } from './pricingRules'
import { resolveBundle } from './bundles'
import { resolveComposite } from './composite'
import { parseCompositePicks } from '../lib/composite'
import { resolveTierPrice, type PriceTier } from '../lib/priceTiers'
import { listPriceTiers } from './priceTiers'
import { loadHeldForOthers } from '../waitingList'

type Doc = Record<string, unknown>
export type PricingEngine = {
  find: (a: unknown) => Promise<{ docs: Doc[] }>
  findByID: (a: unknown) => Promise<Doc | null>
  findGlobal: (a: unknown) => Promise<Doc>
}

export class CheckoutError extends Error {}

/** The shop's currency (single-currency shop; AUD unless shop settings say otherwise). */
export const shopCurrency = (config: { settings: Record<string, unknown> }): string => currencyFromShopSettings(config.settings)

export type ShopConfig = { tax: TaxSettings; zones: ShippingZone[]; rates: TaxRate[]; fields: CheckoutField[]; settings: Doc }

const safeFind = async (engine: PricingEngine, collection: string, extra: Doc = {}): Promise<Doc[]> => {
  try {
    return ((await engine.find({ collection, limit: 500, depth: 0, overrideAccess: true, ...extra }))?.docs ?? []) as Doc[]
  } catch {
    return []
  }
}

export async function loadShopConfig(engine: PricingEngine): Promise<ShopConfig> {
  let settings: Doc = {}
  try {
    settings = ((await engine.findGlobal({ slug: 'shop-settings', depth: 0, overrideAccess: true })) ?? {}) as Doc
  } catch {
    settings = {}
  }
  const t = (settings.tax ?? {}) as Doc
  const tax: TaxSettings = {
    enabled: t.enabled !== false,
    pricesIncludeTax: t.pricesIncludeTax !== false,
    defaultCountry: (typeof t.defaultCountry === 'string' && t.defaultCountry) || DEFAULT_TAX_SETTINGS.defaultCountry,
    storeRatePct: typeof t.storeRatePct === 'number' ? t.storeRatePct : DEFAULT_TAX_SETTINGS.storeRatePct,
  }
  const zones = (await safeFind(engine, 'shipping-zones', { sort: 'order' })) as unknown as ShippingZone[]
  const rates = (await safeFind(engine, 'tax-rates')) as unknown as TaxRate[]
  return { tax, zones, rates, fields: resolveCheckoutFields(settings.checkoutFields as never), settings }
}

const idOf = (v: unknown): number | null => (typeof v === 'number' ? v : v && typeof v === 'object' && 'id' in v ? Number((v as { id: number }).id) : Number(v) || null)

export type CartItemInput = {
  product?: unknown
  quantity?: number
  variation?: string | null
  /** Name-your-price lines: the buyer's amount in cents. Checked against the minimum here; ignored for normal products. */
  priceCents?: number | null
  /** Product add-on answers: [{id, value}] (or the JSON text they are stored as). Checked against the product here. */
  addOns?: unknown
  composite?: unknown
  /** Gift card lines: amount in cents chosen by the buyer, and who receives it. Validated here, never trusted. */
  customAmount?: number | null
  giftName?: string | null
  giftEmail?: string | null
  giftSenderName?: string | null
  giftMessage?: string | null
  giftSendAt?: string | null
}

async function loadGiftSettings(engine: PricingEngine) {
  try {
    const shop = await engine.findGlobal({ slug: 'shop-settings', depth: 0, overrideAccess: true })
    return normaliseGiftCardSettings((shop as Doc | undefined)?.giftCards)
  } catch {
    return normaliseGiftCardSettings(null)
  }
}

/** A gift card line: the buyer's amount (checked against the shop's presets and limits) and recipient, no stock, no tax, no shipping. */
export function giftCardLine(product: Doc, item: CartItemInput, key: string, quantity: number, settings: ReturnType<typeof normaliseGiftCardSettings>): PricedLine {
  if (product._status != null && product._status !== 'published') throw new CheckoutError('This product is not available.')
  if (!settings.enabled) throw new CheckoutError('Gift cards are not available right now.')
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) throw new CheckoutError('You can buy up to 10 gift cards at a time.')
  const amountError = giftAmountError(item.customAmount, settings)
  if (amountError) throw new CheckoutError(amountError)
  const recipient = cleanRecipient({ name: item.giftName, email: item.giftEmail, senderName: item.giftSenderName, message: item.giftMessage, sendAt: item.giftSendAt })
  if (recipient.ok === false) throw new CheckoutError(recipient.error)
  const cents = item.customAmount as number
  return {
    key,
    productId: String(product.id),
    name: `${String(product.title ?? 'Gift card')} (${(cents / 100).toFixed(2)})`,
    sku: null,
    unitCents: cents,
    quantity,
    taxClass: 'zero',
    categories: [],
    onSale: false,
    weightGrams: 0,
    shippingClass: null,
    requiresShipping: false,
    isGiftCard: true,
    ...({ giftAmountCents: cents, recipient: recipient.value } as object),
  } as PricedLine
}

/** Loads each cart line from the database and prices it. Nothing here comes from the browser except ids and quantities. */
export type TierContext = { tiers: PriceTier[]; customerTypes: string[] }

/** Loads the quantity and customer-type tiers for the products in a cart. Never throws: no table means no tiers. */
export async function loadTierContext(items: CartItemInput[], customerTypes: string[] | null | undefined): Promise<TierContext> {
  const ids = [...new Set(items.map((i) => idOf(i.product)).filter((id): id is number => id !== null).map(String))]
  if (ids.length === 0) return { tiers: [], customerTypes: [] }
  try {
    const db = await import('@/cms/db/connect').then((m) => m.resolveD1Binding())
    return { tiers: db ? await listPriceTiers(db as never, ids) : [], customerTypes: Array.isArray(customerTypes) ? customerTypes : [] }
  } catch {
    return { tiers: [], customerTypes: [] }
  }
}

export async function loadPricedLines(engine: PricingEngine, items: CartItemInput[], now = new Date(), addOnsOn = true, tierCtx?: TierContext, buyerEmail?: string | null): Promise<PricedLine[]> {
  const lines: PricedLine[] = []
  let giftSettings: ReturnType<typeof normaliseGiftCardSettings> | null = null
  const inCart = new Map<string, number>() // the same product listed twice must be available for the sum
  const pools = new Map<string, { available: number; quantity: number }>() // stock pools to hold at checkout (Task 23e)
  const preordersOn = await loadPreordersEnabled(engine) // one read per cart, shop-wide switch
  const held = await loadHeldForOthers(engine as never, items, buyerEmail, now) // places the waiting list holds for other people
  for (const [i, item] of items.entries()) {
    const productId = idOf(item.product)
    if (!productId) continue
    const product = (await engine.findByID({ collection: 'products', id: productId, depth: 0, overrideAccess: true })) as (CatalogueProduct & Doc) | null
    const quantity = item.quantity ?? 1
    if (product && product.productType === 'giftcard') {
      lines.push(giftCardLine(product as Doc, item, String(i), quantity, giftSettings ?? (giftSettings = await loadGiftSettings(engine))))
      continue
    }
    if (product && product.productType === 'bundle') {
      // A bundle is priced from its products; their stock is taken through the same `inCart` tally as single products.
      const bundleKey = `${productId}:`
      const bundle = await resolveBundle(engine, product as Doc, quantity, now, inCart, inCart.get(bundleKey) ?? 0, preordersOn)
      if (!bundle.ok) throw new CheckoutError((bundle as { error: string }).error)
      inCart.set(bundleKey, (inCart.get(bundleKey) ?? 0) + quantity)
      for (const pool of bundle.pools) pools.set(pool.key, { available: pool.available, quantity: (pools.get(pool.key)?.quantity ?? 0) + pool.quantity })
      const b = product as Doc
      const virtual = isNonShipping(b as never) || b.category === 'digital'
      lines.push({
        key: String(i),
        productId: String(productId),
        name: String(b.title ?? 'Bundle'),
        sku: typeof b.sku === 'string' ? b.sku : null,
        unitCents: bundle.unitCents,
        quantity,
        taxClass: (['standard', 'reduced', 'zero'].includes(String(b.taxClass)) ? b.taxClass : 'standard') as TaxClass,
        categories: b.category ? [String(b.category)] : [],
        onSale: false,
        weightGrams: bundle.weightGrams,
        shippingClass: idOf(b.shippingClass),
        requiresShipping: !virtual,
        // carried for the order snapshot: what one bundle holds, so later edits to the bundle do not change its stock
        ...({ wholesaleOnly: b.wholesaleOnly === true, variationId: null, bundleContents: bundle.contents } as object),
      } as PricedLine)
      continue
    }
    if (product && product.productType === 'composite') {
      // A kit is priced from its base price plus the picked items; their stock goes through the same `inCart` tally as single products.
      const kitKey = `${productId}:`
      const kit = await resolveComposite(engine, product as Doc, parseCompositePicks(item.composite), quantity, now, inCart, inCart.get(kitKey) ?? 0, preordersOn)
      if (!kit.ok) throw new CheckoutError((kit as { error: string }).error)
      inCart.set(kitKey, (inCart.get(kitKey) ?? 0) + quantity)
      for (const pool of kit.pools) pools.set(pool.key, { available: pool.available, quantity: (pools.get(pool.key)?.quantity ?? 0) + pool.quantity })
      const k = product as Doc
      const virtualKit = isNonShipping(k as never) || k.category === 'digital'
      lines.push({
        key: String(i),
        productId: String(productId),
        name: `${String(k.title ?? 'Kit')} (${kit.summary})`,
        sku: typeof k.sku === 'string' ? k.sku : null,
        unitCents: kit.unitCents,
        quantity,
        taxClass: (['standard', 'reduced', 'zero'].includes(String(k.taxClass)) ? k.taxClass : 'standard') as TaxClass,
        categories: k.category ? [String(k.category)] : [],
        onSale: false,
        weightGrams: kit.weightGrams,
        shippingClass: idOf(k.shippingClass),
        requiresShipping: !virtualKit,
        // carried for the order snapshot: the items picked for one kit, so stock and refunds follow what was sold
        ...({ variationId: null, bundleContents: kit.contents } as object),
      } as PricedLine)
      continue
    }
    const stockKey = `${productId}:${item.variation ?? ''}`
    const resolved = resolveCartLine(product, item.variation ?? null, quantity, now, inCart.get(stockKey) ?? 0, item.priceCents ?? null, preordersOn, held.get(stockKey) ?? 0)
    inCart.set(stockKey, (inCart.get(stockKey) ?? 0) + (Number.isInteger(quantity) ? quantity : 0))
    if (resolved.ok && product && Number.isInteger(quantity)) {
      const pool = stockPool(product as never, resolved.variationId)
      if (pool) pools.set(pool.key, { available: pool.available, quantity: (pools.get(pool.key)?.quantity ?? 0) + quantity })
    }
    let unitPrice: number
    let title: string
    let sku: string | null
    let variationId: string | null = null
    let label: string | null = null
    if (resolved.ok) {
      unitPrice = resolved.unitPrice
      title = resolved.title
      sku = resolved.sku
      variationId = resolved.variationId
      label = resolved.variationLabel
    } else if (product && product.manageStock === undefined && typeof product.priceInAUD === 'number') {
      // Legacy product rows from before the catalogue fields existed.
      if (typeof product.inventory === 'number' && product.inventory < quantity) throw new CheckoutError('Product is out of stock or does not have enough inventory.')
      unitPrice = product.priceInAUD
      title = String(product.title ?? 'Item')
      sku = null
    } else {
      throw new CheckoutError((resolved as { error: string }).error)
    }
    // Quantity breaks and customer-type (wholesale) prices. Never for name-your-price lines; never above the normal price.
    let tierNote: { minQty: number; customerType: string | null } | null = null
    if (tierCtx && tierCtx.tiers.length > 0 && !(typeof item.priceCents === 'number')) {
      const tiered = resolveTierPrice(tierCtx.tiers, { productId: String(productId), variationId, quantity: Number(quantity), customerTypes: tierCtx.customerTypes, basePrice: unitPrice })
      if (tiered.tier) {
        unitPrice = tiered.price
        tierNote = { minQty: tiered.tier.minQty, customerType: tiered.tier.customerType }
      }
    }
    // Product add-ons: the buyer's answers are checked against the product's own questions and priced here.
    // With the shop switch off, add-on answers are ignored and the product sells as before.
    const addOnPriced = priceAddOns(withDonationAddOns((product ?? {}) as never, addOnsOn ? normaliseAddOnDefs((product as Doc | null)?.addOns) : []), addOnsOn ? parseAddOnInputs(item.addOns) : [])
    if (!addOnPriced.ok) throw new CheckoutError(addOnPriced.error ?? 'Please check the options you chose.')
    const addOnChoices: AddOnChoice[] = addOnPriced.choices
    const p = product as Doc
    const categories = [p.category, ...(Array.isArray(p.categories) ? p.categories : [])]
      .map((c) => (c && typeof c === 'object' ? ((c as Doc).slug ?? (c as Doc).id) : c))
      .filter((c): c is string | number => c != null && c !== '')
      .map(String)
    const taxClass = (['standard', 'reduced', 'zero'].includes(String(p.taxClass)) ? p.taxClass : 'standard') as TaxClass
    const weight = typeof p.weight === 'number' ? p.weight : 0 // kilograms
    const virtual = isNonShipping(p as never) || p.category === 'digital'
    lines.push({
      key: String(i),
      productId: String(productId),
      name: (label ? `${title} - ${label}` : title) + (addOnChoices.length ? ` (${addOnSummary(addOnChoices)})` : ''),
      sku,
      unitCents: toCents(unitPrice) + addOnPriced.cents,
      quantity,
      taxClass,
      categories,
      onSale: !tierNote && typeof p.salePrice === 'number' && unitPrice === p.salePrice,
      weightGrams: Math.round(weight * 1000),
      lengthCm: typeof p.length === 'number' ? p.length : null,
      widthCm: typeof p.width === 'number' ? p.width : null,
      heightCm: typeof p.height === 'number' ? p.height : null,
      shippingClass: idOf(p.shippingClass),
      requiresShipping: !virtual,
      cartonSize: lineCartonSize(p, variationId),
      // carried for the order snapshot
      ...({ wholesaleOnly: p.wholesaleOnly === true, variationId, priceTier: tierNote, preorder: resolved.ok && resolved.preorder ? { releaseDate: p.preorderReleaseDate ?? null, note: p.preorderNote ?? null } : null, addOns: addOnChoices, donation: donationLine(p as never) } as object),
    } as PricedLine)
  }
  // The stock pools this cart draws on, read by priceCart for the stock hold (kept off the line list's own entries).
  Object.defineProperty(lines, 'stockPools', { value: pools, enumerable: false })
  return lines
}

export async function findCoupon(engine: PricingEngine, code: unknown): Promise<CouponDoc | null> {
  const c = normalizeCode(code)
  if (!c) return null
  const docs = await safeFind(engine, 'coupons', { where: { code: { equals: c } }, limit: 1 })
  return (docs[0] as unknown as CouponDoc) ?? null
}

/** How long a pending-payment order holds a coupon use for its buyer. */
export const COUPON_RESERVATION_MS = 30 * 60_000
const USES_SCAN_LIMIT = 200

const hasCode = (order: Doc, code: string) => ((order.couponLines as { code?: string }[] | null) ?? []).some((c) => normalizeCode(c.code) === code)

/**
 * Uses of the coupon by this person: paid orders from the same (normalised) address, plus pending-payment
 * orders created in the last 30 minutes, which hold a reservation so two simultaneous checkouts cannot both
 * pass a limit. The scan is capped. `excludeCartId` leaves out the buyer's own pending order for this cart.
 */
export async function couponUsesBy(engine: PricingEngine, code: string, email: string | null | undefined, opts: { excludeCartId?: number; now?: Date } = {}): Promise<number> {
  const target = normalizeEmail(email)
  if (!target) return 0
  const wanted = normalizeCode(code)
  const cutoff = (opts.now ?? new Date()).getTime() - COUPON_RESERVATION_MS
  const docs = await safeFind(engine, 'orders', { where: { customerEmail: { like: `${target.split('@')[0].slice(0, 1)}%` } }, limit: USES_SCAN_LIMIT, sort: '-createdAt' })
  return docs.filter((o) => {
    if (normalizeEmail(o.customerEmail) !== target || !hasCode(o, wanted)) return false
    if (PAID_STATUSES.includes(o.status as never)) return true
    return o.status === 'pending' && Number(o.cartId) !== opts.excludeCartId && new Date(String(o.createdAt)).getTime() >= cutoff
  }).length
}

/** Coupon uses currently reserved by recent pending-payment orders (counts toward the total usage limit). */
export async function couponReservations(engine: PricingEngine, code: string, opts: { excludeCartId?: number; now?: Date } = {}): Promise<number> {
  const wanted = normalizeCode(code)
  const cutoff = (opts.now ?? new Date()).getTime() - COUPON_RESERVATION_MS
  const docs = await safeFind(engine, 'orders', { where: { status: { equals: 'pending' } }, limit: USES_SCAN_LIMIT, sort: '-createdAt' })
  return docs.filter((o) => hasCode(o, wanted) && Number(o.cartId) !== opts.excludeCartId && new Date(String(o.createdAt)).getTime() >= cutoff).length
}

export type PriceInput = {
  items: CartItemInput[]
  address: ShippingAddress
  email?: string | null
  couponCode?: string | null
  shippingOptionId?: string | null
  /** Final checkout: shipping must be chosen and a bad coupon is an error. */
  strict?: boolean
  /** The cart being priced; its own pending order does not count as a reservation. */
  cartId?: number
  /** Roles of the signed-in buyer, for customer-role pricing rules. Guests have none. */
  customerRoles?: string[] | null
  /** The shopper ticked gift wrap; only honoured when the shop offers it (lib/giftWrap.ts). */
  giftWrap?: boolean
  /** Whether the buyer is signed in, for wholesale mode. Left out: signed in when they have any customer type. */
  signedIn?: boolean
}

type LiveResult = { options: ShippingOption[]; liveOn: boolean }
const LIVE_TTL_MS = 5 * 60_000
const LIVE_CACHE_MAX = 200
const liveCache = new Map<string, { at: number; options: ShippingOption[] }>()

/** Clears the short live-rate cache (tests). */
export const clearLiveRateCache = (): void => liveCache.clear()

/** Live carrier rates for the cart. `liveOn` says live rates are switched on, so an empty answer must not mean free shipping. Never throws. */
async function liveShippingOptions(engine: PricingEngine, lines: PricedLine[], address: ShippingAddress): Promise<LiveResult> {
  let liveOn = false
  try {
    if (!lines.some((l) => l.requiresShipping !== false) || !address.country || !address.postalCode) return { options: [], liveOn }
    const doc = await engine.findGlobal({ slug: 'shipping-settings', depth: 0, overrideAccess: true })
    const cfg = normaliseShippingConfig(doc)
    if (!cfg.liveRates) return { options: [], liveOn }
    liveOn = true
    const ship = lines.filter((l) => l.requiresShipping !== false)
    // Same destination postcode and same parcels give the same carrier answer, so repeat quotes reuse it for 5 minutes.
    const cacheKey = JSON.stringify([address.country, address.postalCode, ship.map((l) => [l.quantity, l.weightGrams ?? 0, l.lengthCm ?? null, l.widthCm ?? null, l.heightCm ?? null]), lines.reduce((s, l) => s + l.unitCents * l.quantity, 0)])
    const hitEntry = liveCache.get(cacheKey)
    if (hitEntry && Date.now() - hitEntry.at < LIVE_TTL_MS) return { options: hitEntry.options, liveOn }
    const a = address as Record<string, string | null | undefined>
    const out = await fetchLiveRates(cfg, {
      destination: { city: a.city ?? '', state: a.state ?? '', postcode: a.postalCode ?? '', country: a.country ?? '' },
      items: lines.filter((l) => l.requiresShipping !== false).map((l) => ({ quantity: l.quantity, weightKg: (l.weightGrams ?? 0) / 1000, lengthCm: l.lengthCm, widthCm: l.widthCm, heightCm: l.heightCm })),
      declaredValueCents: lines.reduce((s, l) => s + l.unitCents * l.quantity, 0),
    })
    if (out.options.length > 0) {
      if (liveCache.size >= LIVE_CACHE_MAX) liveCache.delete(liveCache.keys().next().value as string)
      liveCache.set(cacheKey, { at: Date.now(), options: out.options })
    }
    return { options: out.options, liveOn }
  } catch {
    return { options: [], liveOn }
  }
}

export async function priceCart(engine: PricingEngine, input: PriceInput, cfg?: ShopConfig): Promise<{ totals: OrderTotals; config: ShopConfig; lines: PricedLine[] }> {
  const config = cfg ?? (await loadShopConfig(engine))
  const shopRules = await loadShopRulesConfig(engine) // one read per checkout: add-on switch and pricing rules
  const tierCtx = await loadTierContext(input.items, input.customerRoles)
  const giftWrapCents = input.giftWrap === true ? giftWrapFee(normaliseGiftWrap(await engine.findGlobal({ slug: 'shop-extra-settings', depth: 0, overrideAccess: true }).catch((): null => null)), true) : 0
  const lines = await loadPricedLines(engine, input.items, undefined, shopRules.addOnsOn, tierCtx, input.email)
  // Wholesale mode (Task 11d): hidden prices, wholesale-only products and the minimum order are checked here, so the quote and the checkout agree.
  const wholesaleCfg = await loadWholesaleConfig(engine)
  if (wholesaleCfg.enabled) {
    const types = Array.isArray(input.customerRoles) ? input.customerRoles : []
    const buyer = { signedIn: input.signedIn ?? types.length > 0, types }
    if (pricesHiddenFor(wholesaleCfg, buyer)) throw new CheckoutError(wholesaleCfg.hiddenText || DEFAULT_HIDDEN_PRICE_TEXT)
    if (lines.some((l) => (l as unknown as { wholesaleOnly?: boolean }).wholesaleOnly === true && !productAllowedFor(wholesaleCfg, true, buyer))) {
      throw new CheckoutError('Some items in your cart are for wholesale accounts only.')
    }
    const shortfall = input.strict ? minOrderShortfallCents(wholesaleCfg, buyer, lines.reduce((sum, l) => sum + l.unitCents * l.quantity, 0)) : 0
    if (shortfall > 0) throw new CheckoutError(`Wholesale orders start at $${((wholesaleCfg.minOrderCents ?? 0) / 100).toFixed(2)}. Add $${(shortfall / 100).toFixed(2)} more to check out.`)
  }
  // Dynamic pricing rules run before coupons (see lib/totals.ts). Gift cards are never discounted.
  const ruleResult =
    shopRules.rulesOn && shopRules.rules.length > 0
      ? applyPricingRules(shopRules.rules, {
          lines: lines.map((l) => ({ key: l.key, categories: l.categories, quantity: l.quantity, unitCents: l.unitCents, isGiftCard: l.isGiftCard })),
          subtotalCents: lines.reduce((s, l) => s + l.unitCents * l.quantity, 0),
          customerRoles: Array.isArray(input.customerRoles) ? input.customerRoles : [],
          // Only looked up when a live rule needs it.
          customer: { ...(shopRules.rules.some((r) => r.appliesWhen === 'lifetimeSpend' || r.appliesWhen === 'orderCount') ? await customerStatsForEmail(input.email) : NO_STATS), country: input.address?.country ?? '' },
        })
      : null
  const code = normalizeCode(input.couponCode)
  let coupon = code ? await findCoupon(engine, code) : null
  const uses = coupon && input.email ? await couponUsesBy(engine, code, input.email, { excludeCartId: input.cartId }) : 0
  if (coupon?.usageLimit && !input.strict) {
    // A quote shows the limit as the pending checkouts leave it. The final checkout is decided by its own atomic hold instead.
    const held = await couponReservations(engine, code, { excludeCartId: input.cartId })
    coupon = { ...coupon, usageCount: (coupon.usageCount ?? 0) + held }
  }
  const live = await liveShippingOptions(engine, lines, input.address)
  const result = computeOrderTotals({
    liveOptions: live.options,
    liveRatesOn: live.liveOn,
    lines,
    address: input.address,
    zones: config.zones,
    rates: config.rates,
    settings: config.tax,
    coupon,
    couponCode: code || null,
    email: input.email,
    usesByThisCustomer: uses,
    shippingOptionId: input.shippingOptionId,
    requireShipping: input.strict,
    giftWrapCents,
    pricingRuleDiscounts: ruleResult?.lineDiscounts,
    pricingRules: ruleResult?.applied,
  })
  if (!result.ok) throw new CheckoutError((result as { error: string }).error)
  if (input.strict && result.couponError) throw new CheckoutError(result.couponError)
  // The final checkout takes its place in the coupon's usage limit atomically (see couponHold.ts).
  if (input.strict && coupon?.usageLimit && code && input.cartId !== undefined) {
    // Loaded here, not at the top: the database module loads the schema, which loads the collections that use this file.
    const db = await import('@/cms/db/connect').then((m) => m.resolveD1Binding()).catch((): null => null)
    const held = await holdCouponUse(db as unknown as Parameters<typeof holdCouponUse>[0], code, Number(input.cartId), Number(coupon.usageLimit))
    if (held === false) throw new CheckoutError(`Coupon "${code}" has reached its usage limit.`)
  }
  // Optional stock hold (Task 23e): the final checkout holds the stock it draws on, atomically.
  if (input.strict && input.cartId !== undefined) {
    const hold = normaliseStockHold(await engine.findGlobal({ slug: 'shop-extra-settings', depth: 0, overrideAccess: true }).catch((): null => null))
    const pools = (lines as unknown as { stockPools?: Map<string, { available: number; quantity: number }> }).stockPools
    if (hold.enabled && pools && pools.size > 0) {
      const db = await import('@/cms/db/connect').then((m) => m.resolveD1Binding()).catch((): null => null)
      for (const [key, pool] of pools) {
        const held = await holdStock(db as unknown as Parameters<typeof holdStock>[0], Number(input.cartId), key, pool.quantity, pool.available, hold.minutes)
        if (held === false) throw new CheckoutError('Some items in your cart are being held by another checkout right now. Please try again in a few minutes.')
      }
    }
  }
  return { totals: result as OrderTotals, config, lines }
}

export { validateCheckoutValues }
/** Units per carton or pallet for a priced line (the chosen option's own packaging when it has one), or null. */
function lineCartonSize(product: Doc, variationId: string | null): number | null {
  const variation = findVariation(product.variations as VariationRow[] | null | undefined, variationId)
  const step = packagingStep(effectivePackaging(product as never, variation as never))
  return step > 1 ? step : null
}
