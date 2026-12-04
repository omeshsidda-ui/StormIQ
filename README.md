# VayuAlert

VayuAlert is a college prototype for reading Indian coastal bulletins and practising a cyclone drill. For official warnings and instructions, consult [NDMA SACHET](https://sachet.ndma.gov.in/).

## Home

The home screen shows the official bulletin’s status above the weather. A current matching warning displays the issuer’s headline and changes the district marker to a pulsing red beacon. Enable the siren on Home to hear one short signal per warning while the page is visible. Browsers require a tap to enable audio each time you load the app. The map and weather use a representative point in your selected district. The marker represents the district, and weather can vary elsewhere in it. Open the **Location** page to search or switch areas, **Settings** to change language, or **Alerts** for the official bulletin and cyclone drill. The weather summary uses [Open-Meteo](https://open-meteo.com/) and the map uses [Natural Earth](https://www.naturalearthdata.com/) geography. The navigation adapts [Floating Liquid Glass Tab Bar](https://github.com/yangjjun0693/tabbar) and [Liquid Glass React](https://github.com/rdev/liquid-glass-react).

## Choose your area and language

Choose the district or coastal administrative area containing your location. The catalog includes 84 choices, with separate entries for Mahe and Yanam. The picker covers the coasts of Andhra Pradesh, Goa, Gujarat, Karnataka, Kerala, Maharashtra, Odisha, Tamil Nadu and West Bengal, plus the coastal areas of Puducherry, Dadra and Nagar Haveli and Daman and Diu, the Andaman and Nicobar Islands, and Lakshadweep. The bulletin filters by the selected area. An individual notice may apply to only part of it. [Government of India coastal coverage](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2256357)

The interface supports Bengali, English, Gujarati, Hindi, Kannada, Konkani, Malayalam, Marathi, Odia, Tamil and Telugu. You can choose your preferred language independently of the district. Some communities speak other languages. When the issuer publishes a matching version in your chosen language, the app displays it. Otherwise it shows an available original.

Your device remembers your selections. The app sends the selected district to its bulletin endpoint. It does not request GPS coordinates, require an account or send background notifications.

## Read the bulletin

The live view checks official SACHET publications relevant to the selected area. The published feeds contain a limited set of recent entries. Some issuers describe an affected mandal, village or polygon without naming its district, so a district search can miss relevant notices. A successful check with no matching notice means only that the app found no match in the feed it checked. Check the timestamp, affected areas and original notice. A previous result or a failed check cannot establish current conditions.

The cyclone drill uses a fictional track. It works when the feed is unavailable. Read-aloud depends on a supported voice for the selected language on the device.

## Run locally

Use Node.js 24.

```sh
npm ci
npm run dev
```

Open the address printed by Next.js. To check the application, run:

```sh
npm test
npm run typecheck
npm run build
```

For Vercel, import the repository as a Next.js project with the repository root as the project directory. No environment variables are required. Check upstream availability from the deployed URL because network access to SACHET can vary.
