import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useExercises } from '@/features/planning/hooks/useExercises';
import { ExerciseImage } from '@/components/ExerciseImage';
import { MuscleBadge } from '@/components/MuscleBadge';
import { EmptyState, ErrorState, LoadingView } from '@/components/ScreenState';
import { useTheme } from '@/lib/theme';
import {
  MUSCLE_GROUP_LABELS,
  MUSCLE_GROUPS,
  type Exercise,
  type MuscleGroup,
} from '@/lib/types';

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

interface ExerciseCatalogContentProps {
  onSelectExercise?: (exercise: Exercise) => void;
  existingExerciseIds?: Set<string>;
}

export function ExerciseCatalogContent({
  onSelectExercise,
  existingExerciseIds,
}: ExerciseCatalogContentProps) {
  const theme = useTheme();
  const { exercises, loading, refreshing, error, refetch, refresh } =
    useExercises();

  const [selectedGroup, setSelectedGroup] = useState<MuscleGroup | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredExercises = useMemo(() => {
    const normalizedQuery = normalizeText(searchQuery);
    return exercises.filter((item) => {
      if (selectedGroup !== 'all' && item.muscle_group !== selectedGroup) {
        return false;
      }
      if (!normalizedQuery) return true;
      const nameMatch = normalizeText(item.name).includes(normalizedQuery);
      const groupMatch = normalizeText(
        MUSCLE_GROUP_LABELS[item.muscle_group]
      ).includes(normalizedQuery);
      return nameMatch || groupMatch;
    });
  }, [exercises, selectedGroup, searchQuery]);

  if (loading) {
    return <LoadingView message="Cargando catálogo de ejercicios..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={refetch} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.controls}>
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Ionicons
            name="search-outline"
            size={18}
            color={theme.colors.textSecondary}
          />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Buscar ejercicio..."
            placeholderTextColor={theme.colors.textMuted}
            accessibilityLabel="Buscar ejercicio por nombre"
            returnKeyType="search"
            style={[styles.searchInput, { color: theme.colors.text }]}
          />
          {searchQuery.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Limpiar búsqueda"
              onPress={() => setSearchQuery('')}
              hitSlop={8}
            >
              <Ionicons
                name="close-circle"
                size={18}
                color={theme.colors.textSecondary}
              />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filtrar todos los grupos musculares"
            onPress={() => setSelectedGroup('all')}
            style={[
              styles.chip,
              {
                backgroundColor:
                  selectedGroup === 'all'
                    ? theme.colors.primary
                    : theme.colors.surface,
                borderColor:
                  selectedGroup === 'all'
                    ? theme.colors.primary
                    : theme.colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                {
                  color:
                    selectedGroup === 'all'
                      ? theme.colors.onPrimary
                      : theme.colors.textSecondary,
                },
              ]}
            >
              Todos
            </Text>
          </Pressable>

          {MUSCLE_GROUPS.map((group) => {
            const active = selectedGroup === group;
            return (
              <Pressable
                key={group}
                accessibilityRole="button"
                accessibilityLabel={`Filtrar por ${MUSCLE_GROUP_LABELS[group]}`}
                onPress={() => setSelectedGroup(group)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active
                      ? theme.colors.primary
                      : theme.colors.surface,
                    borderColor: active
                      ? theme.colors.primary
                      : theme.colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: active
                        ? theme.colors.onPrimary
                        : theme.colors.textSecondary,
                    },
                  ]}
                >
                  {MUSCLE_GROUP_LABELS[group]}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredExercises}
        keyExtractor={(item) => item.id}
        contentContainerStyle={
          filteredExercises.length === 0 ? styles.emptyList : styles.listContent
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon="search-outline"
            title="Sin ejercicios encontrados"
            subtitle={
              searchQuery || selectedGroup !== 'all'
                ? 'Prueba con otro nombre o cambia el filtro muscular.'
                : 'Aún no hay ejercicios cargados en el catálogo.'
            }
            actionLabel={
              searchQuery || selectedGroup !== 'all'
                ? 'Limpiar filtros'
                : undefined
            }
            onAction={
              searchQuery || selectedGroup !== 'all'
                ? () => {
                    setSearchQuery('');
                    setSelectedGroup('all');
                  }
                : undefined
            }
          />
        }
        renderItem={({ item }) => {
          const alreadyInRoutine = existingExerciseIds?.has(item.id) ?? false;
          const isPicker = Boolean(onSelectExercise);

          const cardBody = (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <ExerciseImage
                imageUrl={item.image_url}
                muscleGroup={item.muscle_group}
                size={60}
                borderRadius={12}
              />
              <View style={styles.cardInfo}>
                <Text
                  style={[styles.exerciseName, { color: theme.colors.text }]}
                  numberOfLines={2}
                >
                  {item.name}
                </Text>
                <MuscleBadge group={item.muscle_group} compact />
              </View>
              {isPicker ? (
                <View
                  style={[
                    styles.pickBadge,
                    {
                      backgroundColor: alreadyInRoutine
                        ? theme.colors.surfaceElevated
                        : theme.colors.primaryMuted,
                      borderColor: alreadyInRoutine
                        ? theme.colors.border
                        : theme.colors.primary,
                    },
                  ]}
                >
                  <Ionicons
                    name={alreadyInRoutine ? 'checkmark' : 'add'}
                    size={20}
                    color={
                      alreadyInRoutine
                        ? theme.colors.textSecondary
                        : theme.colors.primary
                    }
                  />
                </View>
              ) : null}
            </View>
          );

          if (!isPicker) {
            return cardBody;
          }

          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Agregar ${item.name}`}
              onPress={() => onSelectExercise?.(item)}
              style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
            >
              {cardBody}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  controls: {
    paddingTop: 12,
    paddingBottom: 8,
    gap: 12,
  },
  searchBox: {
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 15,
  },
  chipsRow: {
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
    paddingTop: 8,
    gap: 10,
  },
  emptyList: {
    flexGrow: 1,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  cardInfo: {
    flex: 1,
    gap: 6,
  },
  exerciseName: {
    fontSize: 15,
    fontWeight: '600',
  },
  pickBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
