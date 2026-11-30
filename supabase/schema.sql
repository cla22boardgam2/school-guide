-- 학교 길라잡이 — Supabase 스키마
-- Supabase 대시보드 → SQL Editor 에 이 파일 전체를 붙여넣고 Run 하세요.
-- 여러 번 실행해도 안전하도록 if not exists 를 썼습니다.

-- updated_at 자동 갱신
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- 결재라인
create table if not exists public.approval_lines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  steps jsonb not null default '[]'::jsonb,
  memo text not null default '',
  favorite boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 내선번호
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  department text not null default '',
  name text not null default '',
  role text not null default '',
  extension text not null default '',
  memo text not null default '',
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 사이트 계정 (secret = 암호화된 아이디·비밀번호·메모)
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  site_name text not null,
  url text not null default '',
  secret text not null,
  iv text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 비품
create table if not exists public.supplies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  location text not null default '',
  manager text not null default '',
  manager_ext text not null default '',
  memo text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 업무 기록
create table if not exists public.work_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  title text not null,
  memo text not null default '',
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 업무 기록 첨부파일
create table if not exists public.work_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  work_log_id uuid not null references public.work_logs(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  size bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 다이어리 (하루에 하나)
create table if not exists public.diary (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

-- 사용자 설정 (처음 데이터 여부, 잠금 비밀번호 확인값)
create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  seeded boolean not null default false,
  vault_salt text,
  vault_verifier text,
  vault_iv text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- RLS: 본인 행만 읽고 쓰기 + updated_at 트리거
do $$
declare t text;
begin
  foreach t in array array['approval_lines','contacts','accounts','supplies','work_logs','work_files','diary','user_settings']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format('create policy own_rows on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('drop trigger if exists touch_updated_at on public.%I', t);
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- 앱(로그인한 사용자)이 표를 쓸 수 있게 권한을 준다. 실제로 볼 수 있는 행은 위의 RLS가 본인 것만으로 제한한다.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.approval_lines, public.contacts, public.accounts, public.supplies,
  public.work_logs, public.work_files, public.diary, public.user_settings
  to authenticated;
-- 잠들기 방지 작업이 로그인 없이 한 번 물어볼 수 있게 (RLS 때문에 항상 빈 결과만 나옴)
grant select on public.approval_lines to anon;

-- 첨부파일 저장소 (비공개)
insert into storage.buckets (id, name, public)
values ('work-files', 'work-files', false)
on conflict (id) do nothing;

drop policy if exists work_files_select on storage.objects;
drop policy if exists work_files_insert on storage.objects;
drop policy if exists work_files_delete on storage.objects;

create policy work_files_select on storage.objects for select to authenticated
  using (bucket_id = 'work-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy work_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'work-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy work_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'work-files' and (storage.foldername(name))[1] = auth.uid()::text);
