const DAY_NAMES_LONG_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
] as const;

const DAY_NAMES_SHORT_ES = [
  'Dom',
  'Lun',
  'Mar',
  'Mié',
  'Jue',
  'Vie',
  'Sáb',
] as const;

const MONTH_NAMES_LONG_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

const MONTH_NAMES_SHORT_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

/**
 * Formatea una fecha usando el calendario LOCAL (nunca toISOString)
 * para evitar desfases de día en zonas horarias como Bolivia (UTC-4).
 */
export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const parsed = new Date(y, m - 1, d, 12, 0, 0);
  return (
    parsed.getFullYear() === y &&
    parsed.getMonth() === m - 1 &&
    parsed.getDate() === d
  );
}

/**
 * Parsea un string YYYY-MM-DD a Date local al mediodía (12:00) para evitar
 * problemas de cambios de horario o desplazamiento UTC.
 */
export function parseLocalDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0);
}

export function getTodayLocal(): string {
  return formatLocalDate(new Date());
}

export function addDays(dateStr: string, days: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + days);
  return formatLocalDate(d);
}

/**
 * Devuelve la fecha local YYYY-MM-DD del lunes de la semana que contiene `dateStr`.
 * La semana siempre empieza el lunes.
 */
export function getWeekStartMonday(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  const dayOfWeek = d.getDay(); // 0 = domingo, 1 = lunes, ..., 6 = sábado
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  d.setDate(d.getDate() + diffToMonday);
  return formatLocalDate(d);
}

/**
 * Devuelve los 7 días locales (lunes a domingo) a partir de un lunes dado.
 */
export function getWeekDays(weekStartMonday: string): string[] {
  const monday = getWeekStartMonday(weekStartMonday);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function formatDayShortEs(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  return DAY_NAMES_SHORT_ES[d.getDay()];
}

export function formatDayNumber(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  return String(d.getDate());
}

export function formatDayLongEs(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  const dayName = DAY_NAMES_LONG_ES[d.getDay()];
  const dayNum = d.getDate();
  const monthName = MONTH_NAMES_LONG_ES[d.getMonth()];
  return `${dayName}, ${dayNum} de ${monthName}`;
}

export function formatDayFullEs(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  return `${formatDayLongEs(dateStr)} de ${d.getFullYear()}`;
}

export function formatWeekRangeEs(weekStartMonday: string): string {
  const monday = getWeekStartMonday(weekStartMonday);
  const sunday = addDays(monday, 6);
  const start = parseLocalDate(monday);
  const end = parseLocalDate(sunday);

  const startStr = `${start.getDate()} ${MONTH_NAMES_SHORT_ES[start.getMonth()]}`;
  const endStr = `${end.getDate()} ${MONTH_NAMES_SHORT_ES[end.getMonth()]}`;

  if (start.getFullYear() === end.getFullYear()) {
    return `${startStr} – ${endStr} ${end.getFullYear()}`;
  }
  return `${startStr} ${start.getFullYear()} – ${endStr} ${end.getFullYear()}`;
}
