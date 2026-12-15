import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { getTodayLocal } from '@/lib/dates';
import {
  countSessions,
  currentStreak,
  hasSessionOnDate,
  longestStreak,
  type SessionLike,
} from '../utils/stats';
import { STREAK_WIDGET_NAME, StreakWidget } from './StreakWidget';

const WIDGET_STORAGE_KEY = 'olympo_widget_streak_v1';

export interface WidgetStreakSnapshot {
  streak: number;
  bestStreak: number;
  trainedToday: boolean;
  weekCount: number;
  updatedAt: string;
}

export const EMPTY_WIDGET_SNAPSHOT: WidgetStreakSnapshot = {
  streak: 0,
  bestStreak: 0,
  trainedToday: false,
  weekCount: 0,
  updatedAt: '',
};

export function buildWidgetStreakSnapshot(
  sessions: readonly SessionLike[],
  today: string = getTodayLocal()
): WidgetStreakSnapshot {
  return {
    streak: currentStreak(sessions, today),
    bestStreak: longestStreak(sessions),
    trainedToday: hasSessionOnDate(sessions, today),
    weekCount: countSessions(sessions, 'week', today),
    updatedAt: today,
  };
}

export async function saveWidgetStreakSnapshot(
  snapshot: WidgetStreakSnapshot
): Promise<void> {
  try {
    await AsyncStorage.setItem(WIDGET_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignorar error de almacenamiento local.
  }
}

export async function loadWidgetStreakSnapshot(): Promise<WidgetStreakSnapshot> {
  try {
    const raw = await AsyncStorage.getItem(WIDGET_STORAGE_KEY);
    if (!raw) return EMPTY_WIDGET_SNAPSHOT;
    const parsed = JSON.parse(raw) as Partial<WidgetStreakSnapshot>;
    return {
      streak:
        typeof parsed.streak === 'number' && parsed.streak >= 0
          ? parsed.streak
          : 0,
      bestStreak:
        typeof parsed.bestStreak === 'number' && parsed.bestStreak >= 0
          ? parsed.bestStreak
          : 0,
      trainedToday: Boolean(parsed.trainedToday),
      weekCount:
        typeof parsed.weekCount === 'number' && parsed.weekCount >= 0
          ? parsed.weekCount
          : 0,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return EMPTY_WIDGET_SNAPSHOT;
  }
}

/**
 * Calcula la racha con stats.ts, guarda el snapshot en AsyncStorage y solicita
 * actualizar el widget nativo de Android (sin fallar en Expo Go ni Web).
 */
export async function syncStreakWidget(
  sessions: readonly SessionLike[],
  today: string = getTodayLocal()
): Promise<WidgetStreakSnapshot> {
  const snapshot = buildWidgetStreakSnapshot(sessions, today);
  await saveWidgetStreakSnapshot(snapshot);

  if (Platform.OS === 'android') {
    try {
      await requestWidgetUpdate({
        widgetName: STREAK_WIDGET_NAME,
        renderWidget: () => (
          <StreakWidget
            streak={snapshot.streak}
            bestStreak={snapshot.bestStreak}
            trainedToday={snapshot.trainedToday}
            weekCount={snapshot.weekCount}
          />
        ),
      });
    } catch {
      // Esperado en Expo Go (el módulo nativo del widget solo existe en development/production build).
    }
  }

  return snapshot;
}
