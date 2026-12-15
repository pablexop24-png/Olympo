import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/planning/auth/AuthProvider';
import {
  MUSCLE_GROUPS,
  type MuscleGroup,
  type MuscleProgress,
} from '@/lib/types';

interface RawMuscleProgressRow {
  user_id: string;
  muscle_group: string;
  points: number;
}

const VALID_MUSCLE_GROUP_SET = new Set<string>(MUSCLE_GROUPS);

export function createEmptyMusclePoints(): Record<MuscleGroup, number> {
  return {
    chest: 0,
    back: 0,
    legs: 0,
    shoulders: 0,
    arms: 0,
    core: 0,
  };
}

export interface UseMuscleProgressOptions {
  refreshOnFocus?: boolean;
}

export function useMuscleProgress(options: UseMuscleProgressOptions = {}) {
  const { refreshOnFocus = true } = options;
  const { user } = useAuth();
  const [progress, setProgress] = useState<MuscleProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasLoadedOnceRef = useRef(false);
  const requestIdRef = useRef(0);

  const fetchProgress = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      const requestId = ++requestIdRef.current;

      if (!user) {
        setProgress([]);
        setError(null);
        setLoading(false);
        setRefreshing(false);
        hasLoadedOnceRef.current = true;
        return;
      }

      if (mode === 'refresh') {
        setRefreshing(true);
      } else if (mode === 'initial') {
        setLoading(true);
      }
      setError(null);

      const { data, error: fetchError } = await supabase
        .from('muscle_progress')
        .select('user_id, muscle_group, points')
        .eq('user_id', user.id);

      if (requestId !== requestIdRef.current) {
        return;
      }

      if (fetchError) {
        setError('No se pudo cargar tu progreso muscular. Inténtalo de nuevo.');
      } else {
        const rows = (data ?? []) as unknown as RawMuscleProgressRow[];
        const valid: MuscleProgress[] = [];
        for (const row of rows) {
          if (VALID_MUSCLE_GROUP_SET.has(row.muscle_group)) {
            valid.push({
              user_id: row.user_id,
              muscle_group: row.muscle_group as MuscleGroup,
              points: typeof row.points === 'number' && row.points >= 0 ? row.points : 0,
            });
          }
        }
        setProgress(valid);
      }

      hasLoadedOnceRef.current = true;
      setLoading(false);
      setRefreshing(false);
    },
    [user]
  );

  useEffect(() => {
    hasLoadedOnceRef.current = false;
    fetchProgress('initial');
  }, [fetchProgress]);

  useFocusEffect(
    useCallback(() => {
      if (!refreshOnFocus || !hasLoadedOnceRef.current) {
        return;
      }
      fetchProgress('silent');
    }, [refreshOnFocus, fetchProgress])
  );

  const pointsByMuscle = useMemo(() => {
    const map = createEmptyMusclePoints();
    for (const item of progress) {
      map[item.muscle_group] = item.points;
    }
    return map;
  }, [progress]);

  const totalPoints = useMemo(
    () => progress.reduce((sum, item) => sum + item.points, 0),
    [progress]
  );

  const refetch = useCallback(() => fetchProgress('initial'), [fetchProgress]);
  const refresh = useCallback(() => fetchProgress('refresh'), [fetchProgress]);
  const silentRefresh = useCallback(
    () => fetchProgress('silent'),
    [fetchProgress]
  );

  return {
    progress,
    pointsByMuscle,
    totalPoints,
    loading,
    refreshing,
    error,
    refetch,
    refresh,
    silentRefresh,
  };
}
