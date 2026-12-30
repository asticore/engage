/**
 * Hand-written replacement for the CLI-generated src/app/(engage)/admin/importMap.js
 * - FIELD-level component overrides only.
 *
 * Maps identifier strings (in the format '<module-path>#<ExportName>') to their actual
 * React components. These identifiers are referenced in field configs via their own
 * `admin.components.Field` override string, and resolved here by `FieldRenderer.tsx`
 * (`./fields/FieldRenderer.tsx`) - the ONLY caller of `resolveComponent`.
 *
 * That caller is a CLIENT component (`'use client'`), so this module - and everything
 * it imports - ends up in the browser bundle. It must therefore hold ONLY client-safe
 * field widgets, never a server admin view (Dashboard/TranslationsView/DatabaseView/
 * ABResultsView all read the database directly) or anything else that pulls in real
 * `engine`'s own Node-only internals (pino-pretty, migrations, `node:assert`, ...).
 * That split used to be a single file with everything in it, which - once EditForm.tsx
 * gave FieldRenderer a real path into an actual page's build graph - broke the client
 * bundle outright (`ABResultsView` -> `@/lib/engine` -> real `engine` -> Node-only
 * deps, none of which webpack can put in a browser bundle). See `./adminViewRegistry.ts`
 * for the server-only counterpart (`CUSTOM_ADMIN_VIEWS`, consumed only by the server
 * component `./views/RootPage.tsx`) - nothing in this file should ever import from it,
 * or from any other admin view/screen component that itself reads the engine.
 */

import type { ComponentType } from 'react'
import dynamic from 'next/dynamic'

/**
 * Every widget is loaded on first use (next/dynamic keeps server rendering), so the admin shell ships only
 * the field widgets of the screen that is open, not all of them. The lookup below still returns one stable
 * reference per path.
 */
