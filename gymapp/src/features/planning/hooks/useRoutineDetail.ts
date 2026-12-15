import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type {
  Exercise,
  Routine,
  RoutineExerciseWithExercise,
} from '@/lib/types';

interface RawRoutineExerciseRow {
  id: string;
  routine_id: string;
  exercise_id: string;
  position: number;
  sets: number;
  reps: number;
  exercise: Exercise | Exercise[] | null;
}

function normalizeRows(
  rows: RawRoutineExerciseRow[]
): RoutineExerciseWithExercise[] {
  const result: RoutineExerciseWithExercise[] = [];
  for (const row of rows) {
    const ex = Array.isArray(row.exercise) ? row.exercise[0] : row.exercise;
    if (!ex) continue;
    result.push({
      id: row.id,
      routine_id: row.routine_id,
      exercise_id: row.exercise_id,
      position: row.position,
      sets: row.sets,
      reps: row.reps,
      exercise: ex,
    });
  }
  return result.sort((a, b) => a.position - b.position);
}

export function useRoutineDetail(routineId: string | undefined) {
  const [routine, setRoutine] = useState<Routine | null>(null);
  const [items, setItems] = useState<RoutineExerciseWithExercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const fetchDetail = useCallback(
    async (isRefresh = false) => {
      if (!routineId) {
        setError('Rutina no válida.');
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const [routineRes, itemsRes] = await Promise.all([
        supabase
          .from('routines')
          .select('id, user_id, name, created_at')
          .eq('id', routineId)
          .single(),
        supabase
          .from('routine_exercises')
          .select(
            'id, routine_id, exercise_id, position, sets, reps, exercise:exercises(id, name, muscle_group, image_url, created_at)'
          )
          .eq('routine_id', routineId)
          .order('position', { ascending: true }),
      ]);

      if (routineRes.error || !routineRes.data) {
        setError('No se encontró la rutina solicitada.');
      } else if (itemsRes.error) {
        setRoutine(routineRes.data as Routine);
        setError('No se pudieron cargar los ejercicios de la rutina.');
      } else {
        setRoutine(routineRes.data as Routine);
        const rows = (itemsRes.data ?? []) as unknown as RawRoutineExerciseRow[];
        setItems(normalizeRows(rows));
      }

      setLoading(false);
      setRefreshing(false);
    },
    [routineId]
  );

  useEffect(() => {
    fetchDetail(false);
  }, [fetchDetail]);

  const renameRoutine = useCallback(
    async (newName: string): Promise<{ error: string | null }> => {
      if (!routineId) return { error: 'Rutina no válida.' };
      const trimmed = newName.trim();
      if (!trimmed) return { error: 'El nombre no puede estar vacío.' };

      const { error: updateError } = await supabase
        .from('routines')
        .update({ name: trimmed })
        .eq('id', routineId);

      if (updateError) {
        return { error: 'No se pudo actualizar el nombre de la rutina.' };
      }

      setRoutine((prev) => (prev ? { ...prev, name: trimmed } : prev));
      return { error: null };
    },
    [routineId]
  );

  const addExercise = useCallback(
    async (
      exercise: Exercise,
      sets = 3,
      reps = 10
    ): Promise<{ error: string | null }> => {
      if (!routineId) return { error: 'Rutina no válida.' };

      const nextPosition =
        items.length > 0
          ? Math.max(...items.map((item) => item.position)) + 1
          : 0;

      const { data, error: insertError } = await supabase
        .from('routine_exercises')
        .insert({
          routine_id: routineId,
          exercise_id: exercise.id,
          position: nextPosition,
          sets,
          reps,
        })
        .select('id, routine_id, exercise_id, position, sets, reps')
        .single();

      if (insertError || !data) {
        return { error: 'No se pudo agregar el ejercicio a la rutina.' };
      }

      const created: RoutineExerciseWithExercise = {
        id: data.id,
        routine_id: data.routine_id,
        exercise_id: data.exercise_id,
        position: data.position,
        sets: data.sets,
        reps: data.reps,
        exercise,
      };
      setItems((prev) => [...prev, created]);
      return { error: null };
    },
    [routineId, items]
  );

  const updateSetsReps = useCallback(
    async (
      itemId: string,
      sets: number,
      reps: number
    ): Promise<{ error: string | null }> => {
      const safeSets = Math.max(1, Math.min(30, Math.round(sets)));
      const safeReps = Math.max(1, Math.min(200, Math.round(reps)));

      setSavingId(itemId);
      const { error: updateError } = await supabase
        .from('routine_exercises')
        .update({ sets: safeSets, reps: safeReps })
        .eq('id', itemId);
      setSavingId(null);

      if (updateError) {
        return { error: 'No se pudieron guardar las series y repeticiones.' };
      }

      setItems((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? { ...item, sets: safeSets, reps: safeReps }
            : item
        )
      );
      return { error: null };
    },
    []
  );

  const removeExercise = useCallback(
    async (itemId: string): Promise<{ error: string | null }> => {
      setSavingId(itemId);
      const { error: deleteError } = await supabase
        .from('routine_exercises')
        .delete()
        .eq('id', itemId);
      setSavingId(null);

      if (deleteError) {
        return { error: 'No se pudo quitar el ejercicio de la rutina.' };
      }

      const remaining = items
        .filter((item) => item.id !== itemId)
        .map((item, idx) => ({ ...item, position: idx }));
      setItems(remaining);

      await Promise.all(
        remaining.map((item) =>
          supabase
            .from('routine_exercises')
            .update({ position: item.position })
            .eq('id', item.id)
        )
      );

      return { error: null };
    },
    [items]
  );

  const moveExercise = useCallback(
    async (
      index: number,
      direction: 'up' | 'down'
    ): Promise<{ error: string | null }> => {
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= items.length) {
        return { error: null };
      }

      const reordered = [...items];
      const [moved] = reordered.splice(index, 1);
      reordered.splice(targetIndex, 0, moved);

      const withPositions = reordered.map((item, idx) => ({
        ...item,
        position: idx,
      }));
      const previous = items;
      setItems(withPositions);

      const updates = await Promise.all(
        withPositions.map((item) =>
          supabase
            .from('routine_exercises')
            .update({ position: item.position })
            .eq('id', item.id)
        )
      );

      const failed = updates.find((res) => res.error);
      if (failed) {
        setItems(previous);
        return { error: 'No se pudo guardar el nuevo orden de ejercicios.' };
      }

      return { error: null };
    },
    [items]
  );

  const refetch = useCallback(() => fetchDetail(false), [fetchDetail]);
  const refresh = useCallback(() => fetchDetail(true), [fetchDetail]);

  return {
    routine,
    items,
    loading,
    refreshing,
    error,
    savingId,
    refetch,
    refresh,
    renameRoutine,
    addExercise,
    updateSetsReps,
    removeExercise,
    moveExercise,
  };
}
