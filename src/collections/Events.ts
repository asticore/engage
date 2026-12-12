import { availableDomainsField } from '@/features/domains/field'
import type { CollectionConfig } from '@/engine'
import { webhookContentAfterChange } from '@/features/webhooks/hooks'
import { machineAutoDraftAfterChange } from '@/features/multilingual/machine/autoDraft'
import { tierIdsBeforeChange } from '@/features/editScreens/tiers'
import { outdatedAfterChange } from '@/features/multilingual/outdated'
import { excludeProtectedAccess } from '@/features/visibility/excludeProtected'
import { indexNowAfterChange, indexNowAfterDelete } from '@/features/seo/indexNowHook'

import { richTextEditor } from '@/engine/editor'

import { adminOnlyFieldAccess, roleAccess, roleOrPublished } from '../access/ecommerceAccess'
import { seoFields } from '../fields/seo'
import { schemaTypeField } from '../fields/schemaType'
import { authorshipFields, authorshipBeforeChange } from '../fields/authorship'
import { pageSpeedFields } from '@/features/pagespeed/fields'
import { pageSpeedAfterChange, pageSpeedBeforeChange } from '@/features/pagespeed/hooks'
import { slugRedirectAfterChange } from '@/features/redirects/slugChange'
import { formatSlugHook } from '../utilities/formatSlug'
import { customFieldsField } from '../fields/customFields'
import { publishGuard } from '@/features/roles/contentEditGuard'
import { publishAfterChange } from '@/features/approval/publishAfterChange'
import { reviewFields } from '@/features/approval/fields'
import { generateOccurrencesField, recurrenceField, seriesOfField, ticketTiersField, trashedAtField } from '@/features/editScreens/fields'
import { seoEditGuard, trashGuard } from '@/features/editScreens/guards'
import { EVENT_TIME_ZONE_LIST } from '@/features/editScreens/timeZone'
import { EVENT_CATEGORIES } from '@/features/calendar/model'

/** Publishing a member's pending submission marks it Approved. */
const approveOnPublish: NonNullable<NonNullable<CollectionConfig['hooks']>['beforeChange']>[number] = ({ data }) => {
  const d = data as { _status?: string; submissionStatus?: string | null }
  if (d?._status === 'published' && d.submissionStatus === 'pending') d.submissionStatus = 'approved'
  return data
}

