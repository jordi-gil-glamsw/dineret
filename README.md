# Dineret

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
- **Per compilar i publicar**: EAS compila al núvol (vegeu [Publicar](#publicar)).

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
4. **Correu amb codi**. En producció, els correus d'Auth no surten del servidor de Supabase, que té un límit
   baix al pla gratuït. Els envia la funció `supabase/functions/send-email` des de la bústia compartida
   `no-reply@glamsw.com` d'Office 365, amb Microsoft Graph (vegeu [Correu d'Auth amb Microsoft Graph](#correu-dauth-amb-microsoft-graph)).
   Els textos, en català, castellà o anglès, són a la funció, i les plantilles de Supabase no s'hi fan servir.
   En un projecte sense la funció, a *Authentication → Email Templates → Magic Link* posa el codi al missatge,
   per exemple `<p>El teu codi de Dineret: {{ .Token }}</p>`. Sense `{{ .Token }}` arriba un enllaç en lloc d'un codi.
5. **Adreces de retorn**: a *Authentication → URL Configuration → Redirect URLs*, afegeix
   `dineret://**`, `exp://**` (per provar amb Expo Go) i l'adreça del web (p. ex. `http://localhost:8081`).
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
   i `APPLE_CLIENT_ID` (`com.glamsw.dineret.app`). Sense els secrets, el compte s'esborra igualment però no es revoca.

### Correu d'Auth amb Microsoft Graph

La funció `send-email` fa de *Send Email hook* de Supabase Auth. Supabase la crida cada vegada que ha d'enviar
un codi; ella en comprova la signatura i envia el correu amb Microsoft Graph. L'idioma surt de
`user_metadata.locale`, que l'app desa en enviar i verificar el codi; si no n'hi ha, s'envia en català.

1. **Bústia**: una bústia compartida a Microsoft 365 (`no-reply@glamsw.com`). No necessita llicència.
2. **Aplicació a Entra ID** (*App registrations*): l'Application (client) ID és
   `472c7c94-30e3-4675-83eb-8c43f22bd975`. A *Certificates & secrets → Client secrets* hi ha el secret
   (copia'n la columna *Value*, que només es mostra en crear-lo).
   **No** se li dona el permís `Mail.Send` a *API permissions*, perquè el permís deixaria enviar com qualsevol
   bústia de l'empresa.
3. **Permís limitat a la bústia** amb l'RBAC d'Exchange Online. No té interfície gràfica: es fa amb PowerShell,
   per exemple des d'[Azure Cloud Shell](https://shell.azure.com), que ja porta el mòdul `ExchangeOnlineManagement`
   (en un altre ordinador: `Install-Module ExchangeOnlineManagement -Scope CurrentUser`). Executa les ordres d'una en una:
   ```powershell
   Connect-ExchangeOnline -Device
   New-ServicePrincipal -AppId <CLIENT_ID> -ObjectId <OBJECT_ID> -DisplayName "Supabase mailer"
   New-ManagementScope -Name "Supabase mailbox" -RecipientRestrictionFilter "PrimarySmtpAddress -eq 'no-reply@glamsw.com'"
   New-ManagementRoleAssignment -App <CLIENT_ID> -Role "Application Mail.Send" -CustomResourceScope "Supabase mailbox"
   Test-ServicePrincipalAuthorization -Identity <CLIENT_ID> -Resource no-reply@glamsw.com   # ha de dir InScope: True
   ```
   `<OBJECT_ID>` és l'Object ID de l'*Enterprise application*, no el del registre de l'app: s'hi arriba des de
   l'enllaç *Managed application in local directory* de la pàgina *Overview* de l'app, o amb
   `az ad sp show --id <CLIENT_ID> --query id -o tsv`.
4. **Secrets** de la funció (*Edge Functions → Secrets*, o `npx supabase secrets set`): `MS_TENANT_ID`
   (Directory (tenant) ID), `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `MAIL_FROM` (`no-reply@glamsw.com`) i
   `SEND_EMAIL_HOOK_SECRET` (el del pas 6, `v1,whsec_…`).
5. **Desplegament**, amb la verificació de JWT desactivada (Supabase no envia JWT: la seguretat la dona la signatura):
   `npx supabase functions deploy send-email --no-verify-jwt`.
6. **Hook**: *Authentication → Auth Hooks → Add a new hook → Send Email hook*, de tipus *HTTPS*, amb la URL
   `https://<projecte>.supabase.co/functions/v1/send-email`. *Generate secret* dona el `SEND_EMAIL_HOOK_SECRET`.
   Desplega la funció abans d'activar el hook: amb el hook actiu, si la funció falla no s'envia cap codi.

A tenir en compte:

- **El client secret caduca** (24 mesos com a màxim). Abans de la data, crea'n un de nou a Entra ID i actualitza
  `MS_CLIENT_SECRET`; si no, el login per correu deixa de funcionar.
- Exchange Online limita cada bústia a uns 10.000 destinataris al dia i 30 missatges per minut.
- El límit de correus de Supabase es canvia a *Authentication → Rate Limits*.
- Si un codi no arriba, mira'n els logs a *Edge Functions → send-email → Logs*.
- El correu diu que el codi caduca en una hora, el valor per defecte de Supabase. Si es canvia a
  *Authentication → Sign In / Providers → Email → Email OTP Expiration*, canvia també el text de la funció.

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

## Publicar

Les apps es compilen i es publiquen amb EAS (projecte `@glam-software/dineret`) des dels comptes d'Apple
Developer i Google Play de l'empresa. Les builds i les actualitzacions agafen les variables de l'entorn
`production` d'EAS (Supabase, xifratge i Sentry: `npx eas-cli@latest env:list --environment production`);
el web les agafa de `.env.local`.

### Què cal fer per a cada canvi

| Canvi | Com es publica |
|---|---|
| Només codi JS/TS: pantalles, lògica, textos, estils, imatges que s'importen des del codi | [Actualització OTA](#actualitzacions-sense-canvi-de-versió-ota), sense passar per les botigues |
| Natiu: un paquet amb codi natiu, permisos, plugins, qualsevol canvi d'`app.json`, una versió nova d'Expo | [Versió nova](#versió-nova): puja `version` i torna a compilar i enviar a les botigues |
| Web | `npm run deploy:cloudflare` cada vegada que canviï el codi (vegeu [Web](#web)) |

`runtimeVersion` segueix `version` d'`app.json`: una actualització OTA només arriba a les builds amb la mateixa
`version`. Si en dubtes (un canvi natiu enviat per OTA pot tancar l'app en obrir-se), fes una versió nova.

### iOS (App Store)

```bash
npx eas-cli@latest build -p ios --profile production   # compila al núvol (número de build automàtic)
npx eas-cli@latest submit -p ios --latest              # puja la darrera build a App Store Connect
```

La build arriba a TestFlight en uns 10–30 minuts. Prova-la allà i, a App Store Connect, crea la versió,
tria-hi la build i envia-la a revisió.

La primera vegada: inicia sessió amb l'equip d'Apple de l'empresa (EAS crea l'App ID `com.glamsw.dineret.app`,
els certificats i el perfil) i `submit` crea l'app a App Store Connect. Abans d'enviar-la a revisió cal la fitxa
(captures d'iPhone 6,9" i d'iPad 13", perquè `supportsTablet` és `true`), la privacitat
(`https://glamsw.com/dineret/privacitat/`), el suport (`https://glamsw.com/dineret/suport/`), el qüestionari
*App Privacy* i un compte de prova per als revisors.

Fitxa de les botigues (App Store i Google Play): la descripció acaba amb la línia «Powered by Glam Software. Creada
a Glam Apps.», en text pla (guia del segell Powered by Glam, v1.7). No poseu el segell a les captures promocionals.

Xifratge (exportació): `app.json` declara `ITSAppUsesNonExemptEncryption: false`, així que App Store Connect no
pregunta pel xifratge a cada build. L'app xifra les dades amb AES-256-GCM d'`expo-crypto`, que a iOS fa servir
CryptoKit: és xifratge del sistema operatiu d'Apple, que no necessita documentació, i l'app només es distribueix
a Espanya. Cal revisar-ho (treure la clau i respondre a *TestFlight → Missing Compliance → Manage*) si l'app passa
a portar xifratge propi en lloc de CryptoKit o es distribueix a França, que demana una declaració de xifratge.

### Android (Google Play)

```bash
npx eas-cli@latest build -p android --profile production   # genera l'.aab (número de build automàtic)
npx eas-cli@latest submit -p android --latest              # el puja a Google Play
```

A Play Console, passa la versió del track on ha arribat (*Internal testing*) a *Production*.

La primera vegada: crea l'app a mà a Play Console i puja-hi el primer `.aab` a mà (descarrega'l des d'expo.dev)
a *Internal testing*: Google no accepta la primera pujada per API. Perquè `submit` funcioni després, crea un
compte de servei de Google Cloud amb accés a Play Console i desa'n la clau JSON a EAS amb
`npx eas-cli@latest credentials -p android` (*Google Service Account*). Cal la fitxa, *Data safety*, la
classificació de contingut, el públic objectiu, la política de privacitat i el compte de prova (*App access*).

Totes dues plataformes alhora: `-p all` a `build` i a `submit`.

### Versió nova

1. Puja `version` a `app.json` (p. ex. `1.2.0` → `1.3.0`) i fes-ne commit.
2. Compila i envia iOS i Android com als apartats anteriors.
3. Les actualitzacions OTA que publiquis a partir d'aquí arriben a la versió nova; les anteriors no.

### Actualitzacions sense canvi de versió (OTA)

Per a canvis només de JS/TS (vegeu la taula), sense passar per la revisió de les botigues:

```bash
npx eas-cli@latest update --channel production --environment production --message "Què canvia"
```

- `--environment production` fa servir les variables d'EAS; sense, s'agafarien les de `.env.local`.
- Arriba a les builds de producció amb la mateixa `version`: l'app la descarrega en obrir-se i l'aplica la
  vegada següent que s'obre.
- Per provar-la abans, publica-la al canal `preview` (`--channel preview --environment preview`) i obre-la
  amb una build de `preview`.
- Per veure-les: `npx eas-cli@latest update:list`. Per desfer-ne una: `npx eas-cli@latest update:rollback`.
- El web no es publica així: cal `npm run deploy:cloudflare`.

### Web

```bash
npm run deploy:cloudflare   # exporta el web amb .env.local i el publica a https://dineret.glamsw.com
```

Les pestanyes obertes detecten la versió nova (`version.json`) i es recarreguen soles. La configuració inicial
de Cloudflare Pages és a [Estat actual](#estat-actual). La landing (`glamsw.com/dineret/`) és un repositori a
part, amb el seu README.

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
supabase/functions/    Funcions per eliminar el compte (delete-account) i enviar els correus d'Auth (send-email)
```

La web de presentació és un repositori a part (`landing`, germà d'aquest dins de `project.dineret/repos`). Copia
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

- Web publicat a https://dineret.glamsw.com (Cloudflare Pages; vegeu el punt següent).
  Fa servir `web.output: "single"` (SPA): totes les rutes serveixen el mateix `index.html`, de manera que
  les rutes dinàmiques (`/persona/<id>`, `/grup/<id>`…) funcionen en entrar-hi directament o en recarregar.
  La plantilla és `public/index.html` (manifest, icones i mode standalone per a la pantalla d'inici).
  `dist/` es pot publicar a qualsevol hosting estàtic, sempre que reenviï les rutes desconegudes a
  `/index.html`

- Cloudflare Pages (projecte `dineret`, configurat a `wrangler.toml`): `npm run deploy:cloudflare` exporta i
  publica a producció (cal `.env.local`). Pages ja serveix `index.html` a qualsevol ruta perquè no hi ha
  cap `404.html`; `public/_headers` fixa la memòria cau (bundles immutables, `version.json` sense cache).
  Per provar-ho en local amb l'emulador de Pages: `npm run export:web && npx wrangler@4.170.0 pages dev`.
  Primera vegada:
  1. `npx wrangler@4.170.0 login`
  2. `npx wrangler@4.170.0 pages project create dineret --production-branch master`
  3. `npm run deploy:cloudflare`
  4. Domini propi: Workers & Pages → dineret → Custom domains (`dineret.glamsw.com`)
  5. Supabase → Authentication → URL Configuration: afegeix `https://<domini>` a Redirect URLs
     (el login web torna a `window.location.origin`)

Pendent:

1. Publicar les apps (EAS Build)
