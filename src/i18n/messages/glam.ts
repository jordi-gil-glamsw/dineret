import { defineMessages } from '../core.ts';

/**
 * "Powered by Glam Software" badge. The badge itself is never translated (it is the logo);
 * only the screen-reader hint and the About sentence are.
 */
export const t = defineMessages({
  ca: {
    a11yLabelWeb: 'Powered by Glam Software (s’obre en una pestanya nova)',
    about: 'Aquesta app s’ha creat a Glam Apps, el programa d’innovació de Glam.',
  },
  es: {
    a11yLabelWeb: 'Powered by Glam Software (se abre en una pestaña nueva)',
    about: 'Esta app se ha creado en Glam Apps, el programa de innovación de Glam.',
  },
  en: {
    a11yLabelWeb: 'Powered by Glam Software (opens in a new tab)',
    about: 'This app was built at Glam Apps, Glam’s innovation programme.',
  },
});
