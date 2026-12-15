export const theme = {
  colors: {
    background: '#0B0F17',
    surface: '#131A26',
    surfaceElevated: '#1B2434',
    border: '#263247',
    primary: '#22C55E',
    primaryDark: '#16A34A',
    primaryMuted: 'rgba(34, 197, 94, 0.16)',
    accent: '#F59E0B',
    accentMuted: 'rgba(245, 158, 11, 0.16)',
    text: '#F8FAFC',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    success: '#22C55E',
    successMuted: 'rgba(34, 197, 94, 0.16)',
    warning: '#F59E0B',
    error: '#EF4444',
    errorMuted: 'rgba(239, 68, 68, 0.16)',
    onPrimary: '#052E16',
    white: '#FFFFFF',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },
  radii: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    full: 9999,
  },
  typography: {
    title: {
      fontSize: 24,
      fontWeight: '700' as const,
      letterSpacing: -0.3,
    },
    subtitle: {
      fontSize: 18,
      fontWeight: '600' as const,
    },
    body: {
      fontSize: 15,
      fontWeight: '400' as const,
    },
    bodyBold: {
      fontSize: 15,
      fontWeight: '600' as const,
    },
    caption: {
      fontSize: 13,
      fontWeight: '400' as const,
    },
    label: {
      fontSize: 12,
      fontWeight: '600' as const,
      letterSpacing: 0.3,
    },
  },
} as const;

export type AppTheme = typeof theme;

export function useTheme(): AppTheme {
  return theme;
}
