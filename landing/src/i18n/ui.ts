import type { Locale } from './locales';

export type IconName = 'arrows' | 'coins' | 'users' | 'bell' | 'lock' | 'share' | 'cloud' | 'download' | 'phone' | 'shield' | 'eye-off' | 'trash';

type Feature = { icon: IconName; title: string; text: string };
type Faq = { q: string; a: string };

export type Ui = {
  meta: { title: string; description: string };
  nav: { features: string; privacy: string; support: string; openApp: string; language: string; skip: string };
  hero: {
    eyebrow: string;
    title: string;
    lead: string;
    ctaWeb: string;
    soon: string;
    appStore: string;
    playStore: string;
    platforms: string;
  };
  mock: {
    greeting: string;
    net: string;
    owedToMe: string;
    iOwe: string;
    people: string;
    returned: string;
    tabs: [string, string, string, string];
    names: [string, string, string, string];
    concepts: [string, string, string, string];
    paid: string;
    reminder: string;
    dueToday: string;
  };
  features: { title: string; lead: string; items: Feature[] };
  how: { title: string; steps: { title: string; text: string }[] };
  privacy: { eyebrow: string; title: string; lead: string; items: Feature[]; link: string };
  faq: { title: string; items: Faq[] };
  cta: { title: string; lead: string };
  footer: { tagline: string; rights: string };
  legal: {
    privacyTitle: string;
    privacyDescription: string;
    updated: string;
    supportTitle: string;
    supportDescription: string;
    supportLead: string;
    contactTitle: string;
    contactText: string;
    contactMissing: string;
    deleteTitle: string;
    deleteText: string;
    back: string;
  };
  notFound: { title: string; text: string; home: string };
};