const SlugComponent = dynamic(() => import('@/fields/slug/SlugComponent').then((mod) => mod.SlugComponent))
const SchemaFactsField = dynamic(() => import('@/fields/schemaFacts/SchemaFactsField').then((mod) => mod.SchemaFactsField))
const OpenVisualEditorButton = dynamic(() => import('@/fields/visualEditor/OpenVisualEditorButton').then((mod) => mod.OpenVisualEditorButton))
const DocumentLockControl = dynamic(() => import('@/fields/locks/DocumentLockControl').then((mod) => mod.DocumentLockControl))
const CustomFieldsPanel = dynamic(() => import('@/fields/customFields/CustomFieldsPanel').then((mod) => mod.CustomFieldsPanel))
const FieldGroupBuilderField = dynamic(() => import('@/features/customFields/admin/FieldGroupBuilderField').then((mod) => mod.FieldGroupBuilderField))
const FieldGroupLocationField = dynamic(() => import('@/features/customFields/admin/FieldGroupLocationField').then((mod) => mod.FieldGroupLocationField))
const BackupPanel = dynamic(() => import('@/features/backups/admin/BackupPanel').then((mod) => mod.BackupPanel))
const SendTestEmailButton = dynamic(() => import('@/features/email/admin/SendTestEmailButton').then((mod) => mod.SendTestEmailButton))
const ParentPicker = dynamic(() => import('@/fields/parentPicker/ParentPicker').then((mod) => mod.ParentPicker))
const OrderNotesPanel = dynamic(() => import('@/features/ecommerce/admin/OrderPanels').then((mod) => mod.OrderNotesPanel))
const OrderRefundsPanel = dynamic(() => import('@/features/ecommerce/admin/OrderPanels').then((mod) => mod.OrderRefundsPanel))
const OrderInvoicePanel = dynamic(() => import('@/features/ecommerce/admin/OrderPanels').then((mod) => mod.OrderInvoicePanel))
const OrderShippingPanel = dynamic(() => import('@/features/ecommerce/admin/OrderPanels').then((mod) => mod.OrderShippingPanel))
const StoreCreditPanel = dynamic(() => import('@/features/ecommerce/admin/StoreCreditPanel').then((mod) => mod.StoreCreditPanel))
const PriceInput = dynamic(() => import('@/features/ecommerce/admin/PriceInput').then((mod) => mod.PriceInput))
const WeightInput = dynamic(() => import('@/features/ecommerce/admin/UnitInput').then((mod) => mod.WeightInput))
const DimensionInput = dynamic(() => import('@/features/ecommerce/admin/UnitInput').then((mod) => mod.DimensionInput))
const GenerateVariationsField = dynamic(() => import('@/features/ecommerce/admin/GenerateVariationsField').then((mod) => mod.GenerateVariationsField))
const CloudflarePurgeOnPublishField = dynamic(() => import('@/admin/components/CloudflarePurgeOnPublishField').then((mod) => mod.CloudflarePurgeOnPublishField))
const ColorPickerField = dynamic(() => import('@/admin/components/ColorPickerField').then((mod) => mod.ColorPickerField))
const DomainPicker = dynamic(() => import('@/features/domains/admin/DomainPicker').then((mod) => mod.DomainPicker))
const DnsChecklist = dynamic(() => import('@/features/domains/admin/DnsChecklist').then((mod) => mod.DnsChecklist))
const UserPermissionOverridesField = dynamic(() => import('@/admin/components/UserPermissionOverridesField').then((mod) => mod.UserPermissionOverridesField))
const FontPickerField = dynamic(() => import('@/admin/components/FontPickerField').then((mod) => mod.FontPickerField))
const FontsManagerField = dynamic(() => import('@/admin/components/FontsManagerField').then((mod) => mod.FontsManagerField))
const MediaFocalPointField = dynamic(() => import('@/features/media/admin/MediaFocalPointField').then((mod) => mod.MediaFocalPointField))
const MediaCropField = dynamic(() => import('@/features/media/admin/MediaCropField').then((mod) => mod.MediaCropField))
const MediaEditPanel = dynamic(() => import('@/features/media/admin/MediaEditPanel').then((mod) => mod.MediaEditPanel))
const SizesField = dynamic(() => import('@/features/ads/admin/SizesField').then((mod) => mod.SizesField))
const BiddersField = dynamic(() => import('@/features/ads/admin/BiddersField').then((mod) => mod.BiddersField))
const SiteFilesField = dynamic(() => import('@/features/seo/admin/SiteFilesField').then((mod) => mod.SiteFilesField))
const TicketTiersField = dynamic(() => import('@/features/editScreens/admin/TicketTiersField').then((mod) => mod.TicketTiersField))
const ExportTemplateLink = dynamic(() => import('@/features/siteTemplates/admin/ExportTemplateLink').then((mod) => mod.ExportTemplateLink))
const TrackingEventsListActions = dynamic(() => import('@/features/tracking/editor/TrackingEventsListActions').then((mod) => mod.TrackingEventsListActions))
const ConditionsField = dynamic(() => import('@/features/siteTemplates/admin/ConditionsField').then((mod) => mod.ConditionsField))
const TestConnectionField = dynamic(() => import('@/features/socialFeeds/admin/TestConnectionField').then((mod) => mod.TestConnectionField))
const DataViewEditorField = dynamic(() => import('@/features/dataViews/admin/DataViewEditorField').then((mod) => mod.DataViewEditorField))
const WriteWithAiPanel = dynamic(() => import('@/features/blogBuilder/admin/WriteWithAiPanel').then((mod) => mod.WriteWithAiPanel))

