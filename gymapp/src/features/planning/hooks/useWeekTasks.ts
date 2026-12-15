import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/planning/auth/AuthProvider';
import type { Routine, TaskType, WeekTaskWithRoutine } from '@/lib/types';

interface RawTaskRow {
  id: string;
  user_id: string;
  task_date: string;
  title: string;
  type: TaskType;
  completed: boolean;
  routine_id: string | null;
  created_at: string;
  routine: Pick<Routine, 'id' | 'name'> | Array<Pick<Routine, 'id' | 'name'>> | null;
}

function mapTask(row: RawTaskRow): WeekTaskWithRoutine {
  const routine = Array.isArray(row.routine) ? row.routine[0] ?? null : row.routine ?? null;
  return {
    id: row.id,
    user_id: row.user_id,
    task_date: row.task_date,
    title: row.title,
    type: row.type,
    completed: row.completed,
    routine_id: row.routine_id,
    created_at: row.created_at,
    routine,
  };
}

export interface TaskInput {
  task_date: string;
  title: string;
  type: TaskType;
  routine_id: string | null;
}

export function useWeekTasks(startDate: string, endDate: string) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<WeekTaskWithRoutine[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null);

  const fetchTasks = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      if (!user) {
        setTasks([]);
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
        .from('week_tasks')
        .select(
          'id, user_id, task_date, title, type, completed, routine_id, created_at, routine:routines(id, name)'
        )
        .eq('user_id', user.id)
        .gte('task_date', startDate)
        .lte('task_date', endDate)
        .order('task_date', { ascending: true })
        .order('created_at', { ascending: true });

      if (fetchError) {
        setError('No se pudieron cargar las tareas. Inténtalo de nuevo.');
      } else {
        const rows = (data ?? []) as unknown as RawTaskRow[];
        setTasks(rows.map(mapTask));
      }

      setLoading(false);
      setRefreshing(false);
    },
    [user, startDate, endDate]
  );

  useEffect(() => {
    fetchTasks('initial');
  }, [fetchTasks]);

  const createTask = useCallback(
    async (input: TaskInput): Promise<{ error: string | null }> => {
      if (!user) return { error: 'Debes iniciar sesión.' };
      const title = input.title.trim();
      if (!title) return { error: 'Escribe un título para la tarea.' };

      const { data, error: insertError } = await supabase
        .from('week_tasks')
        .insert({
          user_id: user.id,
          task_date: input.task_date,
          title,
          type: input.type,
          routine_id: input.type === 'gym' ? input.routine_id : null,
        })
        .select(
          'id, user_id, task_date, title, type, completed, routine_id, created_at, routine:routines(id, name)'
        )
        .single();

      if (insertError || !data) {
        return { error: 'No se pudo crear la tarea. Inténtalo de nuevo.' };
      }

      const created = mapTask(data as unknown as RawTaskRow);
      setTasks((prev) => [...prev, created]);
      return { error: null };
    },
    [user]
  );

  const updateTask = useCallback(
    async (
      taskId: string,
      updates: Partial<Pick<TaskInput, 'title' | 'type' | 'routine_id'>>
    ): Promise<{ error: string | null }> => {
      if (!user) return { error: 'Debes iniciar sesión.' };

      const payload: Record<string, unknown> = {};
      if (updates.title !== undefined) {
        const trimmed = updates.title.trim();
        if (!trimmed) return { error: 'El título no puede estar vacío.' };
        payload.title = trimmed;
      }
      if (updates.type !== undefined) {
        payload.type = updates.type;
        if (updates.type === 'general') {
          payload.routine_id = null;
        }
      }
      if (updates.routine_id !== undefined && updates.type !== 'general') {
        payload.routine_id = updates.routine_id;
      }

      const { data, error: updateError } = await supabase
        .from('week_tasks')
        .update(payload)
        .eq('id', taskId)
        .eq('user_id', user.id)
        .select(
          'id, user_id, task_date, title, type, completed, routine_id, created_at, routine:routines(id, name)'
        )
        .single();

      if (updateError || !data) {
        return { error: 'No se pudo actualizar la tarea.' };
      }

      const mapped = mapTask(data as unknown as RawTaskRow);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? mapped : t)));
      return { error: null };
    },
    [user]
  );

  const deleteTask = useCallback(
    async (taskId: string): Promise<{ error: string | null }> => {
      if (!user) return { error: 'Debes iniciar sesión.' };

      const { error: deleteError } = await supabase
        .from('week_tasks')
        .delete()
        .eq('id', taskId)
        .eq('user_id', user.id);

      if (deleteError) {
        return { error: 'No se pudo eliminar la tarea.' };
      }

      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      return { error: null };
    },
    [user]
  );

  const toggleGeneralTask = useCallback(
    async (task: WeekTaskWithRoutine): Promise<{ error: string | null }> => {
      if (!user) return { error: 'Debes iniciar sesión.' };
      if (task.type !== 'general') {
        return { error: 'Las tareas de gym se completan con complete_gym_task.' };
      }

      const nextCompleted = !task.completed;
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...t, completed: nextCompleted } : t
        )
      );

      const { error: updateError } = await supabase
        .from('week_tasks')
        .update({ completed: nextCompleted })
        .eq('id', task.id)
        .eq('user_id', user.id);

      if (updateError) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === task.id ? { ...t, completed: task.completed } : t
          )
        );
        return { error: 'No se pudo actualizar el estado de la tarea.' };
      }

      return { error: null };
    },
    [user]
  );

  /**
   * Contrato oficial con Dev B: completa una tarea de tipo 'gym' mediante la
   * función RPC complete_gym_task (marca completed, crea workout_sessions y suma muscle_progress).
   */
  const completeGymTask = useCallback(
    async (task: WeekTaskWithRoutine): Promise<{ sessionId: string | null; error: string | null }> => {
      if (!user) return { sessionId: null, error: 'Debes iniciar sesión.' };
      if (task.type !== 'gym') {
        return { sessionId: null, error: 'La tarea seleccionada no es de tipo gym.' };
      }
      if (task.completed) {
        return { sessionId: null, error: 'Esta tarea de gym ya estaba completada.' };
      }

      setCompletingTaskId(task.id);
      const { data, error: rpcError } = await supabase.rpc('complete_gym_task', {
        p_task_id: task.id,
      });
      setCompletingTaskId(null);

      if (rpcError) {
        const msg = rpcError.message || 'No se pudo completar el entrenamiento.';
        return { sessionId: null, error: msg };
      }

      await fetchTasks('silent');
      return { sessionId: (data as string | null) ?? null, error: null };
    },
    [user, fetchTasks]
  );

  const refetch = useCallback(() => fetchTasks('initial'), [fetchTasks]);
  const refresh = useCallback(() => fetchTasks('refresh'), [fetchTasks]);
  const silentRefresh = useCallback(() => fetchTasks('silent'), [fetchTasks]);

  return {
    tasks,
    loading,
    refreshing,
    error,
    completingTaskId,
    refetch,
    refresh,
    silentRefresh,
    createTask,
    updateTask,
    deleteTask,
    toggleGeneralTask,
    completeGymTask,
  };
}
