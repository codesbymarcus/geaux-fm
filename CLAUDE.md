@AGENTS.md

# Geaux.fm

Live song requests and tipping for working DJs. Production: https://geaux.fm
iOS ships the same web app wrapped in Capacitor as `fm.geaux.app`.

## Commands

    npm run dev          # local dev server
    npm run build
    npm run lint
    vercel --prod        # deploy; this project deploys straight to production

Stripe webhooks need a tunnel when testing locally:

    stripe listen --forward-to localhost:3000/api/stripe/webhook

## Architecture

Next.js App Router serves the web app and the API from one project.
Supabase provides auth and Postgres. Row level security is the trust
boundary, not application code.

    app/api/stripe/      payment intents, capture/cancel, Connect onboarding, webhook
    app/api/push/        device registration, direct messages
    app/api/spotify/     track search (client credentials)
    app/api/cron/        scheduled expiry of sets left live
    app/api/account/     account deletion
    app/dashboard/       DJ side: go live, request inbox, balance, QR code
    app/patron-dashboard/  patron side: request history
    app/lib/             supabase, server-auth, push
    ios/                 Capacitor wrapper

## Money model

Read this before touching anything under app/api/stripe.

A tip and a song request are the same Stripe payment intent with one
field different:

    capture_method: songTitle ? "manual" : "automatic"

A plain tip captures immediately. A song request only authorizes the
card. Nothing is captured until the DJ accepts and plays the track; a
declined request releases the authorization and the patron is never
charged. Breaking this distinction means charging people for songs that
never played, so treat it as load bearing.

Charges are destination charges against the DJ's connected account, with
the platform fee and the processing surcharge combined in
`application_fee_amount`. The platform never holds the DJ's money.

## Conventions

Server routes read secrets from env only. `SUPABASE_SERVICE_ROLE_KEY`
bypasses RLS, so any route that uses it must authenticate and authorize
the caller first. Never let it reach a client component, and never fall
back to the anon key to paper over a missing value; fail loudly instead.

Auth helpers live in `app/lib/server-auth.ts`. Routes that mutate data
use `requireUser` and then verify the caller owns the object being
changed. Authentication without an ownership check is not enough: one
DJ must not be able to act on another DJ's requests.

Never trust an id from the request body to decide whose data a route
touches. Derive it from the session.

UI is Space Grotesk on a near-black background (`#0a0a0a`). Keep it
minimal.

## Debugging notes

If a database write succeeds in the Supabase SQL Editor but silently
fails from the client, check the RLS policies first. That is almost
always the cause and it is the first thing to rule out.

## Branch state

`fix/api-auth` is the working branch and carries the most current code.
`main` is behind it. Check `git log main..fix/api-auth` before assuming
what is deployed.