const ca: Ui = {
  meta: {
    title: 'Ovia · Els deutes amb amics i família, clars',
    description:
      'Apunta què et deuen i què deus, registra els pagaments i reparteix despeses en grup. Sense anuncis, sense seguiment i sense compte obligatori.',
  },
  nav: {
    features: 'Funcions',
    privacy: 'Privacitat',
    support: 'Suport',
    openApp: 'Obre l’app',
    language: 'Idioma',
    skip: 'Vés al contingut',
  },
  hero: {
    eyebrow: 'Per a iOS, Android i web',
    title: 'Qui deu què, <em>sense embolics</em>.',
    lead: 'Ovia t’ajuda a portar els deutes amb amics i família: què et deuen, què deus i com es van liquidant. Sense fulls de càlcul ni converses incòmodes.',
    ctaWeb: 'Prova-la al web',
    soon: 'Aviat',
    appStore: 'App Store',
    playStore: 'Google Play',
    platforms: 'Sense anuncis · No cal compte',
  },
  mock: {
    greeting: 'Hola!',
    net: 'Saldo net',
    owedToMe: 'Et deuen',
    iOwe: 'Deus',
    people: 'Persones',
    returned: 'retornat',
    tabs: ['Inici', 'Persones', 'Grups', 'Ajustos'],
    names: ['Marta', 'Pau', 'Laia', 'Jordi'],
    concepts: ['Sopar de dissabte', 'Entrades del concert', 'Regal de l’Anna', 'Benzina del viatge'],
    paid: 'Pagament registrat',
    reminder: 'Recordatori',
    dueToday: 'avui és el dia límit',
  },
  features: {
    title: 'Tot el que cal, res que sobri',
    lead: 'Pensada per al dia a dia: obrir, apuntar i tancar en pocs segons.',
    items: [
      { icon: 'arrows', title: 'Deutes en els dos sentits', text: 'El que et deuen i el que deus, amb concepte i data límit opcional. El saldo de cada persona sempre quadra.' },
      { icon: 'coins', title: 'Pagaments parcials', text: 'Bizum, efectiu o transferència: registra cada pagament i mira com avança la devolució.' },
      { icon: 'users', title: 'Despeses en grup', text: 'Viatges, sopars o el pis compartit: qui ha pagat, qui hi era i a parts iguals o per imports.' },
      { icon: 'bell', title: 'Recordatoris', text: 'Un avís el dia límit si encara hi ha deute pendent. Res de perseguir ningú.' },
      { icon: 'share', title: 'Comparteix el resum', text: 'Envia l’estat d’un deute o d’un grup per WhatsApp. Els altres no necessiten l’app.' },
      { icon: 'shield', title: 'Dades xifrades', text: 'Activa el xifratge i els noms, imports i notes es xifren al teu dispositiu, amb una clau que només tens tu. Ni nosaltres els podem llegir.' },
      { icon: 'cloud', title: 'Sincronització opcional', text: 'Crea un compte si vols tenir les dades al mòbil i a l’ordinador. Si no, tot es queda al dispositiu.' },
      { icon: 'download', title: 'Exporta a CSV', text: 'Les teves dades, quan les vulguis, en un format que obre qualsevol full de càlcul.' },
    ],
  },
  how: {
    title: 'Com funciona',
    steps: [
      { title: 'Apunta', text: 'Qui, quant i per què. En tres tocs.' },
      { title: 'Liquida', text: 'Registra els pagaments, totals o parcials, a mesura que arriben.' },
      { title: 'Oblida-te’n', text: 'Ovia porta els comptes i t’avisa quan toca.' },
    ],
  },
  privacy: {
    eyebrow: 'Privacitat',
    title: 'Les teves dades són teves',
    lead: 'Els diners entre amics són una cosa privada. Ovia està feta perquè continuïn sent-ho.',
    items: [
      { icon: 'phone', title: 'Primer, al teu dispositiu', text: 'Sense compte, les dades no surten mai del mòbil o del navegador.' },
      { icon: 'eye-off', title: 'Sense anuncis ni seguiment', text: 'No hi ha publicitat, ni analítica d’ús, ni venda de dades.' },
      { icon: 'lock', title: 'Xifratge d’extrem a extrem', text: 'Si l’actives, el servidor només guarda dades il·legibles. La clau és teva.' },
      { icon: 'trash', title: 'Ho esborres quan vulguis', text: 'Exporta-ho o elimina-ho tot, compte inclòs, des dels ajustos.' },
    ],
    link: 'Llegeix la política de privacitat',
  },
  faq: {
    title: 'Preguntes freqüents',
    items: [
      { q: 'Cal crear un compte?', a: 'No. Pots fer servir Ovia sense compte i tot es desa al dispositiu. El compte només serveix per sincronitzar les dades entre dispositius.' },
      { q: 'Els meus amics han de tenir l’app?', a: 'No. Ovia és la teva llibreta personal. Quan vulguis, els pots enviar el resum d’un deute o d’un grup per WhatsApp o per missatge.' },
      { q: 'Funciona sense connexió?', a: 'Sí. Les dades són al dispositiu i pots apuntar moviments sense connexió. Si tens compte, es sincronitzen quan tornes a tenir connexió.' },
      { q: 'En quins dispositius funciona?', a: 'A l’iPhone, a Android i al navegador de qualsevol ordinador, amb un disseny adaptat a pantalles grans.' },
      { q: 'Ovia mou diners?', a: 'No. Ovia només porta els comptes. Els pagaments els fas com sempre (Bizum, transferència, efectiu…) i després els apuntes.' },
      { q: 'En quins idiomes està l’app?', a: 'En català, castellà i anglès.' },
    ],
  },
  cta: {
    title: 'Comença a posar ordre als comptes',
    lead: 'Obre Ovia al navegador i apunta el primer deute en menys d’un minut.',
  },
  footer: {
    tagline: 'Els deutes amb amics i família, clars.',
    rights: 'Tots els drets reservats.',
  },
  legal: {
    privacyTitle: 'Política de privacitat',
    privacyDescription: 'Com tracta Ovia les teves dades: què desa, on, amb qui es comparteix i com les pots esborrar.',
    updated: 'Última actualització',
    supportTitle: 'Suport',
    supportDescription: 'Ajuda amb Ovia: preguntes freqüents, com esborrar el compte i com contactar-nos.',
    supportLead: 'Tens un dubte o alguna cosa no funciona com esperaves? Aquí tens les respostes més habituals i com contactar-nos.',
    contactTitle: 'Contacte',
    contactText: 'Escriu-nos a',
    contactMissing: 'Aviat hi haurà una adreça de contacte.',
    deleteTitle: 'Esborrar el compte i les dades',
    deleteText: 'A l’app, ves a <strong>Ajustos → Elimina el compte</strong>. S’esborren el compte i totes les dades del núvol, i no es pot desfer. Si no tens compte, <strong>Ajustos → Esborra totes les dades</strong> elimina el que hi ha al dispositiu.',
    back: 'Torna a l’inici',
  },
  notFound: { title: 'Aquesta pàgina no existeix', text: 'Potser l’enllaç és antic o hi ha una errada a l’adreça.', home: 'Torna a l’inici' },
};

