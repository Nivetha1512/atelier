# Atelier

Phone-in-the-studio PWA: upload a reference, pick the palette you are painting with, get Mixbox mix recipes, then optional notebook mix notes and an Expand Flow layering lesson.

Mixing math runs on the device. Photos stay on the phone except a downscaled thumbnail sent to the AI routes. There is no login and no cloud image store.

## Run locally

You need Node.js 20+ on your laptop.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

**Studio** (`/`) works without an API key: camera/upload, region extract, Mixbox recipes, Color Library CRUD. Mix notes and Expand Flow need a key.

**Color Library** (`/library`) is IndexedDB on this device. Seeded palettes:

- Winsor & Newton Cotman Customisable Travel Tin (12 half pans) — extra pans can be added in place; **Reset to factory 12** restores the original set
- Daniel Smith Essentials (split primary, 6)

## Keys

You do **not** need Claude Pro, Claude Max, or ChatGPT Plus. Those are chat subscriptions and cannot be used as an API.

For mix notes + Expand Flow:

1. Create an [Anthropic API](https://console.anthropic.com) account
2. Create an API key
3. Add a few dollars of prepaid credit (pay-as-you-go)
4. Put the key in `.env.local` as `ANTHROPIC_API_KEY`

On Vercel, add the same env var in the project settings. Never put the key in client code or `NEXT_PUBLIC_*`.

To swap to OpenAI later, set `AI_PROVIDER=openai` and `OPENAI_API_KEY` (see `.env.example`). The Mixbox solver still owns ratios.

## Deploy

Hobby Vercel is enough. Mixbox never runs on the server.

## Mixbox license

Pigment mixing by [Mixbox](https://scrtwpns.com/mixbox/) / Secret Weapons, [CC BY-NC 4.0](https://github.com/scrtwpns/mixbox/blob/master/LICENSE). This app is a personal / non-commercial studio tool. If you sell or publicly launch it, email mixbox@scrtwpns.com for a commercial license first.

Recipes are starting points (test on scrap paper). A phone photo is not a spectrophotometer.

## Later views

Quiet Studio and Reference-first are documented in `docs/views.md` and are not built in v1.
