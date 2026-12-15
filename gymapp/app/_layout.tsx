import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/features/planning/auth/AuthProvider';
import { LoadingView } from '@/components/ScreenState';
import { useTheme } from '@/lib/theme';
import { registerAndroidStreakWidget } from '@/features/progress/widget/registerWidget';

registerAndroidStreakWidget();

function RootNavigator() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const theme = useTheme();

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!session && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (session && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [session, loading, segments, router]);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <LoadingView message="Verificando sesión..." />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="exercises"
        options={{
          title: 'Catálogo de ejercicios',
          headerBackTitle: 'Atrás',
        }}
      />
      <Stack.Screen
        name="routine/[id]"
        options={{
          title: 'Detalle de rutina',
          headerBackTitle: 'Rutinas',
        }}
      />
      <Stack.Screen
        name="day/[date]"
        options={{
          title: 'Detalle del día',
          headerBackTitle: 'Semana',
        }}
      />
      <Stack.Screen
        name="muscles"
        options={{
          title: 'Progreso muscular',
          headerBackTitle: 'Inicio',
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
