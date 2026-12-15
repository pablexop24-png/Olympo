import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from './widgetTaskHandler';

let registered = false;

/**
 * Registra el headless task del widget en Android.
 * Es seguro llamarlo también en Expo Go (solo registra en AppRegistry).
 */
export function registerAndroidStreakWidget(): void {
  if (registered || Platform.OS !== 'android') {
    return;
  }
  registered = true;
  try {
    registerWidgetTaskHandler(widgetTaskHandler);
  } catch {
    // Silencioso en entornos sin soporte de headless tasks.
  }
}
