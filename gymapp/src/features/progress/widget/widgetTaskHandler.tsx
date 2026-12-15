import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { STREAK_WIDGET_NAME, StreakWidget } from './StreakWidget';
import { loadWidgetStreakSnapshot } from './widgetStorage';

/**
 * Task handler en segundo plano para el widget Android "Racha Olympo".
 * Lee el último snapshot sincronizado desde AsyncStorage (calculado con stats.ts).
 */
export async function widgetTaskHandler(
  props: WidgetTaskHandlerProps
): Promise<void> {
  const { widgetInfo, widgetAction, renderWidget } = props;

  if (widgetInfo.widgetName !== STREAK_WIDGET_NAME) {
    return;
  }

  switch (widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      const snapshot = await loadWidgetStreakSnapshot();
      renderWidget(
        <StreakWidget
          streak={snapshot.streak}
          bestStreak={snapshot.bestStreak}
          trainedToday={snapshot.trainedToday}
          weekCount={snapshot.weekCount}
        />
      );
      break;
    }
    case 'WIDGET_DELETED':
    case 'WIDGET_CLICK':
    default:
      break;
  }
}
