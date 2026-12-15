import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useWeekTasks } from '@/features/planning/hooks/useWeekTasks';
import { useRoutines } from '@/features/planning/hooks/useRoutines';
import { TaskFormModal } from '@/features/planning/components/TaskFormModal';
import { ErrorState, LoadingView } from '@/components/ScreenState';
import {
  addDays,
  formatDayNumber,
  formatDayShortEs,
  formatWeekRangeEs,
  getTodayLocal,
  getWeekDays,
  getWeekStartMonday,
} from '@/lib/dates';
import { useTheme } from '@/lib/theme';
import type { TaskType, WeekTaskWithRoutine } from '@/lib/types';

export default function WeekScreen() {
  const theme = useTheme();
  const router = useRouter();

  const today = getTodayLocal();
  const currentWeekMonday = getWeekStartMonday(today);
  const [weekStart, setWeekStart] = useState(currentWeekMonday);

  const weekDays = useMemo(() => getWeekDays(weekStart), [weekStart]);
  const weekEnd = weekDays[6];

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
  } = useWeekTasks(weekStart, weekEnd);

  const { routines, silentRefresh: refreshRoutines } = useRoutines();

  const [modalVisible, setModalVisible] = useState(false);
  const [activeDate, setActiveDate] = useState(today);
  const [editingTask, setEditingTask] = useState<WeekTaskWithRoutine | null>(
    null
  );

  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const bannerOpacity = useRef(new Animated.Value(0)).current;
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showFeedback = useCallback(
    (message: string) => {
      if (bannerTimer.current) {
        clearTimeout(bannerTimer.current);
      }
      setFeedbackBanner(message);
      bannerOpacity.setValue(0);
      Animated.timing(bannerOpacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }).start();

      bannerTimer.current = setTimeout(() => {
        Animated.timing(bannerOpacity, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }).start(() => setFeedbackBanner(null));
      }, 3200);
    },
    [bannerOpacity]
  );

  useFocusEffect(
    useCallback(() => {
      silentRefresh();
      refreshRoutines();
    }, [silentRefresh, refreshRoutines])
  );

  const tasksByDate = useMemo(() => {
    const grouped: Record<string, WeekTaskWithRoutine[]> = {};
    for (const day of weekDays) {
      grouped[day] = [];
    }
    for (const task of tasks) {
      if (!grouped[task.task_date]) {
        grouped[task.task_date] = [];
      }
      grouped[task.task_date].push(task);
    }
    return grouped;
  }, [tasks, weekDays]);

  const openAddTask = (dateStr: string) => {
    setActiveDate(dateStr);
    setEditingTask(null);
    setModalVisible(true);
  };

  const openEditTask = (task: WeekTaskWithRoutine) => {
    setActiveDate(task.task_date);
    setEditingTask(task);
    setModalVisible(true);
  };

  const handleSaveTask = async (data: {
    title: string;
    type: TaskType;
    routine_id: string | null;
  }) => {
    if (editingTask) {
      return updateTask(editingTask.id, data);
    }
    return createTask({
      task_date: activeDate,
      title: data.title,
      type: data.type,
      routine_id: data.routine_id,
    });
  };

  const handleToggleTask = async (task: WeekTaskWithRoutine) => {
    if (task.type === 'general') {
      const res = await toggleGeneralTask(task);
      if (res.error) {
        Alert.alert('Error', res.error);
      }
      return;
    }

    if (task.completed) {
      showFeedback('Esta sesión de gym ya quedó registrada.');
      return;
    }

    const res = await completeGymTask(task);
    if (res.error) {
      Alert.alert('No se pudo completar', res.error);
      return;
    }

    showFeedback(
      task.routine
        ? `¡Entrenamiento "${task.routine.name}" completado! Progreso registrado.`
        : '¡Entrenamiento de gym completado y registrado!'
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
            if (res.error) {
              Alert.alert('Error', res.error);
            }
          },
        },
      ]
    );
  };

  const isCurrentWeek = weekStart === currentWeekMonday;

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.colors.background }]}
    >
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <View>
            <Text style={[styles.title, { color: theme.colors.text }]}>
              Semana
            </Text>
            <Text
              style={[styles.subtitle, { color: theme.colors.textSecondary }]}
            >
              Toca un día para ver su detalle
            </Text>
          </View>
          {!isCurrentWeek ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Volver a la semana actual"
              onPress={() => setWeekStart(currentWeekMonday)}
              style={[
                styles.todayPill,
                {
                  backgroundColor: theme.colors.primaryMuted,
                  borderColor: theme.colors.primary,
                },
              ]}
            >
              <Text
                style={[styles.todayPillText, { color: theme.colors.primary }]}
              >
                Hoy
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View
          style={[
            styles.weekNav,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Semana anterior"
            onPress={() => setWeekStart((prev) => addDays(prev, -7))}
            hitSlop={10}
            style={styles.weekArrow}
          >
            <Ionicons
              name="chevron-back"
              size={22}
              color={theme.colors.text}
            />
          </Pressable>

          <Text style={[styles.weekRangeText, { color: theme.colors.text }]}>
            {formatWeekRangeEs(weekStart)}
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Semana siguiente"
            onPress={() => setWeekStart((prev) => addDays(prev, 7))}
            hitSlop={10}
            style={styles.weekArrow}
          >
            <Ionicons
              name="chevron-forward"
              size={22}
              color={theme.colors.text}
            />
          </Pressable>
        </View>
      </View>

      {feedbackBanner ? (
        <Animated.View
          style={[
            styles.feedbackBanner,
            {
              opacity: bannerOpacity,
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
          <Text style={[styles.feedbackText, { color: theme.colors.text }]}>
            {feedbackBanner}
          </Text>
        </Animated.View>
      ) : null}

      {loading ? (
        <LoadingView message="Cargando tareas de la semana..." />
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={theme.colors.primary}
              colors={[theme.colors.primary]}
            />
          }
        >
          {weekDays.map((dateStr) => {
            const isToday = dateStr === today;
            const dayTasks = tasksByDate[dateStr] ?? [];

            return (
              <View
                key={dateStr}
                style={[
                  styles.dayCard,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: isToday
                      ? theme.colors.primary
                      : theme.colors.border,
                  },
                ]}
              >
                <View style={styles.dayHeader}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Abrir detalle de ${formatDayShortEs(dateStr)} ${formatDayNumber(dateStr)}`}
                    onPress={() =>
                      router.push({
                        pathname: '/day/[date]',
                        params: { date: dateStr },
                      })
                    }
                    style={styles.dayHeaderPress}
                  >
                    <View
                      style={[
                        styles.dayDateBadge,
                        {
                          backgroundColor: isToday
                            ? theme.colors.primary
                            : theme.colors.surfaceElevated,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayShort,
                          {
                            color: isToday
                              ? theme.colors.onPrimary
                              : theme.colors.textSecondary,
                          },
                        ]}
                      >
                        {formatDayShortEs(dateStr)}
                      </Text>
                      <Text
                        style={[
                          styles.dayNum,
                          {
                            color: isToday
                              ? theme.colors.onPrimary
                              : theme.colors.text,
                          },
                        ]}
                      >
                        {formatDayNumber(dateStr)}
                      </Text>
                    </View>

                    <View style={styles.dayTitleWrap}>
                      <View style={styles.dayTitleTop}>
                        <Text
                          style={[
                            styles.dayStatusText,
                            { color: theme.colors.text },
                          ]}
                        >
                          {dayTasks.length === 0
                            ? 'Sin tareas'
                            : dayTasks.length === 1
                              ? '1 tarea'
                              : `${dayTasks.length} tareas`}
                        </Text>
                        {isToday ? (
                          <View
                            style={[
                              styles.hoyTag,
                              { backgroundColor: theme.colors.primaryMuted },
                            ]}
                          >
                            <Text
                              style={[
                                styles.hoyTagText,
                                { color: theme.colors.primary },
                              ]}
                            >
                              HOY
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text
                        style={[
                          styles.dayHint,
                          { color: theme.colors.textMuted },
                        ]}
                      >
                        Ver detalle del día →
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Agregar tarea al ${formatDayShortEs(dateStr)} ${formatDayNumber(dateStr)}`}
                    onPress={() => openAddTask(dateStr)}
                    style={({ pressed }) => [
                      styles.addDayBtn,
                      {
                        backgroundColor: theme.colors.surfaceElevated,
                        borderColor: theme.colors.border,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <Ionicons
                      name="add"
                      size={20}
                      color={theme.colors.primary}
                    />
                  </Pressable>
                </View>

                {dayTasks.length > 0 ? (
                  <View
                    style={[
                      styles.tasksList,
                      { borderTopColor: theme.colors.border },
                    ]}
                  >
                    {dayTasks.map((task) => {
                      const isCompleting = completingTaskId === task.id;
                      const isGym = task.type === 'gym';
                      return (
                        <View key={task.id} style={styles.taskRow}>
                          <Pressable
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: task.completed }}
                            accessibilityLabel={
                              task.completed
                                ? `${task.title} completada`
                                : `Marcar ${task.title} como completada`
                            }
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
                              <View style={styles.gymMetaRow}>
                                <View
                                  style={[
                                    styles.gymBadge,
                                    {
                                      backgroundColor: theme.colors.accentMuted,
                                    },
                                  ]}
                                >
                                  <Ionicons
                                    name="barbell-outline"
                                    size={12}
                                    color={theme.colors.accent}
                                  />
                                  <Text
                                    style={[
                                      styles.gymBadgeText,
                                      { color: theme.colors.accent },
                                    ]}
                                  >
                                    GYM
                                  </Text>
                                </View>
                                {task.routine ? (
                                  <Text
                                    style={[
                                      styles.routineLinkText,
                                      { color: theme.colors.textSecondary },
                                    ]}
                                    numberOfLines={1}
                                  >
                                    {task.routine.name}
                                  </Text>
                                ) : null}
                              </View>
                            ) : null}
                          </View>

                          <View style={styles.taskActions}>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Editar tarea ${task.title}`}
                              onPress={() => openEditTask(task)}
                              hitSlop={6}
                              style={styles.taskIconBtn}
                            >
                              <Ionicons
                                name="create-outline"
                                size={17}
                                color={theme.colors.textSecondary}
                              />
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Eliminar tarea ${task.title}`}
                              onPress={() => confirmDeleteTask(task)}
                              hitSlop={6}
                              style={styles.taskIconBtn}
                            >
                              <Ionicons
                                name="trash-outline"
                                size={17}
                                color={theme.colors.error}
                              />
                            </Pressable>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            );
          })}
        </ScrollView>
      )}

      <TaskFormModal
        visible={modalVisible}
        taskDate={activeDate}
        initialTask={editingTask}
        routines={routines}
        onClose={() => setModalVisible(false)}
        onSave={handleSaveTask}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 12,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  todayPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 9999,
    borderWidth: 1,
  },
  todayPillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  weekNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  weekArrow: {
    padding: 6,
  },
  weekRangeText: {
    fontSize: 15,
    fontWeight: '700',
  },
  feedbackBanner: {
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  feedbackText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  scrollContent: {
    padding: 16,
    paddingTop: 4,
    gap: 12,
    paddingBottom: 28,
  },
  dayCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    gap: 12,
  },
  dayHeaderPress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dayDateBadge: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayShort: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  dayNum: {
    fontSize: 17,
    fontWeight: '800',
  },
  dayTitleWrap: {
    flex: 1,
    gap: 2,
  },
  dayTitleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dayStatusText: {
    fontSize: 15,
    fontWeight: '700',
  },
  hoyTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  hoyTagText: {
    fontSize: 10,
    fontWeight: '800',
  },
  dayHint: {
    fontSize: 12,
  },
  addDayBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tasksList: {
    borderTopWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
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
    gap: 4,
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  gymMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  gymBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  gymBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  routineLinkText: {
    fontSize: 12,
    flex: 1,
  },
  taskActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  taskIconBtn: {
    padding: 6,
  },
});
