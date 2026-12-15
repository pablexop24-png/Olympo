# CLAUDE.md — Guía del proyecto Olympo (`gymapp`)

## Stack y ubicación
- Aplicación móvil: **React Native + Expo (SDK 58) + Expo Router + TypeScript** dentro de `gymapp/`.
- Backend: **Supabase** (PostgreSQL + Auth + Storage), proyecto `Olympo`.
- Idioma de toda la interfaz y mensajes de usuario: **español**.
- Plataforma prioritaria: **Android** (compatible con iOS/Web).

## Reglas críticas de arquitectura y seguridad
1. **Variables de entorno:** viven en `gymapp/.env` (ignorado por Git). Se leen con `process.env.EXPO_PUBLIC_SUPABASE_URL` y `process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (con respaldo `EXPO_PUBLIC_SUPABASE_ANON_KEY`). **Nunca** exponer ni usar `service_role` / `secret` key en la app ni en el repositorio.
2. **Sesión de Auth:** persiste en **AsyncStorage** a través de `gymapp/src/lib/supabase.ts` (con `AppState` para `startAutoRefresh` / `stopAutoRefresh`). No usar `localStorage` ni `expo-secure-store` para la sesión de Auth.
3. **Fechas locales (Bolivia UTC-4):** las fechas `task_date` y `session_date` son strings `YYYY-MM-DD` locales. **Nunca** usar `date.toISOString().slice(0, 10)` para fechas locales; usar siempre las utilidades de `gymapp/src/lib/dates.ts`. La semana empieza el **lunes**.
4. **Contrato de completar tarea de gym:** al completar una tarea con `type = 'gym'`, **NO** hacer `update` directo sobre `week_tasks`. Llamar siempre a `supabase.rpc('complete_gym_task', { p_task_id })`, que marca la tarea, inserta la sesión en `workout_sessions` y suma puntos en `muscle_progress`.
5. **RLS:** todas las tablas de `public` tienen Row Level Security activado. Ningún usuario puede leer ni modificar datos de otro usuario.
6. **Dependencias:** instalar paquetes Expo siempre con `npx expo install <paquete>` dentro de `gymapp/` y fijar versiones de `@supabase/supabase-js`.

## División de carpetas (Dev A vs Dev B)
- `gymapp/app/`: rutas de Expo Router (`_layout.tsx`, `(auth)/`, `(tabs)/`, `exercises.tsx`, `routine/[id].tsx`, `day/[date].tsx`).
- `gymapp/src/features/planning/`: **zona de Dev A** (auth, catálogo de ejercicios, rutinas, editor de rutina, semana y tareas, detalle del día, perfil).
- `gymapp/src/features/progress/`: **zona de Dev B** (`HomeScreen.tsx`, racha, estadísticas, gráficas, avatar SVG, detalle muscular, widget).
- `gymapp/src/lib/`: compartido (`supabase.ts`, `types.ts`, `theme.ts`, `dates.ts`). Cambios aquí o en `gymapp/supabase/schema.sql` deben coordinarse por PR entre ambos devs.
- `gymapp/src/components/`: componentes UI reutilizables compartidos.
- `gymapp/supabase/`: registro oficial de SQL (`schema.sql`, `seed.sql`).

## Verificación antes de hacer commit
Desde `gymapp/`:
- `npx tsc --noEmit` (debe terminar sin errores).
- `git status` (confirmar que `gymapp/.env` nunca aparezca).
