-- CampusFlow: full database setup (initial schema + security fixes) in one paste.
-- Run ONCE in Supabase > SQL Editor on a FRESH project. It is not re-runnable (tables are created without IF NOT EXISTS).

-- CampusFlow initial schema. Run this in a NEW Supabase project's SQL Editor.
-- Do not run against a database containing unrelated tables without reviewing first.

create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null default '',
  last_name text not null default '',
  email text not null unique,
  role text not null default 'student' check (role in ('student','manager','admin_a','admin_b')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.club_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  club_id uuid not null references public.clubs(id) on delete restrict,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(user_id, club_id)
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  club_id uuid references public.clubs(id) on delete restrict,
  location text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  attendance_opens_at timestamptz not null,
  attendance_closes_at timestamptz not null,
  status text not null default 'published' check (status in ('draft','published','cancelled','completed')),
  background_color text not null default '#e9f1ff' check (background_color ~ '^#[0-9A-Fa-f]{6}$'),
  button_color text not null default '#315ee8' check (button_color ~ '^#[0-9A-Fa-f]{6}$'),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (attendance_closes_at > attendance_opens_at),
  check (attendance_opens_at <= attendance_closes_at)
);

create table public.attendance_submissions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  unique(event_id, user_id)
);

create index events_starts_at_idx on public.events(starts_at);
create index events_club_id_idx on public.events(club_id);
create index attendance_event_status_idx on public.attendance_submissions(event_id, status);
create index attendance_user_idx on public.attendance_submissions(user_id, submitted_at desc);
create index memberships_user_active_idx on public.club_memberships(user_id, active);

-- Automatically create a student profile after successful Auth registration.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, first_name, last_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', ''),
    lower(new.email)
  );
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Never allow a user to grant themselves a higher role through profile updates.
create or replace function public.prevent_self_role_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role is distinct from old.role and auth.uid() = old.id then
    raise exception 'You cannot change your own role.';
  end if;
  return new;
end;
$$;
create trigger protect_profile_role
  before update on public.profiles
  for each row execute procedure public.prevent_self_role_change();

-- A is the single owner. Only A can promote/demote B. A/B can promote or demote managers.
create or replace function public.set_member_role(target_user uuid, new_role text)
returns void language plpgsql security definer set search_path = public as $$
declare actor_role text; target_role text;
begin
  select role into actor_role from public.profiles where id = auth.uid();
  select role into target_role from public.profiles where id = target_user;
  if actor_role not in ('admin_a','admin_b') then raise exception 'Administrator permission required.'; end if;
  if target_role is null then raise exception 'Account not found.'; end if;
  if target_role = 'admin_a' then raise exception 'The owner account is protected.'; end if;
  if new_role not in ('student','manager','admin_b') then raise exception 'Unsupported role change.'; end if;
  if actor_role = 'admin_b' and (target_role = 'admin_b' or new_role = 'admin_b') then
    raise exception 'Only Administrator A can manage Administrator B accounts.';
  end if;
  update public.profiles set role = new_role, updated_at = now() where id = target_user;
  if new_role <> 'manager' then update public.club_memberships set active = false where user_id = target_user; end if;
end;
$$;

-- Assign an existing registered account to a club as a manager. No public self-service role assignment.
create or replace function public.assign_club_manager(manager_email text, target_club uuid)
returns void language plpgsql security definer set search_path = public as $$
declare actor_role text; target_user uuid; target_role text;
begin
  select role into actor_role from public.profiles where id = auth.uid();
  if actor_role not in ('admin_a','admin_b') then raise exception 'Administrator permission required.'; end if;
  select id, role into target_user, target_role from public.profiles where lower(email) = lower(manager_email);
  if target_user is null then raise exception 'No registered account found for that email.'; end if;
  if target_role in ('admin_a','admin_b') then raise exception 'Administrator accounts cannot be assigned as club managers.'; end if;
  if not exists(select 1 from public.clubs where id = target_club and active = true) then raise exception 'Club not found or inactive.'; end if;
  update public.profiles set role = 'manager', updated_at = now() where id = target_user;
  insert into public.club_memberships(user_id, club_id, active) values(target_user, target_club, true)
  on conflict(user_id, club_id) do update set active = true;
end;
$$;

alter table public.profiles enable row level security;
alter table public.clubs enable row level security;
alter table public.club_memberships enable row level security;
alter table public.events enable row level security;
alter table public.attendance_submissions enable row level security;

