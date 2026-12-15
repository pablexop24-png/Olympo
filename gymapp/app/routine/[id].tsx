import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import RoutineDetailScreen from '@/features/planning/screens/RoutineDetailScreen';

export default function RoutineDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const routineId = Array.isArray(id) ? id[0] : id;

  return <RoutineDetailScreen routineId={routineId} />;
}
