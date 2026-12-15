import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatDayLongEs } from '@/lib/dates';
import { useTheme } from '@/lib/theme';
import type {
  RoutineSummary,
  TaskType,
  WeekTaskWithRoutine,
} from '@/lib/types';

interface TaskFormModalProps {
  visible: boolean;
  taskDate: string;
  initialTask?: WeekTaskWithRoutine | null;
  routines: RoutineSummary[];
  onClose: () => void;
  onSave: (data: {
    title: string;
    type: TaskType;
    routine_id: string | null;
  }) => Promise<{ error: string | null }>;
}

export function TaskFormModal({
  visible,
  taskDate,
  initialTask,
  routines,
  onClose,
  onSave,
}: TaskFormModalProps) {
  const theme = useTheme();
  const isEditing = Boolean(initialTask);
  const lockType = Boolean(initialTask?.completed && initialTask.type === 'gym');

  const [title, setTitle] = useState('');
  const [type, setType] = useState<TaskType>('general');
  const [routineId, setRoutineId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setTitle(initialTask?.title ?? '');
      setType(initialTask?.type ?? 'general');
      setRoutineId(initialTask?.routine_id ?? null);
      setError(null);
    }
  }, [visible, initialTask]);

  const handleSelectRoutine = (selectedId: string | null, name?: string) => {
    setRoutineId(selectedId);
    if (!title.trim() && name) {
      setTitle(`Gym: ${name}`);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Escribe un título para la tarea.');
      return;
    }

    setSaving(true);
    const res = await onSave({
      title: trimmed,
      type,
      routine_id: type === 'gym' ? routineId : null,
    });
    setSaving(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!saving) onClose();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={[styles.title, { color: theme.colors.text }]}>
                {isEditing ? 'Editar tarea' : 'Nueva tarea'}
              </Text>
              <Text
                style={[styles.dateLabel, { color: theme.colors.textSecondary }]}
              >
                {formatDayLongEs(taskDate)}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar formulario de tarea"
              disabled={saving}
              onPress={onClose}
              hitSlop={10}
            >
              <Ionicons
                name="close"
                size={22}
                color={theme.colors.textSecondary}
              />
            </Pressable>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
              Tipo de tarea
            </Text>
            <View style={styles.typeRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tipo de tarea General"
                disabled={lockType || saving}
                onPress={() => {
                  setType('general');
                  setRoutineId(null);
                }}
                style={[
                  styles.typeOption,
                  {
                    backgroundColor:
                      type === 'general'
                        ? theme.colors.primaryMuted
                        : theme.colors.surfaceElevated,
                    borderColor:
                      type === 'general'
                        ? theme.colors.primary
                        : theme.colors.border,
                    opacity: lockType ? 0.5 : 1,
                  },
                ]}
              >
                <Ionicons
                  name="checkbox-outline"
                  size={18}
                  color={
                    type === 'general'
                      ? theme.colors.primary
                      : theme.colors.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.typeLabel,
                    {
                      color:
                        type === 'general'
                          ? theme.colors.primary
                          : theme.colors.textSecondary,
                    },
                  ]}
                >
                  General
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tipo de tarea Gym"
                disabled={lockType || saving}
                onPress={() => setType('gym')}
                style={[
                  styles.typeOption,
                  {
                    backgroundColor:
                      type === 'gym'
                        ? theme.colors.accentMuted
                        : theme.colors.surfaceElevated,
                    borderColor:
                      type === 'gym'
                        ? theme.colors.accent
                        : theme.colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="barbell-outline"
                  size={18}
                  color={
                    type === 'gym'
                      ? theme.colors.accent
                      : theme.colors.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.typeLabel,
                    {
                      color:
                        type === 'gym'
                          ? theme.colors.accent
                          : theme.colors.textSecondary,
                    },
                  ]}
                >
                  Gym
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
              Título
            </Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={
                type === 'gym'
                  ? 'Ej. Entrenamiento de pecho'
                  : 'Ej. Estudiar SQL'
              }
              placeholderTextColor={theme.colors.textMuted}
              editable={!saving}
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
              accessibilityLabel="Título de la tarea"
              style={[
                styles.input,
                {
                  backgroundColor: theme.colors.surfaceElevated,
                  borderColor: error ? theme.colors.error : theme.colors.border,
                  color: theme.colors.text,
                },
              ]}
            />
          </View>

          {type === 'gym' ? (
            <View style={styles.field}>
              <Text
                style={[styles.label, { color: theme.colors.textSecondary }]}
              >
                Rutina vinculada (suma progreso muscular al completar)
              </Text>
              <ScrollView
                style={styles.routinesScroll}
                nestedScrollEnabled
                showsVerticalScrollIndicator={false}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Sin rutina asignada"
                  onPress={() => handleSelectRoutine(null)}
                  style={[
                    styles.routineRow,
                    {
                      backgroundColor:
                        routineId === null
                          ? theme.colors.primaryMuted
                          : theme.colors.surfaceElevated,
                      borderColor:
                        routineId === null
                          ? theme.colors.primary
                          : theme.colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name={
                      routineId === null
                        ? 'radio-button-on'
                        : 'radio-button-off'
                    }
                    size={18}
                    color={
                      routineId === null
                        ? theme.colors.primary
                        : theme.colors.textMuted
                    }
                  />
                  <Text
                    style={[
                      styles.routineName,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    Sin rutina asignada
                  </Text>
                </Pressable>

                {routines.map((r) => {
                  const selected = routineId === r.id;
                  return (
                    <Pressable
                      key={r.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Elegir rutina ${r.name}`}
                      onPress={() => handleSelectRoutine(r.id, r.name)}
                      style={[
                        styles.routineRow,
                        {
                          backgroundColor: selected
                            ? theme.colors.primaryMuted
                            : theme.colors.surfaceElevated,
                          borderColor: selected
                            ? theme.colors.primary
                            : theme.colors.border,
                        },
                      ]}
                    >
                      <Ionicons
                        name={selected ? 'radio-button-on' : 'radio-button-off'}
                        size={18}
                        color={
                          selected
                            ? theme.colors.primary
                            : theme.colors.textMuted
                        }
                      />
                      <View style={styles.routineInfo}>
                        <Text
                          style={[
                            styles.routineName,
                            { color: theme.colors.text },
                          ]}
                          numberOfLines={1}
                        >
                          {r.name}
                        </Text>
                        <Text
                          style={[
                            styles.routineMeta,
                            { color: theme.colors.textMuted },
                          ]}
                        >
                          {r.exercise_count}{' '}
                          {r.exercise_count === 1 ? 'ejercicio' : 'ejercicios'}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {error ? (
            <Text style={[styles.errorText, { color: theme.colors.error }]}>
              {error}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancelar"
              disabled={saving}
              onPress={onClose}
              style={[
                styles.cancelBtn,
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
              accessibilityLabel="Guardar tarea"
              disabled={saving}
              onPress={handleSubmit}
              style={[
                styles.saveBtn,
                {
                  backgroundColor: theme.colors.primary,
                  opacity: saving ? 0.65 : 1,
                },
              ]}
            >
              {saving ? (
                <ActivityIndicator
                  color={theme.colors.onPrimary}
                  size="small"
                />
              ) : (
                <Text
                  style={{ color: theme.colors.onPrimary, fontWeight: '700' }}
                >
                  {isEditing ? 'Guardar' : 'Agregar'}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    gap: 14,
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
  },
  dateLabel: {
    fontSize: 13,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  typeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  typeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  typeLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  routinesScroll: {
    maxHeight: 170,
  },
  routineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  routineInfo: {
    flex: 1,
  },
  routineName: {
    fontSize: 14,
    fontWeight: '600',
  },
  routineMeta: {
    fontSize: 12,
  },
  errorText: {
    fontSize: 13,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  saveBtn: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
    minWidth: 96,
    alignItems: 'center',
  },
});
