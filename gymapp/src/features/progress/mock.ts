import { addDays, getTodayLocal } from '@/lib/dates';
import type { MuscleProgress, WorkoutSession } from '@/lib/types';

const MOCK_USER_ID = '00000000-0000-0000-0000-000000000001';

/**
 * Genera sesiones de prueba relativas a `today` (útil para previsualización
 * sin datos reales o pruebas de UI).
 */
export function buildMockSessions(today: string = getTodayLocal()): WorkoutSession[] {
  const offsets: Array<{
    daysAgo: number;
    groups: WorkoutSession['muscle_groups'];
  }> = [
    { daysAgo: 0, groups: ['chest', 'arms'] },
    { daysAgo: 1, groups: ['back', 'core'] },
    { daysAgo: 2, groups: ['legs'] },
    { daysAgo: 4, groups: ['shoulders', 'arms'] },
    { daysAgo: 6, groups: ['chest', 'core'] },
    { daysAgo: 9, groups: ['back'] },
    { daysAgo: 11, groups: ['legs', 'core'] },
    { daysAgo: 15, groups: ['chest', 'shoulders'] },
    { daysAgo: 20, groups: ['back', 'arms'] },
    { daysAgo: 28, groups: ['legs'] },
    { daysAgo: 38, groups: ['chest'] },
    { daysAgo: 46, groups: ['back', 'core'] },
    { daysAgo: 62, groups: ['legs', 'shoulders'] },
  ];

  return offsets.map((entry, idx) => {
    const sessionDate = addDays(today, -entry.daysAgo);
    return {
      id: `mock-session-${idx + 1}`,
      user_id: MOCK_USER_ID,
      session_date: sessionDate,
      routine_id: null,
      task_id: null,
      muscle_groups: entry.groups,
      created_at: `${sessionDate}T18:00:00.000Z`,
    };
  });
}

export const MOCK_MUSCLE_PROGRESS: MuscleProgress[] = [
  { user_id: MOCK_USER_ID, muscle_group: 'chest', points: 12 },
  { user_id: MOCK_USER_ID, muscle_group: 'back', points: 9 },
  { user_id: MOCK_USER_ID, muscle_group: 'legs', points: 7 },
  { user_id: MOCK_USER_ID, muscle_group: 'shoulders', points: 5 },
  { user_id: MOCK_USER_ID, muscle_group: 'arms', points: 8 },
  { user_id: MOCK_USER_ID, muscle_group: 'core', points: 4 },
];
