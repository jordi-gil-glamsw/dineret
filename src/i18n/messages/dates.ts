import { defineMessages } from '../core.ts';

/** Month and weekday names for src/domain/dates.ts. Weekday keys follow Date#getDay (0 = Sunday). */
export const t = defineMessages({
  ca: {
    today: 'Avui',
    yesterday: 'Ahir',
    tomorrow: 'Demà',
    months: 'gener,febrer,març,abril,maig,juny,juliol,agost,setembre,octubre,novembre,desembre',
    monthsShort: 'gen.,febr.,març,abr.,maig,juny,jul.,ag.,set.,oct.,nov.,des.',
    weekdays: 'diumenge,dilluns,dimarts,dimecres,dijous,divendres,dissabte',
  },
  es: {
    today: 'Hoy',
    yesterday: 'Ayer',
    tomorrow: 'Mañana',
    months: 'enero,febrero,marzo,abril,mayo,junio,julio,agosto,septiembre,octubre,noviembre,diciembre',
    monthsShort: 'ene.,feb.,mar.,abr.,may.,jun.,jul.,ago.,sept.,oct.,nov.,dic.',
    weekdays: 'domingo,lunes,martes,miércoles,jueves,viernes,sábado',
  },
  en: {
    today: 'Today',
    yesterday: 'Yesterday',
    tomorrow: 'Tomorrow',
    months: 'January,February,March,April,May,June,July,August,September,October,November,December',
    monthsShort: 'Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec',
    weekdays: 'Sunday,Monday,Tuesday,Wednesday,Thursday,Friday,Saturday',
  },
});
