import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/lib/theme';
import {
  formatReminderTime,
  sendTestGymNotification,
  type GymReminderSettings,
} from '../notifications/gymReminder';

const TIME_PRESETS: ReadonlyArray<{ label: string; hour: number; minute: number }> = [
  { label: '07:00', hour: 7, minute: 0 },
  { label: '12:00', hour: 12, minute: 0 },
  { label: '18:00', hour: 18, minute: 0 },
  { label: '20:00', hour: 20, minute: 0 },
];

interface ReminderModalProps {
  visible: boolean;
  settings: GymReminderSettings;
  scheduledCount: number;
  nextLabel: string | null;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (next: Pick<GymReminderSettings, 'enabled' | 'hour' | 'minute'>) => Promise<void>;
}

export const ReminderModal = React.memo(function ReminderModal({
  visible,
  settings,
  scheduledCount,
  nextLabel,
  saving,
  error,
  onClose,
  onSave,
}: ReminderModalProps) {
  const theme = useTheme();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [hour, setHour] = useState(settings.hour);
  const [minute, setMinute] = useState(settings.minute);
  const [testMessage, setTestMessage] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (visible) {
      setEnabled(settings.enabled);
      setHour(settings.hour);
      setMinute(settings.minute);
      setTestMessage(null);
    }
  }, [visible, settings]);

  const stepHour = (delta: -1 | 1) => {
    setHour((prev) => (prev + delta + 24) % 24);
  };

  const stepMinute = (delta: -15 | 15) => {
    setMinute((prev) => (prev + delta + 60) % 60);
  };

  const handleSave = async () => {
    setTestMessage(null);
    await onSave({ enabled, hour, minute });
  };

  const handleTest = async () => {
    setTesting(true);
    setTestMessage(null);
    const res = await sendTestGymNotification();
    setTesting(false);
    if (res.error) {
      setTestMessage(res.error);
    } else {
      setTestMessage('Aviso de prueba programado: llegará en 2 segundos.');
    }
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
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={styles.titleRow}>
              <View
                style={[
                  styles.iconCircle,
                  { backgroundColor: theme.colors.primaryMuted },
                ]}
              >
                <Ionicons
                  name="notifications-outline"
                  size={18}
                  color={theme.colors.primary}
                />
              </View>
              <Text style={[styles.title, { color: theme.colors.text }]}>
                Recordatorio de gym
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar ventana de recordatorio"
              disabled={saving}
              onPress={onClose}
              hitSlop={8}
            >
              <Ionicons
                name="close"
                size={22}
                color={theme.colors.textSecondary}
              />
            </Pressable>
          </View>

          <Text style={[styles.desc, { color: theme.colors.textSecondary }]}>
            Recibe el aviso local &ldquo;¡Hoy toca gym!&rdquo; solo los días que
            tengas una tarea de gym sin completar.
          </Text>

          <View
            style={[
              styles.switchRow,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Text style={[styles.switchLabel, { color: theme.colors.text }]}>
              Activar recordatorio
            </Text>
            <Switch
              value={enabled}
              onValueChange={setEnabled}
              disabled={saving}
              accessibilityLabel="Activar recordatorio diario de gym"
              trackColor={{
                false: theme.colors.border,
                true: theme.colors.primaryDark,
              }}
              thumbColor={
                enabled ? theme.colors.primary : theme.colors.textSecondary
              }
            />
          </View>

          <View style={[styles.timeBlock, !enabled && styles.dimmed]}>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}
            >
              Hora del aviso
            </Text>

            <View style={styles.pickerRow}>
              <View style={styles.pickerCol}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Subir hora"
                  disabled={!enabled || saving}
                  onPress={() => stepHour(1)}
                  style={[
                    styles.arrowBtn,
                    {
                      backgroundColor: theme.colors.surfaceElevated,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="chevron-up"
                    size={18}
                    color={theme.colors.text}
                  />
                </Pressable>
                <Text style={[styles.timeNum, { color: theme.colors.text }]}>
                  {hour < 10 ? `0${hour}` : String(hour)}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Bajar hora"
                  disabled={!enabled || saving}
                  onPress={() => stepHour(-1)}
                  style={[
                    styles.arrowBtn,
                    {
                      backgroundColor: theme.colors.surfaceElevated,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="chevron-down"
                    size={18}
                    color={theme.colors.text}
                  />
                </Pressable>
              </View>

              <Text style={[styles.colon, { color: theme.colors.textMuted }]}>
                :
              </Text>

              <View style={styles.pickerCol}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Sumar 15 minutos"
                  disabled={!enabled || saving}
                  onPress={() => stepMinute(15)}
                  style={[
                    styles.arrowBtn,
                    {
                      backgroundColor: theme.colors.surfaceElevated,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="chevron-up"
                    size={18}
                    color={theme.colors.text}
                  />
                </Pressable>
                <Text style={[styles.timeNum, { color: theme.colors.text }]}>
                  {minute < 10 ? `0${minute}` : String(minute)}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Restar 15 minutos"
                  disabled={!enabled || saving}
                  onPress={() => stepMinute(-15)}
                  style={[
                    styles.arrowBtn,
                    {
                      backgroundColor: theme.colors.surfaceElevated,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="chevron-down"
                    size={18}
                    color={theme.colors.text}
                  />
                </Pressable>
              </View>
            </View>

            <View style={styles.presetsRow}>
              {TIME_PRESETS.map((p) => {
                const selected = hour === p.hour && minute === p.minute;
                return (
                  <Pressable
                    key={p.label}
                    accessibilityRole="button"
                    accessibilityLabel={`Elegir hora ${p.label}`}
                    disabled={!enabled || saving}
                    onPress={() => {
                      setHour(p.hour);
                      setMinute(p.minute);
                    }}
                    style={[
                      styles.presetChip,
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
                    <Text
                      style={[
                        styles.presetText,
                        {
                          color: selected
                            ? theme.colors.primary
                            : theme.colors.textSecondary,
                        },
                      ]}
                    >
                      {p.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {settings.enabled ? (
            <View
              style={[
                styles.statusBox,
                {
                  backgroundColor: theme.colors.surfaceElevated,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Ionicons
                name="time-outline"
                size={15}
                color={theme.colors.primary}
              />
              <Text
                style={[styles.statusText, { color: theme.colors.textSecondary }]}
              >
                {scheduledCount > 0 && nextLabel
                  ? `Próximo aviso: ${nextLabel} (${scheduledCount} ${scheduledCount === 1 ? 'día programado' : 'días programados'})`
                  : `Activo a las ${formatReminderTime(settings.hour, settings.minute)} · Sin tareas de gym pendientes los próximos 7 días`}
              </Text>
            </View>
          ) : null}

          {error ? (
            <Text style={[styles.errorText, { color: theme.colors.error }]}>
              {error}
            </Text>
          ) : null}

          {testMessage ? (
            <Text style={[styles.testMsg, { color: theme.colors.primary }]}>
              {testMessage}
            </Text>
          ) : null}

          <View style={styles.actionsRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Enviar notificación de prueba"
              disabled={testing || saving}
              onPress={handleTest}
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: theme.colors.surfaceElevated,
                  borderColor: theme.colors.border,
                  opacity: testing || saving ? 0.6 : 1,
                },
              ]}
            >
              <Text style={[styles.secondaryText, { color: theme.colors.text }]}>
                {testing ? 'Enviando...' : 'Probar aviso'}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Guardar configuración de recordatorio"
              disabled={saving}
              onPress={handleSave}
              style={[
                styles.primaryBtn,
                {
                  backgroundColor: theme.colors.primary,
                  opacity: saving ? 0.65 : 1,
                },
              ]}
            >
              {saving ? (
                <ActivityIndicator color={theme.colors.onPrimary} size="small" />
              ) : (
                <Text
                  style={[styles.primaryText, { color: theme.colors.onPrimary }]}
                >
                  Guardar
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
});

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
    padding: 18,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  desc: {
    fontSize: 13,
    lineHeight: 19,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  switchLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  timeBlock: {
    gap: 10,
  },
  dimmed: {
    opacity: 0.45,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  pickerCol: {
    alignItems: 'center',
    gap: 6,
  },
  arrowBtn: {
    width: 44,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeNum: {
    fontSize: 28,
    fontWeight: '800',
    minWidth: 46,
    textAlign: 'center',
  },
  colon: {
    fontSize: 26,
    fontWeight: '800',
  },
  presetsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  errorText: {
    fontSize: 12,
  },
  testMsg: {
    fontSize: 12,
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 2,
  },
  secondaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryText: {
    fontSize: 13,
    fontWeight: '600',
  },
  primaryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
    minWidth: 96,
    alignItems: 'center',
  },
  primaryText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