-- SECURITY DEFINER helpers avoid recursive RLS lookups when policies inspect roles.
create or replace function public.current_user_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_user_role() in ('admin_a','admin_b'), false)
$$;
create or replace function public.is_club_manager(target_club uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.club_memberships cm where cm.user_id = auth.uid() and cm.club_id = target_club and cm.active = true)
$$;

create policy "profiles read self administrators or relevant attendees" on public.profiles for select to authenticated
using (
  id = auth.uid() or public.is_admin() or
  exists(
    select 1 from public.attendance_submissions a
    join public.events e on e.id = a.event_id
    where a.user_id = profiles.id and public.is_club_manager(e.club_id)
  )
);
create policy "profiles update own basic fields" on public.profiles for update to authenticated
using (id = auth.uid()) with check (id = auth.uid());

create policy "clubs public read active" on public.clubs for select
using (active = true or public.is_admin());
create policy "clubs admins manage" on public.clubs for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "memberships self or admins read" on public.club_memberships for select to authenticated
using (user_id = auth.uid() or public.is_admin());
create policy "memberships admins manage" on public.club_memberships for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "published events public read" on public.events for select
using (status in ('published','completed','cancelled') or (auth.uid() is not null and (
  public.is_admin() or
  public.is_club_manager(events.club_id)
)));
create policy "managers and admins create events" on public.events for insert to authenticated
with check (
  created_by = auth.uid() and (
    public.is_admin() or
    public.current_user_role() = 'manager' and
    public.is_club_manager(events.club_id)
  )
);
create policy "club managers and admins update events" on public.events for update to authenticated
using (
  public.is_admin() or
  (public.current_user_role() = 'manager' and public.is_club_manager(events.club_id))
)
with check (
  public.is_admin() or
  (public.current_user_role() = 'manager' and public.is_club_manager(events.club_id))
);
create policy "managers delete well ahead of event" on public.events for delete to authenticated
using (
  (public.is_admin()) or
  (public.is_club_manager(events.club_id) and now() < starts_at - interval '6 hours')
);

create policy "students submit own attendance during window" on public.attendance_submissions for insert to authenticated
with check (
  user_id = auth.uid() and status = 'pending' and reviewed_by is null and reviewed_at is null and
  exists(select 1 from public.events e where e.id = event_id and e.status = 'published' and now() between e.attendance_opens_at and e.attendance_closes_at)
);
create policy "students managers admins read attendance" on public.attendance_submissions for select to authenticated
using (
  user_id = auth.uid() or
  public.is_admin() or
  exists(select 1 from public.events e where e.id = attendance_submissions.event_id and public.is_club_manager(e.club_id))
);
create policy "assigned managers review attendance" on public.attendance_submissions for update to authenticated
using (
  public.is_admin() or
  exists(select 1 from public.events e where e.id = attendance_submissions.event_id and public.is_club_manager(e.club_id))
)
with check (
  status in ('approved','rejected') and reviewed_by = auth.uid() and reviewed_at is not null and
  (public.is_admin() or
   exists(select 1 from public.events e where e.id = attendance_submissions.event_id and public.is_club_manager(e.club_id)))
);

grant execute on function public.set_member_role(uuid,text) to authenticated;
grant execute on function public.assign_club_manager(text,uuid) to authenticated;

-- A reviewer may only finalize a pending submission; the identity/event link is immutable.
create or replace function public.guard_attendance_review()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.event_id <> old.event_id or new.user_id <> old.user_id or new.submitted_at <> old.submitted_at then
    raise exception 'Attendance identity fields cannot be changed.';
  end if;
  if old.status <> 'pending' or new.status not in ('approved','rejected') then
    raise exception 'Only pending attendance can be approved or rejected.';
  end if;
  if new.reviewed_by is distinct from auth.uid() or new.reviewed_at is null then
    raise exception 'A review must record the signed-in reviewer and review time.';
  end if;
  return new;
end;
$$;
create trigger attendance_review_guard
before update on public.attendance_submissions
for each row execute procedure public.guard_attendance_review();

revoke all on function public.set_member_role(uuid,text) from public;
revoke all on function public.assign_club_manager(text,uuid) from public;
grant execute on function public.set_member_role(uuid,text) to authenticated;
grant execute on function public.assign_club_manager(text,uuid) to authenticated;


