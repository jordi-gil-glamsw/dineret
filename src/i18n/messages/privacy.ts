import { defineMessages } from '../core.ts';

/** Privacy policy (src/app/privacitat.tsx). Keep the three languages saying the same thing. */
export const t = defineMessages({
  ca: {
    metaTitle: 'Política de privacitat · Ovia',
    metaDescription: 'Com tracta Ovia les teves dades: què desa, on, amb qui es comparteix i com les pots esborrar.',
    back: 'Torna',
    title: 'Política de privacitat',
    updated: 'Última actualització: {date}',
    intro: 'Ovia és una app per apuntar els deutes amb amics i família. Aquesta pàgina explica, sense lletra petita, quines dades fa servir, on es guarden i què en pots fer.',

    essentialsTitle: 'L’essencial',
    essentials1: 'Les teves dades són teves: no les venem, no les fem servir per a publicitat i no les compartim amb ningú més que els serveis necessaris per fer funcionar l’app.',
    essentials2: 'No hi ha anàlisi d’ús, publicitat ni seguiment.',
    essentials3: 'El compte és opcional. Sense compte, les dades no surten del teu dispositiu.',
    essentials4: 'Ho pots esborrar tot, també el compte, des d’Ajustos.',

    dataTitle: 'Quines dades tractem',
    dataIntro: 'Només les que tu escrius a l’app:',
    data1: 'Els noms de les persones amb qui tens deutes o comparteixes despeses.',
    data2: 'Els moviments: imports, concepte, data, data límit, nota i forma de pagament.',
    data3: 'Els grups i les despeses compartides.',
    dataNoAccess: 'Ovia no accedeix a la teva llibreta de contactes, a la ubicació, ni a les teves fotos (les fotos de tiquets no estan actives en aquesta versió).',
    dataAccountIntro: 'Si crees un compte, a més:',
    dataAccount: 'El teu correu electrònic i, si inicies sessió amb Google, el nom que et comparteixi.',
    dataThirdParties: 'Les persones que apuntes poden ser tercers: fes servir Ovia només per a ús personal i apunta només el que necessitis, com ara un nom o un sobrenom.',

    storageTitle: 'On es guarden',
    storageDeviceLead: 'Al teu dispositiu.',
    storageDevice: 'Les dades es desen a la memòria de l’app (a la base de dades local del mòbil o a l’emmagatzematge del navegador al web). Si no tens compte, no en surten mai.',
    storageCloudLead: 'Al núvol, només si inicies sessió.',
    storageCloud: 'Fem una còpia al nostre proveïdor de base de dades i autenticació, Supabase, per sincronitzar les dades entre els teus dispositius. Cada usuari només pot llegir i modificar les seves pròpies dades (seguretat a nivell de fila) i la comunicació va xifrada.',
    storageEncryption: ' Si actives el xifratge (Ajustos → Xifratge), els noms, imports, conceptes i notes es xifren al teu dispositiu abans d’enviar-los, amb una clau que només tu tens: ni nosaltres ni Supabase els podem llegir. Les fotos dels tiquets no es xifren.',

    sharingTitle: 'Amb qui es comparteixen',
    sharingIntro: 'Només amb els serveis que fan falta per fer funcionar l’app, que tracten les dades en nom nostre:',
    sharing1: 'Supabase: base de dades i autenticació del compte.',
    sharing2: 'Google: només si tries iniciar sessió amb Google.',
    sharing3: 'Expo (EAS): allotjament del web i distribució de l’app.',
    sharingNoOne: 'No hi ha cap altre destinatari. Quan comparteixes el resum d’un deute o d’un grup (per exemple per WhatsApp), ho fas tu mateix amb el full de compartir del sistema: Ovia no envia res per compte seu.',

    permissionsTitle: 'Permisos del dispositiu',
    permissions1: 'Notificacions: els recordatoris del dia límit són locals; es programen al teu dispositiu i no passen per cap servidor.',
    permissions2: 'Face ID o empremta: només serveixen per bloquejar l’app. Els gestiona el sistema; Ovia no pot veure ni desar cap dada biomètrica.',

    rightsTitle: 'Els teus drets',
    rights1: 'Accedir-hi i portar-te-les: pots exportar els moviments a CSV des d’Ajustos.',
    rights2: 'Corregir-les: pots editar o esborrar qualsevol persona, moviment o despesa.',
    rights3: 'Esborrar-les: «Esborra totes les dades» elimina les dades del dispositiu (i del compte, si has iniciat sessió). «Elimina el compte» esborra el compte i totes les dades del núvol, i no es pot desfer.',
    rights4: 'Tancar la sessió esborra les dades d’aquest dispositiu, però es queden al compte fins que l’eliminis.',
    rightsComplaint: 'Si creus que no tractem bé les teves dades, també pots reclamar davant l’autoritat de protecció de dades del teu país (a Espanya, l’Agència Espanyola de Protecció de Dades, aepd.es).',

    retentionTitle: 'Quant de temps les guardem',
    retention: 'Mentre tinguis les dades a l’app o el compte actiu. Quan elimines el compte, s’esborren les dades del núvol.',

    minorsTitle: 'Menors',
    minors: 'Ovia no està pensada per a menors de 14 anys i no en recull dades de manera intencionada.',

    changesTitle: 'Canvis en aquesta política',
    changes: 'Si canviem la manera de tractar les dades, actualitzarem aquesta pàgina i la data de dalt. Si el canvi és important, t’ho avisarem a l’app.',

    contactTitle: 'Contacte',
    contactController: '{name} és el responsable del tractament. ',
    contactWrite: 'Per exercir els teus drets o per qualsevol dubte, escriu a',
  },
  es: {
    metaTitle: 'Política de privacidad · Ovia',
    metaDescription: 'Cómo trata Ovia tus datos: qué guarda, dónde, con quién se comparten y cómo puedes borrarlos.',
    back: 'Volver',
    title: 'Política de privacidad',
    updated: 'Última actualización: {date}',
    intro: 'Ovia es una app para apuntar las deudas con amigos y familia. Esta página explica, sin letra pequeña, qué datos usa, dónde se guardan y qué puedes hacer con ellos.',

    essentialsTitle: 'Lo esencial',
    essentials1: 'Tus datos son tuyos: no los vendemos, no los usamos para publicidad y no los compartimos con nadie más que los servicios necesarios para que la app funcione.',
    essentials2: 'No hay analítica de uso, publicidad ni seguimiento.',
    essentials3: 'La cuenta es opcional. Sin cuenta, los datos no salen de tu dispositivo.',
    essentials4: 'Puedes borrarlo todo, también la cuenta, desde Ajustes.',

    dataTitle: 'Qué datos tratamos',
    dataIntro: 'Solo los que tú escribes en la app:',
    data1: 'Los nombres de las personas con quienes tienes deudas o compartes gastos.',
    data2: 'Los movimientos: importes, concepto, fecha, fecha límite, nota y forma de pago.',
    data3: 'Los grupos y los gastos compartidos.',
    dataNoAccess: 'Ovia no accede a tu agenda de contactos, a tu ubicación ni a tus fotos (las fotos de tiques no están activas en esta versión).',
    dataAccountIntro: 'Si creas una cuenta, además:',
    dataAccount: 'Tu correo electrónico y, si inicias sesión con Google, el nombre que te comparta.',
    dataThirdParties: 'Las personas que apuntas pueden ser terceros: usa Ovia solo para uso personal y apunta solo lo que necesites, como un nombre o un apodo.',

    storageTitle: 'Dónde se guardan',
    storageDeviceLead: 'En tu dispositivo.',
    storageDevice: 'Los datos se guardan en la memoria de la app (en la base de datos local del móvil o en el almacenamiento del navegador en la web). Si no tienes cuenta, nunca salen de ahí.',
    storageCloudLead: 'En la nube, solo si inicias sesión.',
    storageCloud: 'Hacemos una copia en nuestro proveedor de base de datos y autenticación, Supabase, para sincronizar los datos entre tus dispositivos. Cada usuario solo puede leer y modificar sus propios datos (seguridad a nivel de fila) y la comunicación va cifrada.',
    storageEncryption: ' Si activas el cifrado (Ajustes → Cifrado), los nombres, importes, conceptos y notas se cifran en tu dispositivo antes de enviarlos, con una clave que solo tienes tú: ni nosotros ni Supabase podemos leerlos. Las fotos de los tiques no se cifran.',

    sharingTitle: 'Con quién se comparten',
    sharingIntro: 'Solo con los servicios necesarios para que la app funcione, que tratan los datos en nuestro nombre:',
    sharing1: 'Supabase: base de datos y autenticación de la cuenta.',
    sharing2: 'Google: solo si eliges iniciar sesión con Google.',
    sharing3: 'Expo (EAS): alojamiento de la web y distribución de la app.',
    sharingNoOne: 'No hay ningún otro destinatario. Cuando compartes el resumen de una deuda o de un grupo (por ejemplo por WhatsApp), lo haces tú mismo con la hoja de compartir del sistema: Ovia no envía nada por su cuenta.',

    permissionsTitle: 'Permisos del dispositivo',
    permissions1: 'Notificaciones: los recordatorios de la fecha límite son locales; se programan en tu dispositivo y no pasan por ningún servidor.',
    permissions2: 'Face ID o huella: solo sirven para bloquear la app. Los gestiona el sistema; Ovia no puede ver ni guardar ningún dato biométrico.',

    rightsTitle: 'Tus derechos',
    rights1: 'Acceder a ellos y llevártelos: puedes exportar los movimientos a CSV desde Ajustes.',
    rights2: 'Corregirlos: puedes editar o borrar cualquier persona, movimiento o gasto.',
    rights3: 'Borrarlos: «Borrar todos los datos» elimina los datos del dispositivo (y de la cuenta, si has iniciado sesión). «Eliminar la cuenta» borra la cuenta y todos los datos de la nube, y no se puede deshacer.',
    rights4: 'Cerrar la sesión borra los datos de este dispositivo, pero se quedan en la cuenta hasta que la elimines.',
    rightsComplaint: 'Si crees que no tratamos bien tus datos, también puedes reclamar ante la autoridad de protección de datos de tu país (en España, la Agencia Española de Protección de Datos, aepd.es).',

    retentionTitle: 'Cuánto tiempo los guardamos',
    retention: 'Mientras tengas los datos en la app o la cuenta activa. Cuando eliminas la cuenta, se borran los datos de la nube.',

    minorsTitle: 'Menores',
    minors: 'Ovia no está pensada para menores de 14 años y no recoge sus datos de forma intencionada.',

    changesTitle: 'Cambios en esta política',
    changes: 'Si cambiamos la forma de tratar los datos, actualizaremos esta página y la fecha de arriba. Si el cambio es importante, te avisaremos en la app.',

    contactTitle: 'Contacto',
    contactController: '{name} es el responsable del tratamiento. ',
    contactWrite: 'Para ejercer tus derechos o para cualquier duda, escribe a',
  },
  en: {
    metaTitle: 'Privacy policy · Ovia',
    metaDescription: 'How Ovia handles your data: what it stores, where, who it’s shared with and how you can delete it.',
    back: 'Back',
    title: 'Privacy policy',
    updated: 'Last updated: {date}',
    intro: 'Ovia is an app for keeping track of debts with friends and family. This page explains, with no small print, what data it uses, where it’s stored and what you can do with it.',

    essentialsTitle: 'The essentials',
    essentials1: 'Your data is yours: we don’t sell it, we don’t use it for advertising and we don’t share it with anyone other than the services needed to run the app.',
    essentials2: 'There’s no usage analytics, advertising or tracking.',
    essentials3: 'An account is optional. Without one, your data never leaves your device.',
    essentials4: 'You can delete everything, including your account, from Settings.',

    dataTitle: 'What data we process',
    dataIntro: 'Only what you enter in the app:',
    data1: 'The names of the people you have debts or share expenses with.',
    data2: 'Entries: amounts, description, date, due date, note and payment method.',
    data3: 'Groups and shared expenses.',
    dataNoAccess: 'Ovia doesn’t access your contacts, your location or your photos (receipt photos are not active in this version).',
    dataAccountIntro: 'If you create an account, also:',
    dataAccount: 'Your email address and, if you sign in with Google, the name it shares with us.',
    dataThirdParties: 'The people you add may be third parties: use Ovia for personal purposes only and add only what you need, such as a name or a nickname.',

    storageTitle: 'Where it’s stored',
    storageDeviceLead: 'On your device.',
    storageDevice: 'Your data is saved in the app’s storage (the phone’s local database, or the browser’s storage on the web). Without an account, it never leaves it.',
    storageCloudLead: 'In the cloud, only if you sign in.',
    storageCloud: 'We keep a copy with our database and authentication provider, Supabase, to sync your data between your devices. Each user can only read and change their own data (row-level security) and all communication is encrypted.',
    storageEncryption: ' If you turn on encryption (Settings → Encryption), names, amounts, descriptions and notes are encrypted on your device before they’re sent, with a key only you have: neither we nor Supabase can read them. Receipt photos are not encrypted.',

    sharingTitle: 'Who it’s shared with',
    sharingIntro: 'Only the services needed to run the app, which process the data on our behalf:',
    sharing1: 'Supabase: database and account authentication.',
    sharing2: 'Google: only if you choose to sign in with Google.',
    sharing3: 'Expo (EAS): web hosting and app distribution.',
    sharingNoOne: 'There are no other recipients. When you share a summary of a debt or a group (for example on WhatsApp), you do it yourself with the system share sheet: Ovia doesn’t send anything on its own.',

    permissionsTitle: 'Device permissions',
    permissions1: 'Notifications: due-date reminders are local; they’re scheduled on your device and never go through a server.',
    permissions2: 'Face ID or fingerprint: only used to lock the app. They’re handled by the system; Ovia can’t see or store any biometric data.',

    rightsTitle: 'Your rights',
    rights1: 'Access and portability: you can export your entries to CSV from Settings.',
    rights2: 'Correction: you can edit or delete any person, entry or expense.',
    rights3: 'Deletion: “Delete all data” removes the data from the device (and from your account, if you’re signed in). “Delete account” deletes the account and all cloud data, and can’t be undone.',
    rights4: 'Signing out deletes the data on this device, but it stays in your account until you delete it.',
    rightsComplaint: 'If you think we’re not handling your data properly, you can also complain to the data protection authority in your country (in Spain, the Spanish Data Protection Agency, aepd.es).',

    retentionTitle: 'How long we keep it',
    retention: 'For as long as you keep the data in the app or your account is active. When you delete your account, the cloud data is deleted.',

    minorsTitle: 'Children',
    minors: 'Ovia is not intended for children under 14 and does not knowingly collect their data.',

    changesTitle: 'Changes to this policy',
    changes: 'If we change how we handle data, we’ll update this page and the date above. If the change is significant, we’ll let you know in the app.',

    contactTitle: 'Contact',
    contactController: '{name} is the data controller. ',
    contactWrite: 'To exercise your rights or for any questions, write to',
  },
});