const es: Ui = {
  meta: {
    title: 'Ovia · Las deudas con amigos y familia, claras',
    description:
      'Apunta lo que te deben y lo que debes, registra los pagos y reparte gastos en grupo. Sin anuncios, sin rastreo y sin cuenta obligatoria.',
  },
  nav: {
    features: 'Funciones',
    privacy: 'Privacidad',
    support: 'Soporte',
    openApp: 'Abrir la app',
    language: 'Idioma',
    skip: 'Ir al contenido',
  },
  hero: {
    eyebrow: 'Para iOS, Android y web',
    title: 'Quién debe qué, <em>sin líos</em>.',
    lead: 'Ovia te ayuda a llevar las deudas con amigos y familia: lo que te deben, lo que debes y cómo se van saldando. Sin hojas de cálculo ni conversaciones incómodas.',
    ctaWeb: 'Pruébala en la web',
    soon: 'Pronto',
    appStore: 'App Store',
    playStore: 'Google Play',
    platforms: 'Sin anuncios · Sin cuenta obligatoria',
  },
  mock: {
    greeting: '¡Hola!',
    net: 'Saldo neto',
    owedToMe: 'Te deben',
    iOwe: 'Debes',
    people: 'Personas',
    returned: 'devuelto',
    tabs: ['Inicio', 'Personas', 'Grupos', 'Ajustes'],
    names: ['Marta', 'Pablo', 'Lucía', 'Jorge'],
    concepts: ['Cena del sábado', 'Entradas del concierto', 'Regalo de Ana', 'Gasolina del viaje'],
    paid: 'Pago registrado',
    reminder: 'Recordatorio',
    dueToday: 'hoy es el día límite',
  },
  features: {
    title: 'Todo lo necesario, nada de más',
    lead: 'Pensada para el día a día: abrir, apuntar y cerrar en pocos segundos.',
    items: [
      { icon: 'arrows', title: 'Deudas en los dos sentidos', text: 'Lo que te deben y lo que debes, con concepto y fecha límite opcional. El saldo de cada persona siempre cuadra.' },
      { icon: 'coins', title: 'Pagos parciales', text: 'Bizum, efectivo o transferencia: registra cada pago y mira cómo avanza la devolución.' },
      { icon: 'users', title: 'Gastos en grupo', text: 'Viajes, cenas o el piso compartido: quién ha pagado, quién estaba y a partes iguales o por importes.' },
      { icon: 'bell', title: 'Recordatorios', text: 'Un aviso el día límite si aún queda deuda pendiente. Nada de perseguir a nadie.' },
      { icon: 'share', title: 'Comparte el resumen', text: 'Envía el estado de una deuda o de un grupo por WhatsApp. Los demás no necesitan la app.' },
      { icon: 'shield', title: 'Datos cifrados', text: 'Activa el cifrado y los nombres, importes y notas se cifran en tu dispositivo, con una clave que solo tienes tú. Ni nosotros podemos leerlos.' },
      { icon: 'cloud', title: 'Sincronización opcional', text: 'Crea una cuenta si quieres tener los datos en el móvil y en el ordenador. Si no, todo se queda en el dispositivo.' },
      { icon: 'download', title: 'Exporta a CSV', text: 'Tus datos, cuando quieras, en un formato que abre cualquier hoja de cálculo.' },
    ],
  },
  how: {
    title: 'Cómo funciona',
    steps: [
      { title: 'Apunta', text: 'Quién, cuánto y por qué. En tres toques.' },
      { title: 'Salda', text: 'Registra los pagos, totales o parciales, a medida que llegan.' },
      { title: 'Olvídate', text: 'Ovia lleva las cuentas y te avisa cuando toca.' },
    ],
  },
  privacy: {
    eyebrow: 'Privacidad',
    title: 'Tus datos son tuyos',
    lead: 'El dinero entre amigos es algo privado. Ovia está hecha para que lo siga siendo.',
    items: [
      { icon: 'phone', title: 'Primero, en tu dispositivo', text: 'Sin cuenta, los datos nunca salen del móvil o del navegador.' },
      { icon: 'eye-off', title: 'Sin anuncios ni rastreo', text: 'No hay publicidad, ni analítica de uso, ni venta de datos.' },
      { icon: 'lock', title: 'Cifrado de extremo a extremo', text: 'Si lo activas, el servidor solo guarda datos ilegibles. La clave es tuya.' },
      { icon: 'trash', title: 'Lo borras cuando quieras', text: 'Expórtalo o elimínalo todo, cuenta incluida, desde los ajustes.' },
    ],
    link: 'Lee la política de privacidad',
  },
  faq: {
    title: 'Preguntas frecuentes',
    items: [
      { q: '¿Hace falta crear una cuenta?', a: 'No. Puedes usar Ovia sin cuenta y todo se guarda en el dispositivo. La cuenta solo sirve para sincronizar los datos entre dispositivos.' },
      { q: '¿Mis amigos tienen que tener la app?', a: 'No. Ovia es tu libreta personal. Cuando quieras, puedes enviarles el resumen de una deuda o de un grupo por WhatsApp o por mensaje.' },
      { q: '¿Funciona sin conexión?', a: 'Sí. Los datos están en el dispositivo y puedes apuntar movimientos sin conexión. Si tienes cuenta, se sincronizan cuando vuelves a tener conexión.' },
      { q: '¿En qué dispositivos funciona?', a: 'En iPhone, en Android y en el navegador de cualquier ordenador, con un diseño adaptado a pantallas grandes.' },
      { q: '¿Ovia mueve dinero?', a: 'No. Ovia solo lleva las cuentas. Los pagos los haces como siempre (Bizum, transferencia, efectivo…) y luego los apuntas.' },
      { q: '¿En qué idiomas está la app?', a: 'En catalán, castellano e inglés.' },
    ],
  },
  cta: {
    title: 'Empieza a poner orden en las cuentas',
    lead: 'Abre Ovia en el navegador y apunta la primera deuda en menos de un minuto.',
  },
  footer: {
    tagline: 'Las deudas con amigos y familia, claras.',
    rights: 'Todos los derechos reservados.',
  },
  legal: {
    privacyTitle: 'Política de privacidad',
    privacyDescription: 'Cómo trata Ovia tus datos: qué guarda, dónde, con quién se comparten y cómo puedes borrarlos.',
    updated: 'Última actualización',
    supportTitle: 'Soporte',
    supportDescription: 'Ayuda con Ovia: preguntas frecuentes, cómo borrar la cuenta y cómo contactarnos.',
    supportLead: '¿Tienes una duda o algo no funciona como esperabas? Aquí tienes las respuestas más habituales y cómo contactarnos.',
    contactTitle: 'Contacto',
    contactText: 'Escríbenos a',
    contactMissing: 'Pronto habrá una dirección de contacto.',
    deleteTitle: 'Borrar la cuenta y los datos',
    deleteText: 'En la app, ve a <strong>Ajustes → Eliminar la cuenta</strong>. Se borran la cuenta y todos los datos de la nube, y no se puede deshacer. Si no tienes cuenta, <strong>Ajustes → Borrar todos los datos</strong> elimina lo que hay en el dispositivo.',
    back: 'Volver al inicio',
  },
  notFound: { title: 'Esta página no existe', text: 'Quizá el enlace es antiguo o hay un error en la dirección.', home: 'Volver al inicio' },
};

