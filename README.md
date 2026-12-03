# VayuAlert

A Telugu and English coastal bulletin for Visakhapatnam. It is a **college prototype**, not an official alert service and not a replacement for official warnings.

- The live view checks the NDMA SACHET feed. It separates current matching notices, a successful check with no match, a prior result, and an unavailable feed. Neither an empty list nor a failed check means the area is safe.
- The cyclone drill is a separate, clearly labeled exercise. Its line on the illustrated map is fictional and is never shown as a live track. Read-aloud is optional and needs a supported device voice.
- Language preference is stored on the device. This fixed-city pilot does not request or send your location.
- No database, accounts, paid API keys, or background notifications. The prototype does not interpret an official notice as emergency advice or attempt to translate its instructions.

Official source: [NDMA SACHET](https://sachet.ndma.gov.in/CapFeed).

## Run locally

Use Node.js 24.

```sh
npm ci
npm run dev
```

Open the address printed by Next.js. If the official feed cannot be reached, the live view shows that limitation. The exercise still works.

## Check and deploy

```sh
npm test
npm run build
```

Import the repository in Vercel as a **Next.js** project rooted at the repository root. No environment variables are required. After deployment, check the live view from the deployed URL; upstream access can differ from the development environment.
