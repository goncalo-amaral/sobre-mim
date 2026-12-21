/** Formatação de datas e períodos (AAAA-MM) igual no site, no painel de administração e no PDF. */
const MONTHS = {
  pt: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'],
  fr: [
    'janv.',
    'févr.',
    'mars',
    'avr.',
    'mai',
    'juin',
    'juil.',
    'août',
    'sept.',
    'oct.',
    'nov.',
    'déc.',
  ],
  de: [
    'Jan.',
    'Feb.',
    'März',
    'Apr.',
    'Mai',
    'Juni',
    'Juli',
    'Aug.',
    'Sept.',
    'Okt.',
    'Nov.',
    'Dez.',
  ],
  it: ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'],
};

/** @param {string|null} value AAAA-MM @param {string} lang */
export function formatMonth(value, lang) {
  if (!value) return '';
  const [y, m] = value.split('-');
  return `${MONTHS[lang][Number(m) - 1]} ${y}`;
}

/** "jan 2020 – Presente" */
export function formatPeriod(start, end, lang, presentLabel) {
  return `${formatMonth(start, lang)} – ${end ? formatMonth(end, lang) : presentLabel}`;
}

/** "12 mar 1990" (data AAAA-MM-DD). */
export function formatDate(value, lang) {
  if (!value) return '';
  const [y, m, d] = value.split('-');
  return `${Number(d)} ${MONTHS[lang][Number(m) - 1]} ${y}`;
}

/** Dia atual em AAAA-MM-DD (hora local do servidor). */
export function currentDay(now = new Date()) {
  return `${currentMonth(now)}-${String(now.getDate()).padStart(2, '0')}`;
}

/** Idade (anos completos) num dia, a partir da data de nascimento AAAA-MM-DD. */
export function ageOn(birthDate, day) {
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [y, m, d] = day.split('-').map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

/** Mês atual em AAAA-MM (para saber se uma certificação expirou). */
export function currentMonth(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
