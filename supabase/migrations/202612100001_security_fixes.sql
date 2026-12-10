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
