import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import DayDetailScreen from '@/features/planning/screens/DayDetailScreen';

export default function DayDetailRoute() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const dateParam = Array.isArray(date) ? date[0] : date;

  return <DayDetailScreen dateParam={dateParam} />;
}
