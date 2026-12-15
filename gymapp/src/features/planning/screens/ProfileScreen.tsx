import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/features/planning/auth/AuthProvider';
import { useProfile } from '@/features/planning/hooks/useProfile';
import { ErrorState, LoadingView } from '@/components/ScreenState';
import { useTheme } from '@/lib/theme';

export default function ProfileScreen() {
  const theme = useTheme();
  const { user, signOut } = useAuth();
  const { profile, loading, error, refetch, updateDisplayName } = useProfile();

  const [displayName, setDisplayName] = useState('');
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.display_name !== undefined && profile?.display_name !== null) {
      setDisplayName(profile.display_name);
    }
  }, [profile]);

  const initialLetter = (
    displayName.trim() ||
    profile?.display_name ||
    user?.email ||
    'O'
  )
    .charAt(0)
    .toUpperCase();

  const handleSave = async () => {
    setFormError(null);
    setSavedNotice(null);

    const trimmed = displayName.trim();
    if (!trimmed) {
      setFormError('Escribe un nombre para tu perfil.');
      return;
    }

    setSaving(true);
    const res = await updateDisplayName(trimmed);
    setSaving(false);

    if (res.error) {
      setFormError(res.error);
      return;
    }

    setSavedNotice('Nombre actualizado correctamente.');
  };

  const confirmSignOut = () => {
    Alert.alert(
      'Cerrar sesión',
      '¿Seguro que deseas cerrar sesión en esta cuenta?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar sesión',
          style: 'destructive',
          onPress: async () => {
            setSigningOut(true);
            const res = await signOut();
            setSigningOut(false);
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
        <Text style={[styles.title, { color: theme.colors.text }]}>Perfil</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          Administra tu cuenta de Olympo
        </Text>
      </View>

      {loading ? (
        <LoadingView message="Cargando perfil..." />
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <View
              style={[
                styles.identityCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.avatarCircle,
                  {
                    backgroundColor: theme.colors.primaryMuted,
                    borderColor: theme.colors.primary,
                  },
                ]}
              >
                <Text
                  style={[styles.avatarLetter, { color: theme.colors.primary }]}
                >
                  {initialLetter}
                </Text>
              </View>
              <View style={styles.identityInfo}>
                <Text
                  style={[styles.identityName, { color: theme.colors.text }]}
                  numberOfLines={1}
                >
                  {profile?.display_name || 'Atleta'}
                </Text>
                <Text
                  style={[
                    styles.identityEmail,
                    { color: theme.colors.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {user?.email ?? 'Sin correo'}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
                Datos personales
              </Text>

              <View style={styles.field}>
                <Text
                  style={[styles.label, { color: theme.colors.textSecondary }]}
                >
                  Correo electrónico
                </Text>
                <View
                  style={[
                    styles.readonlyBox,
                    {
                      backgroundColor: theme.colors.surfaceElevated,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="mail-outline"
                    size={18}
                    color={theme.colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.readonlyText,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    {user?.email ?? 'Sin correo'}
                  </Text>
                </View>
              </View>

              <View style={styles.field}>
                <Text
                  style={[styles.label, { color: theme.colors.textSecondary }]}
                >
                  Nombre visible
                </Text>
                <TextInput
                  value={displayName}
                  onChangeText={(text) => {
                    setDisplayName(text);
                    setSavedNotice(null);
                    setFormError(null);
                  }}
                  placeholder="Tu nombre"
                  placeholderTextColor={theme.colors.textMuted}
                  editable={!saving}
                  returnKeyType="done"
                  onSubmitEditing={handleSave}
                  accessibilityLabel="Nombre visible"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.colors.surfaceElevated,
                      borderColor: formError
                        ? theme.colors.error
                        : theme.colors.border,
                      color: theme.colors.text,
                    },
                  ]}
                />
              </View>

              {formError ? (
                <Text style={[styles.errorText, { color: theme.colors.error }]}>
                  {formError}
                </Text>
              ) : null}

              {savedNotice ? (
                <View
                  style={[
                    styles.noticeBox,
                    {
                      backgroundColor: theme.colors.successMuted,
                      borderColor: theme.colors.success,
                    },
                  ]}
                >
                  <Ionicons
                    name="checkmark-circle"
                    size={18}
                    color={theme.colors.success}
                  />
                  <Text
                    style={[styles.noticeText, { color: theme.colors.text }]}
                  >
                    {savedNotice}
                  </Text>
                </View>
              ) : null}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Guardar nombre del perfil"
                disabled={saving}
                onPress={handleSave}
                style={({ pressed }) => [
                  styles.saveButton,
                  {
                    backgroundColor: theme.colors.primary,
                    opacity: saving ? 0.65 : pressed ? 0.85 : 1,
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
                    style={[
                      styles.saveButtonText,
                      { color: theme.colors.onPrimary },
                    ]}
                  >
                    Guardar cambios
                  </Text>
                )}
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar sesión"
              disabled={signingOut}
              onPress={confirmSignOut}
              style={({ pressed }) => [
                styles.signOutButton,
                {
                  backgroundColor: theme.colors.errorMuted,
                  borderColor: theme.colors.error,
                  opacity: signingOut ? 0.65 : pressed ? 0.8 : 1,
                },
              ]}
            >
              {signingOut ? (
                <ActivityIndicator color={theme.colors.error} size="small" />
              ) : (
                <>
                  <Ionicons
                    name="log-out-outline"
                    size={20}
                    color={theme.colors.error}
                  />
                  <Text
                    style={[
                      styles.signOutText,
                      { color: theme.colors.error },
                    ]}
                  >
                    Cerrar sesión
                  </Text>
                </>
              )}
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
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
  content: {
    padding: 16,
    paddingTop: 4,
    gap: 16,
    paddingBottom: 32,
  },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontSize: 24,
    fontWeight: '800',
  },
  identityInfo: {
    flex: 1,
    gap: 2,
  },
  identityName: {
    fontSize: 18,
    fontWeight: '700',
  },
  identityEmail: {
    fontSize: 14,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  readonlyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  readonlyText: {
    fontSize: 15,
    flex: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  errorText: {
    fontSize: 13,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  saveButton: {
    marginTop: 4,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
