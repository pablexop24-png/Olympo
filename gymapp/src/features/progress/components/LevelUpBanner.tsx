import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/lib/theme';
import { MUSCLE_GROUP_LABELS } from '@/lib/types';
import type { LevelUpEvent } from '../avatar/levels';

interface LevelUpBannerProps {
  events: readonly LevelUpEvent[];
  onDismiss: () => void;
}

export function formatLevelUpMessage(events: readonly LevelUpEvent[]): string {
  if (events.length === 0) return '';
  if (events.length === 1) {
    const e = events[0];
    return `¡${MUSCLE_GROUP_LABELS[e.group]} subió a nivel ${e.toLevel}!`;
  }
  const parts = events.map(
    (e) => `${MUSCLE_GROUP_LABELS[e.group]} (Nv. ${e.toLevel})`
  );
  if (parts.length === 2) {
    return `¡${parts[0]} y ${parts[1]} subieron de nivel!`;
  }
  return `¡${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]} subieron de nivel!`;
}

export const LevelUpBanner = React.memo(function LevelUpBanner({
  events,
  onDismiss,
}: LevelUpBannerProps) {
  const theme = useTheme();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-10)).current;

  const message = useMemo(() => formatLevelUpMessage(events), [events]);

  useEffect(() => {
    if (events.length === 0) return;

    opacity.setValue(0);
    translateY.setValue(-10);

    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        friction: 7,
        tension: 110,
        useNativeDriver: true,
      }),
    ]);

    anim.start();
    return () => anim.stop();
  }, [events, opacity, translateY]);

  if (events.length === 0) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${message}. Toca para cerrar`}
        onPress={onDismiss}
        style={[
          styles.banner,
          {
            backgroundColor: theme.colors.successMuted,
            borderColor: theme.colors.primary,
          },
        ]}
      >
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: theme.colors.primary },
          ]}
        >
          <Ionicons
            name="sparkles"
            size={15}
            color={theme.colors.onPrimary}
          />
        </View>

        <View style={styles.textWrap}>
          <Text style={[styles.title, { color: theme.colors.text }]}>
            {message}
          </Text>
          <Text
            style={[styles.subtitle, { color: theme.colors.textSecondary }]}
          >
            Tu avatar evolucionó · Toca para ocultar
          </Text>
        </View>

        <Ionicons
          name="close"
          size={16}
          color={theme.colors.textSecondary}
        />
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  iconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 11,
  },
});
