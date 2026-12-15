import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useRoutineDetail } from '@/features/planning/hooks/useRoutineDetail';
import { ExerciseCatalogContent } from '@/features/planning/components/ExerciseCatalogContent';
import { ExerciseImage } from '@/components/ExerciseImage';
import { MuscleBadge } from '@/components/MuscleBadge';
import { EmptyState, ErrorState, LoadingView } from '@/components/ScreenState';
import { useTheme } from '@/lib/theme';
import type {
  Exercise,
  MuscleGroup,
  RoutineExerciseWithExercise,
} from '@/lib/types';

interface RoutineDetailScreenProps {
  routineId: string | undefined;
}

export default function RoutineDetailScreen({
  routineId,
}: RoutineDetailScreenProps) {
  const theme = useTheme();
  const {
    routine,
    items,
    loading,
    refreshing,
    error,
    savingId,
    refetch,
    refresh,
    renameRoutine,
    addExercise,
    updateSetsReps,
    removeExercise,
    moveExercise,
  } = useRoutineDetail(routineId);

  const [catalogModalVisible, setCatalogModalVisible] = useState(false);
  const [addingExercise, setAddingExercise] = useState(false);

  const [renameModalVisible, setRenameModalVisible] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [renaming, setRenaming] = useState(false);

  const [editingItem, setEditingItem] =
    useState<RoutineExerciseWithExercise | null>(null);
  const [setsInput, setSetsInput] = useState('3');
  const [repsInput, setRepsInput] = useState('10');

  const muscleGroups = useMemo<MuscleGroup[]>(() => {
    const unique = new Set<MuscleGroup>();
    for (const item of items) {
      unique.add(item.exercise.muscle_group);
    }
    return Array.from(unique);
  }, [items]);

  const totalSets = useMemo(
    () => items.reduce((sum, item) => sum + item.sets, 0),
    [items]
  );

  const existingExerciseIds = useMemo(
    () => new Set(items.map((item) => item.exercise_id)),
    [items]
  );

  const handleSelectExercise = async (exercise: Exercise) => {
    setAddingExercise(true);
    const res = await addExercise(exercise);
    setAddingExercise(false);
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }
    setCatalogModalVisible(false);
  };

  const openEditSetsReps = (item: RoutineExerciseWithExercise) => {
    setEditingItem(item);
    setSetsInput(String(item.sets));
    setRepsInput(String(item.reps));
  };

  const handleSaveSetsReps = async () => {
    if (!editingItem) return;
    const parsedSets = parseInt(setsInput, 10);
    const parsedReps = parseInt(repsInput, 10);
    if (Number.isNaN(parsedSets) || parsedSets < 1 || Number.isNaN(parsedReps) || parsedReps < 1) {
      Alert.alert('Valores inválidos', 'Ingresa números mayores a 0 para series y repeticiones.');
      return;
    }
    const res = await updateSetsReps(editingItem.id, parsedSets, parsedReps);
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }
    setEditingItem(null);
  };

  const handleQuickAdjust = async (
    item: RoutineExerciseWithExercise,
    field: 'sets' | 'reps',
    delta: number
  ) => {
    const nextSets = field === 'sets' ? Math.max(1, item.sets + delta) : item.sets;
    const nextReps = field === 'reps' ? Math.max(1, item.reps + delta) : item.reps;
    if (nextSets === item.sets && nextReps === item.reps) return;
    const res = await updateSetsReps(item.id, nextSets, nextReps);
    if (res.error) {
      Alert.alert('Error', res.error);
    }
  };

  const handleMove = async (index: number, direction: 'up' | 'down') => {
    const res = await moveExercise(index, direction);
    if (res.error) {
      Alert.alert('Error', res.error);
    }
  };

  const confirmRemove = (item: RoutineExerciseWithExercise) => {
    Alert.alert(
      'Quitar ejercicio',
      `¿Seguro que deseas quitar "${item.exercise.name}" de esta rutina?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Quitar',
          style: 'destructive',
          onPress: async () => {
            const res = await removeExercise(item.id);
            if (res.error) {
              Alert.alert('Error', res.error);
            }
          },
        },
      ]
    );
  };

  const openRenameModal = () => {
    if (!routine) return;
    setNameInput(routine.name);
    setRenameModalVisible(true);
  };

  const handleRename = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) {
      Alert.alert('Nombre requerido', 'Escribe un nombre válido para la rutina.');
      return;
    }
    setRenaming(true);
    const res = await renameRoutine(trimmed);
    setRenaming(false);
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }
    setRenameModalVisible(false);
  };

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
        <Stack.Screen options={{ title: 'Cargando rutina...' }} />
        <LoadingView message="Cargando ejercicios de la rutina..." />
      </View>
    );
  }

  if (error || !routine) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
        <Stack.Screen options={{ title: 'Detalle de rutina' }} />
        <ErrorState
          message={error ?? 'No se encontró la rutina.'}
          onRetry={refetch}
        />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen
        options={{
          title: routine.name,
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Renombrar rutina"
              onPress={openRenameModal}
              hitSlop={10}
              style={{ paddingHorizontal: 6 }}
            >
              <Ionicons
                name="create-outline"
                size={22}
                color={theme.colors.text}
              />
            </Pressable>
          ),
        }}
      />

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={
          items.length === 0 ? styles.emptyList : styles.listContent
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        ListHeaderComponent={
          <View
            style={[
              styles.summaryCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View style={styles.summaryTopRow}>
              <View style={styles.summaryTitleBlock}>
                <Text
                  style={[styles.summaryLabel, { color: theme.colors.primary }]}
                >
                  VISTA PREVIA DE LA RUTINA
                </Text>
                <Text
                  style={[styles.summaryTitle, { color: theme.colors.text }]}
                >
                  {routine.name}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Agregar ejercicio a la rutina"
                onPress={() => setCatalogModalVisible(true)}
                style={({ pressed }) => [
                  styles.addBtn,
                  {
                    backgroundColor: theme.colors.primary,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Ionicons name="add" size={18} color={theme.colors.onPrimary} />
                <Text
                  style={[
                    styles.addBtnText,
                    { color: theme.colors.onPrimary },
                  ]}
                >
                  Agregar
                </Text>
              </Pressable>
            </View>

            <View style={styles.statsRow}>
              <View
                style={[
                  styles.statPill,
                  { backgroundColor: theme.colors.surfaceElevated },
                ]}
              >
                <Ionicons
                  name="barbell-outline"
                  size={15}
                  color={theme.colors.textSecondary}
                />
                <Text style={[styles.statText, { color: theme.colors.text }]}>
                  {items.length} {items.length === 1 ? 'ejercicio' : 'ejercicios'}
                </Text>
              </View>
              <View
                style={[
                  styles.statPill,
                  { backgroundColor: theme.colors.surfaceElevated },
                ]}
              >
                <Ionicons
                  name="layers-outline"
                  size={15}
                  color={theme.colors.textSecondary}
                />
                <Text style={[styles.statText, { color: theme.colors.text }]}>
                  {totalSets} {totalSets === 1 ? 'serie total' : 'series totales'}
                </Text>
              </View>
            </View>

            <View style={styles.muscleSummary}>
              <Text
                style={[
                  styles.muscleSummaryTitle,
                  { color: theme.colors.textSecondary },
                ]}
              >
                Grupos musculares trabajados:
              </Text>
              {muscleGroups.length > 0 ? (
                <View style={styles.badgesWrap}>
                  {muscleGroups.map((group) => (
                    <MuscleBadge key={group} group={group} />
                  ))}
                </View>
              ) : (
                <Text
                  style={[
                    styles.noMusclesText,
                    { color: theme.colors.textMuted },
                  ]}
                >
                  Agrega ejercicios para ver el resumen muscular.
                </Text>
              )}
            </View>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="add-circle-outline"
            title="Tu rutina está vacía"
            subtitle="Agrega ejercicios desde el catálogo y personaliza sus series, repeticiones y orden."
            actionLabel="Agregar ejercicio"
            onAction={() => setCatalogModalVisible(true)}
          />
        }
        renderItem={({ item, index }) => {
          const isBusy = savingId === item.id;
          return (
            <View
              style={[
                styles.exerciseCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  opacity: isBusy ? 0.7 : 1,
                },
              ]}
            >
              <View style={styles.exerciseMain}>
                <ExerciseImage
                  imageUrl={item.exercise.image_url}
                  muscleGroup={item.exercise.muscle_group}
                  size={84}
                  borderRadius={14}
                />

                <View style={styles.exerciseBody}>
                  <View style={styles.exerciseHeaderRow}>
                    <Text
                      style={[
                        styles.orderNumber,
                        { color: theme.colors.primary },
                      ]}
                    >
                      #{index + 1}
                    </Text>
                    <MuscleBadge group={item.exercise.muscle_group} compact />
                  </View>

                  <Text
                    style={[
                      styles.exerciseName,
                      { color: theme.colors.text },
                    ]}
                    numberOfLines={2}
                  >
                    {item.exercise.name}
                  </Text>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Editar series y repeticiones de ${item.exercise.name}`}
                    onPress={() => openEditSetsReps(item)}
                    style={styles.setsSummaryTouch}
                  >
                    <Text
                      style={[
                        styles.setsSummaryText,
                        { color: theme.colors.textSecondary },
                      ]}
                    >
                      {item.sets} series × {item.reps} reps
                    </Text>
                    <Ionicons
                      name="pencil-outline"
                      size={14}
                      color={theme.colors.textMuted}
                    />
                  </Pressable>
                </View>
              </View>

              <View
                style={[
                  styles.controlsBar,
                  { borderTopColor: theme.colors.border },
                ]}
              >
                <View style={styles.steppersRow}>
                  <View style={styles.stepperGroup}>
                    <Text
                      style={[
                        styles.stepperLabel,
                        { color: theme.colors.textSecondary },
                      ]}
                    >
                      Series
                    </Text>
                    <View
                      style={[
                        styles.stepper,
                        {
                          backgroundColor: theme.colors.surfaceElevated,
                          borderColor: theme.colors.border,
                        },
                      ]}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Disminuir series de ${item.exercise.name}`}
                        onPress={() => handleQuickAdjust(item, 'sets', -1)}
                        style={styles.stepBtn}
                      >
                        <Ionicons
                          name="remove"
                          size={16}
                          color={theme.colors.text}
                        />
                      </Pressable>
                      <Text
                        style={[
                          styles.stepVal,
                          { color: theme.colors.text },
                        ]}
                      >
                        {item.sets}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Aumentar series de ${item.exercise.name}`}
                        onPress={() => handleQuickAdjust(item, 'sets', 1)}
                        style={styles.stepBtn}
                      >
                        <Ionicons
                          name="add"
                          size={16}
                          color={theme.colors.text}
                        />
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.stepperGroup}>
                    <Text
                      style={[
                        styles.stepperLabel,
                        { color: theme.colors.textSecondary },
                      ]}
                    >
                      Reps
                    </Text>
                    <View
                      style={[
                        styles.stepper,
                        {
                          backgroundColor: theme.colors.surfaceElevated,
                          borderColor: theme.colors.border,
                        },
                      ]}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Disminuir repeticiones de ${item.exercise.name}`}
                        onPress={() => handleQuickAdjust(item, 'reps', -1)}
                        style={styles.stepBtn}
                      >
                        <Ionicons
                          name="remove"
                          size={16}
                          color={theme.colors.text}
                        />
                      </Pressable>
                      <Text
                        style={[
                          styles.stepVal,
                          { color: theme.colors.text },
                        ]}
                      >
                        {item.reps}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Aumentar repeticiones de ${item.exercise.name}`}
                        onPress={() => handleQuickAdjust(item, 'reps', 1)}
                        style={styles.stepBtn}
                      >
                        <Ionicons
                          name="add"
                          size={16}
                          color={theme.colors.text}
                        />
                      </Pressable>
                    </View>
                  </View>
                </View>

                <View style={styles.actionButtons}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Subir ${item.exercise.name}`}
                    disabled={index === 0}
                    onPress={() => handleMove(index, 'up')}
                    style={[
                      styles.smallIconBtn,
                      {
                        backgroundColor: theme.colors.surfaceElevated,
                        opacity: index === 0 ? 0.35 : 1,
                      },
                    ]}
                  >
                    <Ionicons
                      name="arrow-up"
                      size={16}
                      color={theme.colors.text}
                    />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Bajar ${item.exercise.name}`}
                    disabled={index === items.length - 1}
                    onPress={() => handleMove(index, 'down')}
                    style={[
                      styles.smallIconBtn,
                      {
                        backgroundColor: theme.colors.surfaceElevated,
                        opacity: index === items.length - 1 ? 0.35 : 1,
                      },
                    ]}
                  >
                    <Ionicons
                      name="arrow-down"
                      size={16}
                      color={theme.colors.text}
                    />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Quitar ${item.exercise.name}`}
                    onPress={() => confirmRemove(item)}
                    style={[
                      styles.smallIconBtn,
                      { backgroundColor: theme.colors.errorMuted },
                    ]}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={16}
                      color={theme.colors.error}
                    />
                  </Pressable>
                </View>
              </View>
            </View>
          );
        }}
      />

      {/* Modal: Catálogo de ejercicios para agregar */}
      <Modal
        visible={catalogModalVisible}
        animationType="slide"
        onRequestClose={() => {
          if (!addingExercise) setCatalogModalVisible(false);
        }}
      >
        <SafeAreaView
          style={[styles.flex, { backgroundColor: theme.colors.background }]}
        >
          <View
            style={[
              styles.modalHeader,
              {
                backgroundColor: theme.colors.surface,
                borderBottomColor: theme.colors.border,
              },
            ]}
          >
            <Text style={[styles.modalHeaderTitle, { color: theme.colors.text }]}>
              Agregar ejercicio
            </Text>
            {addingExercise ? (
              <ActivityIndicator color={theme.colors.primary} size="small" />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar catálogo"
                onPress={() => setCatalogModalVisible(false)}
                hitSlop={10}
              >
                <Ionicons name="close" size={24} color={theme.colors.text} />
              </Pressable>
            )}
          </View>

          <ExerciseCatalogContent
            onSelectExercise={handleSelectExercise}
            existingExerciseIds={existingExerciseIds}
          />
        </SafeAreaView>
      </Modal>

      {/* Modal: Editar series y repeticiones numéricamente */}
      <Modal
        visible={Boolean(editingItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingItem(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.dialogBackdrop}
        >
          <View
            style={[
              styles.dialogCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Text style={[styles.dialogTitle, { color: theme.colors.text }]}>
              {editingItem?.exercise.name}
            </Text>

            <View style={styles.dialogInputsRow}>
              <View style={styles.dialogField}>
                <Text
                  style={[
                    styles.dialogLabel,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  Series
                </Text>
                <TextInput
                  value={setsInput}
                  onChangeText={setSetsInput}
                  keyboardType="number-pad"
                  accessibilityLabel="Número de series"
                  style={[
                    styles.dialogInput,
                    {
                      backgroundColor: theme.colors.surfaceElevated,
                      borderColor: theme.colors.border,
                      color: theme.colors.text,
                    },
                  ]}
                />
              </View>

              <View style={styles.dialogField}>
                <Text
                  style={[
                    styles.dialogLabel,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  Repeticiones
                </Text>
                <TextInput
                  value={repsInput}
                  onChangeText={setRepsInput}
                  keyboardType="number-pad"
                  accessibilityLabel="Número de repeticiones"
                  style={[
                    styles.dialogInput,
                    {
                      backgroundColor: theme.colors.surfaceElevated,
                      borderColor: theme.colors.border,
                      color: theme.colors.text,
                    },
                  ]}
                />
              </View>
            </View>

            <View style={styles.dialogActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancelar edición"
                onPress={() => setEditingItem(null)}
                style={[
                  styles.dialogCancel,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <Text style={{ color: theme.colors.text, fontWeight: '600' }}>
                  Cancelar
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Guardar series y repeticiones"
                onPress={handleSaveSetsReps}
                style={[
                  styles.dialogSave,
                  { backgroundColor: theme.colors.primary },
                ]}
              >
                <Text
                  style={{ color: theme.colors.onPrimary, fontWeight: '700' }}
                >
                  Guardar
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal: Renombrar rutina */}
      <Modal
        visible={renameModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!renaming) setRenameModalVisible(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.dialogBackdrop}
        >
          <View
            style={[
              styles.dialogCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Text style={[styles.dialogTitle, { color: theme.colors.text }]}>
              Renombrar rutina
            </Text>
            <TextInput
              value={nameInput}
              onChangeText={setNameInput}
              placeholder="Nombre de la rutina"
              placeholderTextColor={theme.colors.textMuted}
              autoFocus
              editable={!renaming}
              accessibilityLabel="Nuevo nombre de la rutina"
              style={[
                styles.dialogInput,
                {
                  backgroundColor: theme.colors.surfaceElevated,
                  borderColor: theme.colors.border,
                  color: theme.colors.text,
                },
              ]}
            />
            <View style={styles.dialogActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancelar renombrado"
                disabled={renaming}
                onPress={() => setRenameModalVisible(false)}
                style={[
                  styles.dialogCancel,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <Text style={{ color: theme.colors.text, fontWeight: '600' }}>
                  Cancelar
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Guardar nombre de rutina"
                disabled={renaming}
                onPress={handleRename}
                style={[
                  styles.dialogSave,
                  { backgroundColor: theme.colors.primary },
                ]}
              >
                {renaming ? (
                  <ActivityIndicator
                    color={theme.colors.onPrimary}
                    size="small"
                  />
                ) : (
                  <Text
                    style={{ color: theme.colors.onPrimary, fontWeight: '700' }}
                  >
                    Guardar
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  emptyList: {
    flexGrow: 1,
    padding: 16,
  },
  summaryCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
    marginBottom: 4,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  summaryTitleBlock: {
    flex: 1,
    gap: 2,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  summaryTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  addBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  statText: {
    fontSize: 13,
    fontWeight: '600',
  },
  muscleSummary: {
    gap: 8,
  },
  muscleSummaryTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  noMusclesText: {
    fontSize: 13,
  },
  exerciseCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  exerciseMain: {
    flexDirection: 'row',
    padding: 14,
    gap: 14,
    alignItems: 'center',
  },
  exerciseBody: {
    flex: 1,
    gap: 6,
  },
  exerciseHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  orderNumber: {
    fontSize: 13,
    fontWeight: '800',
  },
  exerciseName: {
    fontSize: 16,
    fontWeight: '700',
  },
  setsSummaryTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  setsSummaryText: {
    fontSize: 13,
    fontWeight: '500',
  },
  controlsBar: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  steppersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepperGroup: {
    gap: 3,
  },
  stepperLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
  },
  stepBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  stepVal: {
    minWidth: 24,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  modalHeaderTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  dialogBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  dialogCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  dialogTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  dialogInputsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  dialogField: {
    flex: 1,
    gap: 6,
  },
  dialogLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  dialogInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 16,
  },
  dialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  dialogCancel: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  dialogSave: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
    minWidth: 90,
    alignItems: 'center',
  },
});
