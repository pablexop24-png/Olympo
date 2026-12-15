import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
import { useAuth } from '@/features/planning/auth/AuthProvider';
import { ErrorState } from '@/components/ScreenState';
import { formatDayLongEs, getTodayLocal } from '@/lib/dates';
import { useTheme } from '@/lib/theme';
import {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_COLORS,
  MUSCLE_GROUP_LABELS,
} from '@/lib/types';
import { Avatar } from './avatar/Avatar';
import {
  getAvatarRankSummary,
  getMuscleLevelProgress,
  pointsMapToLevels,
} from './avatar/levels';
import { AttendanceChartCard } from './components/AttendanceChartCard';
import { LevelUpBanner } from './components/LevelUpBanner';
import { MonthHeatmapCard } from './components/MonthHeatmapCard';
import { HomeSkeleton } from './components/ProgressSkeletons';
import { ReminderModal } from './components/ReminderModal';
import { StreakCard } from './components/StreakCard';
import { useLevelUpDetector } from './hooks/useLevelUpDetector';
import { useMuscleProgress } from './hooks/useMuscleProgress';
import { useSessions } from './hooks/useSessions';
import {
  DEFAULT_REMINDER_SETTINGS,
  configureNotificationHandler,
  loadReminderSettings,
  syncGymReminders,
  type GymReminderSettings,
} from './notifications/gymReminder';
import {
  countSessions,
  currentStreak,
  hasSessionOnDate,
  longestStreak,
} from './utils/stats';
import { syncStreakWidget } from './widget/widgetStorage';

