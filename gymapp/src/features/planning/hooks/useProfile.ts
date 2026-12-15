import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/planning/auth/AuthProvider';
import type { Profile } from '@/lib/types';

export function useProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const { data, error: fetchError } = await supabase
      .from('profiles')
      .select('id, display_name, created_at')
      .eq('id', user.id)
      .maybeSingle();

    if (fetchError) {
      setError('No se pudo cargar tu perfil. Inténtalo de nuevo.');
    } else if (data) {
      setProfile(data as Profile);
    } else {
      const fallbackName = (user.email ?? '').split('@')[0] || 'Atleta';
      const { data: inserted, error: insertError } = await supabase
        .from('profiles')
        .insert({ id: user.id, display_name: fallbackName })
        .select('id, display_name, created_at')
        .single();

      if (insertError) {
        setError('No se pudo inicializar tu perfil.');
      } else {
        setProfile(inserted as Profile);
      }
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const updateDisplayName = useCallback(
    async (displayName: string): Promise<{ error: string | null }> => {
      if (!user) return { error: 'Debes iniciar sesión.' };
      const trimmed = displayName.trim();
      if (!trimmed) {
        return { error: 'El nombre no puede estar vacío.' };
      }

      const { data, error: updateError } = await supabase
        .from('profiles')
        .update({ display_name: trimmed })
        .eq('id', user.id)
        .select('id, display_name, created_at')
        .single();

      if (updateError || !data) {
        return { error: 'No se pudo actualizar tu nombre.' };
      }

      setProfile(data as Profile);
      return { error: null };
    },
    [user]
  );

  return {
    profile,
    loading,
    error,
    refetch: fetchProfile,
    updateDisplayName,
  };
}
