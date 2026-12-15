import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useWeekTasks } from '@/features/planning/hooks/useWeekTasks';
import { useRoutines } from '@/features/planning/hooks/useRoutines';
import { TaskFormModal } from '@/features/planning/components/TaskFormModal';
import { ExerciseImage } from '@/components/ExerciseImage';
import { MuscleBadge } from '@/components/MuscleBadge';
import { EmptyState, ErrorState, LoadingView } from '@/components/ScreenState';
import {
  formatDayFullEs,
  formatDayLongEs,
  getTodayLocal,
  isValidDateString,
} from '@/lib/dates';
import { useTheme } from '@/lib/theme';
import type {
  Exercise,
  MuscleGroup,
  RoutineExerciseWithExercise,
  TaskType,
  WeekTaskWithRoutine,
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

interface DayDetailScreenProps {
  dateParam: string | undefined;
}

export default function DayDetailScreen({ dateParam }: DayDetailScreenProps) {
  const theme = useTheme();
  const router = useRouter();

  const dateStr =
    dateParam && isValidDateString(dateParam) ? dateParam : getTodayLocal();

  const {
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
  } = useWeekTasks(dateStr, dateStr);

  const { routines, silentRefresh: refreshRoutines } = useRoutines();

  const gymTask = useMemo(
    () =>
      tasks.find((t) => t.type === 'gym' && t.routine_id) ??
      tasks.find((t) => t.type === 'gym') ??
      null,
    [tasks]
  );

  const activeRoutineId = gymTask?.routine_id ?? null;

  const [previewExercises, setPreviewExercises] = useState<
    RoutineExerciseWithExercise[]
  >([]);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const [taskModalVisible, setTaskModalVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<WeekTaskWithRoutine | null>(
    null
  );
  const [routinePickerVisible, setRoutinePickerVisible] = useState(false);
  const [switchingRoutine, setSwitchingRoutine] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const loadRoutinePreview = useCallback(async (routineId: string | null) => {
    if (!routineId) {
      setPreviewExercises([]);
      return;
    }

    setLoadingPreview(true);
    const { data, error: previewError } = await supabase
      .from('routine_exercises')
      .select(
        'id, routine_id, exercise_id, position, sets, reps, exercise:exercises(id, name, muscle_group, image_url, created_at)'
      )
      .eq('routine_id', routineId)
      .order('position', { ascending: true });

    if (!previewError && data) {
      const rows = data as unknown as RawRoutineExerciseRow[];
      const mapped: RoutineExerciseWithExercise[] = [];
      for (const row of rows) {
        const ex = Array.isArray(row.exercise) ? row.exercise[0] : row.exercise;
        if (!ex) continue;
        mapped.push({
          id: row.id,
          routine_id: row.routine_id,
          exercise_id: row.exercise_id,
          position: row.position,
          sets: row.sets,
          reps: row.reps,
          exercise: ex,
        });
      }
      setPreviewExercises(mapped);
    } else {
      setPreviewExercises([]);
    }
    setLoadingPreview(false);
  }, []);

  useEffect(() => {
    loadRoutinePreview(activeRoutineId);
  }, [activeRoutineId, loadRoutinePreview]);

  useFocusEffect(
    useCallback(() => {
      silentRefresh();
      refreshRoutines();
      loadRoutinePreview(activeRoutineId);
    }, [silentRefresh, refreshRoutines, loadRoutinePreview, activeRoutineId])
  );

  const previewMuscleGroups = useMemo<MuscleGroup[]>(() => {
    const set = new Set<MuscleGroup>();
    for (const item of previewExercises) {
      set.add(item.exercise.muscle_group);
    }
    return Array.from(set);
  }, [previewExercises]);

  const handleSaveTask = async (data: {
    title: string;
    type: TaskType;
    routine_id: string | null;
  }) => {
    if (editingTask) {
      return updateTask(editingTask.id, data);
    }
    return createTask({
      task_date: dateStr,
      title: data.title,
      type: data.type,
      routine_id: data.routine_id,
    });
  };

  const handleToggleTask = async (task: WeekTaskWithRoutine) => {
    if (task.type === 'general') {
      const res = await toggleGeneralTask(task);
      if (res.error) Alert.alert('Error', res.error);
      return;
    }

    if (task.completed) {
      setStatusBanner('Esta sesión de gym ya fue completada.');
      return;
    }

    const res = await completeGymTask(task);
    if (res.error) {
      Alert.alert('No se pudo completar', res.error);
      return;
    }

    setStatusBanner(
      '¡Entrenamiento completado! Tu sesión y puntos musculares fueron registrados.'
    );
  };

  const confirmDeleteTask = (task: WeekTaskWithRoutine) => {
    Alert.alert(
      'Eliminar tarea',
      `¿Seguro que deseas eliminar "${task.title}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            const res = await deleteTask(task.id);
            if (res.error) Alert.alert('Error', res.error);
          },
        },
      ]
    );
  };

  const handlePickRoutineForDay = async (routineId: string, name: string) => {
    setSwitchingRoutine(true);
    let res: { error: string | null };

    if (gymTask) {
      res = await updateTask(gymTask.id, {
        type: 'gym',
        routine_id: routineId,
      });
    } else {
      res = await createTask({
        task_date: dateStr,
        title: `Gym: ${name}`,
        type: 'gym',
        routine_id: routineId,
      });
    }

    setSwitchingRoutine(false);
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }

    setRoutinePickerVisible(false);
    await loadRoutinePreview(routineId);
  };

  const handleFullRefresh = useCallback(async () => {
    await Promise.all([refresh(), loadRoutinePreview(activeRoutineId)]);
  }, [refresh, loadRoutinePreview, activeRoutineId]);

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
        <Stack.Screen options={{ title: formatDayLongEs(dateStr) }} />
        <LoadingView message="Cargando detalle del día..." />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
        <Stack.Screen options={{ title: formatDayLongEs(dateStr) }} />
        <ErrorState message={error} onRetry={refetch} />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ title: formatDayLongEs(dateStr) }} />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleFullRefresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      >
        <View style={styles.dateHeader}>
          <Text style={[styles.dateFull, { color: theme.colors.text }]}>
            {formatDayFullEs(dateStr)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Agregar tarea a este día"
            onPress={() => {
              setEditingTask(null);
              setTaskModalVisible(true);
            }}
            style={({ pressed }) => [
              styles.addTaskBtn,
              {
                backgroundColor: theme.colors.primary,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Ionicons name="add" size={18} color={theme.colors.onPrimary} />
            <Text
              style={[styles.addTaskBtnText, { color: theme.colors.onPrimary }]}
            >
              Tarea
            </Text>
          </Pressable>
        </View>

        {statusBanner ? (
          <View
            style={[
              styles.banner,
              {
                backgroundColor: theme.colors.successMuted,
                borderColor: theme.colors.success,
              },
            ]}
          >
            <Ionicons
              name="trophy-outline"
              size={18}
              color={theme.colors.success}
            />
            <Text style={[styles.bannerText, { color: theme.colors.text }]}>
              {statusBanner}
            </Text>
          </View>
        ) : null}

        {/* Sección: Tareas del día */}
        <View
          style={[
            styles.sectionCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Tareas del día ({tasks.length})
          </Text>

          {tasks.length === 0 ? (
            <Text
              style={[styles.emptyInline, { color: theme.colors.textSecondary }]}
            >
              No tienes tareas programadas para este día. Toca "+ Tarea" para
              agregar una.
            </Text>
          ) : (
            <View style={styles.tasksList}>
              {tasks.map((task) => {
                const isGym = task.type === 'gym';
                const isCompleting = completingTaskId === task.id;
                return (
                  <View
                    key={task.id}
                    style={[
                      styles.taskRow,
                      { borderTopColor: theme.colors.border },
                    ]}
                  >
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: task.completed }}
                      accessibilityLabel={`Marcar ${task.title}`}
                      disabled={isCompleting}
                      onPress={() => handleToggleTask(task)}
                      hitSlop={8}
                      style={[
                        styles.checkbox,
                        {
                          backgroundColor: task.completed
                            ? theme.colors.primary
                            : 'transparent',
                          borderColor: task.completed
                            ? theme.colors.primary
                            : isGym
                              ? theme.colors.accent
                              : theme.colors.textMuted,
                        },
                      ]}
                    >
                      {isCompleting ? (
                        <ActivityIndicator
                          size="small"
                          color={theme.colors.primary}
                        />
                      ) : task.completed ? (
                        <Ionicons
                          name="checkmark"
                          size={15}
                          color={theme.colors.onPrimary}
                        />
                      ) : null}
                    </Pressable>

                    <View style={styles.taskInfo}>
                      <Text
                        style={[
                          styles.taskTitle,
                          {
                            color: task.completed
                              ? theme.colors.textMuted
                              : theme.colors.text,
                            textDecorationLine: task.completed
                              ? 'line-through'
                              : 'none',
                          },
                        ]}
                      >
                        {task.title}
                      </Text>
                      {isGym ? (
                        <Text
                          style={[
                            styles.taskSub,
                            { color: theme.colors.accent },
                          ]}
                        >
                          {task.routine
                            ? `Gym · ${task.routine.name}`
                            : 'Gym · Sin rutina asignada'}
                        </Text>
                      ) : null}
                    </View>

                    <View style={styles.taskIcons}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Editar ${task.title}`}
                        onPress={() => {
                          setEditingTask(task);
                          setTaskModalVisible(true);
                        }}
                        hitSlop={6}
                        style={styles.iconBtn}
                      >
                        <Ionicons
                          name="create-outline"
                          size={18}
                          color={theme.colors.textSecondary}
                        />
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Eliminar ${task.title}`}
                        onPress={() => confirmDeleteTask(task)}
                        hitSlop={6}
                        style={styles.iconBtn}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={18}
                          color={theme.colors.error}
                        />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Sección: Vista previa de rutina del día */}
        <View
          style={[
            styles.sectionCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.routineHeaderRow}>
            <View style={styles.routineHeaderInfo}>
              <Text
                style={[styles.routineTag, { color: theme.colors.accent }]}
              >
                RUTINA DEL DÍA
              </Text>
              <Text
                style={[styles.sectionTitle, { color: theme.colors.text }]}
              >
                {gymTask?.routine?.name ?? 'Sin rutina asignada'}
              </Text>
            </View>

            <View style={styles.routineActionsRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cambiar rutina del día"
                onPress={() => setRoutinePickerVisible(true)}
                style={[
                  styles.outlineBtn,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="swap-horizontal-outline"
                  size={16}
                  color={theme.colors.text}
                />
                <Text
                  style={[styles.outlineBtnText, { color: theme.colors.text }]}
                >
                  {activeRoutineId ? 'Cambiar' : 'Elegir'}
                </Text>
              </Pressable>

              {activeRoutineId ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ir a editar rutina"
                  onPress={() =>
                    router.push({
                      pathname: '/routine/[id]',
                      params: { id: activeRoutineId },
                    })
                  }
                  style={[
                    styles.outlineBtn,
                    {
                      backgroundColor: theme.colors.primaryMuted,
                      borderColor: theme.colors.primary,
                    },
                  ]}
                >
                  <Ionicons
                    name="create-outline"
                    size={16}
                    color={theme.colors.primary}
                  />
                  <Text
                    style={[
                      styles.outlineBtnText,
                      { color: theme.colors.primary },
                    ]}
                  >
                    Editar
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {!activeRoutineId ? (
            <Text
              style={[styles.emptyInline, { color: theme.colors.textSecondary }]}
            >
              Elige una rutina para ver aquí la vista previa con las imágenes de
              tus ejercicios.
            </Text>
          ) : loadingPreview ? (
            <View style={styles.previewLoading}>
              <ActivityIndicator color={theme.colors.primary} />
            </View>
          ) : (
            <View style={styles.previewBody}>
              {previewMuscleGroups.length > 0 ? (
                <View style={styles.badgesWrap}>
                  {previewMuscleGroups.map((group) => (
                    <MuscleBadge key={group} group={group} compact />
                  ))}
                </View>
              ) : null}

              {previewExercises.length === 0 ? (
                <Text
                  style={[
                    styles.emptyInline,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  Esta rutina aún no tiene ejercicios. Toca "Editar" para
                  agregarlos.
                </Text>
              ) : (
                previewExercises.map((item, idx) => (
                  <View
                    key={item.id}
                    style={[
                      styles.previewRow,
                      {
                        backgroundColor: theme.colors.surfaceElevated,
                        borderColor: theme.colors.border,
                      },
                    ]}
                  >
                    <ExerciseImage
                      imageUrl={item.exercise.image_url}
                      muscleGroup={item.exercise.muscle_group}
                      size={66}
                      borderRadius={12}
                    />
                    <View style={styles.previewInfo}>
                      <Text
                        style={[
                          styles.previewName,
                          { color: theme.colors.text },
                        ]}
                        numberOfLines={2}
                      >
                        {idx + 1}. {item.exercise.name}
                      </Text>
                      <View style={styles.previewMetaRow}>
                        <MuscleBadge
                          group={item.exercise.muscle_group}
                          compact
                        />
                        <Text
                          style={[
                            styles.previewSets,
                            { color: theme.colors.textSecondary },
                          ]}
                        >
                          {item.sets} × {item.reps}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}
        </View>
      </ScrollView>

      <TaskFormModal
        visible={taskModalVisible}
        taskDate={dateStr}
        initialTask={editingTask}
        routines={routines}
        onClose={() => setTaskModalVisible(false)}
        onSave={handleSaveTask}
      />

      {/* Modal: Elegir o cambiar rutina del día */}
      <Modal
        visible={routinePickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!switchingRoutine) setRoutinePickerVisible(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
                Elegir rutina del día
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar selector de rutina"
                disabled={switchingRoutine}
                onPress={() => setRoutinePickerVisible(false)}
                hitSlop={10}
              >
                <Ionicons
                  name="close"
                  size={22}
                  color={theme.colors.textSecondary}
                />
              </Pressable>
            </View>

            {routines.length === 0 ? (
              <EmptyState
                icon="barbell-outline"
                title="No tienes rutinas creadas"
                subtitle="Ve a la pestaña Rutinas para crear tu primera rutina."
                actionLabel="Ir a Rutinas"
                onAction={() => {
                  setRoutinePickerVisible(false);
                  router.push('/(tabs)/routines');
                }}
              />
            ) : (
              <ScrollView style={styles.modalScroll}>
                {routines.map((r) => {
                  const isCurrent = r.id === activeRoutineId;
                  return (
                    <Pressable
                      key={r.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Asignar rutina ${r.name}`}
                      disabled={switchingRoutine}
                      onPress={() => handlePickRoutineForDay(r.id, r.name)}
                      style={[
                        styles.pickerItem,
                        {
                          backgroundColor: isCurrent
                            ? theme.colors.primaryMuted
                            : theme.colors.surfaceElevated,
                          borderColor: isCurrent
                            ? theme.colors.primary
                            : theme.colors.border,
                        },
                      ]}
                    >
                      <View style={styles.pickerItemInfo}>
                        <Text
                          style={[
                            styles.pickerItemName,
                            { color: theme.colors.text },
                          ]}
                        >
                          {r.name}
                        </Text>
                        <Text
                          style={[
                            styles.pickerItemMeta,
                            { color: theme.colors.textSecondary },
                          ]}
                        >
                          {r.exercise_count}{' '}
                          {r.exercise_count === 1 ? 'ejercicio' : 'ejercicios'}
                        </Text>
                      </View>
                      {isCurrent ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={22}
                          color={theme.colors.primary}
                        />
                      ) : (
                        <Ionicons
                          name="chevron-forward"
                          size={18}
                          color={theme.colors.textMuted}
                        />
                      )}
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },
  dateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  dateFull: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
  },
  addTaskBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  addTaskBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  sectionCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  emptyInline: {
    fontSize: 14,
    lineHeight: 20,
  },
  tasksList: {
    gap: 6,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskInfo: {
    flex: 1,
    gap: 2,
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  taskSub: {
    fontSize: 12,
    fontWeight: '600',
  },
  taskIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: {
    padding: 6,
  },
  routineHeaderRow: {
    gap: 10,
  },
  routineHeaderInfo: {
    gap: 2,
  },
  routineTag: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  routineActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  outlineBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  previewLoading: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  previewBody: {
    gap: 10,
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  previewInfo: {
    flex: 1,
    gap: 6,
  },
  previewName: {
    fontSize: 15,
    fontWeight: '700',
  },
  previewMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  previewSets: {
    fontSize: 13,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    gap: 14,
    maxHeight: '78%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  modalScroll: {
    maxHeight: 320,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  pickerItemInfo: {
    flex: 1,
    gap: 2,
  },
  pickerItemName: {
    fontSize: 15,
    fontWeight: '700',
  },
  pickerItemMeta: {
    fontSize: 12,
  },
});
