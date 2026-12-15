import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  MUSCLE_GROUP_COLORS,
  MUSCLE_GROUP_LABELS,
  MuscleGroup,
} from '@/lib/types';

interface MuscleBadgeProps {
  group: MuscleGroup;
  compact?: boolean;
}

export function MuscleBadge({ group, compact = false }: MuscleBadgeProps) {
  const color = MUSCLE_GROUP_COLORS[group];
  return (
    <View
      style={[
        styles.badge,
        compact && styles.badgeCompact,
        {
          backgroundColor: `${color}22`,
          borderColor: `${color}55`,
        },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text
        style={[
          styles.label,
          compact && styles.labelCompact,
          { color },
        ]}
      >
        {MUSCLE_GROUP_LABELS[group]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
    borderWidth: 1,
    gap: 6,
  },
  badgeCompact: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    gap: 4,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  labelCompact: {
    fontSize: 11,
  },
});
