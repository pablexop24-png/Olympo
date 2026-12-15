-- ============ EJERCICIOS INICIALES (18) ============

insert into public.exercises (name, muscle_group)
select v.name, v.muscle_group
from (values
  ('Press de banca', 'chest'),
  ('Press inclinado con mancuernas', 'chest'),
  ('Aperturas con mancuernas', 'chest'),
  ('Fondos en paralelas', 'chest'),
  ('Dominadas', 'back'),
  ('Remo con barra', 'back'),
  ('Jalón al pecho', 'back'),
  ('Sentadilla', 'legs'),
  ('Prensa de piernas', 'legs'),
  ('Peso muerto rumano', 'legs'),
  ('Zancadas', 'legs'),
  ('Press militar', 'shoulders'),
  ('Elevaciones laterales', 'shoulders'),
  ('Curl de bíceps con barra', 'arms'),
  ('Curl martillo', 'arms'),
  ('Extensión de tríceps en polea', 'arms'),
  ('Plancha', 'core'),
  ('Crunch abdominal', 'core')
) as v(name, muscle_group)
where not exists (
  select 1 from public.exercises e where e.name = v.name
);

-- ============ STORAGE: IMÁGENES DE EJERCICIOS ============

insert into storage.buckets (id, name, public)
values ('exercise-images', 'exercise-images', true)
on conflict (id) do update set public = true;

drop policy if exists "exercise_images_public_read" on storage.objects;
create policy "exercise_images_public_read"
  on storage.objects
  for select
  to public
  using (bucket_id = 'exercise-images');
