import { describe, expect, it } from '@jest/globals';
import {
  buildMonthHeatmap,
  countSessions,
  currentStreak,
  hasSessionOnDate,
  longestStreak,
  monthSessionCountsByDay,
  monthlyCounts,
  weeklyCounts,
  yearlyCounts,
  type SessionLike,
} from '../stats';

function makeSessions(dates: string[]): SessionLike[] {
  return dates.map((session_date) => ({ session_date }));
}

describe('stats utils', () => {
  describe('countSessions', () => {
    it('devuelve 0 cuando no hay sesiones o la fecha de referencia es inválida', () => {
      expect(countSessions([], 'week', '2026-12-15')).toBe(0);
      expect(countSessions([], 'month', '2026-12-15')).toBe(0);
      expect(countSessions([], 'year', '2026-12-15')).toBe(0);
      expect(
        countSessions(makeSessions(['2026-12-15']), 'week', 'fecha-mala')
      ).toBe(0);
    });

    it('cuenta correctamente una semana de lunes a domingo (incluyendo bordes)', () => {
      const sessions = makeSessions([
        '2026-12-13', // domingo semana anterior (fuera)
        '2026-12-14', // lunes (dentro)
        '2026-12-16', // miércoles (dentro)
        '2026-12-16', // doble sesión mismo día (cuenta 2 sesiones)
        '2026-12-20', // domingo (dentro)
        '2026-12-21', // lunes semana siguiente (fuera)
      ]);

      // Referencia en miércoles
      expect(countSessions(sessions, 'week', '2026-12-16')).toBe(4);
      // Referencia en lunes
      expect(countSessions(sessions, 'week', '2026-12-14')).toBe(4);
      // Referencia en domingo: sigue perteneciendo a la semana que empezó el lunes 14
      expect(countSessions(sessions, 'week', '2026-12-20')).toBe(4);
    });

    it('maneja semanas que cruzan cambio de mes y cambio de año', () => {
      // Lunes 2026-12-28 a Domingo 2027-01-03
      const sessions = makeSessions([
        '2026-12-27', // domingo anterior (fuera)
        '2026-12-28', // lunes (dentro)
        '2026-12-31', // jueves (dentro)
        '2027-01-01', // viernes (dentro)
        '2027-01-03', // domingo (dentro)
        '2027-01-04', // lunes siguiente (fuera)
      ]);

      expect(countSessions(sessions, 'week', '2026-12-31')).toBe(4);
      expect(countSessions(sessions, 'week', '2027-01-02')).toBe(4);
    });

    it('cuenta sesiones por mes y por año sin mezclar periodos vecinos', () => {
      const sessions = makeSessions([
        '2025-12-31',
        '2026-01-01',
        '2026-11-30',
        '2026-12-01',
        '2026-12-15',
        '2026-12-31',
        '2027-01-01',
      ]);

      expect(countSessions(sessions, 'month', '2026-12-15')).toBe(3);
      expect(countSessions(sessions, 'year', '2026-12-15')).toBe(5);
    });

    it('ignora fechas malformadas en las sesiones', () => {
      const sessions = makeSessions([
        '2026-12-15',
        '2026-02-30', // inválida
        '',
        'invalid',
      ]);
      expect(countSessions(sessions, 'month', '2026-12-15')).toBe(1);
    });
  });

  describe('currentStreak', () => {
    it('devuelve 0 sin sesiones', () => {
      expect(currentStreak([], '2026-12-15')).toBe(0);
    });

    it('cuenta racha activa si entrenó hoy', () => {
      const sessions = makeSessions(['2026-12-13', '2026-12-14', '2026-12-15']);
      expect(currentStreak(sessions, '2026-12-15')).toBe(3);
    });

    it('mantiene viva la racha si hoy no entrenó pero ayer sí', () => {
      const sessions = makeSessions(['2026-12-12', '2026-12-13', '2026-12-14']);
      expect(currentStreak(sessions, '2026-12-15')).toBe(3);
    });

    it('reinicia a 0 cuando la racha se rompió (última sesión fue anteayer)', () => {
      const sessions = makeSessions(['2026-12-11', '2026-12-12', '2026-12-13']);
      expect(currentStreak(sessions, '2026-12-15')).toBe(0);
    });

    it('deduplica múltiples sesiones en un mismo día y acepta fechas desordenadas', () => {
      const sessions = makeSessions([
        '2026-12-15',
        '2026-12-13',
        '2026-12-14',
        '2026-12-14',
        '2026-12-15',
      ]);
      expect(currentStreak(sessions, '2026-12-15')).toBe(3);
    });

    it('ignora sesiones con fecha futura respecto a today', () => {
      const sessions = makeSessions(['2026-12-16', '2026-12-17']);
      expect(currentStreak(sessions, '2026-12-15')).toBe(0);

      const mixed = makeSessions(['2026-12-14', '2026-12-15', '2026-12-16']);
      expect(currentStreak(mixed, '2026-12-15')).toBe(2);
    });

    it('cruza correctamente cambios de mes (febrero normal y año bisiesto)', () => {
      const normalFeb = makeSessions(['2026-02-27', '2026-02-28', '2026-03-01']);
      expect(currentStreak(normalFeb, '2026-03-01')).toBe(3);

      const leapFeb = makeSessions(['2024-02-28', '2024-02-29', '2024-03-01']);
      expect(currentStreak(leapFeb, '2024-03-01')).toBe(3);
    });

    it('cruza correctamente el cambio de año (31 dic -> 1 ene)', () => {
      const sessions = makeSessions([
        '2025-12-30',
        '2025-12-31',
        '2026-01-01',
        '2026-01-02',
      ]);
      expect(currentStreak(sessions, '2026-01-02')).toBe(4);
      expect(currentStreak(sessions, '2026-01-03')).toBe(4);
    });
  });

  describe('longestStreak', () => {
    it('devuelve 0 sin sesiones y 1 con una sola fecha (incluso repetida)', () => {
      expect(longestStreak([])).toBe(0);
      expect(longestStreak(makeSessions(['2026-12-15']))).toBe(1);
      expect(
        longestStreak(makeSessions(['2026-12-15', '2026-12-15']))
      ).toBe(1);
    });

    it('encuentra la racha histórica más larga entre varias rachas separadas', () => {
      const sessions = makeSessions([
        // Racha 1: 4 días cruzando año
        '2025-12-30',
        '2025-12-31',
        '2026-01-01',
        '2026-01-02',
        // Hueco
        // Racha 2: 2 días
        '2026-01-10',
        '2026-01-11',
        // Racha 3: 5 días (desordenados + duplicados)
        '2026-03-02',
        '2026-02-27',
        '2026-03-01',
        '2026-02-28',
        '2026-03-03',
        '2026-03-01',
      ]);

      expect(longestStreak(sessions)).toBe(5);
    });
  });

  describe('weeklyCounts', () => {
    it('genera N semanas consecutivas de lunes a domingo con conteos exactos', () => {
      const sessions = makeSessions([
        '2026-11-30', // lunes hace 2 semanas
        '2026-12-06', // domingo hace 2 semanas
        '2026-12-08', // martes semana pasada
        '2026-12-14', // lunes semana actual
        '2026-12-15', // martes semana actual
        '2026-12-18', // viernes semana actual
      ]);

      const result = weeklyCounts(sessions, 4, '2026-12-15');
      expect(result).toHaveLength(4);
      expect(result.map((b) => b.startDate)).toEqual([
        '2026-11-23',
        '2026-11-30',
        '2026-12-07',
        '2026-12-14',
      ]);
      expect(result.map((b) => b.endDate)).toEqual([
        '2026-11-29',
        '2026-12-06',
        '2026-12-13',
        '2026-12-20',
      ]);
      expect(result.map((b) => b.count)).toEqual([0, 2, 1, 3]);
      expect(result[3].label).toBe('14 dic');
    });

    it('devuelve arreglo vacío si weeks <= 0', () => {
      expect(weeklyCounts([], 0, '2026-12-15')).toEqual([]);
      expect(weeklyCounts([], -2, '2026-12-15')).toEqual([]);
    });
  });

  describe('monthlyCounts', () => {
    it('cruza cambio de año y no sufre desfase al estar en día 31', () => {
      const sessions = makeSessions([
        '2025-11-10',
        '2025-12-24',
        '2025-12-31',
        '2026-01-15',
        '2026-02-28',
        '2026-03-31',
      ]);

      const result = monthlyCounts(sessions, 6, '2026-03-31');
      expect(result).toHaveLength(6);
      expect(result.map((b) => b.key)).toEqual([
        '2025-10',
        '2025-11',
        '2025-12',
        '2026-01',
        '2026-02',
        '2026-03',
      ]);
      expect(result.map((b) => b.label)).toEqual([
        'Oct',
        'Nov',
        'Dic',
        'Ene',
        'Feb',
        'Mar',
      ]);
      expect(result.map((b) => b.count)).toEqual([0, 1, 2, 1, 1, 1]);
      expect(result[4].endDate).toBe('2026-02-28');
    });

    it('calcula correctamente el último día de febrero en año bisiesto', () => {
      const result = monthlyCounts([], 2, '2024-03-15');
      expect(result[0].key).toBe('2024-02');
      expect(result[0].endDate).toBe('2024-02-29');
    });
  });

  describe('yearlyCounts', () => {
    it('agrupa correctamente los últimos N años', () => {
      const sessions = makeSessions([
        '2024-05-01',
        '2026-01-10',
        '2026-12-15',
      ]);

      const result = yearlyCounts(sessions, 3, '2026-12-15');
      expect(result.map((b) => ({ key: b.key, count: b.count }))).toEqual([
        { key: '2024', count: 1 },
        { key: '2025', count: 0 },
        { key: '2026', count: 2 },
      ]);
    });
  });

  describe('helpers adicionales', () => {
    it('hasSessionOnDate detecta fechas presentes y ausentes', () => {
      const sessions = makeSessions(['2026-12-14', '2026-12-15']);
      expect(hasSessionOnDate(sessions, '2026-12-15')).toBe(true);
      expect(hasSessionOnDate(sessions, '2026-12-13')).toBe(false);
      expect(hasSessionOnDate(sessions, 'bad-date')).toBe(false);
    });

    it('monthSessionCountsByDay agrupa solo el mes solicitado', () => {
      const sessions = makeSessions([
        '2026-11-30',
        '2026-12-01',
        '2026-12-15',
        '2026-12-15',
        '2027-01-01',
      ]);
      expect(monthSessionCountsByDay(sessions, 2026, 12)).toEqual({
        '2026-12-01': 1,
        '2026-12-15': 2,
      });
      expect(monthSessionCountsByDay(sessions, 2026, 13)).toEqual({});
    });

    it('buildMonthHeatmap arma semanas lunes a domingo con intensidades y bordes del mes', () => {
      const sessions = makeSessions([
        '2026-11-30', // lunes previo fuera del mes (no debe contar en dic)
        '2026-12-01', // martes (1 sesión -> intensity 1)
        '2026-12-15', // hoy (2 sesiones -> intensity 2)
        '2026-12-15',
        '2026-12-20', // 3 sesiones -> intensity 3
        '2026-12-20',
        '2026-12-20',
      ]);

      const heatmap = buildMonthHeatmap(sessions, '2026-12-15');
      expect(heatmap.year).toBe(2026);
      expect(heatmap.month).toBe(12);
      expect(heatmap.monthLabel).toBe('Diciembre 2026');
      expect(heatmap.activeDays).toBe(3);
      expect(heatmap.totalSessions).toBe(6);

      // Todas las filas tienen 7 días (lunes a domingo)
      for (const week of heatmap.weeks) {
        expect(week).toHaveLength(7);
      }

      // 1 dic 2026 es martes -> primer día de la grilla es lunes 30 nov (inMonth: false)
      expect(heatmap.weeks[0][0].date).toBe('2026-11-30');
      expect(heatmap.weeks[0][0].inMonth).toBe(false);
      expect(heatmap.weeks[0][0].count).toBe(0);

      expect(heatmap.weeks[0][1].date).toBe('2026-12-01');
      expect(heatmap.weeks[0][1].inMonth).toBe(true);
      expect(heatmap.weeks[0][1].intensity).toBe(1);

      const allCells = heatmap.weeks.flat();
      const todayCell = allCells.find((c) => c.date === '2026-12-15');
      expect(todayCell?.isToday).toBe(true);
      expect(todayCell?.intensity).toBe(2);

      const tripleCell = allCells.find((c) => c.date === '2026-12-20');
      expect(tripleCell?.intensity).toBe(3);
      expect(tripleCell?.isFuture).toBe(true);
    });

    it('buildMonthHeatmap maneja febrero en año bisiesto (29 días)', () => {
      const heatmap = buildMonthHeatmap(
        makeSessions(['2024-02-29']),
        '2024-02-29'
      );
      expect(heatmap.monthLabel).toBe('Febrero 2024');
      expect(heatmap.activeDays).toBe(1);
      const inMonthCells = heatmap.weeks.flat().filter((c) => c.inMonth);
      expect(inMonthCells).toHaveLength(29);
      expect(inMonthCells[28].date).toBe('2024-02-29');
      expect(inMonthCells[28].intensity).toBe(1);
    });
  });
});
