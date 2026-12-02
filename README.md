# Ovia

App per controlar els deutes amb amics i família: què et deuen, què deus i com es van liquidant.
Una sola base de codi (Expo / React Native) per a **iOS i Android natius** i **web**.

Disseny de referència: direcció visual «B · Fosc fintech»
(llenç de dissenys: https://claude.ai/artifact/GV4sWCqkKhSDU5YAcRCSBz).

## Posar-la en marxa

```bash
npm install
npx expo start        # i escaneja el QR amb l'app Expo Go (iOS / Android), o prem "w" per al web
```

Ordres útils:

| Ordre | Què fa |
|---|---|
| `npm test` | Proves unitàries del domini (càlcul de saldos, imports, dates, importació i còpies) |
| `npm run typecheck` | Comprovació de tipus TypeScript |
| `npm run lint` | ESLint |
| `npx expo-doctor` | Diagnòstic de dependències i configuració |

### iOS des de Windows

No cal un Mac:

- **Per provar**: instal·la *Expo Go* a l'iPhone i escaneja el QR de `npx expo start`.
  Face ID no funciona dins d'Expo Go; per provar-lo cal una *development build*.
- **Per compilar i publicar** (TestFlight / App Store): `npx eas-cli@latest build -p ios`
  compila al núvol; `npx eas-cli@latest submit -p ios` la puja a App Store Connect.
  Cal un compte d'Apple Developer (99 $/any). Per Android: `-p android` i un compte de Google Play (25 $, un sol cop).

## Comptes i sincronització (Supabase)

Sense configurar res, l'app funciona sense compte (les dades només es guarden al dispositiu).
Per activar els comptes:

1. Crea un projecte a [supabase.com](https://supabase.com) (el pla gratuït n'hi ha prou).
2. **SQL Editor**: enganxa i executa, per ordre, `0001_init.sql`, `0002_grants.sql`, `0004_groups.sql` i
   `0005_group_settle_split.sql` de
   `supabase/migrations/`.
   (`0003_receipts.sql` només cal si actives les fotos del tiquet; vegeu més avall.)
   Després, `0006_wallets.sql` i `0007_encryption.sql` (xifratge d'extrem a extrem; vegeu més avall),
   `0008_contact_phone.sql` (telèfon de cada persona) i `0009_recurring.sql` (deutes recurrents).
   Totes dues calen abans de publicar la versió de l'app que les sincronitza.
   `0010_user_settings.sql` fa que l'opció de carteres (personal / família) segueixi el compte entre
   dispositius i navegadors; sense aquesta taula, l'opció queda a cada dispositiu.
3. Copia `.env.example` a `.env.local` i omple'l amb la URL i la *publishable key*
   (*Project Settings → API Keys*). Reinicia `npx expo start`.
4. **Correu amb codi**: a *Authentication → Email Templates → Magic Link*, posa el codi al missatge,
   per exemple `<p>El teu codi d’Ovia: {{ .Token }}</p>`. Sense `{{ .Token }}` arriba un enllaç en lloc d'un codi.
5. **Adreces de retorn**: a *Authentication → URL Configuration → Redirect URLs*, afegeix
   `ovia://**`, `exp://**` (per provar amb Expo Go) i l'adreça del web (p. ex. `http://localhost:8081`).
6. **Google**: a Google Cloud, crea un client OAuth de tipus *Web application* amb l'URI de redirecció
   `https://<projecte>.supabase.co/auth/v1/callback`. Després posa'n l'ID i el secret a *Authentication → Providers → Google*.
   Mentre la pantalla de consentiment de Google sigui en mode de proves, només hi entren els *Test users*;
   abans de publicar l'app, prem *Audience → Publish app*.
7. **Apple** (iOS):
   - Defineix `ios.bundleIdentifier` a `app.json`.
   - Al portal d'Apple Developer, activa *Sign in with Apple* per a aquest App ID.
   - Afegeix el bundle ID a *Providers → Apple → Client IDs*, i també `host.exp.Exponent` per provar-ho amb Expo Go.
8. **Eliminar el compte** (l'App Store ho exigeix): desplega `supabase/functions/delete-account`.
   Des del panell: *Edge Functions → Deploy a new function → Via Editor*, amb el nom `delete-account`.
   Amb la CLI: `npx supabase functions deploy delete-account`. Deixa activada la verificació de JWT.
   Per als comptes d'Apple, la funció també revoca l'accés de l'app a l'Apple ID (l'App Store ho exigeix):
   en eliminar el compte, l'app d'iOS torna a demanar Sign in with Apple i n'envia el codi. Cal una clau amb
   *Sign in with Apple* a *Apple Developer → Certificates, IDs & Profiles → Keys* i aquests secrets a
   *Edge Functions → Secrets*: `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (el contingut del `.p8`)
   i `APPLE_CLIENT_ID` (`com.oviaapp.app`). Sense els secrets, el compte s'esborra igualment però no es revoca.

Com funciona la sincronització (`src/sync/`):

- Cada canvi local queda marcat com a pendent.
- Amb la sessió iniciada, els canvis s'envien al núvol uns segons després de fer-los, en tornar a obrir l'app i en iniciar sessió.
- Després es baixen els canvis fets als altres dispositius.
- Si un canvi local encara no s'ha enviat, té prioritat sobre el del núvol.
- En tancar la sessió, les dades s'esborren del dispositiu però es queden al compte.

## Informes d'errors (Sentry)

Sense configurar res, l'app no envia cap informe. Per activar-los (`src/lib/sentry.ts`):

1. Crea un projecte de React Native a [sentry.io](https://sentry.io) (millor a la regió de la UE).
   A *Settings → Security & Privacy*, activa *Prevent Storing of IP Addresses*.
2. Posa el DSN del projecte a l'entorn `production` d'EAS com a `EXPO_PUBLIC_SENTRY_DSN`
   (i a `.env.local` per al web).
3. Perquè els informes mostrin el codi original, les builds de producció pugen els *source maps*. Afegeix a
   l'entorn `production` d'EAS: `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_URL` (`https://de.sentry.io/` a la UE)
   i `SENTRY_AUTH_TOKEN` (secret; *Settings → Auth Tokens*). Sense el token, la build de producció falla en
   pujar-los; les de `development` i `preview` no en pugen (`SENTRY_DISABLE_AUTO_UPLOAD` a `eas.json`).

Els informes no porten mai dades de l'usuari: ni IP, ni captures, ni el rastre de tocs (les etiquetes
porten noms i imports) ni el de la consola. Només l'error, la pila, el nom de les pantalles, el dispositiu i la versió.

## Estructura

```
src/
  app/                 Rutes (Expo Router). Cada fitxer és una pantalla.
    (tabs)/            Pestanyes natives: Inici, Persones, Activitat, Ajustos
    persona/[id].tsx   Detall d'una persona
    nou.tsx            Full modal: nou deute
    pagament/[id].tsx  Full modal: registrar pagament
    benvinguda.tsx     Primera obertura
    compte.tsx         Full modal: iniciar sessió / crear compte
    importar-csv.tsx   Full modal: importar moviments d'un CSV
  domain/              Lògica pura (sense React): tipus, diners, saldos, dates, exportació CSV
  store/               Estat local persistent (SQLite a mòbil, una fila per registre; localStorage al web)
  components/          Components d'interfície
  i18n/                Idiomes (català, castellà, anglès): nucli a core.ts, textos a messages/
  features/account/    Inici de sessió (Apple, Google, correu amb codi) i sessió
  sync/                Sincronització (regles pures a merge.ts, amb proves)
  lib/supabase.ts      Client de Supabase (null si no hi ha claus)
  lib/sentry.ts        Informes d'errors (només amb EXPO_PUBLIC_SENTRY_DSN)
  theme/tokens.ts      Colors, tipografia i espaiats del disseny
supabase/migrations/   Esquema de base de dades amb seguretat per fila
supabase/functions/    Funció per eliminar el compte
```

La web de presentació és un repositori a part (`landing`, germà d'aquest dins de `project.ovia/repos`). Copia
`src/config/legal.ts`, `src/i18n/core.ts` i `src/i18n/messages/privacy.ts`: si els canvies, executa
`npm run sync:app` a la landing perquè la política del web quedi igual.

Principis:

- **Diners en cèntims** (enters), mai decimals.
- **El saldo no es desa**: es calcula a partir dels moviments, de manera que no es pot desquadrar.
- **Natiu primer**: pestanyes natives (UITabBar / Material), fulls modals natius, icones SF Symbols a iOS
  i Material Symbols a Android, diàlegs i full de compartir del sistema.

## Estat actual

Fet:

- Apuntar deutes en els dos sentits, amb concepte i data límit opcional
- Pagaments totals o parcials (Bizum, efectiu, transferència…)
- Saldo per persona i global, progrés de devolució i activitat mensual
- Cerca i filtres de persones; esborrar moviments i persones
- Compartir el resum d'un deute (WhatsApp, Missatges…)
- Exportar a CSV; dades d'exemple
- Còpia de seguretat en JSON (`src/domain/backup.ts`): desa tots els registres amb els seus ids i es
  restaura fusionant per id (els existents se substitueixen, els nous s'afegeixen, no s'esborra res;
  restaurar-la dues vegades no canvia res). El fitxer es valida a fons abans de tocar res
- Importar un CSV (`src/domain/csv.ts`, `src/domain/csvImport.ts`, full `importar-csv`): separador `;` o `,`,
  imports en format català o anglès i dates ISO o dd/mm/aaaa. Reconeix sol l'exportació de l'app en
  qualsevol dels tres idiomes; si no, es trien les columnes a mà (columna de tipus o import amb signe).
  Mostra una previsualització (files vàlides, errors per línia, persones noves) i salta els moviments
  que ja hi són, de manera que tornar a importar el mateix fitxer no afegeix res
- App en català, castellà i anglès: segueix l'idioma del dispositiu i, si no és cap d'aquests, anglès
- Comptes opcionals (Apple, Google, correu amb codi), sincronització entre dispositius i eliminació del compte

- Web d'escriptori (≥ 1024 px): barra lateral, targetes de resum, taula de persones amb cerca
  i panell de detall; en finestres estretes, el mateix disseny que al mòbil amb barra inferior
- Canviar el nom de les persones; nota a cada moviment
- Triar una persona de l'agenda del telèfon (nom i telèfon, iOS i Android) i editar-ne el telèfon. A iOS
  el selector del sistema no demana accés a l'agenda; a Android cal el permís de llegir contactes
- Foto del tiquet: **feta però desactivada** (fa servir Supabase Storage, pensat per a una versió de
  pagament). Per activar-la, segueix els passos de `src/config/features.ts`: migració 0003, tornar a
  desplegar `delete-account` i `EXPO_PUBLIC_RECEIPT_PHOTOS=1`
- Xifratge d'extrem a extrem de les dades sincronitzades, opcional per a cada usuari (**activat en producció**,
  `EXPO_PUBLIC_ENCRYPTION=1`). Noms, telèfons, imports, conceptes i notes es xifren al
  dispositiu (AES-256-GCM) abans d'enviar-los; el servidor només veu ids, dates de sincronització i a quin
  contacte o grup pertany cada fila. La clau es protegeix amb un codi de recuperació que només té l'usuari:
  si el perd i no té cap dispositiu desbloquejat, les dades no es poden recuperar. Codi a `src/crypto/`.
  Les fotos del tiquet encara no es xifren
- Selector de data natiu (data del moviment i data límit) i edició de moviments (tocar un moviment)
- Recordatoris: notificació local a les 10:00 del dia límit si encara hi ha deute pendent
  (iOS i Android; es recalculen amb cada canvi, també els sincronitzats)
- Grups i despeses compartides (estil Splitwise, però només amb els teus deutes): grups desats,
  qui ha pagat, qui hi era i repartiment a parts iguals (els cèntims sobrants, per a qui paga).
  Els deutes de cada persona es calculen a partir de les despeses (`src/domain/groups.ts`), no es
  desen a part. També: repartiment per imports concrets, «Liquida» per persona dins del grup (un
  pagament lligat al grup, que també compta al saldo total) i compartir el resum del grup o d’una
  despesa per WhatsApp. «Simplifica» (liquidació creuada, `src/domain/settlement.ts`): quan dins d’un grup
  algú et deu i tu deus a algú altre, proposa que el deutor pagui directament al teu creditor amb menys
  pagaments; cada pagament directe A → B es desa com dos pagaments del grup (cobrat d’A i pagat a B) amb el
  mateix concepte, sense canvis a la base de dades
- Deutes recurrents (lloguer, subscripcions compartides): a «Nou moviment», l'opció «Es repeteix» (cada
  setmana, mes o any, amb data final opcional) desa una regla en lloc d'un moviment. Només es desa i se
  sincronitza la regla; els deutes de cada data es calculen fins avui (`src/domain/recurring.ts`), de manera
  que dos dispositius sense connexió mai no els dupliquen. El dia 31 cau l'últim dia dels mesos curts i el
  29 de febrer, el 28 als anys no de traspàs. Des de la fitxa de la persona es poden editar o aturar
  (els deutes fins avui es mantenen); un sol deute es pot esborrar sense tocar la resta, i esborrar la regla
  n'esborra tots els deutes. Recordatori a les 10:00 del dia de cadascun dels propers deutes

- Web publicat a https://jordi-gil-ovia.expo.app (EAS Hosting). Per tornar-lo a publicar: `npm run deploy:web`
  (cal `.env.local` amb les variables de Supabase, i haver fet `npx eas-cli@latest login`).
  Fa servir `web.output: "single"` (SPA): totes les rutes serveixen el mateix `index.html`, de manera que
  les rutes dinàmiques (`/persona/<id>`, `/grup/<id>`…) funcionen en entrar-hi directament o en recarregar.
  La plantilla és `public/index.html` (manifest, icones i mode standalone per a la pantalla d'inici).
  `dist/` es pot publicar a qualsevol hosting estàtic, sempre que reenviï les rutes desconegudes a
  `/index.html`

- Cloudflare Pages (projecte `ovia`, configurat a `wrangler.toml`): `npm run deploy:cloudflare` exporta i
  publica a producció (cal `.env.local`). Pages ja serveix `index.html` a qualsevol ruta perquè no hi ha
  cap `404.html`; `public/_headers` fixa la memòria cau (bundles immutables, `version.json` sense cache).
  Per provar-ho en local amb l'emulador de Pages: `npm run export:web && npx wrangler@4.170.0 pages dev`.
  Primera vegada:
  1. `npx wrangler@4.170.0 login`
  2. `npx wrangler@4.170.0 pages project create ovia --production-branch master`
  3. `npm run deploy:cloudflare`
  4. Domini propi: Workers & Pages → ovia → Custom domains
  5. Supabase → Authentication → URL Configuration: afegeix `https://<domini>` a Redirect URLs
     (el login web torna a `window.location.origin`)

Pendent:

1. Publicar les apps (EAS Build)
