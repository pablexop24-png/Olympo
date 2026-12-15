import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import {
  addDays,
  formatDayShortEs,
  formatDayNumber,
  getTodayLocal,
  parseLocalDate,
} from '@/lib/dates';
import { supabase } from '@/lib/supabase';

const STORAGE_KEY_PREFIX = 'olympo_gym_reminder_v1:';
const CHANNEL_ID = 'gym-reminders';

export interface GymReminderSettings {
  enabled: boolean;
  hour: number; // 0..23
  minute: number; // 0..59
  scheduledIds: string[];
}

export const DEFAULT_REMINDER_SETTINGS: GymReminderSettings = {
  enabled: false,
  hour: 18,
  minute: 0,
  scheduledIds: [],
};

export interface ReminderSyncResult {
  settings: GymReminderSettings;
  scheduledCount: number;
  nextLabel: string | null;
  error: string | null;
}

let handlerConfigured = false;

export function configureNotificationHandler(): void {
  if (handlerConfigured || Platform.OS === 'web') {
    return;
  }
  handlerConfigured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // No bloquear si el entorno no soporta notificaciones.
  }
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Recordatorios de entrenamiento',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 150, 200],
      lightColor: '#22C55E',
    });
  } catch {
    // Silencioso si el canal no se pudo crear.
  }
}

export function formatReminderTime(hour: number, minute: number): string {
  const hh = hour < 10 ? `0${hour}` : String(hour);
  const mm = minute < 10 ? `0${minute}` : String(minute);
  return `${hh}:${mm}`;
}

export async function loadReminderSettings(
  userId: string
): Promise<GymReminderSettings> {
  try {
    const raw = await AsyncStorage.getItem(`${STORAGE_KEY_PREFIX}${userId}`);
    if (!raw) return DEFAULT_REMINDER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GymReminderSettings>;
    const hour =
      typeof parsed.hour === 'number' && parsed.hour >= 0 && parsed.hour <= 23
        ? Math.floor(parsed.hour)
        : DEFAULT_REMINDER_SETTINGS.hour;
    const minute =
      typeof parsed.minute === 'number' &&
      parsed.minute >= 0 &&
      parsed.minute <= 59
        ? Math.floor(parsed.minute)
        : DEFAULT_REMINDER_SETTINGS.minute;
    const scheduledIds = Array.isArray(parsed.scheduledIds)
      ? parsed.scheduledIds.filter((id): id is string => typeof id === 'string')
      : [];

    return {
      enabled: Boolean(parsed.enabled),
      hour,
      minute,
      scheduledIds,
    };
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}

async function saveReminderSettings(
  userId: string,
  settings: GymReminderSettings
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      `${STORAGE_KEY_PREFIX}${userId}`,
      JSON.stringify(settings)
    );
  } catch {
    // Ignorar error de almacenamiento local.
  }
}

async function cancelScheduledIds(ids: readonly string[]): Promise<void> {
  if (Platform.OS === 'web' || ids.length === 0) {
    return;
  }
  await Promise.all(
    ids.map((id) =>
      Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)
    )
  );
}

async function ensureNotificationPermissions(
  askIfUndetermined: boolean
): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') {
      return true;
    }
    if (!askIfUndetermined) {
      return false;
    }
    const requested = await Notifications.requestPermissionsAsync();
    return requested.status === 'granted';
  } catch {
    return false;
  }
}

/**
 * Sincroniza las notificaciones locales para los próximos 7 días:
 * programa "¡Hoy toca gym!" únicamente en los días que tengan al menos una
 * tarea de tipo 'gym' sin completar. Si ya completaste la tarea de hoy, su aviso
 * queda cancelado automáticamente.
 */
