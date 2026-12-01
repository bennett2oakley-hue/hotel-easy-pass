-- Hotel Easy Pass cross-device account data sync.
create table if not exists public.app_user_data (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app_slug text not null default 'hotel-easy-pass',
  data_key text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id, app_slug, data_key)
);
alter table public.app_user_data enable row level security;
grant select, insert, update, delete on public.app_user_data to authenticated;
drop policy if exists "Hotel Easy Pass users read own cloud data" on public.app_user_data;
create policy "Hotel Easy Pass users read own cloud data" on public.app_user_data for select to authenticated using ((select auth.uid()) = user_id and app_slug = 'hotel-easy-pass');
drop policy if exists "Hotel Easy Pass users insert own cloud data" on public.app_user_data;
create policy "Hotel Easy Pass users insert own cloud data" on public.app_user_data for insert to authenticated with check ((select auth.uid()) = user_id and app_slug = 'hotel-easy-pass');
drop policy if exists "Hotel Easy Pass users update own cloud data" on public.app_user_data;
create policy "Hotel Easy Pass users update own cloud data" on public.app_user_data for update to authenticated using ((select auth.uid()) = user_id and app_slug = 'hotel-easy-pass') with check ((select auth.uid()) = user_id and app_slug = 'hotel-easy-pass');
drop policy if exists "Hotel Easy Pass users delete own cloud data" on public.app_user_data;
create policy "Hotel Easy Pass users delete own cloud data" on public.app_user_data for delete to authenticated using ((select auth.uid()) = user_id and app_slug = 'hotel-easy-pass');
create index if not exists app_user_data_user_updated_idx on public.app_user_data(user_id, updated_at desc);

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('hep-private','hep-private',false,10485760,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false,file_size_limit=10485760,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists "Hotel Easy Pass users upload own photos" on storage.objects;
create policy "Hotel Easy Pass users upload own photos" on storage.objects for insert to authenticated with check (bucket_id='hep-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Hotel Easy Pass users read own photos" on storage.objects;
create policy "Hotel Easy Pass users read own photos" on storage.objects for select to authenticated using (bucket_id='hep-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Hotel Easy Pass users update own photos" on storage.objects;
create policy "Hotel Easy Pass users update own photos" on storage.objects for update to authenticated using (bucket_id='hep-private' and (storage.foldername(name))[1]=(select auth.uid())::text) with check (bucket_id='hep-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Hotel Easy Pass users delete own photos" on storage.objects;
create policy "Hotel Easy Pass users delete own photos" on storage.objects for delete to authenticated using (bucket_id='hep-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