function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { user } = useAuth();

  const [today, setToday] = useState<string>(() => getTodayLocal());
  const [reminderModalVisible, setReminderModalVisible] = useState(false);
  const [reminderSettings, setReminderSettings] = useState<GymReminderSettings>(
    DEFAULT_REMINDER_SETTINGS
  );
  const [reminderCount, setReminderCount] = useState(0);
  const [reminderNextLabel, setReminderNextLabel] = useState<string | null>(
    null
  );
  const [reminderSaving, setReminderSaving] = useState(false);
  const [reminderError, setReminderError] = useState<string | null>(null);

  const {
    sessions,
    loading: sessionsLoading,
    refreshing: sessionsRefreshing,
    error: sessionsError,
    refetch: refetchSessions,
    refresh: refreshSessions,
  } = useSessions();

  const {
    pointsByMuscle,
    totalPoints,
    loading: progressLoading,
    refreshing: progressRefreshing,
    error: progressError,
    refetch: refetchProgress,
    refresh: refreshProgress,
  } = useMuscleProgress();

  // Configurar handler de notificaciones y cargar preferencia guardada del usuario
  useEffect(() => {
    configureNotificationHandler();
    if (!user?.id) {
      setReminderSettings(DEFAULT_REMINDER_SETTINGS);
      setReminderCount(0);
      setReminderNextLabel(null);
      return;
    }

    let cancelled = false;
    loadReminderSettings(user.id).then((loaded) => {
      if (cancelled) return;
      setReminderSettings(loaded);
      if (loaded.enabled) {
        void syncGymReminders(user.id, loaded, { requestPermission: false }).then(
          (res) => {
            if (cancelled) return;
            setReminderSettings(res.settings);
            setReminderCount(res.scheduledCount);
            setReminderNextLabel(res.nextLabel);
          }
        );
      }
    });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Actualizar fecha local y resincronizar recordatorios al volver a Inicio
  useFocusEffect(
    useCallback(() => {
      const currentDay = getTodayLocal();
      setToday((prev) => (prev === currentDay ? prev : currentDay));

      if (user?.id && reminderSettings.enabled) {
        void syncGymReminders(user.id, reminderSettings, {
          requestPermission: false,
        }).then((res) => {
          setReminderSettings(res.settings);
          setReminderCount(res.scheduledCount);
          setReminderNextLabel(res.nextLabel);
        });
      }
    }, [user?.id, reminderSettings.enabled, reminderSettings.hour, reminderSettings.minute])
  );

  const loading = sessionsLoading || progressLoading;
  const refreshing = sessionsRefreshing || progressRefreshing;
  const error = sessionsError ?? progressError;

  // B9: Mantener sincronizado el snapshot del widget Android con la racha real
  useEffect(() => {
    if (!sessionsLoading && !sessionsError && user?.id) {
      void syncStreakWidget(sessions, today);
    }
  }, [sessions, sessionsLoading, sessionsError, today, user?.id]);

  const muscleLevels = useMemo(
    () => pointsMapToLevels(pointsByMuscle),
    [pointsByMuscle]
  );

  const rankSummary = useMemo(
    () => getAvatarRankSummary(muscleLevels),
    [muscleLevels]
  );

  const { levelUps, highlightedGroups, dismissLevelUps } = useLevelUpDetector(
    user?.id ?? null,
    muscleLevels,
    !progressLoading && !progressError
  );

  const handleRefresh = useCallback(() => {
    setToday(getTodayLocal());
    void Promise.all([refreshSessions(), refreshProgress()]);
  }, [refreshSessions, refreshProgress]);

  const handleRetry = useCallback(() => {
    setToday(getTodayLocal());
    void Promise.all([refetchSessions(), refetchProgress()]);
  }, [refetchSessions, refetchProgress]);

  const handleSaveReminder = useCallback(
    async (
      next: Pick<GymReminderSettings, 'enabled' | 'hour' | 'minute'>
    ) => {
      if (!user?.id) return;
      setReminderSaving(true);
      setReminderError(null);
      const res = await syncGymReminders(user.id, next, {
        requestPermission: true,
      });
      setReminderSaving(false);
      setReminderSettings(res.settings);
      setReminderCount(res.scheduledCount);
      setReminderNextLabel(res.nextLabel);
      if (res.error) {
        setReminderError(res.error);
        return;
      }
      setReminderModalVisible(false);
    },
    [user?.id]
  );

  const stats = useMemo(() => {
    const streak = currentStreak(sessions, today);
    const bestStreak = longestStreak(sessions);
    const trainedToday = hasSessionOnDate(sessions, today);
    const weekCount = countSessions(sessions, 'week', today);
    const monthCount = countSessions(sessions, 'month', today);
    const yearCount = countSessions(sessions, 'year', today);

    return {
      streak,
      bestStreak,
      trainedToday,
      weekCount,
      monthCount,
      yearCount,
    };
  }, [sessions, today]);

  const sortedMuscles = useMemo(() => {
    return [...MUSCLE_GROUPS]
      .map((group) => ({
        group,
        info: getMuscleLevelProgress(pointsByMuscle[group]),
      }))
      .sort((a, b) => b.info.points - a.info.points);
  }, [pointsByMuscle]);

  const hasLevelUpHighlight = highlightedGroups.length > 0;

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.colors.background }]}
    >
      <View style={styles.header}>
        <View style={styles.headerTitleBlock}>
          <Text style={[styles.title, { color: theme.colors.text }]}>
            Inicio
          </Text>
          <Text
            style={[styles.subtitle, { color: theme.colors.textSecondary }]}
          >
            {formatDayLongEs(today)}
          </Text>
        </View>

        <View style={styles.headerActions}>
          {!loading && !error && sessions.length > 0 ? (
            <View
              style={[
                styles.totalPill,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Ionicons
                name="barbell-outline"
                size={14}
                color={theme.colors.primary}
              />
              <Text style={[styles.totalPillText, { color: theme.colors.text }]}>
                {sessions.length}{' '}
                {pluralize(sessions.length, 'sesión', 'sesiones')}
              </Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              reminderSettings.enabled
                ? 'Configurar recordatorio diario de gym (activo)'
                : 'Configurar recordatorio diario de gym'
            }
            onPress={() => {
              setReminderError(null);
              setReminderModalVisible(true);
            }}
            style={({ pressed }) => [
              styles.bellButton,
              {
                backgroundColor: reminderSettings.enabled
                  ? theme.colors.primaryMuted
                  : theme.colors.surface,
                borderColor: reminderSettings.enabled
                  ? theme.colors.primary
                  : theme.colors.border,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <Ionicons
              name={
                reminderSettings.enabled
                  ? 'notifications'
                  : 'notifications-outline'
              }
              size={18}
              color={
                reminderSettings.enabled
                  ? theme.colors.primary
                  : theme.colors.text
              }
            />
          </Pressable>
        </View>
      </View>

      {/* B8: Aviso discreto de subida de nivel sin bloquear la pantalla */}
      <LevelUpBanner events={levelUps} onDismiss={dismissLevelUps} />

      {loading ? (
        <HomeSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={handleRetry} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={theme.colors.primary}
              colors={[theme.colors.primary]}
            />
          }
        >
          {sessions.length === 0 ? (
            <View
              style={[
                styles.emptyBanner,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: `${theme.colors.primary}55`,
                },
              ]}
            >
              <View style={styles.emptyBannerTop}>
                <View
                  style={[
                    styles.emptyIconCircle,
                    { backgroundColor: theme.colors.primaryMuted },
                  ]}
                >
                  <Ionicons
                    name="flame-outline"
                    size={22}
                    color={theme.colors.primary}
                  />
                </View>
                <View style={styles.emptyBannerText}>
                  <Text
                    style={[
                      styles.emptyBannerTitle,
                      { color: theme.colors.text },
                    ]}
                  >
                    Aún no has registrado entrenamientos
                  </Text>
                  <Text
                    style={[
                      styles.emptyBannerSubtitle,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    Completa una tarea de gym en Semana para iniciar tu racha y
                    hacer evolucionar tu avatar.
                  </Text>
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ir a la pestaña Semana"
                onPress={() => router.push('/(tabs)/week')}
                style={({ pressed }) => [
                  styles.emptyBannerBtn,
                  {
                    backgroundColor: theme.colors.primary,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Ionicons
                  name="calendar-outline"
                  size={16}
                  color={theme.colors.onPrimary}
                />
                <Text
                  style={[
                    styles.emptyBannerBtnText,
                    { color: theme.colors.onPrimary },
                  ]}
                >
                  Ir a Semana
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* Fila superior: Racha animada (izq.) + Avatar 3D interactivo (der.) */}
          <View style={styles.topRow}>
            <StreakCard
              currentStreak={stats.streak}
              bestStreak={stats.bestStreak}
              trainedToday={stats.trainedToday}
            />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Abrir detalle de progreso muscular y avatar"
              onPress={() => router.push('/muscles')}
              style={({ pressed }) => [
                styles.avatarCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: hasLevelUpHighlight
                    ? theme.colors.primary
                    : theme.colors.border,
                  opacity: pressed ? 0.88 : 1,
                },
              ]}
            >
              <View style={styles.avatarHeader}>
                <Text
                  style={[
                    styles.cardEyebrow,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  AVATAR
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={15}
                  color={theme.colors.textMuted}
                />
              </View>

              <View style={styles.avatarStage}>
                <Avatar
                  levels={muscleLevels}
                  size={134}
                  view="front"
                  highlightedGroups={highlightedGroups}
                />
              </View>

              <View style={styles.avatarFooter}>
                <Text
                  style={[styles.avatarRank, { color: theme.colors.text }]}
                  numberOfLines={1}
                >
                  {rankSummary.rankLabel}
                </Text>
                <Text
                  style={[
                    styles.avatarPoints,
                    { color: theme.colors.primary },
                  ]}
                  numberOfLines={1}
                >
                  {totalPoints} {pluralize(totalPoints, 'pto', 'pts')}
                </Text>
              </View>
            </Pressable>
          </View>

          {/* Tarjetas de estadísticas: Semana / Mes / Año */}
          <View style={styles.statsRow}>
            <StatMiniCard
              label="Esta semana"
              value={stats.weekCount}
              icon="calendar-outline"
              accentColor={theme.colors.primary}
            />
            <StatMiniCard
              label="Este mes"
              value={stats.monthCount}
              icon="stats-chart-outline"
              accentColor={theme.colors.accent}
            />
            <StatMiniCard
              label="Este año"
              value={stats.yearCount}
              icon="trophy-outline"
              accentColor="#3B82F6"
            />
          </View>

          {/* B4: Gráfica de barras con selector Semana / Mes / Año */}
          <AttendanceChartCard sessions={sessions} today={today} />

          {/* B5: Mini calendario de asistencia del mes (heatmap) */}
          <MonthHeatmapCard sessions={sessions} today={today} />

          {/* Resumen de progreso muscular con acceso directo a B7 */}
          <View
            style={[
              styles.sectionCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View style={styles.sectionHeader}>
              <View>
                <Text
                  style={[styles.sectionTitle, { color: theme.colors.text }]}
                >
                  Progreso muscular
                </Text>
                <Text
                  style={[
                    styles.sectionSubtitle,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  Avance hacia el siguiente nivel
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ver detalle completo de músculos"
                onPress={() => router.push('/muscles')}
                style={({ pressed }) => [
                  styles.detailLinkBtn,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: theme.colors.border,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.detailLinkText,
                    { color: theme.colors.primary },
                  ]}
                >
                  Detalle
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={14}
                  color={theme.colors.primary}
                />
              </Pressable>
            </View>

            <View style={styles.musclesList}>
              {sortedMuscles.map(({ group, info }) => {
                const color = MUSCLE_GROUP_COLORS[group];
                const widthPercent = Math.round(info.progressRatio * 100);

                return (
                  <View key={group} style={styles.muscleRow}>
                    <View style={styles.muscleRowHeader}>
                      <View style={styles.muscleLabelWrap}>
                        <View
                          style={[styles.muscleDot, { backgroundColor: color }]}
                        />
                        <Text
                          style={[
                            styles.muscleName,
                            { color: theme.colors.text },
                          ]}
                        >
                          {MUSCLE_GROUP_LABELS[group]}
                        </Text>
                        <Text
                          style={[
                            styles.muscleLevelTag,
                            { color: theme.colors.textMuted },
                          ]}
                        >
                          Nv. {info.level}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.musclePoints,
                          { color: theme.colors.textSecondary },
                        ]}
                      >
                        {info.isMaxLevel
                          ? `${info.points} pts · Máx`
                          : `${info.points}/${info.nextLevelPoints} pts`}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.progressTrack,
                        { backgroundColor: theme.colors.surfaceElevated },
                      ]}
                    >
                      {widthPercent > 0 ? (
                        <View
                          style={[
                            styles.progressFill,
                            {
                              width: `${Math.max(6, widthPercent)}%`,
                              backgroundColor: theme.colors.primary,
                            },
                          ]}
                        />
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        </ScrollView>
      )}

      {/* B10: Modal de recordatorio diario de entrenamiento */}
      <ReminderModal
        visible={reminderModalVisible}
        settings={reminderSettings}
        scheduledCount={reminderCount}
        nextLabel={reminderNextLabel}
        saving={reminderSaving}
        error={reminderError}
        onClose={() => setReminderModalVisible(false)}
        onSave={handleSaveReminder}
      />
    </SafeAreaView>
  );
}

interface StatMiniCardProps {
  label: string;
  value: number;
  icon: keyof typeof Ionicons.glyphMap;
  accentColor: string;
}

const StatMiniCard = React.memo(function StatMiniCard({
  label,
  value,
  icon,
  accentColor,
}: StatMiniCardProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.statCard,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        },
      ]}
    >
      <View
        style={[
          styles.statIconWrap,
          { backgroundColor: `${accentColor}22` },
        ]}
      >
        <Ionicons name={icon} size={16} color={accentColor} />
      </View>
      <Text style={[styles.statValue, { color: theme.colors.text }]}>
        {value}
      </Text>
      <Text
        style={[styles.statLabel, { color: theme.colors.textSecondary }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTitleBlock: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  totalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9999,
    borderWidth: 1,
  },
  totalPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  bellButton: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 16,
    paddingTop: 4,
    paddingBottom: 28,
    gap: 14,
  },
  emptyBanner: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  emptyBannerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  emptyIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBannerText: {
    flex: 1,
    gap: 3,
  },
  emptyBannerTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyBannerSubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  emptyBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyBannerBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  topRow: {
    flexDirection: 'row',
    gap: 12,
  },
  cardEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  avatarCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    justifyContent: 'space-between',
    gap: 4,
  },
  avatarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatarStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  avatarRank: {
    fontSize: 12,
    fontWeight: '700',
  },
  avatarPoints: {
    fontSize: 12,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 6,
  },
  statIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  sectionCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  sectionSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  detailLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  detailLinkText: {
    fontSize: 12,
    fontWeight: '700',
  },
  musclesList: {
    gap: 10,
  },
  muscleRow: {
    gap: 6,
  },
  muscleRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  muscleLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  muscleDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  muscleName: {
    fontSize: 14,
    fontWeight: '600',
  },
  muscleLevelTag: {
    fontSize: 11,
    fontWeight: '700',
  },
  musclePoints: {
    fontSize: 12,
    fontWeight: '600',
  },
  progressTrack: {
    height: 7,
    borderRadius: 9999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 9999,
  },
});
