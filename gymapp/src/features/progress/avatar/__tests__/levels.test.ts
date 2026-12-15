import { describe, expect, it } from '@jest/globals';
import {
  LEVEL_THRESHOLDS,
  createEmptyMuscleLevels,
  detectLevelUps,
  getAvatarRankSummary,
  getMuscleLevelProgress,
  pointsMapToLevels,
  pointsToLevel,
} from '../levels';

describe('avatar levels utils', () => {
  describe('pointsToLevel', () => {
    it('aplica exactamente los umbrales configurados (0-4, 5-14, 15-34, 35+)', () => {
      expect(LEVEL_THRESHOLDS).toEqual([0, 5, 15, 35]);

      expect(pointsToLevel(-10)).toBe(0);
      expect(pointsToLevel(Number.NaN)).toBe(0);
      expect(pointsToLevel(0)).toBe(0);
      expect(pointsToLevel(4)).toBe(0);
      expect(pointsToLevel(5)).toBe(1);
      expect(pointsToLevel(14)).toBe(1);
      expect(pointsToLevel(15)).toBe(2);
      expect(pointsToLevel(34)).toBe(2);
      expect(pointsToLevel(35)).toBe(3);
      expect(pointsToLevel(120)).toBe(3);
    });
  });

  describe('getMuscleLevelProgress', () => {
    it('calcula correctamente progreso y puntos faltantes en niveles 0, 1 y 2', () => {
      const lvl0Start = getMuscleLevelProgress(0);
      expect(lvl0Start.level).toBe(0);
      expect(lvl0Start.nextLevelPoints).toBe(5);
      expect(lvl0Start.pointsToNext).toBe(5);
      expect(lvl0Start.progressRatio).toBe(0);
      expect(lvl0Start.isMaxLevel).toBe(false);

      const lvl0Mid = getMuscleLevelProgress(3);
      expect(lvl0Mid.level).toBe(0);
      expect(lvl0Mid.pointsToNext).toBe(2);
      expect(lvl0Mid.progressRatio).toBeCloseTo(0.6);

      const lvl1Mid = getMuscleLevelProgress(10);
      expect(lvl1Mid.level).toBe(1);
      expect(lvl1Mid.currentLevelMin).toBe(5);
      expect(lvl1Mid.nextLevelPoints).toBe(15);
      expect(lvl1Mid.pointsToNext).toBe(5);
      expect(lvl1Mid.progressRatio).toBeCloseTo(0.5);

      const lvl2 = getMuscleLevelProgress(25);
      expect(lvl2.level).toBe(2);
      expect(lvl2.pointsToNext).toBe(10);
      expect(lvl2.progressRatio).toBeCloseTo(0.5);
    });

    it('marca isMaxLevel=true y ratio=1 al llegar al nivel 3', () => {
      const max = getMuscleLevelProgress(35);
      expect(max.level).toBe(3);
      expect(max.isMaxLevel).toBe(true);
      expect(max.nextLevelPoints).toBeNull();
      expect(max.pointsToNext).toBe(0);
      expect(max.progressRatio).toBe(1);

      const overMax = getMuscleLevelProgress(80);
      expect(overMax.level).toBe(3);
      expect(overMax.progressRatio).toBe(1);
    });
  });

  describe('pointsMapToLevels y detectLevelUps', () => {
    it('convierte un mapa de puntos y detecta solo los grupos que subieron', () => {
      const prev = pointsMapToLevels({
        chest: 4,
        back: 5,
        legs: 15,
        shoulders: 0,
        arms: 14,
        core: 35,
      });

      const next = pointsMapToLevels({
        chest: 5, // 0 -> 1
        back: 5, // igual
        legs: 10, // bajada (no cuenta como level up)
        shoulders: 16, // 0 -> 2
        arms: 15, // 1 -> 2
        core: 40, // sigue en 3
      });

      expect(detectLevelUps(prev, next)).toEqual([
        { group: 'chest', fromLevel: 0, toLevel: 1 },
        { group: 'shoulders', fromLevel: 0, toLevel: 2 },
        { group: 'arms', fromLevel: 1, toLevel: 2 },
      ]);
    });

    it('devuelve arreglo vacío cuando no hubo cambios', () => {
      const empty = createEmptyMuscleLevels();
      expect(detectLevelUps(empty, empty)).toEqual([]);
    });
  });

  describe('getAvatarRankSummary', () => {
    it('resume el nivel global del avatar correctamente', () => {
      const emptySummary = getAvatarRankSummary(createEmptyMuscleLevels());
      expect(emptySummary.totalLevels).toBe(0);
      expect(emptySummary.averageLevel).toBe(0);
      expect(emptySummary.rankLabel).toBe('Inicial');

      const maxSummary = getAvatarRankSummary({
        chest: 3,
        back: 3,
        legs: 3,
        shoulders: 3,
        arms: 3,
        core: 3,
      });
      expect(maxSummary.totalLevels).toBe(18);
      expect(maxSummary.averageLevel).toBe(3);
      expect(maxSummary.rankLabel).toBe('Olympo');
    });
  });
});