export async function syncGymReminders(
  userId: string,
  desired: Pick<GymReminderSettings, 'enabled' | 'hour' | 'minute'>,
  options: { requestPermission?: boolean } = {}
): Promise<ReminderSyncResult> {
  const { requestPermission = false } = options;
  configureNotificationHandler();

  const previous = await loadReminderSettings(userId);
  await cancelScheduledIds(previous.scheduledIds);

  if (!desired.enabled) {
    const disabledSettings: GymReminderSettings = {
      enabled: false,
      hour: desired.hour,
      minute: desired.minute,
      scheduledIds: [],
    };
    await saveReminderSettings(userId, disabledSettings);
    return {
      settings: disabledSettings,
      scheduledCount: 0,
      nextLabel: null,
      error: null,
    };
  }

  if (Platform.OS === 'web') {
    const webSettings: GymReminderSettings = {
      enabled: false,
      hour: desired.hour,
      minute: desired.minute,
      scheduledIds: [],
    };
    return {
      settings: webSettings,
      scheduledCount: 0,
      nextLabel: null,
      error: 'Los recordatorios locales solo están disponibles en Android e iOS.',
    };
  }

  const granted = await ensureNotificationPermissions(requestPermission);
  if (!granted) {
    const deniedSettings: GymReminderSettings = {
      enabled: false,
      hour: desired.hour,
      minute: desired.minute,
      scheduledIds: [],
    };
    await saveReminderSettings(userId, deniedSettings);
    return {
      settings: deniedSettings,
      scheduledCount: 0,
      nextLabel: null,
      error:
        'Permiso de notificaciones denegado. Actívalo en los ajustes de tu teléfono para recibir avisos.',
    };
  }

  await ensureAndroidChannel();

  const today = getTodayLocal();
  const horizonEnd = addDays(today, 6);

  const { data, error: queryError } = await supabase
    .from('week_tasks')
    .select('task_date, title')
    .eq('user_id', userId)
    .eq('type', 'gym')
    .eq('completed', false)
    .gte('task_date', today)
    .lte('task_date', horizonEnd)
    .order('task_date', { ascending: true });

  if (queryError) {
    const savedSettings: GymReminderSettings = {
      enabled: true,
      hour: desired.hour,
      minute: desired.minute,
      scheduledIds: [],
    };
    await saveReminderSettings(userId, savedSettings);
    return {
      settings: savedSettings,
      scheduledCount: 0,
      nextLabel: null,
      error: 'No se pudieron consultar tus tareas de gym para programar el aviso.',
    };
  }

  // Agrupar una notificación por fecha con tarea de gym pendiente
  const titleByDate = new Map<string, string>();
  for (const row of data ?? []) {
    const taskDate = String((row as { task_date: string }).task_date);
    const title = String((row as { title: string }).title);
    if (!titleByDate.has(taskDate)) {
      titleByDate.set(taskDate, title);
    }
  }

  const now = new Date();
  const newIds: string[] = [];
  let firstScheduledDate: string | null = null;

  for (const [taskDate, title] of titleByDate.entries()) {
    const parsed = parseLocalDate(taskDate);
    const triggerDate = new Date(
      parsed.getFullYear(),
      parsed.getMonth(),
      parsed.getDate(),
      desired.hour,
      desired.minute,
      0,
      0
    );

    if (triggerDate.getTime() <= now.getTime() + 5000) {
      continue;
    }

    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: '¡Hoy toca gym!',
          body: `Tienes pendiente "${title}". ¡Mantén tu racha viva en Olympo!`,
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
          channelId: CHANNEL_ID,
        },
      });
      newIds.push(id);
      if (!firstScheduledDate) {
        firstScheduledDate = taskDate;
      }
    } catch {
      // Continuar con las demás fechas si una programación falla.
    }
  }

  const updatedSettings: GymReminderSettings = {
    enabled: true,
    hour: desired.hour,
    minute: desired.minute,
    scheduledIds: newIds,
  };
  await saveReminderSettings(userId, updatedSettings);

  const timeLabel = formatReminderTime(desired.hour, desired.minute);
  const nextLabel = firstScheduledDate
    ? firstScheduledDate === today
      ? `Hoy a las ${timeLabel}`
      : `${formatDayShortEs(firstScheduledDate)} ${formatDayNumber(firstScheduledDate)} a las ${timeLabel}`
    : null;

  return {
    settings: updatedSettings,
    scheduledCount: newIds.length,
    nextLabel,
    error: null,
  };
}

export async function sendTestGymNotification(): Promise<{ error: string | null }> {
  configureNotificationHandler();
  if (Platform.OS === 'web') {
    return { error: 'Las notificaciones de prueba solo funcionan en celular.' };
  }
  const granted = await ensureNotificationPermissions(true);
  if (!granted) {
    return { error: 'Activa el permiso de notificaciones para probar el aviso.' };
  }
  await ensureAndroidChannel();
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '¡Hoy toca gym!',
        body: 'Así se verá tu recordatorio diario de entrenamiento en Olympo.',
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 2,
        repeats: false,
        channelId: CHANNEL_ID,
      },
    });
    return { error: null };
  } catch {
    return { error: 'No se pudo enviar la notificación de prueba.' };
  }
}
