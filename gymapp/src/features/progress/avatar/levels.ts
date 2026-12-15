import { MUSCLE_GROUPS, type MuscleGroup } from '@/lib/types';

export type MuscleLevel = 0 | 1 | 2 | 3;
export type MuscleLevelsMap = Record<MuscleGroup, MuscleLevel>;

export const MAX_MUSCLE_LEVEL: MuscleLevel = 3;

/**
 * Umbrales mínimos de puntos acumulados por nivel (0 a 3):
 * - Nivel 0: 0 – 4 pts
 * - Nivel 1: 5 – 14 pts
 * - Nivel 2: 15 – 34 pts
 * - Nivel 3: 35+ pts
 * Cambia estos números aquí para ajustar toda la progresión de la app.
 */
export const LEVEL_THRESHOLDS: readonly [number, number, number, number] = [
  0, 5, 15, 35,
] as const;

export const LEVEL_LABELS: Record<MuscleLevel, string> = {
  0: 'Inicial',
  1: 'Base',
  2: 'Definido',
  3: 'Olympo',
};

export interface MuscleLevelProgressInfo {
  level: MuscleLevel;
  label: string;
  points: number;
  currentLevelMin: number;
  nextLevelPoints: number | null;
  pointsToNext: number;
  progressRatio: number; // 0..1 hacia el siguiente nivel (1 si está en nivel máximo)
  isMaxLevel: boolean;
}

export interface LevelUpEvent {
  group: MuscleGroup;
  fromLevel: MuscleLevel;
  toLevel: MuscleLevel;
}

export function createEmptyMuscleLevels(): MuscleLevelsMap {
  return {
    chest: 0,
    back: 0,
    legs: 0,
    shoulders: 0,
    arms: 0,
    core: 0,
  };
}

/**
 * Convierte puntos acumulados en un nivel discreto de 0 a 3 según LEVEL_THRESHOLDS.
 */
export function pointsToLevel(points: number): MuscleLevel {
  if (!Number.isFinite(points) || points <= 0) {
    return 0;
  }
  if (points >= LEVEL_THRESHOLDS[3]) return 3;
  if (points >= LEVEL_THRESHOLDS[2]) return 2;
  if (points >= LEVEL_THRESHOLDS[1]) return 1;
  return 0;
}

export function pointsMapToLevels(
  pointsByMuscle: Record<MuscleGroup, number>
): MuscleLevelsMap {
  const levels = createEmptyMuscleLevels();
  for (const group of MUSCLE_GROUPS) {
    levels[group] = pointsToLevel(pointsByMuscle[group] ?? 0);
  }
  return levels;
}

/**
 * Calcula el detalle de progreso de un grupo muscular hacia el siguiente nivel.
 */
export function getMuscleLevelProgress(points: number): MuscleLevelProgressInfo {
  const safePoints = Number.isFinite(points) && points > 0 ? Math.floor(points) : 0;
  const level = pointsToLevel(safePoints);
  const currentLevelMin = LEVEL_THRESHOLDS[level];

  if (level >= MAX_MUSCLE_LEVEL) {
    return {
      level: MAX_MUSCLE_LEVEL,
      label: LEVEL_LABELS[MAX_MUSCLE_LEVEL],
      points: safePoints,
      currentLevelMin,
      nextLevelPoints: null,
      pointsToNext: 0,
      progressRatio: 1,
      isMaxLevel: true,
    };
  }

  const nextLevelPoints = LEVEL_THRESHOLDS[level + 1];
  const span = Math.max(1, nextLevelPoints - currentLevelMin);
  const gainedInLevel = Math.max(0, safePoints - currentLevelMin);
  const progressRatio = Math.min(1, gainedInLevel / span);

  return {
    level,
    label: LEVEL_LABELS[level],
    points: safePoints,
    currentLevelMin,
    nextLevelPoints,
    pointsToNext: Math.max(0, nextLevelPoints - safePoints),
    progressRatio,
    isMaxLevel: false,
  };
}

/**
 * Compara niveles anteriores y actuales y devuelve todos los grupos que subieron de nivel.
 */
export function detectLevelUps(
  previous: MuscleLevelsMap,
  current: MuscleLevelsMap
): LevelUpEvent[] {
  const events: LevelUpEvent[] = [];
  for (const group of MUSCLE_GROUPS) {
    const fromLevel = previous[group] ?? 0;
    const toLevel = current[group] ?? 0;
    if (toLevel > fromLevel) {
      events.push({ group, fromLevel, toLevel });
    }
  }
  return events;
}

/**
 * Devuelve un resumen global del avatar (suma total de niveles 0..18).
 */
export function getAvatarRankSummary(levels: MuscleLevelsMap): {
  totalLevels: number;
  maxPossibleLevels: number;
  averageLevel: MuscleLevel;
  rankLabel: string;
} {
  let totalLevels = 0;
  for (const group of MUSCLE_GROUPS) {
    totalLevels += levels[group] ?? 0;
  }
  const maxPossibleLevels = MUSCLE_GROUPS.length * MAX_MUSCLE_LEVEL;
  const avg = totalLevels / MUSCLE_GROUPS.length;
  const averageLevel: MuscleLevel =
    avg >= 2.5 ? 3 : avg >= 1.5 ? 2 : avg >= 0.5 ? 1 : 0;

  return {
    totalLevels,
    maxPossibleLevels,
    averageLevel,
    rankLabel: LEVEL_LABELS[averageLevel],
  };
}
