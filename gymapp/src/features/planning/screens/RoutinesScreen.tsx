import React, { useCallback, useState } from 'react';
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
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useRoutines } from '@/features/planning/hooks/useRoutines';
import { MuscleBadge } from '@/components/MuscleBadge';
import { EmptyState, ErrorState, LoadingView } from '@/components/ScreenState';
import { useTheme } from '@/lib/theme';
import type { RoutineSummary } from '@/lib/types';

export default function RoutinesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const {
    routines,
    loading,
    refreshing,
    error,
    refetch,
    refresh,
    silentRefresh,
    createRoutine,
    deleteRoutine,
  } = useRoutines();

  const [modalVisible, setModalVisible] = useState(false);
  const [routineName, setRoutineName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useFocusEffect(
    useCallback(() => {
      silentRefresh();
    }, [silentRefresh])
  );

  const openCreateModal = () => {
    setRoutineName('');
    setFormError(null);
    setModalVisible(true);
  };

  const handleCreate = async () => {
    setFormError(null);
    const trimmed = routineName.trim();
    if (!trimmed) {
      setFormError('Escribe un nombre, por ejemplo "Día de pecho".');
      return;
    }

    setCreating(true);
    const result = await createRoutine(trimmed);
    setCreating(false);

    if (result.error || !result.routine) {
      setFormError(result.error ?? 'No se pudo crear la rutina.');
      return;
    }

    setModalVisible(false);
    router.push({
      pathname: '/routine/[id]',
      params: { id: result.routine.id },
    });
  };

  const confirmDelete = (item: RoutineSummary) => {
    Alert.alert(
      'Eliminar rutina',
      `¿Seguro que deseas eliminar "${item.name}"? Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            const res = await deleteRoutine(item.id);
            if (res.error) {
              Alert.alert('Error', res.error);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.colors.background }]}
    >
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: theme.colors.text }]}>
            Rutinas
          </Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Organiza tus días de entrenamiento
          </Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ver catálogo de ejercicios"
            onPress={() => router.push('/exercises')}
            style={({ pressed }) => [
              styles.secondaryButton,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Ionicons
              name="list-outline"
              size={18}
              color={theme.colors.text}
            />
            <Text style={[styles.secondaryText, { color: theme.colors.text }]}>
              Ejercicios
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Crear nueva rutina"
            onPress={openCreateModal}
            style={({ pressed }) => [
              styles.addButton,
              {
                backgroundColor: theme.colors.primary,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Ionicons name="add" size={20} color={theme.colors.onPrimary} />
            <Text style={[styles.addText, { color: theme.colors.onPrimary }]}>
              Nueva
            </Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <LoadingView message="Cargando tus rutinas..." />
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : (
        <FlatList
          data={routines}
          keyExtractor={(item) => item.id}
          contentContainerStyle={
            routines.length === 0 ? styles.emptyList : styles.listContent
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
              icon="barbell-outline"
              title="Aún no tienes rutinas"
              subtitle='Crea tu primera rutina (ej. "Día de pecho") y agrega ejercicios del catálogo.'
              actionLabel="Crear rutina"
              onAction={openCreateModal}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Abrir rutina ${item.name}`}
              onPress={() =>
                router.push({
                  pathname: '/routine/[id]',
                  params: { id: item.id },
                })
              }
              style={({ pressed }) => [
                styles.card,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <View style={styles.cardTop}>
                <View style={styles.cardTitleBlock}>
                  <Text
                    style={[styles.cardTitle, { color: theme.colors.text }]}
                    numberOfLines={1}
                  >
                    {item.name}
                  </Text>
                  <Text
                    style={[
                      styles.cardMeta,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    {item.exercise_count === 0
                      ? 'Sin ejercicios aún'
                      : item.exercise_count === 1
                        ? '1 ejercicio'
                        : `${item.exercise_count} ejercicios`}
                  </Text>
                </View>

                <View style={styles.cardIcons}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Eliminar rutina ${item.name}`}
                    onPress={() => confirmDelete(item)}
                    hitSlop={10}
                    style={[
                      styles.iconButton,
                      { backgroundColor: theme.colors.errorMuted },
                    ]}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={18}
                      color={theme.colors.error}
                    />
                  </Pressable>
                  <Ionicons
                    name="chevron-forward"
                    size={20}
                    color={theme.colors.textMuted}
                  />
                </View>
              </View>

              {item.muscle_groups.length > 0 ? (
                <View style={styles.badgesRow}>
                  {item.muscle_groups.map((group) => (
                    <MuscleBadge key={group} group={group} compact />
                  ))}
                </View>
              ) : null}
            </Pressable>
          )}
        />
      )}

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!creating) setModalVisible(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
              Nueva rutina
            </Text>
            <Text
              style={[
                styles.modalHint,
                { color: theme.colors.textSecondary },
              ]}
            >
              Dale un nombre a tu rutina para luego agregarle ejercicios.
            </Text>

            <TextInput
              value={routineName}
              onChangeText={setRoutineName}
              placeholder="Ej. Día de pecho"
              placeholderTextColor={theme.colors.textMuted}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleCreate}
              editable={!creating}
              accessibilityLabel="Nombre de la rutina"
              style={[
                styles.modalInput,
                {
                  backgroundColor: theme.colors.surfaceElevated,
                  borderColor: formError
                    ? theme.colors.error
                    : theme.colors.border,
                  color: theme.colors.text,
                },
              ]}
            />

            {formError ? (
              <Text style={[styles.formError, { color: theme.colors.error }]}>
                {formError}
              </Text>
            ) : null}

            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancelar creación de rutina"
                disabled={creating}
                onPress={() => setModalVisible(false)}
                style={[
                  styles.modalCancelButton,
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
                accessibilityLabel="Guardar nueva rutina"
                disabled={creating}
                onPress={handleCreate}
                style={[
                  styles.modalSaveButton,
                  {
                    backgroundColor: theme.colors.primary,
                    opacity: creating ? 0.65 : 1,
                  },
                ]}
              >
                {creating ? (
                  <ActivityIndicator color={theme.colors.onPrimary} size="small" />
                ) : (
                  <Text
                    style={{
                      color: theme.colors.onPrimary,
                      fontWeight: '700',
                    }}
                  >
                    Crear
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryText: {
    fontSize: 13,
    fontWeight: '600',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  addText: {
    fontSize: 14,
    fontWeight: '700',
  },
  listContent: {
    padding: 16,
    paddingTop: 4,
    gap: 12,
  },
  emptyList: {
    flexGrow: 1,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardTitleBlock: {
    flex: 1,
    gap: 3,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  cardMeta: {
    fontSize: 13,
  },
  cardIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '700',
  },
  modalHint: {
    fontSize: 14,
    lineHeight: 20,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginTop: 4,
  },
  formError: {
    fontSize: 13,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  modalCancelButton: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  modalSaveButton: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
    minWidth: 90,
    alignItems: 'center',
  },
});
