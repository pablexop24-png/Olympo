import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Exercise } from '@/lib/types';

export function useExercises() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchExercises = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    const { data, error: fetchError } = await supabase
      .from('exercises')
      .select('id, name, muscle_group, image_url, created_at')
      .order('muscle_group', { ascending: true })
      .order('name', { ascending: true });

    if (fetchError) {
      setError('No se pudo cargar el catálogo de ejercicios. Inténtalo de nuevo.');
    } else {
      setExercises((data ?? []) as Exercise[]);
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    fetchExercises(false);
  }, [fetchExercises]);

  const refetch = useCallback(() => fetchExercises(false), [fetchExercises]);
  const refresh = useCallback(() => fetchExercises(true), [fetchExercises]);

  return {
    exercises,
    loading,
    refreshing,
    error,
    refetch,
    refresh,
  };
}
