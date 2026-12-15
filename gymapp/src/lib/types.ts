export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'legs'
  | 'shoulders'
  | 'arms'
  | 'core';

export const MUSCLE_GROUPS: readonly MuscleGroup[] = [
  'chest',
  'back',
  'legs',
  'shoulders',
  'arms',
  'core',
] as const;

export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string> = {
  chest: 'Pecho',
  back: 'Espalda',
  legs: 'Piernas',
  shoulders: 'Hombros',
  arms: 'Brazos',
  core: 'Abdomen',
};

export const MUSCLE_GROUP_COLORS: Record<MuscleGroup, string> = {
  chest: '#EF4444',
  back: '#3B82F6',
  legs: '#22C55E',
  shoulders: '#F59E0B',
  arms: '#A855F7',
  core: '#06B6D4',
};

export type TaskType = 'gym' | 'general';

export interface Profile {
  id: string;
  display_name: string | null;
  created_at: string;
}

export interface Exercise {
  id: string;
  name: string;
  muscle_group: MuscleGroup;
  image_url: string | null;
  created_at: string;
}

export interface Routine {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
}

export interface RoutineExercise {
  id: string;
  routine_id: string;
  exercise_id: string;
  position: number;
  sets: number;
  reps: number;
}

export interface RoutineExerciseWithExercise extends RoutineExercise {
  exercise: Exercise;
}

export interface RoutineSummary extends Routine {
  exercise_count: number;
  muscle_groups: MuscleGroup[];
}

export interface WeekTask {
  id: string;
  user_id: string;
  task_date: string; // YYYY-MM-DD local
  title: string;
  type: TaskType;
  completed: boolean;
  routine_id: string | null;
  created_at: string;
}

export interface WeekTaskWithRoutine extends WeekTask {
  routine: Pick<Routine, 'id' | 'name'> | null;
}

export interface WorkoutSession {
  id: string;
  user_id: string;
  session_date: string; // YYYY-MM-DD local
  routine_id: string | null;
  task_id: string | null;
  muscle_groups: MuscleGroup[];
  created_at: string;
}

export interface MuscleProgress {
  user_id: string;
  muscle_group: MuscleGroup;
  points: number;
}
