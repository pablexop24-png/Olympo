import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/planning/auth/AuthProvider';
import type { MuscleGroup, Routine, RoutineSummary } from '@/lib/types';

interface RawRoutineRow extends Routine {
  routine_exercises?: Array<{
    id: string;
    exercise: { muscle_group: MuscleGroup } | Array<{ muscle_group: MuscleGroup }> | null;
  }>;
}

function mapRoutineSummary(row: RawRoutineRow): RoutineSummary {
  const items = row.routine_exercises ?? [];
  const groups = new Set<MuscleGroup>();

  for (const item of items) {
    const ex = Array.isArray(item.exercise) ? item.exercise[0] : item.exercise;
    if (ex?.muscle_group) {
      groups.add(ex.muscle_group);
    }
  }

  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    created_at: row.created_at,
    exercise_count: items.length,
    muscle_groups: Array.from(groups),
  };
}

export function useRoutines() {
  const { user } = useAuth();
  const [routines, setRoutines] = useState<RoutineSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRoutines = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      if (!user) {
        setRoutines([]);
        setLoading(false);
        return;
      }

      if (mode === 'refresh') {
        setRefreshing(true);
      } else if (mode === 'initial') {
        setLoading(true);
      }
      setError(null);

      const { data, error: fetchError } = await supabase
        .from('routines')
        .select(
          'id, user_id, name, created_at, routine_exercises(id, exercise:exercises(muscle_group))'
        )
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (fetchError) {
        setError('No se pudieron cargar tus rutinas. Inténtalo de nuevo.');
      } else {
        const rows = (data ?? []) as unknown as RawRoutineRow[];
        setRoutines(rows.map(mapRoutineSummary));
      }

      setLoading(false);
      setRefreshing(false);
    },
    [user]
  );

  useEffect(() => {
    fetchRoutines('initial');
  }, [fetchRoutines]);

  const createRoutine = useCallback(
    async (name: string): Promise<{ routine: RoutineSummary | null; error: string | null }> => {
      if (!user) {
        return { routine: null, error: 'Debes iniciar sesión.' };
      }
      const trimmed = name.trim();
      if (!trimmed) {
        return { routine: null, error: 'Ingresa un nombre para la rutina.' };
      }

      const { data, error: insertError } = await supabase
        .from('routines')
        .insert({ user_id: user.id, name: trimmed })
        .select('id, user_id, name, created_at')
        .single();

      if (insertError || !data) {
        return {
          routine: null,
          error: 'No se pudo crear la rutina. Inténtalo de nuevo.',
        };
      }

      const summary: RoutineSummary = {
        ...(data as Routine),
        exercise_count: 0,
        muscle_groups: [],
      };
      setRoutines((prev) => [summary, ...prev]);
      return { routine: summary, error: null };
    },
    [user]
  );

  const deleteRoutine = useCallback(
    async (routineId: string): Promise<{ error: string | null }> => {
      if (!user) {
        return { error: 'Debes iniciar sesión.' };
      }

      const { error: deleteError } = await supabase
        .from('routines')
        .delete()
        .eq('id', routineId)
        .eq('user_id', user.id);

      if (deleteError) {
        return { error: 'No se pudo eliminar la rutina.' };
      }

      setRoutines((prev) => prev.filter((item) => item.id !== routineId));
      return { error: null };
    },
    [user]
  );

  const refetch = useCallback(() => fetchRoutines('initial'), [fetchRoutines]);
  const refresh = useCallback(() => fetchRoutines('refresh'), [fetchRoutines]);
  const silentRefresh = useCallback(() => fetchRoutines('silent'), [fetchRoutines]);

  return {
    routines,
    loading,
    refreshing,
    error,
    refetch,
    refresh,
    silentRefresh,
    createRoutine,
    deleteRoutine,
  };
}