export const Events: CollectionConfig = {
  slug: 'events',
  dbName: 'eg_events',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'startDate', 'submissionStatus', 'eventType', '_status'],
    group: 'Content',
    // List/calendar toggle - see the component for why this needs its own
    // direct engine.find() for calendar mode rather than reusing the list
    // route's own paginated `data`.
    components: {
      views: {
        list: {
          Component: '@/views/events/EventsCalendarView#EventsCalendarView',
        },
      },
    },
  },
  access: {
    create: roleAccess('events', 'create'),
    delete: roleAccess('events', 'delete'),
    read: excludeProtectedAccess('events', roleOrPublished('events')),
    update: roleAccess('events', 'update'),
  },
  versions: {
    drafts: true,
  },
  fields: [
    availableDomainsField,
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'slug',
      type: 'text',
      unique: true,
      admin: {
        position: 'sidebar',
        description: 'Auto-fills from the title as you type - edit it here to override.',
        components: {
          Field: '@/fields/slug/SlugComponent#SlugComponent',
        },
      },
      hooks: {
        beforeValidate: [formatSlugHook('title')],
      },
    },
    {
      name: 'summary',
      type: 'textarea',
      admin: {
        description: 'A short teaser shown on the events list and social previews.',
      },
    },
    {
      name: 'description',
      type: 'richText',
      editor: richTextEditor(),
    },
    {
      name: 'coverImage',
      type: 'upload',
      relationTo: 'media',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'startDate',
          type: 'date',
          required: true,
          admin: {
            date: {
              pickerAppearance: 'dayAndTime',
            },
            width: '50%',
          },
        },
        {
          name: 'endDate',
          type: 'date',
          admin: {
            date: {
              pickerAppearance: 'dayAndTime',
            },
            width: '50%',
          },
        },
      ],
    },
    {
      type: 'group',
      name: 'location',
      fields: [
        {
          name: 'venueName',
          type: 'text',
        },
        {
          name: 'address',
          type: 'text',
        },
        {
          name: 'isOnline',
          type: 'checkbox',
          defaultValue: false,
          label: 'This is an online/virtual event',
        },
      ],
    },
    {
      name: 'timeZone',
      type: 'select',
      label: 'Time zone',
      options: EVENT_TIME_ZONE_LIST.map((zone) => ({ label: zone.replace(/_/g, ' '), value: zone })),
      admin: {
        position: 'sidebar',
        description: 'The zone the start and end times are shown in on the calendar and the event page. Empty uses the site time zone.',
      },
    },
    {
      name: 'category',
      type: 'select',
      options: EVENT_CATEGORIES.map((category) => ({ label: category, value: category })),
      admin: {
        position: 'sidebar',
        description: 'Groups the event on the calendar and its category filter. Empty uses the calendar keyword rules.',
      },
    },
    {
      name: 'tags',
      type: 'array',
      labels: { singular: 'Tag', plural: 'Tags' },
      fields: [{ name: 'name', type: 'text' }],
      admin: {
        position: 'sidebar',
        initCollapsed: true,
        description: 'Tags for the calendar tag filter. Empty uses #hashtags in the title or summary.',
      },
    },
    recurrenceField,
    generateOccurrencesField,
    seriesOfField,
    ticketTiersField,
    {
      name: 'eventType',
      type: 'select',
      required: true,
      defaultValue: 'free',
      options: [
        { label: 'Free (RSVP)', value: 'free' },
        { label: 'Paid (ticketed)', value: 'paid' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'ticketProduct',
      type: 'relationship',
      relationTo: 'products',
      hasMany: false,
      admin: {
        position: 'sidebar',
        description: 'The product used to sell tickets to this event via Stripe checkout.',
        condition: (data) => data?.eventType === 'paid',
      },
    },
    {
      name: 'capacity',
      type: 'number',
      min: 0,
      admin: {
        position: 'sidebar',
        description: 'Leave blank for unlimited capacity.',
      },
    },
    {
      name: 'maxPerPerson',
      type: 'number',
      min: 0,
      admin: {
        position: 'sidebar',
        description: 'Most places one email address can book on this event, counting every booking. Leave blank or 0 for no limit.',
      },
    },
    {
      name: 'externalRegistrationUrl',
      type: 'text',
      validate: (value: unknown) =>
        !value || /^https?:\/\//i.test(String(value).trim()) || 'Use an http or https address.',
      admin: {
        position: 'sidebar',
        description:
          'Optional. If set, the "Register" button on the event page links straight to this URL (e.g. an external Eventbrite page or form) instead of the built-in RSVP/ticket flow.',
      },
    },
    {
      name: 'rsvps',
      type: 'join',
      collection: 'event-rsvps',
      on: 'event',
      admin: {
        position: 'sidebar',
        defaultColumns: ['name', 'email', 'guestCount', 'createdAt'],
      },
    },
    // Member submissions (src/features/accounts/memberEvents.ts). A signed-in member sends an event from their account;
    // it arrives here as a draft with submissionStatus "pending". Publish it to show it on the public site and calendar
    // (only the limited details unless "Public detail" is Full), keep it as a draft with "Show in the member's account"
    // on to show it only to the member, or do both. Columns: src/migrations/20270411_100000_member_event_portal.ts.
    {
      name: 'submissionStatus',
      type: 'select',
      label: 'Member submission',
      options: [
        { label: 'Pending review', value: 'pending' },
        { label: 'Approved', value: 'approved' },
        { label: 'Declined', value: 'declined' },
      ],
      admin: {
        position: 'sidebar',
        description: 'Only set on events a member submitted from their account. Empty for events you create. Publishing a pending event marks it Approved.',
      },
    },
    {
      name: 'showInAccount',
      type: 'checkbox',
      defaultValue: true,
      label: "Show in the member's account",
      admin: {
        position: 'sidebar',
        condition: (data) => Boolean(data?.submittedById),
        description: 'On: the member sees this event, its status and the calendar entry in their account. Publish it as well to show the limited version publicly.',
      },
    },
    {
      name: 'publicDetail',
      type: 'select',
      defaultValue: 'full',
      label: 'Public detail',
      options: [
        { label: 'Full: venue, address and description', value: 'full' },
        { label: 'Limited: title, date, venue name and summary only', value: 'limited' },
      ],
      admin: {
        position: 'sidebar',
        condition: (data) => Boolean(data?.submittedById),
        description: 'What the public site and calendar show once published. The member always sees everything they sent, and contact details are never public.',
      },
    },
    {
      name: 'memberDetail',
      type: 'select',
      defaultValue: 'full',
      label: 'Signed-in member detail',
      options: [
        { label: 'Full: venue, address and description', value: 'full' },
        { label: 'Limited: title, date, venue name and summary only', value: 'limited' },
      ],
      admin: {
        position: 'sidebar',
        description: 'What signed-in members see of this event on the site and in their account. Who may see it at all is set under Visibility (everyone, signed-in accounts, or chosen membership levels).',
      },
    },
    { name: 'submittedById', type: 'number', admin: { position: 'sidebar', readOnly: true, condition: (data) => Boolean(data?.submittedById), description: 'The account that submitted this event.' }, access: { read: adminOnlyFieldAccess } },
    { name: 'submitterName', type: 'text', admin: { position: 'sidebar', readOnly: true, condition: (data) => Boolean(data?.submittedById) }, access: { read: adminOnlyFieldAccess } },
    { name: 'contactEmail', type: 'text', admin: { position: 'sidebar', condition: (data) => Boolean(data?.submittedById), description: 'Private. Never shown publicly.' }, access: { read: adminOnlyFieldAccess } },
    { name: 'contactPhone', type: 'text', admin: { position: 'sidebar', condition: (data) => Boolean(data?.submittedById), description: 'Private. Never shown publicly.' }, access: { read: adminOnlyFieldAccess } },
    customFieldsField,
    seoFields,
    ...authorshipFields,
    ...reviewFields,
    schemaTypeField('events'),
    ...pageSpeedFields,
    trashedAtField,
  ],
  hooks: {
    beforeChange: [approveOnPublish, authorshipBeforeChange, trashGuard, seoEditGuard, publishGuard, pageSpeedBeforeChange, tierIdsBeforeChange],
    afterChange: [publishAfterChange('events'), slugRedirectAfterChange('events'), pageSpeedAfterChange('events'), indexNowAfterChange('events'), machineAutoDraftAfterChange('events'), outdatedAfterChange('events'), webhookContentAfterChange('events')],
    afterDelete: [indexNowAfterDelete('events')],
  },
}
