import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/lib/theme';

function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

interface StreakCardProps {
  currentStreak: number;
  bestStreak: number;
  trainedToday: boolean;
}

export const StreakCard = React.memo(function StreakCard({
  currentStreak,
  bestStreak,
  trainedToday,
}: StreakCardProps) {
  const theme = useTheme();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(10)).current;
  const flameScale = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    fadeAnim.setValue(0);
    slideAnim.setValue(10);
    flameScale.setValue(0.85);

    const entrance = Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 340,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 340,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.spring(flameScale, {
          toValue: currentStreak > 0 ? 1.12 : 1,
          friction: 5,
          tension: 120,
          useNativeDriver: true,
        }),
        Animated.spring(flameScale, {
          toValue: 1,
          friction: 6,
          tension: 100,
          useNativeDriver: true,
        }),
      ]),
    ]);

    entrance.start();
    return () => entrance.stop();
  }, [currentStreak, fadeAnim, slideAnim, flameScale]);

  const isActive = currentStreak > 0;
  const isNewRecord = isActive && currentStreak >= bestStreak;

  return (
    <Animated.View
      style={[
        styles.card,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
          backgroundColor: theme.colors.surface,
          borderColor: isActive ? theme.colors.accent : theme.colors.border,
        },
      ]}
    >
      <View style={styles.header}>
        <Animated.View
          style={[
            styles.iconWrap,
            {
              transform: [{ scale: flameScale }],
              backgroundColor: isActive
                ? theme.colors.accentMuted
                : theme.colors.surfaceElevated,
            },
          ]}
        >
          <Ionicons
            name={isActive ? 'flame' : 'flame-outline'}
            size={20}
            color={isActive ? theme.colors.accent : theme.colors.textMuted}
          />
        </Animated.View>
        <Text style={[styles.eyebrow, { color: theme.colors.textSecondary }]}>
          RACHA
        </Text>
      </View>

      <View style={styles.valueRow}>
        <Text style={[styles.number, { color: theme.colors.text }]}>
          {currentStreak}
        </Text>
        <Text style={[styles.unit, { color: theme.colors.textSecondary }]}>
          {pluralize(currentStreak, 'día', 'días')}
        </Text>
      </View>

      <View
        style={[
          styles.statusChip,
          {
            backgroundColor: trainedToday
              ? theme.colors.primaryMuted
              : isActive
                ? theme.colors.accentMuted
                : theme.colors.surfaceElevated,
          },
        ]}
      >
        <Ionicons
          name={
            trainedToday
              ? 'checkmark-circle'
              : isActive
                ? 'time-outline'
                : 'sparkles-outline'
          }
          size={13}
          color={
            trainedToday
              ? theme.colors.primary
              : isActive
                ? theme.colors.accent
                : theme.colors.textMuted
          }
        />
        <Text
          style={[
            styles.statusText,
            {
              color: trainedToday
                ? theme.colors.primary
                : isActive
                  ? theme.colors.accent
                  : theme.colors.textMuted,
            },
          ]}
          numberOfLines={1}
        >
          {trainedToday
            ? 'Hoy cumplido'
            : isActive
              ? '¡Entrena hoy!'
              : 'Empieza hoy'}
        </Text>
      </View>

      <View
        style={[styles.bestRow, { borderTopColor: theme.colors.border }]}
      >
        <Ionicons
          name="trophy-outline"
          size={13}
          color={isNewRecord ? theme.colors.accent : theme.colors.textMuted}
        />
        <Text
          style={[
            styles.bestText,
            {
              color: isNewRecord
                ? theme.colors.accent
                : theme.colors.textSecondary,
            },
          ]}
          numberOfLines={1}
        >
          {isNewRecord
            ? `Récord: ${bestStreak} ${pluralize(bestStreak, 'día', 'días')}`
            : `Mejor: ${bestStreak} ${pluralize(bestStreak, 'día', 'días')}`}
        </Text>
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 2,
  },
  number: {
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: -1,
  },
  unit: {
    fontSize: 15,
    fontWeight: '600',
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  bestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 'auto',
    paddingTop: 8,
    borderTopWidth: 1,
  },
  bestText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
