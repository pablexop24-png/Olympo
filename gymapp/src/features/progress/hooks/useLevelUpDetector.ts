import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MUSCLE_GROUPS, type MuscleGroup } from '@/lib/types';
import {
  createEmptyMuscleLevels,
  detectLevelUps,
  type LevelUpEvent,
  type MuscleLevel,
  type MuscleLevelsMap,
} from '../avatar/levels';

const STORAGE_KEY_PREFIX = 'olympo_prev_muscle_levels_v1:';
const BANNER_AUTO_HIDE_MS = 4800;

function parseStoredLevels(raw: string | null): MuscleLevelsMap | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;

    const result = createEmptyMuscleLevels();
    for (const group of MUSCLE_GROUPS) {
      const val = parsed[group];
      if (val === 0 || val === 1 || val === 2 || val === 3) {
        result[group] = val as MuscleLevel;
      }
    }
    return result;
  } catch {
    return null;
  }
}

function areLevelsEqual(a: MuscleLevelsMap, b: MuscleLevelsMap): boolean {
  return MUSCLE_GROUPS.every((group) => a[group] === b[group]);
}

/**
 * B8: Detecta cuando algún grupo muscular subió de nivel respecto al último
 * estado guardado en AsyncStorage (por usuario) y expone los eventos para
 * resaltar el avatar y mostrar un aviso discreto sin bloquear la pantalla.
 */
export function useLevelUpDetector(
  userId: string | null,
  currentLevels: MuscleLevelsMap,
  ready: boolean
) {
  const [levelUps, setLevelUps] = useState<LevelUpEvent[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastProcessedRef = useRef<string | null>(null);

  const dismissLevelUps = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setLevelUps([]);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      lastProcessedRef.current = null;
      dismissLevelUps();
      return;
    }

    if (!ready) {
      return;
    }

    const signature = `${userId}:${MUSCLE_GROUPS.map((g) => currentLevels[g]).join(',')}`;
    if (lastProcessedRef.current === signature) {
      return;
    }
    lastProcessedRef.current = signature;

    let cancelled = false;
    const storageKey = `${STORAGE_KEY_PREFIX}${userId}`;

    async function checkAndPersist() {
      try {
        const raw = await AsyncStorage.getItem(storageKey);
        if (cancelled) return;

        const stored = parseStoredLevels(raw);
        if (!stored) {
          // Primera vez en este dispositivo para este usuario: solo sembramos el estado base.
          await AsyncStorage.setItem(storageKey, JSON.stringify(currentLevels));
          return;
        }

        const events = detectLevelUps(stored, currentLevels);
        if (!areLevelsEqual(stored, currentLevels)) {
          await AsyncStorage.setItem(storageKey, JSON.stringify(currentLevels));
        }

        if (cancelled || events.length === 0) {
          return;
        }

        if (timerRef.current) {
          clearTimeout(timerRef.current);
        }

        setLevelUps(events);
        timerRef.current = setTimeout(() => {
          setLevelUps([]);
          timerRef.current = null;
        }, BANNER_AUTO_HIDE_MS);
      } catch {
        // Silencioso: no debe interrumpir la pantalla si AsyncStorage falla.
      }
    }

    void checkAndPersist();

    return () => {
      cancelled = true;
    };
  }, [userId, currentLevels, ready, dismissLevelUps]);

  const highlightedGroups: MuscleGroup[] = levelUps.map((e) => e.group);

  return {
    levelUps,
    highlightedGroups,
    dismissLevelUps,
  };
}
