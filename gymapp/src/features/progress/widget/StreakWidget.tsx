import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

export const STREAK_WIDGET_NAME = 'OlympoStreak';

export interface StreakWidgetProps {
  streak: number;
  bestStreak: number;
  trainedToday: boolean;
  weekCount: number;
}

export function StreakWidget({
  streak,
  bestStreak,
  trainedToday,
  weekCount,
}: StreakWidgetProps) {
  const isActive = streak > 0;
  const dayUnit = streak === 1 ? 'día' : 'días';
  const statusText = trainedToday
    ? 'Hoy cumplido'
    : isActive
      ? '¡Entrena hoy!'
      : 'Empieza hoy';

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#131A26',
        borderRadius: 18,
        borderWidth: 1,
        borderColor: isActive ? '#22C55E' : '#263247',
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <TextWidget
          text="OLYMPO · RACHA"
          style={{
            fontSize: 11,
            fontWeight: '700',
            color: '#94A3B8',
            letterSpacing: 0.6,
          }}
        />
        <TextWidget
          text={statusText}
          style={{
            fontSize: 11,
            fontWeight: '700',
            color: trainedToday ? '#22C55E' : isActive ? '#F59E0B' : '#64748B',
          }}
        />
      </FlexWidget>

      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'flex-end',
          flexGap: 6,
        }}
      >
        <TextWidget
          text={String(streak)}
          style={{
            fontSize: 36,
            fontWeight: '800',
            color: '#F8FAFC',
          }}
        />
        <TextWidget
          text={dayUnit}
          style={{
            fontSize: 15,
            fontWeight: '700',
            color: isActive ? '#22C55E' : '#94A3B8',
            paddingBottom: 5,
          }}
        />
      </FlexWidget>

      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <TextWidget
          text={`Mejor: ${bestStreak} · Semana: ${weekCount}`}
          style={{
            fontSize: 11,
            fontWeight: '600',
            color: '#94A3B8',
          }}
        />
        <TextWidget
          text="Toca para abrir"
          style={{
            fontSize: 11,
            fontWeight: '700',
            color: '#22C55E',
          }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}
