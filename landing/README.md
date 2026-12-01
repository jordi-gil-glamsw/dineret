# Ovia · web de presentació

Landing estàtica d'Ovia feta amb [Astro](https://astro.build), en català (`/`), castellà (`/es/`) i anglès (`/en/`),
amb la política de privacitat i la pàgina de suport que demanen l'App Store i Google Play.
Té el seu propi `package.json`. De l'app només llegeix els textos de la política de privacitat i `src/config/legal.ts`.

```bash
cd landing
npm install
npm run dev      # http://localhost:4321
npm run build    # genera dist/
npm run check    # comprovació de tipus
```

## Abans de publicar

Omple `src/config.ts`:

- `site`: l'adreça definitiva (canònics, hreflang, sitemap i robots.txt en depenen).
- El correu de contacte, el responsable i la data de la política es llegeixen de `src/config/legal.ts` de
  l'app. Sense correu, la pàgina de suport diu «aviat hi haurà una adreça» i la política no té secció de contacte.
- `appStoreUrl` / `playStoreUrl`: mentre siguin `null` es mostren com a «Aviat».

## On és cada cosa

| Fitxer | Què hi ha |
|---|---|
| `src/i18n/ui.ts` | Tots els textos de la landing, en els tres idiomes |
| `src/i18n/privacy.ts` | Política de privacitat: fa servir els textos de l'app (`src/i18n/messages/privacy.ts`) i hi afegeix només l'apartat sobre el web |
| `src/i18n/locales.ts` | Idiomes i URL de cada pàgina per idioma |
| `src/components/PhoneMock.astro` | Mòbil dibuixat amb HTML/CSS que imita la pantalla d'inici |
| `src/styles/global.css` | Colors «Paper i llima» (els mateixos que `src/theme/tokens.ts`), clar i fosc |
| `public/_headers` | Capçaleres de seguretat i memòria cau per a Cloudflare Pages |
| `public/og.png` | Imatge per compartir a xarxes (1200×630) |

La política és la mateixa que la de l'app: quan canviïs els textos de l'app i `legal.updatedAt`, la landing els agafa en el següent build.
Per això el build necessita tot el repositori, no només `landing/` (Cloudflare Pages el clona sencer).

## Desplegament a Cloudflare Pages

1. Cloudflare → *Workers & Pages* → *Create* → *Pages* → *Connect to Git* → aquest repositori.
2. Configuració de build:
   - *Framework preset*: Astro
   - *Root directory*: `landing`
   - *Build command*: `npm run build`
   - *Build output directory*: `dist`
   - Variable d'entorn `NODE_VERSION` = `24`
3. Cada push a `master` publica; les branques generen previsualitzacions.
4. *Custom domains* per al domini propi, i després canvia `site` a `src/config.ts`.

Alternativa sense git: `npm run build && npx wrangler pages deploy dist --project-name ovia`.
