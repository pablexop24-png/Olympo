import {
  addDays,
  formatLocalDate,
  getTodayLocal,
  getWeekStartMonday,
  isValidDateString,
  parseLocalDate,
} from '@/lib/dates';
import type { WorkoutSession } from '@/lib/types';

export type SessionLike = Pick<WorkoutSession, 'session_date'>;
export type StatsRange = 'week' | 'month' | 'year';

export interface CountBucket {
  key: string;
  label: string;
  count: number;
  startDate: string;
  endDate: string;
}

export interface CalendarHeatmapCell {
  date: string;
  dayNumber: number;
  inMonth: boolean;
  count: number;
  intensity: 0 | 1 | 2 | 3;
  isToday: boolean;
  isFuture: boolean;
}

export interface MonthHeatmapData {
  year: number;
  month: number;
  monthLabel: string;
  activeDays: number;
  totalSessions: number;
  weeks: CalendarHeatmapCell[][];
}

const MONTH_LONG_CAPITALIZED_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

const MONTH_SHORT_CAPITALIZED_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
] as const;

const MONTH_SHORT_LOWER_ES = [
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

function getValidSessionDates(sessions: readonly SessionLike[]): string[] {
  const valid: string[] = [];
  for (const session of sessions) {
    if (isValidDateString(session.session_date)) {
      valid.push(session.session_date);
    }
  }
  return valid;
}

/**
 * Cuenta la cantidad de sesiones registradas dentro de la semana (lunes a domingo),
 * el mes o el año calendario al que pertenece `referenceDate`.
 */
export function countSessions(
  sessions: readonly SessionLike[],
  range: StatsRange,
  referenceDate: string = getTodayLocal()
): number {
  if (!isValidDateString(referenceDate) || sessions.length === 0) {
    return 0;
  }

  const validDates = getValidSessionDates(sessions);
  if (validDates.length === 0) {
    return 0;
  }

  if (range === 'week') {
    const weekStart = getWeekStartMonday(referenceDate);
    const weekEnd = addDays(weekStart, 6);
    let count = 0;
    for (const dateStr of validDates) {
      if (dateStr >= weekStart && dateStr <= weekEnd) {
        count += 1;
      }
    }
    return count;
  }

  if (range === 'month') {
    const monthPrefix = referenceDate.slice(0, 7); // YYYY-MM
    let count = 0;
    for (const dateStr of validDates) {
      if (dateStr.startsWith(monthPrefix)) {
        count += 1;
      }
    }
    return count;
  }

  const yearPrefix = referenceDate.slice(0, 4); // YYYY
  let count = 0;
  for (const dateStr of validDates) {
    if (dateStr.startsWith(yearPrefix)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Indica si existe al menos una sesión en una fecha local YYYY-MM-DD específica.
 */
export function hasSessionOnDate(
  sessions: readonly SessionLike[],
  dateStr: string
): boolean {
  if (!isValidDateString(dateStr)) {
    return false;
  }
  return sessions.some((s) => s.session_date === dateStr);
}

/**
 * Calcula la racha actual en días consecutivos con al menos una sesión.
 * - Si entrenó hoy, cuenta hacia atrás desde hoy.
 * - Si hoy aún no entrenó pero ayer sí, la racha sigue viva y cuenta hacia atrás desde ayer.
 * - Múltiples sesiones en el mismo día cuentan como 1 día de racha.
 * - Sesiones con fecha futura respecto a `today` se ignoran para la racha actual.
 */
export function currentStreak(
  sessions: readonly SessionLike[],
  today: string = getTodayLocal()
): number {
  if (!isValidDateString(today) || sessions.length === 0) {
    return 0;
  }

  const uniqueDates = new Set<string>();
  for (const session of sessions) {
    if (isValidDateString(session.session_date) && session.session_date <= today) {
      uniqueDates.add(session.session_date);
    }
  }

  if (uniqueDates.size === 0) {
    return 0;
  }

  const yesterday = addDays(today, -1);
  let cursor: string;

  if (uniqueDates.has(today)) {
    cursor = today;
  } else if (uniqueDates.has(yesterday)) {
    cursor = yesterday;
  } else {
    return 0;
  }

  let streak = 0;
  while (uniqueDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
}

/**
 * Calcula la racha histórica más larga de días consecutivos con al menos una sesión.
 * Múltiples sesiones en el mismo día cuentan como un único día.
 */
export function longestStreak(sessions: readonly SessionLike[]): number {
  const uniqueDates = Array.from(new Set(getValidSessionDates(sessions))).sort();
  if (uniqueDates.length === 0) {
    return 0;
  }

  let best = 1;
  let current = 1;

  for (let i = 1; i < uniqueDates.length; i += 1) {
    const expectedNext = addDays(uniqueDates[i - 1], 1);
    if (uniqueDates[i] === expectedNext) {
      current += 1;
      if (current > best) {
        best = current;
      }
    } else {
      current = 1;
    }
  }

  return best;
}

/**
 * Devuelve un arreglo ordenado cronológicamente con la cantidad de sesiones
 * en cada una de las últimas `weeks` semanas (lunes a domingo), terminando en
 * la semana de `referenceDate`.
 */
export function weeklyCounts(
  sessions: readonly SessionLike[],
  weeks: number = 8,
  referenceDate: string = getTodayLocal()
): CountBucket[] {
  if (weeks <= 0 || !isValidDateString(referenceDate)) {
    return [];
  }

  const validDates = getValidSessionDates(sessions);
  const currentMonday = getWeekStartMonday(referenceDate);
  const buckets: CountBucket[] = [];

  for (let offset = weeks - 1; offset >= 0; offset -= 1) {
    const startDate = addDays(currentMonday, -7 * offset);
    const endDate = addDays(startDate, 6);
    const startParsed = parseLocalDate(startDate);
    const label = `${startParsed.getDate()} ${MONTH_SHORT_LOWER_ES[startParsed.getMonth()]}`;

    let count = 0;
    for (const dateStr of validDates) {
      if (dateStr >= startDate && dateStr <= endDate) {
        count += 1;
      }
    }

    buckets.push({
      key: startDate,
      label,
      count,
      startDate,
      endDate,
    });
  }

  return buckets;
}

/**
 * Devuelve un arreglo ordenado cronológicamente con la cantidad de sesiones
 * en cada uno de los últimos `months` meses calendario, terminando en el mes
 * de `referenceDate`.
 */
export function monthlyCounts(
  sessions: readonly SessionLike[],
  months: number = 6,
  referenceDate: string = getTodayLocal()
): CountBucket[] {
  if (months <= 0 || !isValidDateString(referenceDate)) {
    return [];
  }

  const validDates = getValidSessionDates(sessions);
  const refParsed = parseLocalDate(referenceDate);
  const refYear = refParsed.getFullYear();
  const refMonth = refParsed.getMonth(); // 0..11

  const buckets: CountBucket[] = [];

  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const targetStart = new Date(refYear, refMonth - offset, 1, 12, 0, 0);
    const targetYear = targetStart.getFullYear();
    const targetMonth = targetStart.getMonth();
    const targetEnd = new Date(targetYear, targetMonth + 1, 0, 12, 0, 0);

    const monthKey = `${targetYear}-${pad2(targetMonth + 1)}`;
    const startDate = formatLocalDate(targetStart);
    const endDate = formatLocalDate(targetEnd);

    let count = 0;
    for (const dateStr of validDates) {
      if (dateStr.startsWith(monthKey)) {
        count += 1;
      }
    }

    buckets.push({
      key: monthKey,
      label: MONTH_SHORT_CAPITALIZED_ES[targetMonth],
      count,
      startDate,
      endDate,
    });
  }

  return buckets;
}

/**
 * Devuelve un arreglo ordenado cronológicamente con la cantidad de sesiones
 * en cada uno de los últimos `years` años calendario, terminando en el año
 * de `referenceDate`.
 */
export function yearlyCounts(
  sessions: readonly SessionLike[],
  years: number = 3,
  referenceDate: string = getTodayLocal()
): CountBucket[] {
  if (years <= 0 || !isValidDateString(referenceDate)) {
    return [];
  }

  const validDates = getValidSessionDates(sessions);
  const refYear = parseLocalDate(referenceDate).getFullYear();
  const buckets: CountBucket[] = [];

  for (let offset = years - 1; offset >= 0; offset -= 1) {
    const year = refYear - offset;
    const yearKey = String(year);
    const startDate = `${yearKey}-01-01`;
    const endDate = `${yearKey}-12-31`;

    let count = 0;
    for (const dateStr of validDates) {
      if (dateStr.startsWith(yearKey)) {
        count += 1;
      }
    }

    buckets.push({
      key: yearKey,
      label: yearKey,
      count,
      startDate,
      endDate,
    });
  }

  return buckets;
}

/**
 * Cuenta sesiones por día dentro de un mes dado (month1Based: 1..12).
 * Útil para el calendario de asistencia (heatmap).
 */
export function monthSessionCountsByDay(
  sessions: readonly SessionLike[],
  year: number,
  month1Based: number
): Record<string, number> {
  const counts: Record<string, number> = {};
  if (month1Based < 1 || month1Based > 12) {
    return counts;
  }

  const monthPrefix = `${year}-${pad2(month1Based)}-`;
  for (const dateStr of getValidSessionDates(sessions)) {
    if (dateStr.startsWith(monthPrefix)) {
      counts[dateStr] = (counts[dateStr] ?? 0) + 1;
    }
  }

  return counts;
}

/**
 * Construye la grilla mensual (lunes a domingo) para el mini calendario
 * estilo heatmap del mes actual (o del mes/año indicado en `target`).
 */
export function buildMonthHeatmap(
  sessions: readonly SessionLike[],
  today: string = getTodayLocal(),
  target?: { year: number; month: number }
): MonthHeatmapData {
  const safeToday = isValidDateString(today) ? today : getTodayLocal();
  const parsedToday = parseLocalDate(safeToday);

  const year = target?.year ?? parsedToday.getFullYear();
  const month =
    target && target.month >= 1 && target.month <= 12
      ? target.month
      : parsedToday.getMonth() + 1;

  const monthIndex = month - 1;
  const monthPrefix = `${year}-${pad2(month)}-`;
  const countsByDay = monthSessionCountsByDay(sessions, year, month);

  const firstOfMonth = `${year}-${pad2(month)}-01`;
  const lastOfMonth = formatLocalDate(new Date(year, monthIndex + 1, 0, 12, 0, 0));

  const gridStart = getWeekStartMonday(firstOfMonth);
  const gridEnd = addDays(getWeekStartMonday(lastOfMonth), 6);

  const weeks: CalendarHeatmapCell[][] = [];
  let currentWeek: CalendarHeatmapCell[] = [];
  let cursor = gridStart;
  let activeDays = 0;
  let totalSessions = 0;

  while (cursor <= gridEnd) {
    const inMonth = cursor.startsWith(monthPrefix);
    const count = inMonth ? (countsByDay[cursor] ?? 0) : 0;
    const intensity: 0 | 1 | 2 | 3 =
      count <= 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : 3;

    if (inMonth && count > 0) {
      activeDays += 1;
      totalSessions += count;
    }

    currentWeek.push({
      date: cursor,
      dayNumber: parseLocalDate(cursor).getDate(),
      inMonth,
      count,
      intensity,
      isToday: cursor === safeToday,
      isFuture: cursor > safeToday,
    });

    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }

    cursor = addDays(cursor, 1);
  }

  return {
    year,
    month,
    monthLabel: `${MONTH_LONG_CAPITALIZED_ES[monthIndex]} ${year}`,
    activeDays,
    totalSessions,
    weeks,
  };
}

