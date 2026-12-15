import React, { useEffect, useRef } from 'react';
import {
  Animated,
  ScrollView,
  StyleSheet,
  View,
  type DimensionValue,
} from 'react-native';
import { useTheme } from '@/lib/theme';

function usePulseOpacity() {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.82,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.4,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return opacity;
}

interface SkeletonBlockProps {
  width: DimensionValue;
  height: number;
  radius?: number;
  opacity: Animated.Value;
}

function SkeletonBlock({
  width,
  height,
  radius = 8,
  opacity,
}: SkeletonBlockProps) {
  const theme = useTheme();
  return (
    <Animated.View
      style={{
        width,
        height,
        borderRadius: radius,
        opacity,
        backgroundColor: theme.colors.surfaceElevated,
      }}
    />
  );
}

/**
 * Esqueleto de carga para HomeScreen (B11): replica la geometría real
 * de las tarjetas para evitar saltos visuales al cargar desde Supabase.
 */
export const HomeSkeleton = React.memo(function HomeSkeleton() {
  const theme = useTheme();
  const opacity = usePulseOpacity();

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      accessibilityLabel="Cargando pantalla de inicio"
    >
      {/* Fila superior: Racha + Avatar */}
      <View style={styles.topRow}>
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.rowGap}>
            <SkeletonBlock width={32} height={32} radius={10} opacity={opacity} />
            <SkeletonBlock width={58} height={12} opacity={opacity} />
          </View>
          <SkeletonBlock width={86} height={38} radius={10} opacity={opacity} />
          <SkeletonBlock width={94} height={22} radius={9999} opacity={opacity} />
          <SkeletonBlock width="72%" height={14} opacity={opacity} />
        </View>

        <View
          style={[
            styles.heroCard,
            styles.center,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <SkeletonBlock width="100%" height={12} opacity={opacity} />
          <SkeletonBlock width={86} height={116} radius={16} opacity={opacity} />
          <SkeletonBlock width="80%" height={14} opacity={opacity} />
        </View>
      </View>

      {/* Fila de 3 mini estadísticas */}
      <View style={styles.statsRow}>
        {[0, 1, 2].map((idx) => (
          <View
            key={idx}
            style={[
              styles.statCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <SkeletonBlock width={30} height={30} radius={9} opacity={opacity} />
            <SkeletonBlock width={32} height={22} opacity={opacity} />
            <SkeletonBlock width="78%" height={12} opacity={opacity} />
          </View>
        ))}
      </View>

      {/* Tarjeta de gráfica */}
      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <View style={styles.spaceBetween}>
          <View style={styles.colGap}>
            <SkeletonBlock width={96} height={18} opacity={opacity} />
            <SkeletonBlock width={142} height={12} opacity={opacity} />
          </View>
          <SkeletonBlock width={132} height={28} radius={10} opacity={opacity} />
        </View>
        <View style={styles.barsRow}>
          {[42, 74, 56, 98, 66, 118, 84, 104].map((barH, idx) => (
            <SkeletonBlock
              key={idx}
              width={20}
              height={barH}
              radius={6}
              opacity={opacity}
            />
          ))}
        </View>
      </View>

      {/* Tarjeta de heatmap */}
      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <SkeletonBlock width={168} height={18} opacity={opacity} />
        <SkeletonBlock width="100%" height={34} radius={10} opacity={opacity} />
        <View style={styles.gridGap}>
          {[0, 1, 2, 3, 4].map((row) => (
            <View key={row} style={styles.gridRow}>
              {[0, 1, 2, 3, 4, 5, 6].map((col) => (
                <SkeletonBlock
                  key={col}
                  width="12%"
                  height={32}
                  radius={8}
                  opacity={opacity}
                />
              ))}
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
});

/**
 * Esqueleto de carga para MusclesDetailScreen (B11).
 */
export const MusclesDetailSkeleton = React.memo(function MusclesDetailSkeleton() {
  const theme = useTheme();
  const opacity = usePulseOpacity();

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      accessibilityLabel="Cargando progreso muscular"
    >
      <View
        style={[
          styles.sectionCard,
          styles.center,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <View style={[styles.spaceBetween, { width: '100%' }]}>
          <SkeletonBlock width={140} height={26} radius={9999} opacity={opacity} />
          <SkeletonBlock width={86} height={28} radius={10} opacity={opacity} />
        </View>
        <SkeletonBlock width={180} height={260} radius={18} opacity={opacity} />
        <SkeletonBlock width={156} height={32} radius={10} opacity={opacity} />
      </View>

      {[0, 1, 2, 3, 4, 5].map((idx) => (
        <View
          key={idx}
          style={[
            styles.sectionCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.spaceBetween}>
            <SkeletonBlock width={94} height={16} opacity={opacity} />
            <SkeletonBlock width={92} height={22} radius={9999} opacity={opacity} />
          </View>
          <SkeletonBlock width="100%" height={8} radius={9999} opacity={opacity} />
          <View style={styles.spaceBetween}>
            <SkeletonBlock width={50} height={12} opacity={opacity} />
            <SkeletonBlock width={132} height={12} opacity={opacity} />
          </View>
        </View>
      ))}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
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
    gap: 12,
    minHeight: 196,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  colGap: {
    gap: 6,
  },
  spaceBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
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
    gap: 8,
  },
  sectionCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 132,
    paddingTop: 10,
  },
  gridGap: {
    gap: 6,
  },
  gridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