// Widgets that field configs named but this map was missing (they fell back to raw JSON or showed nothing).
const AdminUrlField = dynamic(() => import('@/admin/components/AdminUrlField').then((mod) => mod.AdminUrlField))
const InterfaceOverridesField = dynamic(() => import('@/admin/components/InterfaceOverridesField').then((mod) => mod.InterfaceOverridesField))
const MaintenanceBypassField = dynamic(() => import('@/admin/components/MaintenanceBypassField').then((mod) => mod.MaintenanceBypassField))
const SiteStatusField = dynamic(() => import('@/admin/components/SiteStatusField').then((mod) => mod.SiteStatusField))
const BadgeIconField = dynamic(() => import('@/features/ecommerce/admin/BadgeIconField').then((mod) => mod.BadgeIconField))
const BadgeProductsField = dynamic(() => import('@/features/ecommerce/admin/BadgeProductsField').then((mod) => mod.BadgeProductsField))
const BadgeSlugField = dynamic(() => import('@/features/ecommerce/admin/BadgeSlugField').then((mod) => mod.BadgeSlugField))
const BookingOrderPanel = dynamic(() => import('@/features/ecommerce/admin/BookingOrderPanel').then((mod) => mod.BookingOrderPanel))
const OfflinePaymentPanel = dynamic(() => import('@/features/ecommerce/admin/OrderPanels').then((mod) => mod.OfflinePaymentPanel))
const OutboundClicksField = dynamic(() => import('@/features/ecommerce/admin/OutboundClicksField').then((mod) => mod.OutboundClicksField))
const OutboundLinkSettingsField = dynamic(() => import('@/features/ecommerce/admin/OutboundLinkSettingsField').then((mod) => mod.OutboundLinkSettingsField))
const PreorderOrderPanel = dynamic(() => import('@/features/ecommerce/admin/PreorderOrderPanel').then((mod) => mod.PreorderOrderPanel))
const VariationImagePicker = dynamic(() => import('@/features/ecommerce/admin/VariationImagePicker').then((mod) => mod.VariationImagePicker))
const SubscriptionAdminPanel = dynamic(() => import('@/features/ecommerce/subscriptions/admin/SubscriptionAdminPanel').then((mod) => mod.SubscriptionAdminPanel))
const SubscriptionPlanField = dynamic(() => import('@/features/ecommerce/subscriptions/components/SubscriptionPlanField').then((mod) => mod.SubscriptionPlanField))
const GenerateOccurrencesField = dynamic(() => import('@/features/editScreens/admin/GenerateOccurrencesField').then((mod) => mod.GenerateOccurrencesField))
const ConnectionNotice = dynamic(() => import('@/features/email/admin/ConnectionNotice').then((mod) => mod.ConnectionNotice))
const ConnectionStatus = dynamic(() => import('@/features/email/admin/ConnectionStatus').then((mod) => mod.ConnectionStatus))
const AiProvidersSection = dynamic(() => import('@/admin/views/AiProvidersSection').then((mod) => mod.AiProvidersSection))
const CheckAiKeysButton = dynamic(() => import('@/features/integrations/admin/IntegrationChecks').then((mod) => mod.CheckAiKeysButton))
const CheckAnalyticsIdsButton = dynamic(() => import('@/features/integrations/admin/IntegrationChecks').then((mod) => mod.CheckAnalyticsIdsButton))
const CheckCaptchaButton = dynamic(() => import('@/features/integrations/admin/IntegrationChecks').then((mod) => mod.CheckCaptchaButton))
const CheckCloudflareButton = dynamic(() => import('@/features/integrations/admin/IntegrationChecks').then((mod) => mod.CheckCloudflareButton))
const CheckMapsButton = dynamic(() => import('@/features/integrations/admin/IntegrationChecks').then((mod) => mod.CheckMapsButton))
const CheckPageSpeedButton = dynamic(() => import('@/features/integrations/admin/IntegrationChecks').then((mod) => mod.CheckPageSpeedButton))
const CheckRecaptchaButton = dynamic(() => import('@/features/integrations/admin/IntegrationChecks').then((mod) => mod.CheckRecaptchaButton))
const CheckSearchConsoleButton = dynamic(() => import('@/features/integrations/admin/IntegrationChecks').then((mod) => mod.CheckSearchConsoleButton))
const MachineTranslationField = dynamic(() => import('@/features/multilingual/components/MachineTranslationField').then((mod) => mod.MachineTranslationField))
const TranslationRulesField = dynamic(() => import('@/features/multilingual/components/TranslationRulesField').then((mod) => mod.TranslationRulesField))
const BidTermsField = dynamic(() => import('@/features/quotes/components/BidTermsField').then((mod) => mod.BidTermsField))
const SendTestTextButton = dynamic(() => import('@/features/sms/admin/SendTestTextButton').then((mod) => mod.SendTestTextButton))
const ProviderSetupField = dynamic(() => import('@/features/socialLogin/admin/ProviderSetupField').then((mod) => mod.ProviderSetupField))

