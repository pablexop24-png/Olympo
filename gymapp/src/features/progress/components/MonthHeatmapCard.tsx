import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatDayLongEs, parseLocalDate } from '@/lib/dates';
import { useTheme } from '@/lib/theme';
import {
  buildMonthHeatmap,
  type CalendarHeatmapCell,
  type SessionLike,
} from '../utils/stats';

const WEEKDAY_INITIALS_ES = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;

const INTENSITY_COLORS = {
  1: 'rgba(34, 197, 94, 0.30)',
  2: 'rgba(34, 197, 94, 0.65)',
  3: '#22C55E',
} as const;

function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

interface MonthHeatmapCardProps {
  sessions: readonly SessionLike[];
  today: string;
}

export const MonthHeatmapCard = React.memo(function MonthHeatmapCard({
  sessions,
  today,
}: MonthHeatmapCardProps) {
  const theme = useTheme();
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedCell, setSelectedCell] = useState<CalendarHeatmapCell | null>(
    null
  );

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(8)).current;

  const targetMonth = useMemo(() => {
    const parsed = parseLocalDate(today);
    const shifted = new Date(
      parsed.getFullYear(),
      parsed.getMonth() + monthOffset,
      1,
      12,
      0,
      0
    );
    return {
      year: shifted.getFullYear(),
      month: shifted.getMonth() + 1,
    };
  }, [today, monthOffset]);

  const heatmap = useMemo(
    () => buildMonthHeatmap(sessions, today, targetMonth),
    [sessions, today, targetMonth]
  );

  useEffect(() => {
    setSelectedCell(null);
    fadeAnim.setValue(0);
    slideAnim.setValue(8);

    const anim = Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 280,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [targetMonth.year, targetMonth.month, fadeAnim, slideAnim]);

  const isCurrentMonth = monthOffset === 0;

  return (
    <Animated.View
      style={[
        styles.card,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={[styles.title, { color: theme.colors.text }]}>
            Calendario de asistencia
          </Text>
          <Text
            style={[styles.subtitle, { color: theme.colors.textSecondary }]}
          >
            {heatmap.activeDays}{' '}
            {pluralize(heatmap.activeDays, 'día activo', 'días activos')} ·{' '}
            {heatmap.totalSessions}{' '}
            {pluralize(heatmap.totalSessions, 'sesión', 'sesiones')}
          </Text>
        </View>

        {!isCurrentMonth ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver al mes actual"
            onPress={() => setMonthOffset(0)}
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
              Actual
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View
        style={[
          styles.monthNav,
          {
            backgroundColor: theme.colors.surfaceElevated,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mes anterior"
          hitSlop={8}
          onPress={() => setMonthOffset((prev) => prev - 1)}
          style={styles.navBtn}
        >
          <Ionicons name="chevron-back" size={18} color={theme.colors.text} />
        </Pressable>

        <Text style={[styles.monthLabel, { color: theme.colors.text }]}>
          {heatmap.monthLabel}
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mes siguiente"
          disabled={isCurrentMonth}
          hitSlop={8}
          onPress={() => setMonthOffset((prev) => Math.min(0, prev + 1))}
          style={[styles.navBtn, isCurrentMonth && styles.navBtnDisabled]}
        >
          <Ionicons
            name="chevron-forward"
            size={18}
            color={
              isCurrentMonth ? theme.colors.textMuted : theme.colors.text
            }
          />
        </Pressable>
      </View>

      <View style={styles.weekdaysRow}>
        {WEEKDAY_INITIALS_ES.map((letter) => (
          <View key={letter} style={styles.weekdayCell}>
            <Text
              style={[styles.weekdayText, { color: theme.colors.textMuted }]}
            >
              {letter}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.grid}>
        {heatmap.weeks.map((week, rowIdx) => (
          <View key={`week-${rowIdx}`} style={styles.weekRow}>
            {week.map((cell) => {
              if (!cell.inMonth) {
                return (
                  <View key={cell.date} style={styles.dayCellOuter}>
                    <View style={styles.dayCellEmpty}>
                      <Text
                        style={[
                          styles.dayNumberOut,
                          { color: theme.colors.textMuted },
                        ]}
                      >
                        {cell.dayNumber}
                      </Text>
                    </View>
                  </View>
                );
              }

              const isSelected = selectedCell?.date === cell.date;
              const bgColor =
                cell.intensity === 0
                  ? theme.colors.surfaceElevated
                  : INTENSITY_COLORS[cell.intensity];

              const borderColor = isSelected
                ? theme.colors.text
                : cell.isToday
                  ? theme.colors.accent
                  : cell.intensity > 0
                    ? 'rgba(34, 197, 94, 0.55)'
                    : theme.colors.border;

              const textColor =
                cell.intensity === 3
                  ? theme.colors.onPrimary
                  : cell.intensity > 0
                    ? theme.colors.text
                    : cell.isFuture
                      ? theme.colors.textMuted
                      : theme.colors.textSecondary;

              return (
                <View key={cell.date} style={styles.dayCellOuter}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${formatDayLongEs(cell.date)}: ${cell.count} ${pluralize(cell.count, 'entrenamiento', 'entrenamientos')}`}
                    onPress={() =>
                      setSelectedCell((prev) =>
                        prev?.date === cell.date ? null : cell
                      )
                    }
                    style={({ pressed }) => [
                      styles.dayCell,
                      {
                        backgroundColor: bgColor,
                        borderColor,
                        borderWidth: cell.isToday || isSelected ? 2 : 1,
                        opacity: pressed ? 0.78 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        {
                          color: textColor,
                          fontWeight:
                            cell.isToday || cell.intensity > 0 ? '800' : '600',
                        },
                      ]}
                    >
                      {cell.dayNumber}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        ))}
      </View>

      {selectedCell ? (
        <View
          style={[
            styles.selectedBar,
            {
              backgroundColor: theme.colors.surfaceElevated,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Ionicons
            name={
              selectedCell.count > 0
                ? 'checkmark-circle'
                : 'calendar-outline'
            }
            size={15}
            color={
              selectedCell.count > 0
                ? theme.colors.primary
                : theme.colors.textMuted
            }
          />
          <Text
            style={[styles.selectedText, { color: theme.colors.text }]}
            numberOfLines={1}
          >
            {formatDayLongEs(selectedCell.date)} ·{' '}
            {selectedCell.count === 0
              ? 'Sin entrenamientos'
              : `${selectedCell.count} ${pluralize(
                  selectedCell.count,
                  'entrenamiento',
                  'entrenamientos'
                )}`}
          </Text>
        </View>
      ) : null}

      <View style={styles.legendRow}>
        <View style={styles.legendTodayWrap}>
          <View
            style={[
              styles.legendTodayDot,
              { borderColor: theme.colors.accent },
            ]}
          />
          <Text style={[styles.legendText, { color: theme.colors.textMuted }]}>
            Hoy
          </Text>
        </View>

        <View style={styles.legendScale}>
          <Text style={[styles.legendText, { color: theme.colors.textMuted }]}>
            Menos
          </Text>
          <View
            style={[
              styles.legendSwatch,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}
          />
          <View
            style={[
              styles.legendSwatch,
              {
                backgroundColor: INTENSITY_COLORS[1],
                borderColor: 'rgba(34, 197, 94, 0.5)',
              },
            ]}
          />
          <View
            style={[
              styles.legendSwatch,
              {
                backgroundColor: INTENSITY_COLORS[2],
                borderColor: 'rgba(34, 197, 94, 0.7)',
              },
            ]}
          />
          <View
            style={[
              styles.legendSwatch,
              {
                backgroundColor: INTENSITY_COLORS[3],
                borderColor: INTENSITY_COLORS[3],
              },
            ]}
          />
          <Text style={[styles.legendText, { color: theme.colors.textMuted }]}>
            Más
          </Text>
        </View>
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  todayPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
    borderWidth: 1,
  },
  todayPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 5,
    paddingHorizontal: 6,
  },
  navBtn: {
    padding: 4,
  },
  navBtnDisabled: {
    opacity: 0.35,
  },
  monthLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  weekdaysRow: {
    flexDirection: 'row',
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
  },
  weekdayText: {
    fontSize: 11,
    fontWeight: '700',
  },
  grid: {
    gap: 6,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dayCellOuter: {
    flex: 1,
    aspectRatio: 1,
  },
  dayCell: {
    flex: 1,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.22,
  },
  dayNumber: {
    fontSize: 12,
  },
  dayNumberOut: {
    fontSize: 11,
  },
  selectedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  selectedText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  legendTodayWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendTodayDot: {
    width: 12,
    height: 12,
    borderRadius: 4,
    borderWidth: 2,
  },
  legendScale: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendSwatch: {
    width: 12,
    height: 12,
    borderRadius: 3,
    borderWidth: 1,
  },
  legendText: {
    fontSize: 11,
  },
});
