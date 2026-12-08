# Live checks: who does what (8 Dec 2026)

Numbers are `<header>.<item>` in the order of `docs/live-checks.md` on 8 Dec 2026. Passed items were removed from header 14 after that count (six) and from headers 5, 8, 12, 19, 22 (earlier), so numbers in header 14 and a few others can be off by a few: find an item by its words. Test data on gracengatsby is all removed. Real-time co-editing was switched on (it was the only feature off).

## A. API or key needed (task in `docs/remaining-work.md`, Task 2c)
- **Email provider** (Resend, SES, Mailgun, Postmark, SendGrid, Brevo, SMTP): 1.38, 1.51, 1.86, 1.116, 1.128, 1.133, 1.136, 1.150, 1.190, 1.198, 1.203, 1.173, 14.130, 14.167, 14.166, and every "email arrives" step.
- **AI key** (Claude or OpenAI, Gemini): 1.11, 1.24, 1.40, 1.45, 1.168, 12.1, 12.3, 13.4, 13.6, 13.8, 14.154, 14.95, 14.97.
- **Stripe test mode** (keys plus a test clock): 1.56, 1.64, 1.137, 1.138, 1.140, 1.195, 14.20 to 14.24, 14.37, 14.38, 14.142 to 14.144, 14.163, 14.165, 14.166, 23.1 to 23.9 (orders), 14.129, 14.131, 14.137 to 14.139.
- **PayPal sandbox**: 14.164.
- **Captcha** (Turnstile or reCAPTCHA keys): 1.197, 14.121, 14.153, 14.164, 14.173.
- **Spam** (Akismet key): 14.152.
- **Google** (OAuth client, Search Console, Business Profile, Places, Calendar): 1.55, 1.58, 1.99, 1.171, 1.173, 14.112, 14.117, 14.119, 22.16, 22.17.
- **Meta, TikTok, Pinterest, X, LinkedIn, Slack, OIDC provider**: 1.152 (Pinterest Tag ID), 14.75, 14.76, 14.117, 14.119, 14.126, 15.3, 15.7.
- **Twilio**: 1.35, 1.36.
- **Maps, weather, PageSpeed keys**: 1.44, 1.50, 1.114, 20.1, 20.2, 14.78.
- **Carriers and labels** (Sendle, Australia Post, DHL, UPS, FedEx): 1.141, 1.142.
- **GitHub token, Cloudflare token, R2 or B2 keys**: 1.90, 1.93, 14.54, 18.7, 21.7, 20.x settings keys.
- **Webhook receiver** (a request bin URL): 1.82, 1.83, 5.4, 5.9, 14.31, 17.3.

## B. Only a person can do it
- **Inbox click** (verification, reset, magic link, invites, quotes, reminders): 6.8, 6.11, 6.14, 6.15, 6.21, 1.13, 1.12, 14.135, 14.113.
- **Phone, authenticator app, passkey, second device, private window or signed-out browser**: 6.16 to 6.19, 6.24, 14.112, 14.114, 14.115, 14.159, 14.168, 14.184, 1.184, 1.194, 1.196, 1.146.
- **Second person or account** (editor, member, company, customer, view-only): 6.3, 6.17, 6.23, 6.27, 6.29, 1.23, 1.72, 1.91, 1.139, 1.200, 1.202, 14.36, 14.50, 14.161, 14.162, 14.103, 14.158 (non-admin), 4.2, 4.5.
- **Safari or real phone**: 4.1 (Safari), 4.12, 7.1 (real phone), 1.30, 14.71, 14.72.
- **Visual or screen reader review**: 1.49, 1.145, 1.153, 14.2, 14.3, 14.65, 14.66, 14.155, 14.156.
- **Cloudflare dashboard, GitHub settings, local terminal**: 3.1 to 3.4, 6.4, 6.5, 6.7, 6.9, 8.1 (branch protection), 8.2, 13.7, 22.10, 22.11, 1.1, 1.5, 2.13, 34.1, 34.2, 36.1, 33.1.
- **Second domain or staging site**: 18.2 to 18.8, 1.37 to 1.39, 1.148, 1.166, 1.199, 14.89 to 14.91.
- **Real content you own** (WordPress site, EmDash demo, a real quote to a customer, a real parcel): 1.7, 1.14, 14.39, 1.142.

## C. Claude can do, once something exists
These were skipped for lack of data, not blocked. Next run: first create ZZ-LC-TEST products, posts, events, a booking type, FAQs, categories and a shipping zone, then run:
1.103 to 1.105, 1.108 to 1.113, 1.117 to 1.125, 1.127, 1.131, 1.132, 1.134, 1.135, 1.143, 1.144, 1.147, 1.149, 1.151, 1.154 to 1.167, 1.176 to 1.183, 1.186, 1.188, 1.189, 1.192, 2.1 to 2.12, 4.7 to 4.14, 11.1 to 11.9, 12.5 to 12.19, 13.1, 13.3, 14.4 to 14.17, 14.25 to 14.34, 14.69 to 14.74, 14.77 to 14.85, 14.140, 14.141, 14.145, 14.147, 14.150, 14.151, 14.170 to 14.172, 14.174.