export const COMPONENT_REGISTRY: Record<string, ComponentType<any>> = {
  '@/features/blogBuilder/admin/WriteWithAiPanel#WriteWithAiPanel': WriteWithAiPanel,
  '@/features/siteTemplates/admin/ExportTemplateLink#ExportTemplateLink': ExportTemplateLink,
  '@/features/tracking/editor/TrackingEventsListActions#TrackingEventsListActions': TrackingEventsListActions,
  '@/features/siteTemplates/admin/ConditionsField#ConditionsField': ConditionsField,
  '@/features/socialFeeds/admin/TestConnectionField#TestConnectionField': TestConnectionField,
  '@/fields/slug/SlugComponent#SlugComponent': SlugComponent,
  '@/fields/schemaFacts/SchemaFactsField#SchemaFactsField': SchemaFactsField,
  '@/fields/visualEditor/OpenVisualEditorButton#OpenVisualEditorButton': OpenVisualEditorButton,
  '@/fields/locks/DocumentLockControl#DocumentLockControl': DocumentLockControl,
  '@/fields/customFields/CustomFieldsPanel#CustomFieldsPanel': CustomFieldsPanel,
  '@/features/customFields/admin/FieldGroupBuilderField#FieldGroupBuilderField': FieldGroupBuilderField,
  '@/features/customFields/admin/FieldGroupLocationField#FieldGroupLocationField': FieldGroupLocationField,
  '@/features/backups/admin/BackupPanel#BackupPanel': BackupPanel,
  '@/features/email/admin/SendTestEmailButton#SendTestEmailButton': SendTestEmailButton,
  '@/features/ecommerce/admin/PriceInput#PriceInput': PriceInput,
  '@/features/ecommerce/admin/UnitInput#WeightInput': WeightInput,
  '@/features/ecommerce/admin/UnitInput#DimensionInput': DimensionInput,
  '@/features/ecommerce/admin/GenerateVariationsField#GenerateVariationsField': GenerateVariationsField,
  '@/features/domains/admin/DomainPicker#DomainPicker': DomainPicker,
  '@/features/domains/admin/DnsChecklist#DnsChecklist': DnsChecklist,
  '@/features/ecommerce/admin/StoreCreditPanel#StoreCreditPanel': StoreCreditPanel,
  '@/features/ecommerce/admin/OrderPanels#OrderNotesPanel': OrderNotesPanel,
  '@/features/ecommerce/admin/OrderPanels#OrderRefundsPanel': OrderRefundsPanel,
  '@/features/ecommerce/admin/OrderPanels#OrderInvoicePanel': OrderInvoicePanel,
  '@/features/ecommerce/admin/OrderPanels#OrderShippingPanel': OrderShippingPanel,
  '@/fields/parentPicker/ParentPicker#ParentPicker': ParentPicker,
  '@/admin/components/CloudflarePurgeOnPublishField#CloudflarePurgeOnPublishField': CloudflarePurgeOnPublishField,
  '@/admin/components/ColorPickerField#ColorPickerField': ColorPickerField,
  '@/admin/components/UserPermissionOverridesField#UserPermissionOverridesField': UserPermissionOverridesField,
  '@/admin/components/FontPickerField#FontPickerField': FontPickerField,
  '@/admin/components/FontsManagerField#FontsManagerField': FontsManagerField,
  '@/features/media/admin/MediaFocalPointField#MediaFocalPointField': MediaFocalPointField,
  '@/features/media/admin/MediaCropField#MediaCropField': MediaCropField,
  '@/features/media/admin/MediaEditPanel#MediaEditPanel': MediaEditPanel,
  '@/features/seo/admin/SiteFilesField#SiteFilesField': SiteFilesField,
  '@/features/ads/admin/BiddersField#BiddersField': BiddersField,
  '@/features/ads/admin/SizesField#SizesField': SizesField,
  '@/features/editScreens/admin/TicketTiersField#TicketTiersField': TicketTiersField,
  '@/features/dataViews/admin/DataViewEditorField#DataViewEditorField': DataViewEditorField,
  '@/admin/components/AdminUrlField#AdminUrlField': AdminUrlField,
  '@/admin/components/InterfaceOverridesField#InterfaceOverridesField': InterfaceOverridesField,
  '@/admin/components/MaintenanceBypassField#MaintenanceBypassField': MaintenanceBypassField,
  '@/admin/components/SiteStatusField#SiteStatusField': SiteStatusField,
  '@/features/ecommerce/admin/BadgeIconField#BadgeIconField': BadgeIconField,
  '@/features/ecommerce/admin/BadgeProductsField#BadgeProductsField': BadgeProductsField,
  '@/features/ecommerce/admin/BadgeSlugField#BadgeSlugField': BadgeSlugField,
  '@/features/ecommerce/admin/BookingOrderPanel#BookingOrderPanel': BookingOrderPanel,
  '@/features/ecommerce/admin/OrderPanels#OfflinePaymentPanel': OfflinePaymentPanel,
  '@/features/ecommerce/admin/OutboundClicksField#OutboundClicksField': OutboundClicksField,
  '@/features/ecommerce/admin/OutboundLinkSettingsField#OutboundLinkSettingsField': OutboundLinkSettingsField,
  '@/features/ecommerce/admin/PreorderOrderPanel#PreorderOrderPanel': PreorderOrderPanel,
  '@/features/ecommerce/admin/VariationImagePicker#VariationImagePicker': VariationImagePicker,
  '@/features/ecommerce/subscriptions/admin/SubscriptionAdminPanel#SubscriptionAdminPanel': SubscriptionAdminPanel,
  '@/features/ecommerce/subscriptions/components/SubscriptionPlanField#SubscriptionPlanField': SubscriptionPlanField,
  '@/features/editScreens/admin/GenerateOccurrencesField#GenerateOccurrencesField': GenerateOccurrencesField,
  '@/features/email/admin/ConnectionNotice#ConnectionNotice': ConnectionNotice,
  '@/features/email/admin/ConnectionStatus#ConnectionStatus': ConnectionStatus,
  '@/admin/views/AiProvidersSection#AiProvidersSection': AiProvidersSection,
  '@/features/integrations/admin/IntegrationChecks#CheckAiKeysButton': CheckAiKeysButton,
  '@/features/integrations/admin/IntegrationChecks#CheckAnalyticsIdsButton': CheckAnalyticsIdsButton,
  '@/features/integrations/admin/IntegrationChecks#CheckCaptchaButton': CheckCaptchaButton,
  '@/features/integrations/admin/IntegrationChecks#CheckCloudflareButton': CheckCloudflareButton,
  '@/features/integrations/admin/IntegrationChecks#CheckMapsButton': CheckMapsButton,
  '@/features/integrations/admin/IntegrationChecks#CheckPageSpeedButton': CheckPageSpeedButton,
  '@/features/integrations/admin/IntegrationChecks#CheckRecaptchaButton': CheckRecaptchaButton,
  '@/features/integrations/admin/IntegrationChecks#CheckSearchConsoleButton': CheckSearchConsoleButton,
  '@/features/multilingual/components/MachineTranslationField#MachineTranslationField': MachineTranslationField,
  '@/features/multilingual/components/TranslationRulesField#TranslationRulesField': TranslationRulesField,
  '@/features/quotes/components/BidTermsField#BidTermsField': BidTermsField,
  '@/features/sms/admin/SendTestTextButton#SendTestTextButton': SendTestTextButton,
  '@/features/socialLogin/admin/ProviderSetupField#ProviderSetupField': ProviderSetupField,
}

export function resolveComponent(path: string | undefined | null): ComponentType<any> | undefined {
  if (!path) return undefined
  return COMPONENT_REGISTRY[path]
}