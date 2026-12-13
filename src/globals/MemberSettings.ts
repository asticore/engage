import type { GlobalConfig } from '@/engine'

import { isAdmin } from '../access/ecommerceAccess'
import { validateSignInPathField } from '../features/security/signInPathValidate'

/**
 * Paid membership behaviour - who can sign up, what non-members see, and how
 * billing is handled.
 *
 * `defaultTier` is a plain text field holding a tier slug rather than a
 * relationship, because the Membership tiers collection does not exist in this
 * project yet. A relationship pointing at a collection the CMS cannot find
 * fails config validation at boot, which would take the whole admin down. Swap
 * this for `{ type: 'relationship', relationTo: 'membership-tiers' }` in the
 * same breath as adding that collection.
 *
 * The teaser mode is the setting people get wrong most often: "blur" looks
 * like protection but the full text is still in the page source and can be
 * read by anyone who looks. Only "hide" actually withholds the content.
 */
export const MemberSettings: GlobalConfig = {
  slug: 'member-settings',
  label: 'Members',
  dbName: 'eg_member_settings',
  admin: {
    group: 'Settings',
    description:
      'How memberships work on your site - signing up, what is locked, and how billing behaves. Tiers and prices are set up separately.',
  },
  access: {
    read: () => true,
    update: isAdmin,
  },
  fields: [
    // Key documents page in the account area (/account/documents). Table eg_member_settings_key_documents, see
    // src/migrations/20270412_100000_member_portal_documents.ts.
    {
      name: 'keyDocuments',
      type: 'array',
      labels: { singular: 'Document', plural: 'Helpful documents' },
      admin: {
        description: 'Shown to signed-in members on the Helpful documents page of their account (legislation, presentations, the constitution and similar). Upload a file or paste a link. Documents with the same group are listed together. Leave the list empty to hide the page.',
        initCollapsed: false,
      },
      fields: [
        { name: 'title', type: 'text', required: true },
        { name: 'category', type: 'text', label: 'Group', admin: { description: 'For example Legislation, Presentations or Constitution. Documents with the same group are listed together.' } },
        { name: 'description', type: 'textarea' },
        { name: 'file', type: 'upload', relationTo: 'media', admin: { description: 'Upload a PDF or other file.' } },
        {
          name: 'url',
          type: 'text',
          label: 'Or a link',
          validate: (value: unknown) => !value || /^https?:\/\//i.test(String(value).trim()) || 'Use an http or https address.',
          admin: { description: 'Used when no file is uploaded.' },
        },
      ],
    },
    // Newsletter archive page (/account/newsletters) and Community businesses page (/account/businesses). Tables
    // eg_member_settings_newsletters and eg_member_settings_businesses, see src/migrations/20270414_100000_member_portal_archive_pages.ts.
    {
      name: 'newsletters',
      type: 'array',
      labels: { singular: 'Newsletter', plural: 'Old newsletters' },
      admin: {
        description: 'Shown to signed-in members on the Newsletters page of their account, in the order listed (put the newest first). Upload a file or paste a link. Leave the list empty to hide the page.',
        initCollapsed: true,
      },
      fields: [
        { name: 'title', type: 'text', required: true },
        { name: 'issueDate', type: 'text', label: 'Issue', admin: { description: 'For example March 2026 or Spring 2025.' } },
        { name: 'description', type: 'textarea' },
        { name: 'file', type: 'upload', relationTo: 'media', admin: { description: 'Upload a PDF or other file.' } },
        {
          name: 'url',
          type: 'text',
          label: 'Or a link',
          validate: (value: unknown) => !value || /^https?:\/\//i.test(String(value).trim()) || 'Use an http or https address.',
          admin: { description: 'Used when no file is uploaded.' },
        },
      ],
    },
    {
      name: 'businesses',
      type: 'array',
      labels: { singular: 'Business', plural: 'Community businesses' },
      admin: {
        description: 'Shown to signed-in members on the Community businesses page of their account. Leave the list empty to hide the page.',
        initCollapsed: true,
      },
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'category', type: 'text', admin: { description: 'For example Food, Legal or Building. Businesses with the same category are listed together.' } },
        { name: 'description', type: 'textarea' },
        {
          name: 'website',
          type: 'text',
          validate: (value: unknown) => !value || /^https?:\/\//i.test(String(value).trim()) || 'Use an http or https address.',
        },
        { name: 'phone', type: 'text' },
        { name: 'email', type: 'text' },
        { name: 'address', type: 'text' },
      ],
    },
    // Member event portal. Column account_events_only, see src/migrations/20270411_100000_member_event_portal.ts.
    // Lives here because the Security table is out of columns.
    {
      name: 'accountEventsOnly',
      type: 'checkbox',
      defaultValue: false,
      label: 'Account area shows events only',
      admin: {
        description:
          'On: signed-in members see only the Events page (submit an event, a calendar and their own submitted events). Orders, addresses, bookings, profile and the other account pages are turned off and send members to Events. Off by default.',
      },
    },
    // Sign-in screen options. Columns allow_registration and allow_password_reset, see
    // src/migrations/20270413_100000_member_auth_options.ts. Both on by default.
    {
      name: 'allowRegistration',
      type: 'checkbox',
      defaultValue: true,
      label: 'Allow registration',
      admin: {
        description:
          'On: visitors can create an account (the Create account link, the register screen and the Registration form element). Off: those are removed, /account/register answers not found and sign-up is refused. Members you add or import can still sign in. Leave it on for the default behaviour.',
      },
    },
    {
      name: 'allowPasswordReset',
      type: 'checkbox',
      defaultValue: true,
      label: 'Allow password reset',
      admin: {
        description:
          'On: the sign-in screen shows Forgot password and members can email themselves a reset link. Off: the link, the forgot-password and reset screens are removed and the request is refused. Turn it off only if you reset passwords for members yourself.',
      },
    },
    // The member sign-in URL (src/features/security/signInPath.ts, Task 19l). Column sign_in_path, see
    // src/migrations/20270317_280000_sign_in_paths.ts. Lives here because the Security table is out of columns.
    {
      name: 'signInPath',
      type: 'text',
      label: 'Member sign-in URL',
      validate: validateSignInPathField('member', '__customerNotHere'),
      admin: {
        placeholder: '/account/member-sign-in',
        description:
          'The address of the member sign-in, one segment such as /members-in (lowercase letters, digits and hyphens, 3 to 40 characters). Leave empty to keep /account/member-sign-in. The old address redirects to the new one. It can never be the admin URL, a word the site uses, or the customer sign-in URL (a clash is skipped and the default is used). Recovery: set ENGAGE_MEMBER_SIGN_IN_PATH in Cloudflare, and it overrides this field. The customer sign-in URL is on the Security screen.',
      },
    },
    // Spend controls for texted sign-in codes (Task 36, 18f). Live here, not in Integrations, because
    // eg_integrations is near the D1 100-column cap. Columns sms_codes_*, see 20270327_110000_sms_two_factor.ts.
    {
      type: 'group',
      name: 'smsCodes',
      label: 'Text message sign-in codes',
      admin: { description: 'Limits for sign-in codes sent by text. Texts only go out when Twilio is connected in Integrations.' },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'dailyCap',
              type: 'number',
              label: 'Sign-in codes per day',
              defaultValue: 200,
              min: 0,
              admin: { width: '33%', description: 'Spend cap: the most sign-in code texts sent in one day. 0 stops them.' },
            },
            {
              name: 'perNumberLimit',
              type: 'number',
              label: 'Codes per number per hour',
              defaultValue: 5,
              min: 1,
              admin: { width: '33%', description: 'Stops one phone number being texted over and over.' },
            },
            {
              name: 'allowedCountries',
              type: 'text',
              label: 'Allowed country codes',
              admin: { width: '34%', description: 'Optional. Calling codes sign-in codes may go to, such as +61, +64, +1. Blank allows every country.' },
            },
          ],
        },
      ],
    },
    {
      type: 'group',
      name: 'registration',
      label: 'Registration',
      admin: { description: 'How new members join.' },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'allowSignup',
              type: 'checkbox',
              defaultValue: false,
              admin: {
                width: '50%',
                description: 'Turn off to make membership invitation-only - existing members keep their access.',
              },
            },
            {
              name: 'blockDisposableEmail',
              type: 'checkbox',
              defaultValue: false,
              admin: {
                width: '50%',
                description: 'Refuse sign-ups from throwaway email services (such as Mailinator or 10 Minute Mail).',
              },
            },
            {
              name: 'blockDisposableCustomers',
              type: 'checkbox',
              defaultValue: false,
              admin: { width: '50%', description: 'Also refuse throwaway email services when a customer creates a shop account.' },
            },
            {
              name: 'blockDisposableForms',
              type: 'checkbox',
              defaultValue: false,
              admin: { width: '50%', description: 'Also refuse throwaway email services in email fields on forms.' },
            },
            {
              name: 'blockDisposableCheckout',
              type: 'checkbox',
              defaultValue: false,
              admin: { width: '50%', description: 'Also refuse throwaway email services at checkout.' },
            },
            {
              name: 'requireEmailVerification',
              type: 'checkbox',
              defaultValue: true,
              admin: {
                width: '50%',
                description:
                  'Make people confirm their address before they get access. Worth keeping on - it is the cheapest way to stop junk sign-ups.',
              },
            },
          ],
        },
        {
          name: 'defaultTier',
          type: 'text',
          admin: {
            description:
              'The tier new members start on, entered as its short name. Leave blank to make people choose during sign-up.',
          },
        },
      ],
    },
    {
      type: 'group',
      name: 'access',
      label: 'Access',
      admin: { description: 'Where members are sent, and what everyone else sees in place of locked content.' },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'redirectAfterLogin',
              type: 'text',
              defaultValue: '/account',
              admin: { width: '50%', description: 'The page a member lands on straight after signing in.' },
            },
            {
              name: 'membersOnlyRedirect',
              type: 'text',
              defaultValue: '/membership',
              admin: {
                width: '50%',
                description: 'Where a non-member is sent when they try to open something locked. Usually your join page.',
              },
            },
          ],
        },
        {
          name: 'teaserMode',
          type: 'select',
          defaultValue: 'excerpt',
          admin: {
            description:
              'What a non-member sees on a locked page. Hide gives nothing away. Excerpt shows an opening taste, which usually converts best. Blur only looks locked - the full text is still present in the page and can be read by anyone determined enough, so do not use it for anything genuinely private.',
          },
          options: [
            { label: 'Hide the content completely', value: 'full-hide' },
            { label: 'Show a short excerpt', value: 'excerpt' },
            { label: 'Blur the content (appearance only, not secure)', value: 'blur' },
          ],
        },
      ],
    },
    {
      type: 'group',
      name: 'billing',
      label: 'Billing',
      admin: { description: 'Currency and the rules around changing or ending a membership.' },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'currency',
              type: 'select',
              defaultValue: 'AUD',
              admin: { width: '33%' },
              options: [
                { label: 'Australian dollar (AUD)', value: 'AUD' },
                { label: 'US dollar (USD)', value: 'USD' },
                { label: 'British pound (GBP)', value: 'GBP' },
                { label: 'Euro (EUR)', value: 'EUR' },
                { label: 'New Zealand dollar (NZD)', value: 'NZD' },
              ],
            },
            {
              name: 'allowCancellation',
              type: 'checkbox',
              defaultValue: true,
              admin: {
                width: '33%',
                description:
                  'Let members cancel themselves from their account page. Turning this off means every cancellation becomes a support email.',
              },
            },
            {
              name: 'proration',
              type: 'checkbox',
              defaultValue: true,
              admin: {
                width: '33%',
                description:
                  'When someone switches tier mid-cycle, charge only the difference for the days remaining rather than a full new period.',
              },
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'dunningRetryDays',
              type: 'text',
              defaultValue: '1,3,5,7',
              admin: {
                width: '33%',
                description: 'After a failed renewal, days after the first failure to retry the card and email the member, such as 1,3,5,7. Blank sends nothing.',
              },
            },
            {
              name: 'dunningGraceDays',
              type: 'number',
              defaultValue: 10,
              min: 0,
              admin: {
                width: '33%',
                description: 'Days from the first failure that the member keeps access while the card is chased. 0 locks content straight away.',
              },
            },
            {
              name: 'dunningEndAction',
              type: 'select',
              defaultValue: 'expire',
              admin: { width: '33%', description: 'What happens when the grace period ends and the payment is still unpaid.' },
              options: [
                { label: 'End the membership', value: 'expire' },
                { label: 'Move to the free tier (the default tier above)', value: 'free-tier' },
              ],
            },
          ],
        },
      ],
    },
    {
      type: 'group',
      name: 'emails',
      label: 'Emails',
      admin: {
        description:
          'Messages sent to members. Which service actually delivers them is set in Email settings.',
      },
      fields: [
        {
          name: 'welcomeSubject',
          type: 'text',
          defaultValue: 'Welcome aboard',
          admin: { description: 'The subject line of the first email a new member receives.' },
        },
        {
          name: 'welcomeBody',
          type: 'textarea',
          admin: { description: 'The body of that welcome email. Keep it short and tell them where to go next.' },
        },
        {
          name: 'expiryReminderDays',
          type: 'number',
          defaultValue: 7,
          admin: {
            description:
              'How many days before a membership ends to send a reminder. Set to 0 to send no reminder at all.',
          },
        },
        {
          name: 'dunningFailedSubject',
          type: 'text',
          admin: { description: 'Failed payment email "failed": subject. Leave blank for the built-in wording. Tags: {{name}}, {{tier}}, {{graceEnds}}, {{freeTier}}, {{link}}, {{siteName}}.' },
        },
        {
          name: 'dunningFailedBody',
          type: 'textarea',
          admin: { description: 'Failed payment email "failed": body. Leave blank for the built-in wording. Same tags as the subject.' },
        },
        {
          name: 'dunningRetrySubject',
          type: 'text',
          admin: { description: 'Failed payment email "retry": subject. Leave blank for the built-in wording. Tags: {{name}}, {{tier}}, {{graceEnds}}, {{freeTier}}, {{link}}, {{siteName}}.' },
        },
        {
          name: 'dunningRetryBody',
          type: 'textarea',
          admin: { description: 'Failed payment email "retry": body. Leave blank for the built-in wording. Same tags as the subject.' },
        },
        {
          name: 'dunningEndedSubject',
          type: 'text',
          admin: { description: 'Failed payment email "ended": subject. Leave blank for the built-in wording. Tags: {{name}}, {{tier}}, {{graceEnds}}, {{freeTier}}, {{link}}, {{siteName}}.' },
        },
        {
          name: 'dunningEndedBody',
          type: 'textarea',
          admin: { description: 'Failed payment email "ended": body. Leave blank for the built-in wording. Same tags as the subject.' },
        },
        {
          name: 'dunningDowngradedSubject',
          type: 'text',
          admin: { description: 'Failed payment email "downgraded": subject. Leave blank for the built-in wording. Tags: {{name}}, {{tier}}, {{graceEnds}}, {{freeTier}}, {{link}}, {{siteName}}.' },
        },
        {
          name: 'dunningDowngradedBody',
          type: 'textarea',
          admin: { description: 'Failed payment email "downgraded": body. Leave blank for the built-in wording. Same tags as the subject.' },
        },
        {
          name: 'dunningRecoveredSubject',
          type: 'text',
          admin: { description: 'Failed payment email "recovered": subject. Leave blank for the built-in wording. Tags: {{name}}, {{tier}}, {{graceEnds}}, {{freeTier}}, {{link}}, {{siteName}}.' },
        },
        {
          name: 'dunningRecoveredBody',
          type: 'textarea',
          admin: { description: 'Failed payment email "recovered": body. Leave blank for the built-in wording. Same tags as the subject.' },
        },
      ],
    },
  ],
}
