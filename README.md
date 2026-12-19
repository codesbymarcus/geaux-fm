# Geaux.fm

Live song requests and tipping for working DJs.

A patron finds the DJ playing their venue, requests a track with a tip attached, and the DJ decides what actually gets played. The money follows the music: a request is held, not charged, until the DJ plays it.

**Live:** [geaux.fm](https://geaux.fm) · **iOS:** shipped as `fm.geaux.app` through Capacitor

I DJ, and this is the problem I kept having. Requests arrive as shouted song titles and crumpled bills, there is no record of who asked for what, and tipping is awkward for everyone. Geaux.fm turns that into a queue the DJ controls.

## What it does

**For the DJ.** Go live for a set, and a QR code on the dashboard puts patrons straight on your page. Requests land in an inbox with the tip amount attached, and you accept or decline each one. Stripe Connect handles onboarding and payouts, so balance and transfers live in the app rather than in a spreadsheet.

**For the patron.** Search for the DJ, search Spotify's catalog for the track, attach a tip, add a comment. Push notifications tell you when the DJ accepts and when the song plays.

## How requests and money work

This is the part worth reading the code for. A tip and a request are the same Stripe payment intent with one field changed:

```ts
capture_method: songTitle ? "manual" : "automatic"
```

A straight tip captures immediately. A song request authorizes the card and holds it, and nothing is captured until the DJ accepts and plays the track. If the request is declined, the authorization is released and the patron is never charged.

Payments are destination charges against the DJ's connected account, with the platform fee and processing fee split out in `application_fee_amount`, so the DJ's payout is the tip and the platform never holds their money.

A scheduled job (`/api/cron/expire-live`) closes out sets left live, so a DJ who forgets to go offline does not keep taking requests after the night ends.

## Architecture

Next.js App Router handles both the web app and the API. Supabase provides auth and Postgres, with row level security as the trust boundary and the service role key used only in server routes. Apple Push Notification service delivers to the iOS build and web push covers browsers. The iOS app is the same web app wrapped in Capacitor, pointed at production.

## Stack

| | |
|---|---|
| Framework | Next.js 16, React 19, TypeScript |
| Data and auth | Supabase (Postgres, Auth, SSR) |
| Payments | Stripe Connect Express, destination charges |
| Push | APNs via `apns2`, web push |
| Native | Capacitor 8 (iOS) |
| Catalog | Spotify Web API |
| Hosting | Vercel |

## Configuration

Copy `.env.example` to `.env.local` and fill it in. Nothing in this repo contains real credentials.

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key, browser safe |
| `SUPABASE_SERVICE_ROLE_KEY` | Server routes only, never exposed |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe publishable key |
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | Verifies Stripe webhook signatures |
| `SPOTIFY_CLIENT_ID` | Spotify client credentials |
| `SPOTIFY_CLIENT_SECRET` | Spotify client credentials |
| `CRON_SECRET` | Shared secret for the scheduled expiry job |

## Running locally

```bash
npm install
npm run dev
```

Stripe webhooks need a tunnel to reach a local server:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

## Project layout

```
app/
  api/
    stripe/      payment intents, capture, Connect onboarding, webhook
    push/        device registration, direct messages
    spotify/     track search
    cron/        scheduled set expiry
    account/     account deletion
  dashboard/        DJ side: go live, request inbox, balance, QR
  patron-dashboard/ patron side: request history
  request/ pay/ search/
  components/       DJInbox, RequestModal, WaveformPlayer
  lib/              supabase, server-auth, push
ios/                Capacitor iOS wrapper
```

## Notes

Built and deployed solo. The commit history is the real history of a product that went to production rather than a cleaned up retelling, worth knowing if you are reading it as a work sample.

## License

No license granted. The code is readable, not reusable.
