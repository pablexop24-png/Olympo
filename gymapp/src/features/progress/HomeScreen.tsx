import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/lib/theme';

/**
 * Pantalla placeholder para Dev B (Fase 2 - B1 en adelante).
 * Dev B reemplazará el contenido de este archivo con la pantalla de Inicio
 * (racha, estadísticas, gráficas y avatar).
 */
export default function HomeScreen() {
  const theme = useTheme();

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.colors.background }]}
    >
      <View style={styles.container}>
        <View
          style={[
            styles.badge,
            {
              backgroundColor: theme.colors.primaryMuted,
              borderColor: theme.colors.primary,
            },
          ]}
        >
          <Ionicons name="flame-outline" size={28} color={theme.colors.primary} />
        </View>
        <Text style={[styles.title, { color: theme.colors.text }]}>
          Inicio - pendiente
        </Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          Aquí irá el resumen de racha, estadísticas, gráfica de asistencia y tu
          avatar virtual (módulo de Dev B).
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
  },
});
