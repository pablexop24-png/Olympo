import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/planning/auth/AuthProvider';
import {
  MUSCLE_GROUPS,
  type MuscleGroup,
  type WorkoutSession,
} from '@/lib/types';

interface RawSessionRow {
  id: string;
  user_id: string;
  session_date: string;
  routine_id: string | null;
  task_id: string | null;
  muscle_groups: string[] | null;
  created_at: string;
}

const VALID_MUSCLE_GROUP_SET = new Set<string>(MUSCLE_GROUPS);

function mapSession(row: RawSessionRow): WorkoutSession {
  const groups = Array.isArray(row.muscle_groups)
    ? row.muscle_groups.filter((g): g is MuscleGroup =>
        VALID_MUSCLE_GROUP_SET.has(g)
      )
    : [];

  return {
    id: row.id,
    user_id: row.user_id,
    session_date: row.session_date,
    routine_id: row.routine_id,
    task_id: row.task_id,
    muscle_groups: groups,
    created_at: row.created_at,
  };
}

export interface UseSessionsOptions {
  refreshOnFocus?: boolean;
}

export function useSessions(options: UseSessionsOptions = {}) {
  const { refreshOnFocus = true } = options;
  const { user } = useAuth();
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasLoadedOnceRef = useRef(false);
  const requestIdRef = useRef(0);

  const fetchSessions = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      const requestId = ++requestIdRef.current;

      if (!user) {
        setSessions([]);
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
        .from('workout_sessions')
        .select(
          'id, user_id, session_date, routine_id, task_id, muscle_groups, created_at'
        )
        .eq('user_id', user.id)
        .order('session_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (requestId !== requestIdRef.current) {
        return;
      }

      if (fetchError) {
        setError('No se pudieron cargar tus entrenamientos. Inténtalo de nuevo.');
      } else {
        const rows = (data ?? []) as unknown as RawSessionRow[];
        setSessions(rows.map(mapSession));
      }

      hasLoadedOnceRef.current = true;
      setLoading(false);
      setRefreshing(false);
    },
    [user]
  );

  useEffect(() => {
    hasLoadedOnceRef.current = false;
    fetchSessions('initial');
  }, [fetchSessions]);

  useFocusEffect(
    useCallback(() => {
      if (!refreshOnFocus || !hasLoadedOnceRef.current) {
        return;
      }
      fetchSessions('silent');
    }, [refreshOnFocus, fetchSessions])
  );

  const refetch = useCallback(() => fetchSessions('initial'), [fetchSessions]);
  const refresh = useCallback(() => fetchSessions('refresh'), [fetchSessions]);
  const silentRefresh = useCallback(
    () => fetchSessions('silent'),
    [fetchSessions]
  );

  return {
    sessions,
    loading,
    refreshing,
    error,
    refetch,
    refresh,
    silentRefresh,
  };
}
