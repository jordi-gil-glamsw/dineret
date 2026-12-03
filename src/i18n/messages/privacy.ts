import { defineMessages } from '../core.ts';

/** Privacy policy (src/app/privacitat.tsx). Keep the three languages saying the same thing. */
export const t = defineMessages({
  ca: {
    metaTitle: 'Política de privacitat · Pagaret',
    metaDescription: 'Com tracta Pagaret les teves dades: què desa, on, amb qui es comparteix i com les pots esborrar.',
    back: 'Torna',
    title: 'Política de privacitat',
    updated: 'Última actualització: {date}',
    intro: 'Pagaret és una app per apuntar els deutes amb amics i família. Aquesta pàgina explica, sense lletra petita, quines dades fa servir, on es guarden i què en pots fer.',

    essentialsTitle: 'L’essencial',
    essentials1: 'Les teves dades són teves: no les venem, no les fem servir per a publicitat i no les compartim amb ningú més que els serveis necessaris per fer funcionar l’app.',
    essentials2: 'No hi ha anàlisi d’ús, publicitat ni seguiment.',
    essentials3: 'El compte és opcional. Sense compte, les dades no surten del teu dispositiu.',
    essentials4: 'Ho pots esborrar tot, també el compte, des d’Ajustos.',

    dataTitle: 'Quines dades tractem',
    dataIntro: 'Només les que tu escrius a l’app:',
    data1: 'Els noms de les persones amb qui tens deutes o comparteixes despeses i, si l’afegeixes, el seu telèfon.',
    data2: 'Els moviments: imports, concepte, data, data límit, nota i forma de pagament.',
    data3: 'Els grups i les despeses compartides.',
    dataNoAccess: 'Pagaret no accedeix a la ubicació ni a les teves fotos (les fotos de tiquets no estan actives en aquesta versió). Tampoc llegeix la teva agenda de contactes: només si toques «Des de l’agenda» i hi tries una persona, l’app llegeix el nom i el telèfon d’aquella persona i els desa com si els haguessis escrit tu (xifrats, si tens el xifratge activat). A Android, el sistema demana permís per llegir els contactes, però Pagaret només llegeix la persona que triïs i no desa res més de l’agenda.',
    dataAccountIntro: 'Si crees un compte, a més:',
    dataAccount: 'El teu correu electrònic i, si inicies sessió amb Apple o Google, el nom que et comparteixin. Amb Apple pots amagar el correu: aleshores rebem una adreça de reenviament d’Apple en lloc de la teva.',
    dataThirdParties: 'Les persones que apuntes poden ser tercers: fes servir Pagaret només per a ús personal i apunta només el que necessitis, com ara un nom o un sobrenom.',

    storageTitle: 'On es guarden',
    storageDeviceLead: 'Al teu dispositiu.',
    storageDevice: 'Les dades es desen a la memòria de l’app (a la base de dades local del mòbil o a l’emmagatzematge del navegador al web). Si no tens compte, no en surten mai.',
    storageCloudLead: 'Al núvol, només si inicies sessió.',
    storageCloud: 'Fem una còpia al nostre proveïdor de base de dades i autenticació, Supabase, per sincronitzar les dades entre els teus dispositius. Cada usuari només pot llegir i modificar les seves pròpies dades (seguretat a nivell de fila) i la comunicació va xifrada.',
    storageEncryption: ' Si actives el xifratge (Ajustos → Xifratge), els noms, telèfons, imports, conceptes i notes es xifren al teu dispositiu abans d’enviar-los, amb una clau que només tu tens: ni nosaltres ni Supabase els podem llegir. Les fotos dels tiquets no es xifren.',

    sharingTitle: 'Amb qui es comparteixen',
    sharingIntro: 'Només amb els serveis que fan falta per fer funcionar l’app, que tracten les dades en nom nostre:',
    sharing1: 'Supabase: base de dades i autenticació del compte.',
    sharing2: 'Apple o Google: només si tries iniciar sessió amb un d’ells.',
    sharing3: 'Expo (EAS): compilació de l’app i distribució de les seves actualitzacions.',
    sharing4: 'Sentry: informes d’errors quan l’app falla. Inclouen l’error, la pantalla on ha passat, el model del dispositiu, el sistema i la versió de l’app; mai les teves dades (noms, telèfons, imports, conceptes o notes) ni la teva adreça IP.',
    sharing5: 'Cloudflare: allotjament del web.',
    sharingNoOne: 'No hi ha cap altre destinatari. Quan comparteixes el resum d’un deute o d’un grup (per exemple per WhatsApp), ho fas tu mateix amb el full de compartir del sistema: Pagaret no envia res per compte seu.',

    permissionsTitle: 'Permisos del dispositiu',
    permissions1: 'Notificacions: els recordatoris del dia límit són locals; es programen al teu dispositiu i no passen per cap servidor.',

    rightsTitle: 'Els teus drets',
    rights1: 'Accedir-hi i portar-te-les: pots exportar els moviments a CSV des d’Ajustos.',
    rights2: 'Corregir-les: pots editar o esborrar qualsevol persona, moviment o despesa.',
    rights3: 'Esborrar-les: «Esborra totes les dades» elimina les dades del dispositiu (i del compte, si has iniciat sessió). «Elimina el compte» esborra el compte i totes les dades del núvol, i no es pot desfer.',
    rights4: 'Tancar la sessió esborra les dades d’aquest dispositiu, però es queden al compte fins que l’eliminis.',
    rightsComplaint: 'Si creus que no tractem bé les teves dades, també pots reclamar davant l’autoritat de protecció de dades del teu país (a Espanya, l’Agència Espanyola de Protecció de Dades, aepd.es).',

    retentionTitle: 'Quant de temps les guardem',
    retention: 'Mentre tinguis les dades a l’app o el compte actiu. Quan elimines el compte, s’esborren les dades del núvol.',

    minorsTitle: 'Menors',
    minors: 'Pagaret no està pensat per a menors de 14 anys i no en recull dades de manera intencionada.',

    changesTitle: 'Canvis en aquesta política',
    changes: 'Si canviem la manera de tractar les dades, actualitzarem aquesta pàgina i la data de dalt. Si el canvi és important, t’ho avisarem a l’app.',

    contactTitle: 'Contacte',
    contactController: '{name} és el responsable del tractament. ',
    contactWrite: 'Per exercir els teus drets o per qualsevol dubte, escriu a',
  },
  es: {
    metaTitle: 'Política de privacidad · Pagaret',
    metaDescription: 'Cómo trata Pagaret tus datos: qué guarda, dónde, con quién se comparten y cómo puedes borrarlos.',
    back: 'Volver',
    title: 'Política de privacidad',
    updated: 'Última actualización: {date}',
    intro: 'Pagaret es una app para apuntar las deudas con amigos y familia. Esta página explica, sin letra pequeña, qué datos usa, dónde se guardan y qué puedes hacer con ellos.',

    essentialsTitle: 'Lo esencial',
    essentials1: 'Tus datos son tuyos: no los vendemos, no los usamos para publicidad y no los compartimos con nadie más que los servicios necesarios para que la app funcione.',
    essentials2: 'No hay analítica de uso, publicidad ni seguimiento.',
    essentials3: 'La cuenta es opcional. Sin cuenta, los datos no salen de tu dispositivo.',
    essentials4: 'Puedes borrarlo todo, también la cuenta, desde Ajustes.',

    dataTitle: 'Qué datos tratamos',
    dataIntro: 'Solo los que tú escribes en la app:',
    data1: 'Los nombres de las personas con quienes tienes deudas o compartes gastos y, si lo añades, su teléfono.',
    data2: 'Los movimientos: importes, concepto, fecha, fecha límite, nota y forma de pago.',
    data3: 'Los grupos y los gastos compartidos.',
    dataNoAccess: 'Pagaret no accede a tu ubicación ni a tus fotos (las fotos de tiques no están activas en esta versión). Tampoco lee tu agenda de contactos: solo si tocas «Desde la agenda» y eliges a una persona, la app lee el nombre y el teléfono de esa persona y los guarda como si los hubieras escrito tú (cifrados, si tienes el cifrado activado). En Android, el sistema pide permiso para leer los contactos, pero Pagaret solo lee la persona que elijas y no guarda nada más de la agenda.',
    dataAccountIntro: 'Si creas una cuenta, además:',
    dataAccount: 'Tu correo electrónico y, si inicias sesión con Apple o Google, el nombre que te compartan. Con Apple puedes ocultar tu correo: en ese caso recibimos una dirección de reenvío de Apple en lugar de la tuya.',
    dataThirdParties: 'Las personas que apuntas pueden ser terceros: usa Pagaret solo para uso personal y apunta solo lo que necesites, como un nombre o un apodo.',

    storageTitle: 'Dónde se guardan',
    storageDeviceLead: 'En tu dispositivo.',
    storageDevice: 'Los datos se guardan en la memoria de la app (en la base de datos local del móvil o en el almacenamiento del navegador en la web). Si no tienes cuenta, nunca salen de ahí.',
    storageCloudLead: 'En la nube, solo si inicias sesión.',
    storageCloud: 'Hacemos una copia en nuestro proveedor de base de datos y autenticación, Supabase, para sincronizar los datos entre tus dispositivos. Cada usuario solo puede leer y modificar sus propios datos (seguridad a nivel de fila) y la comunicación va cifrada.',
    storageEncryption: ' Si activas el cifrado (Ajustes → Cifrado), los nombres, teléfonos, importes, conceptos y notas se cifran en tu dispositivo antes de enviarlos, con una clave que solo tienes tú: ni nosotros ni Supabase podemos leerlos. Las fotos de los tiques no se cifran.',

    sharingTitle: 'Con quién se comparten',
    sharingIntro: 'Solo con los servicios necesarios para que la app funcione, que tratan los datos en nuestro nombre:',
    sharing1: 'Supabase: base de datos y autenticación de la cuenta.',
    sharing2: 'Apple o Google: solo si eliges iniciar sesión con uno de ellos.',
    sharing3: 'Expo (EAS): compilación de la app y distribución de sus actualizaciones.',
    sharing4: 'Sentry: informes de errores cuando la app falla. Incluyen el error, la pantalla donde ha ocurrido, el modelo del dispositivo, el sistema y la versión de la app; nunca tus datos (nombres, teléfonos, importes, conceptos o notas) ni tu dirección IP.',
    sharing5: 'Cloudflare: alojamiento de la web.',
    sharingNoOne: 'No hay ningún otro destinatario. Cuando compartes el resumen de una deuda o de un grupo (por ejemplo por WhatsApp), lo haces tú mismo con la hoja de compartir del sistema: Pagaret no envía nada por su cuenta.',

    permissionsTitle: 'Permisos del dispositivo',
    permissions1: 'Notificaciones: los recordatorios de la fecha límite son locales; se programan en tu dispositivo y no pasan por ningún servidor.',

    rightsTitle: 'Tus derechos',
    rights1: 'Acceder a ellos y llevártelos: puedes exportar los movimientos a CSV desde Ajustes.',
    rights2: 'Corregirlos: puedes editar o borrar cualquier persona, movimiento o gasto.',
    rights3: 'Borrarlos: «Borrar todos los datos» elimina los datos del dispositivo (y de la cuenta, si has iniciado sesión). «Eliminar la cuenta» borra la cuenta y todos los datos de la nube, y no se puede deshacer.',
    rights4: 'Cerrar la sesión borra los datos de este dispositivo, pero se quedan en la cuenta hasta que la elimines.',
    rightsComplaint: 'Si crees que no tratamos bien tus datos, también puedes reclamar ante la autoridad de protección de datos de tu país (en España, la Agencia Española de Protección de Datos, aepd.es).',

    retentionTitle: 'Cuánto tiempo los guardamos',
    retention: 'Mientras tengas los datos en la app o la cuenta activa. Cuando eliminas la cuenta, se borran los datos de la nube.',

    minorsTitle: 'Menores',
    minors: 'Pagaret no está pensado para menores de 14 años y no recoge sus datos de forma intencionada.',

    changesTitle: 'Cambios en esta política',
    changes: 'Si cambiamos la forma de tratar los datos, actualizaremos esta página y la fecha de arriba. Si el cambio es importante, te avisaremos en la app.',

    contactTitle: 'Contacto',
    contactController: '{name} es el responsable del tratamiento. ',
    contactWrite: 'Para ejercer tus derechos o para cualquier duda, escribe a',
  },
  en: {
    metaTitle: 'Privacy policy · Pagaret',
    metaDescription: 'How Pagaret handles your data: what it stores, where, who it’s shared with and how you can delete it.',
    back: 'Back',
    title: 'Privacy policy',
    updated: 'Last updated: {date}',
    intro: 'Pagaret is an app for keeping track of debts with friends and family. This page explains, with no small print, what data it uses, where it’s stored and what you can do with it.',

    essentialsTitle: 'The essentials',
    essentials1: 'Your data is yours: we don’t sell it, we don’t use it for advertising and we don’t share it with anyone other than the services needed to run the app.',
    essentials2: 'There’s no usage analytics, advertising or tracking.',
    essentials3: 'An account is optional. Without one, your data never leaves your device.',
    essentials4: 'You can delete everything, including your account, from Settings.',

    dataTitle: 'What data we process',
    dataIntro: 'Only what you enter in the app:',
    data1: 'The names of the people you have debts or share expenses with and, if you add it, their phone number.',
    data2: 'Entries: amounts, description, date, due date, note and payment method.',
    data3: 'Groups and shared expenses.',
    dataNoAccess: 'Pagaret doesn’t access your location or your photos (receipt photos are not active in this version). It doesn’t read your contacts either: only when you tap “From contacts” and choose a person, the app reads that person’s name and phone number and saves them as if you had typed them (encrypted, if you have encryption on). On Android the system asks for permission to read your contacts, but Pagaret only reads the person you choose and saves nothing else from them.',
    dataAccountIntro: 'If you create an account, also:',
    dataAccount: 'Your email address and, if you sign in with Apple or Google, the name they share with us. With Apple you can hide your email: we then receive an Apple relay address instead of yours.',
    dataThirdParties: 'The people you add may be third parties: use Pagaret for personal purposes only and add only what you need, such as a name or a nickname.',

    storageTitle: 'Where it’s stored',
    storageDeviceLead: 'On your device.',
    storageDevice: 'Your data is saved in the app’s storage (the phone’s local database, or the browser’s storage on the web). Without an account, it never leaves it.',
    storageCloudLead: 'In the cloud, only if you sign in.',
    storageCloud: 'We keep a copy with our database and authentication provider, Supabase, to sync your data between your devices. Each user can only read and change their own data (row-level security) and all communication is encrypted.',
    storageEncryption: ' If you turn on encryption (Settings → Encryption), names, phone numbers, amounts, descriptions and notes are encrypted on your device before they’re sent, with a key only you have: neither we nor Supabase can read them. Receipt photos are not encrypted.',

    sharingTitle: 'Who it’s shared with',
    sharingIntro: 'Only the services needed to run the app, which process the data on our behalf:',
    sharing1: 'Supabase: database and account authentication.',
    sharing2: 'Apple or Google: only if you choose to sign in with one of them.',
    sharing3: 'Expo (EAS): building the app and delivering its updates.',
    sharing4: 'Sentry: error reports when the app crashes. They include the error, the screen where it happened, the device model, the OS and the app version; never your data (names, phone numbers, amounts, descriptions or notes) or your IP address.',
    sharing5: 'Cloudflare: web hosting.',
    sharingNoOne: 'There are no other recipients. When you share a summary of a debt or a group (for example on WhatsApp), you do it yourself with the system share sheet: Pagaret doesn’t send anything on its own.',

    permissionsTitle: 'Device permissions',
    permissions1: 'Notifications: due-date reminders are local; they’re scheduled on your device and never go through a server.',

    rightsTitle: 'Your rights',
    rights1: 'Access and portability: you can export your entries to CSV from Settings.',
    rights2: 'Correction: you can edit or delete any person, entry or expense.',
    rights3: 'Deletion: “Erase all data” removes the data from the device (and from your account, if you’re signed in). “Delete account” deletes the account and all cloud data, and can’t be undone.',
    rights4: 'Signing out deletes the data on this device, but it stays in your account until you delete it.',
    rightsComplaint: 'If you think we’re not handling your data properly, you can also complain to the data protection authority in your country (in Spain, the Spanish Data Protection Agency, aepd.es).',

    retentionTitle: 'How long we keep it',
    retention: 'For as long as you keep the data in the app or your account is active. When you delete your account, the cloud data is deleted.',

    minorsTitle: 'Children',
    minors: 'Pagaret is not intended for children under 14 and does not knowingly collect their data.',

    changesTitle: 'Changes to this policy',
    changes: 'If we change how we handle data, we’ll update this page and the date above. If the change is significant, we’ll let you know in the app.',

    contactTitle: 'Contact',
    contactController: '{name} is the data controller. ',
    contactWrite: 'To exercise your rights or for any questions, write to',
  },
});
