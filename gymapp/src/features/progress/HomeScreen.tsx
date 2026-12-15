import React, { useCallback, useMemo, useState } from 'react';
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
import { MuscleBadge } from '@/components/MuscleBadge';
import { EmptyState, ErrorState, LoadingView } from '@/components/ScreenState';
import { formatDayLongEs, getTodayLocal } from '@/lib/dates';
import { useTheme } from '@/lib/theme';
import {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_COLORS,
  MUSCLE_GROUP_LABELS,
  type MuscleGroup,
} from '@/lib/types';
import { useMuscleProgress } from './hooks/useMuscleProgress';
import { useSessions } from './hooks/useSessions';
import {
  countSessions,
  currentStreak,
  hasSessionOnDate,
  longestStreak,
  monthlyCounts,
  weeklyCounts,
  yearlyCounts,
  type CountBucket,
  type StatsRange,
} from './utils/stats';

const RANGE_OPTIONS: ReadonlyArray<{ key: StatsRange; label: string }> = [
  { key: 'week', label: 'Semana' },
  { key: 'month', label: 'Mes' },
  { key: 'year', label: 'Año' },
];

function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();

  const [today, setToday] = useState<string>(() => getTodayLocal());
  const [chartRange, setChartRange] = useState<StatsRange>('week');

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

  useFocusEffect(
    useCallback(() => {
      const currentDay = getTodayLocal();
      setToday((prev) => (prev === currentDay ? prev : currentDay));
    }, [])
  );

  const loading = sessionsLoading || progressLoading;
  const refreshing = sessionsRefreshing || progressRefreshing;
  const error = sessionsError ?? progressError;

  const handleRefresh = useCallback(() => {
    setToday(getTodayLocal());
    void Promise.all([refreshSessions(), refreshProgress()]);
  }, [refreshSessions, refreshProgress]);

  const handleRetry = useCallback(() => {
    setToday(getTodayLocal());
    void Promise.all([refetchSessions(), refetchProgress()]);
  }, [refetchSessions, refetchProgress]);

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

  const chartBuckets: CountBucket[] = useMemo(() => {
    if (chartRange === 'week') {
      return weeklyCounts(sessions, 8, today);
    }
    if (chartRange === 'month') {
      return monthlyCounts(sessions, 6, today);
    }
    return yearlyCounts(sessions, 3, today);
  }, [sessions, chartRange, today]);

  const maxChartCount = useMemo(
    () => Math.max(1, ...chartBuckets.map((b) => b.count)),
    [chartBuckets]
  );

  const sortedMuscles = useMemo(() => {
    return [...MUSCLE_GROUPS]
      .map((group) => ({ group, points: pointsByMuscle[group] }))
      .sort((a, b) => b.points - a.points);
  }, [pointsByMuscle]);

  const topMuscle: MuscleGroup | null =
    sortedMuscles[0] && sortedMuscles[0].points > 0
      ? sortedMuscles[0].group
      : null;

  const maxMusclePoints = Math.max(1, sortedMuscles[0]?.points ?? 1);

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
      </View>

      {loading ? (
        <LoadingView message="Cargando tu progreso..." />
      ) : error ? (
        <ErrorState message={error} onRetry={handleRetry} />
      ) : sessions.length === 0 ? (
        <ScrollView
          contentContainerStyle={styles.emptyScroll}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={theme.colors.primary}
              colors={[theme.colors.primary]}
            />
          }
        >
          <EmptyState
            icon="flame-outline"
            title="Aún no has registrado entrenamientos"
            subtitle="Completa una tarea de gym en la pestaña Semana para iniciar tu racha, ver tus estadísticas y evolucionar tu avatar."
            actionLabel="Ir a Semana"
            onAction={() => router.push('/(tabs)/week')}
          />
        </ScrollView>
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
          {/* Fila superior: Racha (izquierda) + Espacio Avatar (derecha) */}
          <View style={styles.topRow}>
            <View
              style={[
                styles.heroCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor:
                    stats.streak > 0
                      ? theme.colors.accent
                      : theme.colors.border,
                },
              ]}
            >
              <View style={styles.heroCardHeader}>
                <View
                  style={[
                    styles.heroIconWrap,
                    {
                      backgroundColor:
                        stats.streak > 0
                          ? theme.colors.accentMuted
                          : theme.colors.surfaceElevated,
                    },
                  ]}
                >
                  <Ionicons
                    name={stats.streak > 0 ? 'flame' : 'flame-outline'}
                    size={20}
                    color={
                      stats.streak > 0
                        ? theme.colors.accent
                        : theme.colors.textMuted
                    }
                  />
                </View>
                <Text
                  style={[
                    styles.cardEyebrow,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  RACHA
                </Text>
              </View>

              <View style={styles.streakValueRow}>
                <Text style={[styles.streakNumber, { color: theme.colors.text }]}>
                  {stats.streak}
                </Text>
                <Text
                  style={[
                    styles.streakUnit,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  {pluralize(stats.streak, 'día', 'días')}
                </Text>
              </View>

              <View
                style={[
                  styles.statusChip,
                  {
                    backgroundColor: stats.trainedToday
                      ? theme.colors.primaryMuted
                      : stats.streak > 0
                        ? theme.colors.accentMuted
                        : theme.colors.surfaceElevated,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.statusChipText,
                    {
                      color: stats.trainedToday
                        ? theme.colors.primary
                        : stats.streak > 0
                          ? theme.colors.accent
                          : theme.colors.textMuted,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {stats.trainedToday
                    ? 'Hoy cumplido'
                    : stats.streak > 0
                      ? 'Entrena hoy'
                      : 'Retoma hoy'}
                </Text>
              </View>

              <Text
                style={[styles.bestStreakText, { color: theme.colors.textMuted }]}
              >
                Mejor: {stats.bestStreak}{' '}
                {pluralize(stats.bestStreak, 'día', 'días')}
              </Text>
            </View>

            <View
              style={[
                styles.heroCard,
                styles.avatarCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.cardEyebrow,
                  { color: theme.colors.textSecondary },
                ]}
              >
                AVATAR
              </Text>

              <View
                style={[
                  styles.avatarPlaceholder,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="body-outline"
                  size={44}
                  color={theme.colors.primary}
                />
              </View>

              <Text style={[styles.avatarPoints, { color: theme.colors.text }]}>
                {totalPoints} {pluralize(totalPoints, 'pto', 'pts')}
              </Text>

              {topMuscle ? (
                <MuscleBadge group={topMuscle} compact />
              ) : (
                <Text
                  style={[
                    styles.avatarHint,
                    { color: theme.colors.textMuted },
                  ]}
                >
                  Sin puntos aún
                </Text>
              )}
            </View>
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

          {/* Sección de gráfica de asistencia */}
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
                  Asistencia
                </Text>
                <Text
                  style={[
                    styles.sectionSubtitle,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  {chartRange === 'week'
                    ? 'Últimas 8 semanas'
                    : chartRange === 'month'
                      ? 'Últimos 6 meses'
                      : 'Últimos 3 años'}
                </Text>
              </View>

              <View
                style={[
                  styles.segmentedControl,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                {RANGE_OPTIONS.map((opt) => {
                  const active = chartRange === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`Ver asistencia por ${opt.label.toLowerCase()}`}
                      onPress={() => setChartRange(opt.key)}
                      style={[
                        styles.segmentBtn,
                        active && { backgroundColor: theme.colors.primary },
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          {
                            color: active
                              ? theme.colors.onPrimary
                              : theme.colors.textSecondary,
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.barsContainer}>
              {chartBuckets.map((bucket, idx) => {
                const isLatest = idx === chartBuckets.length - 1;
                const ratio = bucket.count / maxChartCount;
                const barHeight =
                  bucket.count === 0 ? 4 : Math.max(12, Math.round(ratio * 104));

                return (
                  <View key={bucket.key} style={styles.barColumn}>
                    <Text
                      style={[
                        styles.barCount,
                        {
                          color:
                            bucket.count > 0
                              ? theme.colors.text
                              : theme.colors.textMuted,
                        },
                      ]}
                    >
                      {bucket.count}
                    </Text>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            height: barHeight,
                            backgroundColor:
                              bucket.count === 0
                                ? theme.colors.border
                                : isLatest
                                  ? theme.colors.primary
                                  : theme.colors.primaryDark,
                          },
                        ]}
                      />
                    </View>
                    <Text
                      style={[
                        styles.barLabel,
                        {
                          color: isLatest
                            ? theme.colors.text
                            : theme.colors.textSecondary,
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {bucket.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Resumen de progreso muscular */}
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
                  Puntos acumulados por grupo muscular
                </Text>
              </View>
            </View>

            <View style={styles.musclesList}>
              {sortedMuscles.map(({ group, points }) => {
                const color = MUSCLE_GROUP_COLORS[group];
                const widthPercent =
                  points === 0
                    ? 0
                    : Math.max(8, Math.round((points / maxMusclePoints) * 100));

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
                      </View>
                      <Text
                        style={[
                          styles.musclePoints,
                          { color: theme.colors.textSecondary },
                        ]}
                      >
                        {points} {pluralize(points, 'pto', 'pts')}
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
                              width: `${widthPercent}%`,
                              backgroundColor: color,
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
    </SafeAreaView>
  );
}

interface StatMiniCardProps {
  label: string;
  value: number;
  icon: keyof typeof Ionicons.glyphMap;
  accentColor: string;
}

function StatMiniCard({ label, value, icon, accentColor }: StatMiniCardProps) {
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
}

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
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9999,
    borderWidth: 1,
  },
  totalPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyScroll: {
    flexGrow: 1,
  },
  scrollContent: {
    padding: 16,
    paddingTop: 4,
    paddingBottom: 28,
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    gap: 12,
  },
  heroCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  heroCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  streakValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 2,
  },
  streakNumber: {
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: -1,
  },
  streakUnit: {
    fontSize: 15,
    fontWeight: '600',
  },
  statusChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  statusChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  bestStreakText: {
    fontSize: 12,
    marginTop: 'auto',
  },
  avatarCard: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatarPlaceholder: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 2,
  },
  avatarPoints: {
    fontSize: 14,
    fontWeight: '700',
  },
  avatarHint: {
    fontSize: 11,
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
  segmentedControl: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 3,
    gap: 2,
  },
  segmentBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  segmentText: {
    fontSize: 11,
    fontWeight: '700',
  },
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
    paddingTop: 8,
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  barCount: {
    fontSize: 11,
    fontWeight: '700',
  },
  barTrack: {
    height: 108,
    width: '100%',
    maxWidth: 28,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barFill: {
    width: '100%',
    borderRadius: 6,
  },
  barLabel: {
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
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
