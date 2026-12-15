import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BarChart, type barDataItem } from 'react-native-gifted-charts';
import { Ionicons } from '@expo/vector-icons';
import { formatWeekRangeEs } from '@/lib/dates';
import { useTheme } from '@/lib/theme';
import {
  monthlyCounts,
  weeklyCounts,
  yearlyCounts,
  type CountBucket,
  type SessionLike,
  type StatsRange,
} from '../utils/stats';

const RANGE_OPTIONS: ReadonlyArray<{ key: StatsRange; label: string }> = [
  { key: 'week', label: 'Semana' },
  { key: 'month', label: 'Mes' },
  { key: 'year', label: 'Año' },
];

function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

interface AttendanceChartCardProps {
  sessions: readonly SessionLike[];
  today: string;
}

export const AttendanceChartCard = React.memo(function AttendanceChartCard({
  sessions,
  today,
}: AttendanceChartCardProps) {
  const theme = useTheme();
  const [range, setRange] = useState<StatsRange>('week');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(300);

  useEffect(() => {
    setSelectedIndex(null);
  }, [range]);

  const buckets: CountBucket[] = useMemo(() => {
    if (range === 'week') {
      return weeklyCounts(sessions, 8, today);
    }
    if (range === 'month') {
      return monthlyCounts(sessions, 6, today);
    }
    return yearlyCounts(sessions, 3, today);
  }, [sessions, range, today]);

  const totalInView = useMemo(
    () => buckets.reduce((sum, item) => sum + item.count, 0),
    [buckets]
  );

  const { maxValue, stepValue, noOfSections } = useMemo(() => {
    const rawMax = Math.max(0, ...buckets.map((b) => b.count));
    const sections = 4;
    if (rawMax === 0) {
      return { maxValue: 4, stepValue: 1, noOfSections: sections };
    }
    const step = Math.max(1, Math.ceil(rawMax / sections));
    return {
      maxValue: step * sections,
      stepValue: step,
      noOfSections: sections,
    };
  }, [buckets]);

  const chartDimensions = useMemo(() => {
    const count = Math.max(1, buckets.length);
    const yAxisAllowance = 34;
    const available = Math.max(200, containerWidth - yAxisAllowance);
    const initialSpacing = range === 'week' ? 8 : range === 'month' ? 14 : 30;
    const endSpacing = initialSpacing;
    const usable = Math.max(120, available - initialSpacing - endSpacing);
    const slot = usable / count;

    const maxBarWidth = range === 'week' ? 22 : range === 'month' ? 30 : 48;
    const barWidth = Math.max(12, Math.min(maxBarWidth, Math.floor(slot * 0.56)));
    const spacing =
      count > 1
        ? Math.max(
            6,
            Math.floor((usable - barWidth * count) / (count - 1))
          )
        : 0;

    return {
      chartWidth: available,
      barWidth,
      spacing,
      initialSpacing,
      endSpacing,
      labelWidth: Math.max(barWidth + spacing - 2, 34),
    };
  }, [buckets.length, containerWidth, range]);

  const barData: barDataItem[] = useMemo(() => {
    const lastIdx = buckets.length - 1;
    return buckets.map((bucket, idx) => {
      const isSelected = selectedIndex === idx;
      const isLatest = idx === lastIdx;
      const hasData = bucket.count > 0;

      const frontColor = isSelected
        ? theme.colors.accent
        : !hasData
          ? theme.colors.border
          : isLatest
            ? theme.colors.primary
            : theme.colors.primaryDark;

      return {
        value: bucket.count,
        label: bucket.label,
        labelWidth: chartDimensions.labelWidth,
        frontColor,
        labelTextStyle: {
          color:
            isSelected
              ? theme.colors.accent
              : isLatest
                ? theme.colors.text
                : theme.colors.textSecondary,
          fontSize: range === 'week' ? 10 : 11,
          fontWeight: isSelected || isLatest ? '700' : '500',
        },
        topLabelComponent: () =>
          hasData ? (
            <Text
              style={[
                styles.barTopLabel,
                {
                  color: isSelected
                    ? theme.colors.accent
                    : theme.colors.text,
                },
              ]}
            >
              {bucket.count}
            </Text>
          ) : null,
        onPress: () =>
          setSelectedIndex((prev) => (prev === idx ? null : idx)),
      };
    });
  }, [buckets, selectedIndex, theme, range, chartDimensions.labelWidth]);

  const selectedBucket =
    selectedIndex !== null ? buckets[selectedIndex] ?? null : null;

  const selectedDetailText = useMemo(() => {
    if (!selectedBucket) return null;
    const countText = `${selectedBucket.count} ${pluralize(
      selectedBucket.count,
      'entrenamiento',
      'entrenamientos'
    )}`;
    if (range === 'week') {
      return `Semana ${formatWeekRangeEs(selectedBucket.startDate)} · ${countText}`;
    }
    if (range === 'month') {
      const year = selectedBucket.key.slice(0, 4);
      return `${selectedBucket.label} ${year} · ${countText}`;
    }
    return `Año ${selectedBucket.label} · ${countText}`;
  }, [selectedBucket, range]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = Math.floor(event.nativeEvent.layout.width);
    if (nextWidth > 0 && Math.abs(nextWidth - containerWidth) >= 2) {
      setContainerWidth(nextWidth);
    }
  };

  const subtitle =
    range === 'week'
      ? 'Últimas 8 semanas'
      : range === 'month'
        ? 'Últimos 6 meses'
        : 'Últimos 3 años';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: theme.colors.text }]}>
            Asistencia
          </Text>
          <Text
            style={[styles.subtitle, { color: theme.colors.textSecondary }]}
          >
            {subtitle} · {totalInView}{' '}
            {pluralize(totalInView, 'sesión', 'sesiones')}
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
            const active = range === opt.key;
            return (
              <Pressable
                key={opt.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Ver asistencia por ${opt.label.toLowerCase()}`}
                onPress={() => setRange(opt.key)}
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

      <View style={styles.chartWrap} onLayout={handleLayout}>
        <BarChart
          key={`${range}-${buckets.length}-${maxValue}`}
          data={barData}
          width={chartDimensions.chartWidth}
          height={150}
          barWidth={chartDimensions.barWidth}
          spacing={chartDimensions.spacing}
          initialSpacing={chartDimensions.initialSpacing}
          endSpacing={chartDimensions.endSpacing}
          barBorderTopLeftRadius={6}
          barBorderTopRightRadius={6}
          maxValue={maxValue}
          stepValue={stepValue}
          noOfSections={noOfSections}
          yAxisThickness={0}
          yAxisLabelWidth={26}
          yAxisTextStyle={{
            color: theme.colors.textMuted,
            fontSize: 11,
          }}
          xAxisThickness={1}
          xAxisColor={theme.colors.border}
          xAxisLabelsHeight={22}
          rulesColor={theme.colors.border}
          rulesType="dashed"
          dashWidth={4}
          dashGap={4}
          disableScroll
          isAnimated
          animationDuration={420}
          intactTopLabel
        />
      </View>

      {selectedDetailText ? (
        <View
          style={[
            styles.footerPill,
            {
              backgroundColor: theme.colors.accentMuted,
              borderColor: `${theme.colors.accent}55`,
            },
          ]}
        >
          <Ionicons
            name="analytics-outline"
            size={14}
            color={theme.colors.accent}
          />
          <Text
            style={[styles.footerText, { color: theme.colors.text }]}
            numberOfLines={1}
          >
            {selectedDetailText}
          </Text>
        </View>
      ) : totalInView === 0 ? (
        <View
          style={[
            styles.footerPill,
            {
              backgroundColor: theme.colors.surfaceElevated,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Ionicons
            name="information-circle-outline"
            size={14}
            color={theme.colors.textMuted}
          />
          <Text
            style={[styles.footerText, { color: theme.colors.textSecondary }]}
          >
            Sin entrenamientos registrados en este periodo
          </Text>
        </View>
      ) : (
        <Text style={[styles.hintText, { color: theme.colors.textMuted }]}>
          Toca una barra para ver el detalle del periodo
        </Text>
      )}
    </View>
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
  headerText: {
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
  chartWrap: {
    width: '100%',
    paddingTop: 10,
    overflow: 'hidden',
  },
  barTopLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
    textAlign: 'center',
  },
  footerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  footerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  hintText: {
    fontSize: 11,
    textAlign: 'center',
  },
});
