-- Ensure required extension exists
create extension if not exists "uuid-ossp";

drop policy if exists "Public read subjects" on public.subjects;
create policy "Public read subjects"
  on public.subjects
  for select
  using (true);

-- Storage: create bucket for study materials (public bucket for getPublicUrl)
insert into storage.buckets (id, name, public)
values ('study-materials', 'study-materials', true)
on conflict (id) do nothing;

-- Storage policies on storage.objects
-- Read: anyone can read objects in this bucket (since it's public)
drop policy if exists "Public read study-materials" on storage.objects;
create policy "Public read study-materials"
  on storage.objects
  for select
  using (bucket_id = 'study-materials');

-- Insert: only authenticated users can upload to their own folder {user_id}/...
drop policy if exists "Upload own materials" on storage.objects;
create policy "Upload own materials"
  on storage.objects
  for insert
  with check (
    bucket_id = 'study-materials'
    and auth.role() = 'authenticated'
    and (name like auth.uid()::text || '/%')
  );

-- Update: only owner can update
drop policy if exists "Update own materials" on storage.objects;
create policy "Update own materials"
  on storage.objects
  for update
  using (
    bucket_id = 'study-materials'
    and (name like auth.uid()::text || '/%')
  )
  with check (
    bucket_id = 'study-materials'
    and (name like auth.uid()::text || '/%')
  );

-- Delete: only owner can delete
drop policy if exists "Delete own materials" on storage.objects;
create policy "Delete own materials"
  on storage.objects
  for delete
  using (
    bucket_id = 'study-materials'
    and (name like auth.uid()::text || '/%')
  );