-- CampusFlow fixes. Run once, AFTER 202612030001_initial_schema.sql. Take a backup first on a live database.

-- 1. Profiles: users could rewrite their own email (and created_at/updated_at) through the
--    "update own basic fields" policy. That let someone pre-claim another person's email so the
--    real owner's sign-up then failed on the unique constraint, and it broke assign_club_manager,
--    which looks accounts up by email. Only the two name fields stay editable from the browser.
revoke update on public.profiles from authenticated, anon;
grant update (first_name, last_name) on public.profiles to authenticated;

-- 2. Role checks: when the caller had no profile row, actor_role was NULL, and
--    "NULL not in (...)" is NULL (not true), so the permission check silently passed.
create or replace function public.set_member_role(target_user uuid, new_role text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare actor_role text; target_role text;
begin
  select role into actor_role from public.profiles where id = auth.uid();
  select role into target_role from public.profiles where id = target_user;
  if coalesce(actor_role, '') not in ('admin_a','admin_b') then raise exception 'Administrator permission required.'; end if;
  if target_role is null then raise exception 'Account not found.'; end if;
  if target_role = 'admin_a' then raise exception 'The owner account is protected.'; end if;
  if new_role not in ('student','manager','admin_b') then raise exception 'Unsupported role change.'; end if;
  if actor_role = 'admin_b' and (target_role = 'admin_b' or new_role = 'admin_b') then
    raise exception 'Only Administrator A can manage Administrator B accounts.';
  end if;
  update public.profiles set role = new_role, updated_at = now() where id = target_user;
  if new_role <> 'manager' then update public.club_memberships set active = false where user_id = target_user; end if;
end;
$$;

create or replace function public.assign_club_manager(manager_email text, target_club uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare actor_role text; target_user uuid; target_role text;
begin
  select role into actor_role from public.profiles where id = auth.uid();
  if coalesce(actor_role, '') not in ('admin_a','admin_b') then raise exception 'Administrator permission required.'; end if;
  select id, role into target_user, target_role from public.profiles where lower(email) = lower(manager_email);
  if target_user is null then raise exception 'No registered account found for that email.'; end if;
  if target_role in ('admin_a','admin_b') then raise exception 'Administrator accounts cannot be assigned as club managers.'; end if;
  if not exists(select 1 from public.clubs where id = target_club and active = true) then raise exception 'Club not found or inactive.'; end if;
  update public.profiles set role = 'manager', updated_at = now() where id = target_user;
  insert into public.club_memberships(user_id, club_id, active) values(target_user, target_club, true)
  on conflict(user_id, club_id) do update set active = true;
end;
$$;

revoke all on function public.set_member_role(uuid,text) from public, anon;
revoke all on function public.assign_club_manager(text,uuid) from public, anon;
grant execute on function public.set_member_role(uuid,text) to authenticated;
grant execute on function public.assign_club_manager(text,uuid) to authenticated;

-- 3. Keep updated_at honest on tables that have it.
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at before update on public.profiles for each row execute procedure public.touch_updated_at();
drop trigger if exists events_touch_updated_at on public.events;
create trigger events_touch_updated_at before update on public.events for each row execute procedure public.touch_updated_at();

-- 4. Managers may only act on events through an ACTIVE club membership AND the manager role.
--    (Deleting previously checked membership only, not the role.)
drop policy if exists "managers delete well ahead of event" on public.events;
create policy "managers delete well ahead of event" on public.events for delete to authenticated
using (
  public.is_admin() or
  (public.current_user_role() = 'manager' and public.is_club_manager(events.club_id) and now() < starts_at - interval '6 hours')
);

-- 5. A manager should not be able to review their own attendance submission.
drop policy if exists "assigned managers review attendance" on public.attendance_submissions;
create policy "assigned managers review attendance" on public.attendance_submissions for update to authenticated
using (
  user_id <> auth.uid() and (
    public.is_admin() or
    exists(select 1 from public.events e where e.id = attendance_submissions.event_id and public.is_club_manager(e.club_id))
  )
)
with check (
  status in ('approved','rejected') and reviewed_by = auth.uid() and reviewed_at is not null and user_id <> auth.uid() and
  (public.is_admin() or
   exists(select 1 from public.events e where e.id = attendance_submissions.event_id and public.is_club_manager(e.club_id)))
);
