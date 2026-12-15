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
import { Ionicons } from '@expo/vector-icons';
import { ErrorState } from '@/components/ScreenState';
import { MusclesDetailSkeleton } from '../components/ProgressSkeletons';
import { useTheme } from '@/lib/theme';
import {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_COLORS,
  MUSCLE_GROUP_LABELS,
  type MuscleGroup,
} from '@/lib/types';
import { Avatar, type AvatarView } from '../avatar/Avatar';
import {
  LEVEL_LABELS,
  LEVEL_THRESHOLDS,
  MAX_MUSCLE_LEVEL,
  getAvatarRankSummary,
  getMuscleLevelProgress,
  pointsMapToLevels,
  type MuscleLevel,
  type MuscleLevelsMap,
} from '../avatar/levels';
import { useMuscleProgress } from '../hooks/useMuscleProgress';

function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

function fillAllLevels(level: MuscleLevel): MuscleLevelsMap {
  return {
    chest: level,
    back: level,
    legs: level,
    shoulders: level,
    arms: level,
    core: level,
  };
}

export default function MusclesDetailScreen() {
  const theme = useTheme();
  const {
    pointsByMuscle,
    totalPoints,
    loading,
    refreshing,
    error,
    refetch,
    refresh,
  } = useMuscleProgress();

  const [view, setView] = useState<AvatarView>('front');
  const [selectedGroup, setSelectedGroup] = useState<MuscleGroup | null>(null);
  const [simMode, setSimMode] = useState(false);
  const [simLevels, setSimLevels] = useState<MuscleLevelsMap>(() =>
    fillAllLevels(0)
  );

  const realLevels = useMemo(
    () => pointsMapToLevels(pointsByMuscle),
    [pointsByMuscle]
  );

  const activeLevels = simMode ? simLevels : realLevels;
  const rankSummary = useMemo(
    () => getAvatarRankSummary(activeLevels),
    [activeLevels]
  );

  const toggleSimMode = useCallback(() => {
    setSimMode((prev) => {
      const next = !prev;
      if (next) {
        setSimLevels({ ...realLevels });
      }
      return next;
    });
  }, [realLevels]);

  const adjustSimLevel = useCallback((group: MuscleGroup, delta: -1 | 1) => {
    setSelectedGroup(group);
    if (group === 'back') {
      setView('back');
    } else if (group === 'chest' || group === 'core') {
      setView('front');
    }
    setSimLevels((prev) => {
      const nextVal = Math.max(
        0,
        Math.min(MAX_MUSCLE_LEVEL, prev[group] + delta)
      ) as MuscleLevel;
      return { ...prev, [group]: nextVal };
    });
  }, []);

  const handleSelectGroup = useCallback((group: MuscleGroup) => {
    setSelectedGroup((prev) => {
      const next = prev === group ? null : group;
      if (next === 'back') {
        setView('back');
      } else if (next === 'chest' || next === 'core') {
        setView('front');
      }
      return next;
    });
  }, []);

  if (loading) {
    return (
      <SafeAreaView
        edges={['bottom']}
        style={[styles.safe, { backgroundColor: theme.colors.background }]}
      >
        <MusclesDetailSkeleton />
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView
        edges={['bottom']}
        style={[styles.safe, { backgroundColor: theme.colors.background }]}
      >
        <ErrorState message={error} onRetry={refetch} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.safe, { backgroundColor: theme.colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* Escenario principal del Avatar */}
        <View
          style={[
            styles.stageCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: simMode
                ? theme.colors.accent
                : theme.colors.border,
            },
          ]}
        >
          <View style={styles.stageTopRow}>
            <View
              style={[
                styles.rankPill,
                {
                  backgroundColor: simMode
                    ? theme.colors.accentMuted
                    : theme.colors.primaryMuted,
                  borderColor: simMode
                    ? `${theme.colors.accent}66`
                    : `${theme.colors.primary}66`,
                },
              ]}
            >
              <Ionicons
                name={simMode ? 'flask-outline' : 'shield-checkmark-outline'}
                size={14}
                color={simMode ? theme.colors.accent : theme.colors.primary}
              />
              <Text
                style={[
                  styles.rankPillText,
                  {
                    color: simMode ? theme.colors.accent : theme.colors.primary,
                  },
                ]}
              >
                {simMode
                  ? `Simulación · ${rankSummary.totalLevels}/${rankSummary.maxPossibleLevels} nv`
                  : `Rango ${rankSummary.rankLabel} · ${totalPoints} ${pluralize(totalPoints, 'pto', 'pts')}`}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                simMode
                  ? 'Desactivar simulador de niveles'
                  : 'Activar simulador de niveles'
              }
              onPress={toggleSimMode}
              style={({ pressed }) => [
                styles.simToggleBtn,
                {
                  backgroundColor: simMode
                    ? theme.colors.accent
                    : theme.colors.surfaceElevated,
                  borderColor: simMode
                    ? theme.colors.accent
                    : theme.colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Ionicons
                name={simMode ? 'close-outline' : 'options-outline'}
                size={15}
                color={simMode ? theme.colors.onPrimary : theme.colors.text}
              />
              <Text
                style={[
                  styles.simToggleText,
                  {
                    color: simMode ? theme.colors.onPrimary : theme.colors.text,
                  },
                ]}
              >
                {simMode ? 'Salir' : 'Simular'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.avatarWrap}>
            <Avatar
              levels={activeLevels}
              size={270}
              view={view}
              highlightedGroups={selectedGroup ? [selectedGroup] : []}
            />
          </View>

          {/* Selector de vista Frontal / Espalda */}
          <View
            style={[
              styles.viewToggle,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: view === 'front' }}
              accessibilityLabel="Ver avatar de frente"
              onPress={() => setView('front')}
              style={[
                styles.viewToggleBtn,
                view === 'front' && { backgroundColor: theme.colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.viewToggleText,
                  {
                    color:
                      view === 'front'
                        ? theme.colors.onPrimary
                        : theme.colors.textSecondary,
                  },
                ]}
              >
                Frontal
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: view === 'back' }}
              accessibilityLabel="Ver avatar de espalda"
              onPress={() => setView('back')}
              style={[
                styles.viewToggleBtn,
                view === 'back' && { backgroundColor: theme.colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.viewToggleText,
                  {
                    color:
                      view === 'back'
                        ? theme.colors.onPrimary
                        : theme.colors.textSecondary,
                  },
                ]}
              >
                Espalda
              </Text>
            </Pressable>
          </View>

          {selectedGroup ? (
            <Text
              style={[styles.stageHint, { color: theme.colors.textSecondary }]}
            >
              Resaltando: {MUSCLE_GROUP_LABELS[selectedGroup]} (toca de nuevo
              para quitar)
            </Text>
          ) : (
            <Text style={[styles.stageHint, { color: theme.colors.textMuted }]}>
              Toca cualquier grupo muscular abajo para resaltarlo en el avatar
            </Text>
          )}
        </View>

        {/* Controles rápidos del modo simulador */}
        {simMode ? (
          <View
            style={[
              styles.simNoticeCard,
              {
                backgroundColor: theme.colors.accentMuted,
                borderColor: `${theme.colors.accent}66`,
              },
            ]}
          >
            <View style={styles.simNoticeHeader}>
              <Ionicons
                name="information-circle-outline"
                size={16}
                color={theme.colors.accent}
              />
              <Text style={[styles.simNoticeText, { color: theme.colors.text }]}>
                Modo simulación: prueba los niveles sin modificar tus datos
                reales.
              </Text>
            </View>

            <View style={styles.presetsRow}>
              {([0, 1, 2, 3] as const).map((lvl) => (
                <Pressable
                  key={lvl}
                  accessibilityRole="button"
                  accessibilityLabel={`Poner todos los músculos en nivel ${lvl}`}
                  onPress={() => setSimLevels(fillAllLevels(lvl))}
                  style={({ pressed }) => [
                    styles.presetChip,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[styles.presetChipText, { color: theme.colors.text }]}
                  >
                    Todo Nv.{lvl}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Restaurar niveles reales"
                onPress={() => setSimLevels({ ...realLevels })}
                style={({ pressed }) => [
                  styles.presetChip,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.primary,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.presetChipText,
                    { color: theme.colors.primary },
                  ]}
                >
                  Reales
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Lista detallada de los 6 grupos musculares */}
        <View style={styles.listHeader}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Grupos musculares
          </Text>
          <Text
            style={[styles.thresholdsText, { color: theme.colors.textMuted }]}
          >
            Umbrales: {LEVEL_THRESHOLDS.join(' / ')} pts
          </Text>
        </View>

        <View style={styles.cardsList}>
          {MUSCLE_GROUPS.map((group) => {
            const realPoints = pointsByMuscle[group];
            const info = getMuscleLevelProgress(realPoints);
            const shownLevel = simMode ? simLevels[group] : info.level;
            const shownLabel = LEVEL_LABELS[shownLevel];
            const color = MUSCLE_GROUP_COLORS[group];
            const isSelected = selectedGroup === group;

            const fillPercent = simMode
              ? Math.round((shownLevel / MAX_MUSCLE_LEVEL) * 100)
              : Math.round(info.progressRatio * 100);

            return (
              <Pressable
                key={group}
                accessibilityRole="button"
                accessibilityLabel={`${MUSCLE_GROUP_LABELS[group]}, nivel ${shownLevel} ${shownLabel}`}
                onPress={() => handleSelectGroup(group)}
                style={[
                  styles.muscleCard,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: isSelected
                      ? theme.colors.primary
                      : theme.colors.border,
                  },
                ]}
              >
                <View style={styles.muscleTopRow}>
                  <View style={styles.muscleNameWrap}>
                    <View
                      style={[styles.muscleDot, { backgroundColor: color }]}
                    />
                    <Text
                      style={[styles.muscleName, { color: theme.colors.text }]}
                    >
                      {MUSCLE_GROUP_LABELS[group]}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.levelBadge,
                      {
                        backgroundColor:
                          shownLevel > 0
                            ? theme.colors.primaryMuted
                            : theme.colors.surfaceElevated,
                        borderColor:
                          shownLevel > 0
                            ? `${theme.colors.primary}66`
                            : theme.colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.levelBadgeText,
                        {
                          color:
                            shownLevel > 0
                              ? theme.colors.primary
                              : theme.colors.textSecondary,
                        },
                      ]}
                    >
                      Nv. {shownLevel} · {shownLabel}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.progressTrack,
                    { backgroundColor: theme.colors.surfaceElevated },
                  ]}
                >
                  {fillPercent > 0 ? (
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.max(6, fillPercent)}%`,
                          backgroundColor: simMode
                            ? theme.colors.accent
                            : theme.colors.primary,
                        },
                      ]}
                    />
                  ) : null}
                </View>

                {simMode ? (
                  <View style={styles.simRow}>
                    <Text
                      style={[
                        styles.metaText,
                        { color: theme.colors.textSecondary },
                      ]}
                    >
                      Nivel simulado: {shownLevel} / {MAX_MUSCLE_LEVEL}
                    </Text>

                    <View style={styles.stepper}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Bajar nivel de ${MUSCLE_GROUP_LABELS[group]}`}
                        disabled={shownLevel <= 0}
                        onPress={() => adjustSimLevel(group, -1)}
                        style={[
                          styles.stepperBtn,
                          {
                            backgroundColor: theme.colors.surfaceElevated,
                            borderColor: theme.colors.border,
                            opacity: shownLevel <= 0 ? 0.35 : 1,
                          },
                        ]}
                      >
                        <Ionicons
                          name="remove"
                          size={16}
                          color={theme.colors.text}
                        />
                      </Pressable>

                      <Text
                        style={[
                          styles.stepperVal,
                          { color: theme.colors.text },
                        ]}
                      >
                        {shownLevel}
                      </Text>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Subir nivel de ${MUSCLE_GROUP_LABELS[group]}`}
                        disabled={shownLevel >= MAX_MUSCLE_LEVEL}
                        onPress={() => adjustSimLevel(group, 1)}
                        style={[
                          styles.stepperBtn,
                          {
                            backgroundColor: theme.colors.primary,
                            borderColor: theme.colors.primary,
                            opacity: shownLevel >= MAX_MUSCLE_LEVEL ? 0.35 : 1,
                          },
                        ]}
                      >
                        <Ionicons
                          name="add"
                          size={16}
                          color={theme.colors.onPrimary}
                        />
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View style={styles.metaRow}>
                    <Text
                      style={[
                        styles.metaPoints,
                        { color: theme.colors.text },
                      ]}
                    >
                      {info.points} {pluralize(info.points, 'pto', 'pts')}
                    </Text>
                    <Text
                      style={[
                        styles.metaText,
                        {
                          color: info.isMaxLevel
                            ? theme.colors.primary
                            : theme.colors.textSecondary,
                        },
                      ]}
                    >
                      {info.isMaxLevel
                        ? '¡Nivel máximo alcanzado!'
                        : `Faltan ${info.pointsToNext} ${pluralize(info.pointsToNext, 'pto', 'pts')} para Nv. ${info.level + 1}`}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  stageCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
    gap: 12,
  },
  stageTopRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rankPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9999,
    borderWidth: 1,
  },
  rankPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  simToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  simToggleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  avatarWrap: {
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewToggle: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  viewToggleBtn: {
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: 7,
  },
  viewToggleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  stageHint: {
    fontSize: 11,
    textAlign: 'center',
  },
  simNoticeCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  simNoticeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  simNoticeText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  presetChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  thresholdsText: {
    fontSize: 11,
  },
  cardsList: {
    gap: 10,
  },
  muscleCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  muscleTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  muscleNameWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  muscleDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  muscleName: {
    fontSize: 15,
    fontWeight: '700',
  },
  levelBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9999,
    borderWidth: 1,
  },
  levelBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  progressTrack: {
    height: 8,
    borderRadius: 9999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 9999,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaPoints: {
    fontSize: 13,
    fontWeight: '700',
  },
  metaText: {
    fontSize: 12,
  },
  simRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepperBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperVal: {
    fontSize: 15,
    fontWeight: '800',
    minWidth: 16,
    textAlign: 'center',
  },
});
