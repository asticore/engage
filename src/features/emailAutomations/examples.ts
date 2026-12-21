import type { AutoBlock } from './blocks'

/**
 * Ready-made layouts for the email builder's Examples tab, one per common use case. Each is plain block data using
 * only merge tags that its events can fill in. Colours are left to the brand settings, except the soft panel
 * background in sections. No images, so nothing points at a web address that may not exist.
 */

export type EmailExample = { id: string; name: string; useCase: string; suits: string[]; blocks: AutoBlock[] }

const panel = (children: AutoBlock[]): AutoBlock => ({ type: 'section', background: '#f6f6f6', padding: 16, children })
const foot = (text: string): AutoBlock[] => [{ type: 'divider' }, { type: 'footerNote', text }]

export const EMAIL_EXAMPLES: EmailExample[] = [
  {
    id: 'order-confirmation',
    name: 'Order confirmation',
    useCase: 'Shop: tells a buyer the order went through.',
    suits: ['checkout.completed', 'order.paid'],
    blocks: [
      { type: 'heading', text: 'Thanks for your order, {{name}}', level: 1, align: 'left' },
      { type: 'text', text: 'We have your order **{{orderNumber}}** and will email you again when it ships.', align: 'left' },
      { type: 'table', header: true, borderColor: '#dddddd', headerBackground: '#f4f4f4', rows: [['Order', 'Total'], ['{{orderNumber}}', '{{orderTotal}}']] },
      { type: 'spacer', height: 16 },
      { type: 'button', label: 'View your order', url: '{{orderLink}}', align: 'left' },
      ...foot('Questions? Reply to this email and we will help.'),
    ],
  },
  {
    id: 'order-shipped',
    name: 'Order shipped',
    useCase: 'Shop: parcel is on its way, with a tracking link.',
    suits: ['order.shipped'],
    blocks: [
      { type: 'heading', text: 'Your order is on its way', level: 1, align: 'left' },
      { type: 'text', text: 'Hi {{name}}, order **{{orderNumber}}** has been sent with {{carrier}}.', align: 'left' },
      panel([{ type: 'text', text: 'Carrier: **{{carrier}}**', align: 'left' }]),
      { type: 'spacer', height: 16 },
      { type: 'button', label: 'Track your parcel', url: '{{trackingLink}}', align: 'left' },
      ...foot('Tracking can take a few hours to show movement.'),
    ],
  },
  {
    id: 'abandoned-cart',
    name: 'Cart reminder',
    useCase: 'Shop: nudge someone who left items in their cart.',
    suits: ['cart.abandoned'],
    blocks: [
      { type: 'heading', text: 'You left something behind', level: 1, align: 'left' },
      { type: 'text', text: 'Hi {{name}}, your cart is saved: {{items}}.', align: 'left' },
      { type: 'button', label: 'Back to your cart', url: '{{cartLink}}', align: 'left' },
      ...foot('You are receiving this because you added items to a cart on {{siteName}}.'),
    ],
  },
  {
    id: 'welcome',
    name: 'Welcome with three tips',
    useCase: 'Accounts: greets a new member and points to three first steps.',
    suits: ['account.created'],
    blocks: [
      { type: 'heading', text: 'Welcome to {{siteName}}, {{name}}', level: 1, align: 'center' },
      { type: 'text', text: 'Your account is ready. Here is where to start.', align: 'center' },
      {
        type: 'columns',
        widths: [33, 34, 33],
        cells: [
          [{ type: 'heading', text: '1. Sign in', level: 3, align: 'left' }, { type: 'text', text: 'Use your email address.', align: 'left' }],
          [{ type: 'heading', text: '2. Look around', level: 3, align: 'left' }, { type: 'text', text: 'Browse what we offer.', align: 'left' }],
          [{ type: 'heading', text: '3. Ask us', level: 3, align: 'left' }, { type: 'text', text: 'Reply to this email any time.', align: 'left' }],
        ],
      },
      { type: 'spacer', height: 16 },
      { type: 'button', label: 'Sign in', url: '{{signInLink}}', align: 'center' },
      ...foot('You are receiving this because an account was made for {{email}}.'),
    ],
  },
  {
    id: 'booking-reminder',
    name: 'Booking reminder',
    useCase: 'Bookings: confirms or reminds about a time slot.',
    suits: ['booking.created', 'booking.start'],
    blocks: [
      { type: 'heading', text: 'See you soon, {{name}}', level: 1, align: 'left' },
      panel([
        { type: 'heading', text: '{{bookingTitle}}', level: 2, align: 'left' },
        { type: 'text', text: '{{bookingDate}}', align: 'left' },
      ]),
      { type: 'spacer', height: 16 },
      { type: 'button', label: 'Manage your booking', url: '{{bookingLink}}', align: 'left' },
      ...foot('Need to change the time? Use the button above or reply to this email.'),
    ],
  },
  {
    id: 'event-invite',
    name: 'Event details',
    useCase: 'Events: reminder with the date and a link to the event page.',
    suits: ['event.start'],
    blocks: [
      { type: 'heading', text: '{{eventTitle}}', level: 1, align: 'center' },
      { type: 'text', text: '{{eventDate}}', align: 'center' },
      { type: 'text', text: 'Hi {{name}}, we are looking forward to seeing you.', align: 'center' },
      { type: 'button', label: 'Event details', url: '{{eventLink}}', align: 'center' },
      ...foot('You are receiving this because you replied to this event on {{siteName}}.'),
    ],
  },
  {
    id: 'renewal',
    name: 'Membership renewal',
    useCase: 'Members: tells someone when their plan renews.',
    suits: ['membership.renewal'],
    blocks: [
      { type: 'heading', text: 'Your {{tier}} membership renews soon', level: 1, align: 'left' },
      { type: 'text', text: 'Hi {{name}}, your membership renews on **{{renewsAt}}**. Nothing to do if you want to keep it.', align: 'left' },
      ...foot('Questions about your plan? Reply to this email.'),
    ],
  },
  {
    id: 'plain-note',
    name: 'Plain note',
    useCase: 'Any event: a short personal message with one button.',
    suits: [],
    blocks: [
      { type: 'text', text: 'Hi {{name}},', align: 'left' },
      { type: 'text', text: 'Write your message here.', align: 'left' },
      { type: 'button', label: 'Open', url: 'https://example.com', align: 'left' },
      ...foot('Sent by {{siteName}}.'),
    ],
  },
]