const en: Ui = {
  meta: {
    title: 'Ovia · Money between friends and family, sorted',
    description:
      'Track what you’re owed and what you owe, log repayments and split group expenses. No ads, no tracking, no account required.',
  },
  nav: {
    features: 'Features',
    privacy: 'Privacy',
    support: 'Support',
    openApp: 'Open the app',
    language: 'Language',
    skip: 'Skip to content',
  },
  hero: {
    eyebrow: 'For iOS, Android and the web',
    title: 'Who owes what, <em>sorted</em>.',
    lead: 'Ovia keeps track of money between friends and family: what you’re owed, what you owe and how it’s being paid back. No spreadsheets, no awkward conversations.',
    ctaWeb: 'Try it on the web',
    soon: 'Coming soon',
    appStore: 'App Store',
    playStore: 'Google Play',
    platforms: 'No ads · No account needed',
  },
  mock: {
    greeting: 'Hi there!',
    net: 'Net balance',
    owedToMe: 'You’re owed',
    iOwe: 'You owe',
    people: 'People',
    returned: 'paid back',
    tabs: ['Home', 'People', 'Groups', 'Settings'],
    names: ['Martha', 'Paul', 'Lucy', 'George'],
    concepts: ['Saturday dinner', 'Concert tickets', 'Anna’s present', 'Road trip fuel'],
    paid: 'Repayment logged',
    reminder: 'Reminder',
    dueToday: 'due today',
  },
  features: {
    title: 'Everything you need, nothing you don’t',
    lead: 'Built for everyday use: open it, jot it down, done in seconds.',
    items: [
      { icon: 'arrows', title: 'Debts both ways', text: 'What you’re owed and what you owe, with a note and an optional due date. Every balance always adds up.' },
      { icon: 'coins', title: 'Partial repayments', text: 'Cash, bank transfer or any payment app: log each repayment and watch the balance go down.' },
      { icon: 'users', title: 'Group expenses', text: 'Trips, dinners or a shared flat: who paid, who was there, split equally or by exact amounts.' },
      { icon: 'bell', title: 'Reminders', text: 'A heads-up on the due date if something is still outstanding. No chasing anyone.' },
      { icon: 'share', title: 'Share a summary', text: 'Send where a debt or a group stands over WhatsApp. Nobody else needs the app.' },
      { icon: 'shield', title: 'Encrypted data', text: 'Turn on encryption and names, amounts and notes are encrypted on your device, with a key only you hold. Not even we can read them.' },
      { icon: 'cloud', title: 'Optional sync', text: 'Create an account to have your data on your phone and your computer. Otherwise, it all stays on your device.' },
      { icon: 'download', title: 'Export to CSV', text: 'Your data, whenever you want it, in a format any spreadsheet can open.' },
    ],
  },
  how: {
    title: 'How it works',
    steps: [
      { title: 'Jot it down', text: 'Who, how much and what for. Three taps.' },
      { title: 'Settle up', text: 'Log repayments, in full or in part, as they come in.' },
      { title: 'Forget about it', text: 'Ovia keeps the tally and reminds you when it’s due.' },
    ],
  },
  privacy: {
    eyebrow: 'Privacy',
    title: 'Your data is yours',
    lead: 'Money between friends is private. Ovia is built to keep it that way.',
    items: [
      { icon: 'phone', title: 'On your device first', text: 'Without an account, your data never leaves your phone or browser.' },
      { icon: 'eye-off', title: 'No ads, no tracking', text: 'No advertising, no usage analytics, no selling data.' },
      { icon: 'lock', title: 'End-to-end encryption', text: 'Turn it on and the server only stores unreadable data. The key is yours.' },
      { icon: 'trash', title: 'Delete it any time', text: 'Export or erase everything, account included, from Settings.' },
    ],
    link: 'Read the privacy policy',
  },
  faq: {
    title: 'Frequently asked questions',
    items: [
      { q: 'Do I need an account?', a: 'No. You can use Ovia without an account and everything is stored on your device. An account is only for syncing your data across devices.' },
      { q: 'Do my friends need the app?', a: 'No. Ovia is your personal ledger. Whenever you like, you can send them a summary of a debt or a group over WhatsApp or text.' },
      { q: 'Does it work offline?', a: 'Yes. Your data lives on your device and you can log things offline. With an account, it syncs once you’re back online.' },
      { q: 'Which devices does it run on?', a: 'iPhone, Android and any computer’s web browser, with a layout designed for large screens.' },
      { q: 'Does Ovia move money?', a: 'No. Ovia only keeps track. You pay the way you always do (bank transfer, cash, payment apps…) and then log it.' },
      { q: 'What languages is the app in?', a: 'Catalan, Spanish and English.' },
    ],
  },
  cta: {
    title: 'Start getting your balances in order',
    lead: 'Open Ovia in your browser and log your first debt in under a minute.',
  },
  footer: {
    tagline: 'Money between friends and family, sorted.',
    rights: 'All rights reserved.',
  },
  legal: {
    privacyTitle: 'Privacy policy',
    privacyDescription: 'How Ovia handles your data: what it stores, where, who it’s shared with and how you can delete it.',
    updated: 'Last updated',
    supportTitle: 'Support',
    supportDescription: 'Help with Ovia: frequently asked questions, how to delete your account and how to reach us.',
    supportLead: 'Got a question, or something isn’t working as expected? Here are the most common answers and how to reach us.',
    contactTitle: 'Contact',
    contactText: 'Write to us at',
    contactMissing: 'A contact address is coming soon.',
    deleteTitle: 'Deleting your account and data',
    deleteText: 'In the app, go to <strong>Settings → Delete account</strong>. This erases your account and all your data in the cloud, and can’t be undone. Without an account, <strong>Settings → Erase all data</strong> removes what’s on your device.',
    back: 'Back to home',
  },
  notFound: { title: 'This page doesn’t exist', text: 'The link may be outdated, or there may be a typo in the address.', home: 'Back to home' },
};

export const ui: Record<Locale, Ui> = { ca, es, en };
