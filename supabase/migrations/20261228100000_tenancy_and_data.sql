-- Phase 1: every table, who may read it, and the invitation functions.
--
-- Clients (anon, authenticated) may only read, and only through the policies
-- below. All writes go through the server, which uses service_role.

drop table public.app_status;

-- ---------------------------------------------------------------- venues

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name <> ''),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  time_zone text not null default 'Africa/Johannesburg',
  created_at timestamptz not null default now()
);

create table public.venue_branding (
  venue_id uuid primary key references public.venues on delete cascade,
  logo_path text,
  cover_photo_path text,
  primary_colour text not null default '#1f1d1a' check (primary_colour ~ '^#[0-9a-f]{6}$'),
  accent_colour text not null default '#5c5750' check (accent_colour ~ '^#[0-9a-f]{6}$'),
  font text not null default 'system',
  welcome_text text not null default ''
);

create table public.venue_members (
  venue_id uuid not null references public.venues on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('admin', 'staff')),
  created_at timestamptz not null default now(),
  primary key (venue_id, user_id)
);
create index on public.venue_members (user_id);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues on delete cascade,
  name text not null check (name <> ''),
  width_mm integer not null check (width_mm > 0),
  length_mm integer not null check (length_mm > 0),
  max_seated_guests integer not null check (max_seated_guests > 0),
  unique (venue_id, id)
);

create table public.room_obstacles (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null,
  room_id uuid not null,
  label text not null check (label <> ''),
  x_mm integer not null check (x_mm >= 0),
  y_mm integer not null check (y_mm >= 0),
  width_mm integer not null check (width_mm > 0),
  length_mm integer not null check (length_mm > 0),
  foreign key (venue_id, room_id) references public.rooms (venue_id, id) on delete cascade
);
create index on public.room_obstacles (venue_id, room_id);

create table public.table_types (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues on delete cascade,
  name text not null check (name <> ''),
  shape text not null check (shape in ('round', 'rectangular')),
  width_mm integer not null check (width_mm > 0),
  length_mm integer not null check (length_mm > 0),
  seats integer not null check (seats > 0),
  quantity_owned integer not null check (quantity_owned >= 0),
  unique (venue_id, id),
  check (shape <> 'round' or width_mm = length_mm)
);

create table public.menus (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues on delete cascade,
  name text not null check (name <> ''),
  unique (venue_id, id)
);

create table public.menu_courses (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null,
  menu_id uuid not null,
  name text not null check (name <> ''),
  position integer not null check (position >= 0),
  foreign key (venue_id, menu_id) references public.menus (venue_id, id) on delete cascade,
  unique (venue_id, menu_id, id)
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null,
  menu_id uuid not null,
  course_id uuid not null,
  name text not null check (name <> ''),
  description text not null default '',
  dietary_tags text[] not null default '{}',
  foreign key (venue_id, menu_id, course_id)
    references public.menu_courses (venue_id, menu_id, id) on delete cascade,
  unique (venue_id, course_id, id)
);
create index on public.menu_items (venue_id, menu_id, course_id);

-- -------------------------------------------------------------- weddings

create table public.weddings (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues on delete cascade,
  couple_names text not null check (couple_names <> ''),
  wedding_date date not null,
  room_id uuid,
  menu_id uuid,
  rsvp_deadline timestamptz,
  status text not null default 'planning' check (status in ('planning', 'finalised')),
  created_at timestamptz not null default now(),
  foreign key (venue_id, room_id) references public.rooms (venue_id, id),
  foreign key (venue_id, menu_id) references public.menus (venue_id, id),
  unique (venue_id, id)
);

create table public.wedding_members (
  venue_id uuid not null,
  wedding_id uuid not null,
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (wedding_id, user_id),
  foreign key (venue_id, wedding_id) references public.weddings (venue_id, id) on delete cascade
);
create index on public.wedding_members (user_id);
create index on public.wedding_members (venue_id, wedding_id);

-- One table for both kinds: a couple's invitation has a wedding, a venue
-- member's has a role.
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues on delete cascade,
  wedding_id uuid,
  kind text not null check (kind in ('venue', 'couple')),
  role text check (role in ('admin', 'staff')),
  email text not null check (email = lower(email) and email like '%_@_%'),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users on delete set null,
  revoked_at timestamptz,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  foreign key (venue_id, wedding_id) references public.weddings (venue_id, id) on delete cascade,
  check ((kind = 'venue' and role is not null and wedding_id is null)
      or (kind = 'couple' and role is null and wedding_id is not null))
);
create index on public.invitations (venue_id, wedding_id);

create table public.wedding_menu_items (
  venue_id uuid not null,
  wedding_id uuid not null,
  course_id uuid not null,
  item_id uuid not null,
  primary key (wedding_id, item_id),
  foreign key (venue_id, wedding_id) references public.weddings (venue_id, id) on delete cascade,
  foreign key (venue_id, course_id, item_id)
    references public.menu_items (venue_id, course_id, id) on delete cascade,
  unique (venue_id, wedding_id, course_id, item_id)
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null,
  wedding_id uuid not null,
  display_name text not null check (display_name <> ''),
  link_version integer not null default 1 check (link_version > 0),
  last_replied_at timestamptz,
  foreign key (venue_id, wedding_id) references public.weddings (venue_id, id) on delete cascade,
  unique (venue_id, wedding_id, id)
);

create table public.guests (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null,
  wedding_id uuid not null,
  household_id uuid not null,
  name text not null check (name <> ''),
  age_group text not null default 'adult' check (age_group in ('adult', 'child')),
  rsvp text not null default 'pending' check (rsvp in ('pending', 'attending', 'declined')),
  dietary_tags text[] not null default '{}',
  allergy_text text not null default '',
  foreign key (venue_id, wedding_id, household_id)
    references public.households (venue_id, wedding_id, id) on delete cascade,
  unique (venue_id, wedding_id, id)
);
create index on public.guests (venue_id, wedding_id, household_id);

-- The second key means a guest can only have an item the couple offers.
-- Withdrawing an item removes the choices, so those guests must choose again.
create table public.guest_meal_choices (
  venue_id uuid not null,
  wedding_id uuid not null,
  guest_id uuid not null,
  course_id uuid not null,
  item_id uuid not null,
  primary key (guest_id, course_id),
  foreign key (venue_id, wedding_id, guest_id)
    references public.guests (venue_id, wedding_id, id) on delete cascade,
  foreign key (venue_id, wedding_id, course_id, item_id)
    references public.wedding_menu_items (venue_id, wedding_id, course_id, item_id) on delete cascade
);
create index on public.guest_meal_choices (venue_id, wedding_id, course_id, item_id);

create table public.layout_tables (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null,
  wedding_id uuid not null,
  table_type_id uuid not null,
  label text not null check (label <> ''),
  x_mm integer not null,
  y_mm integer not null,
  rotation_degrees integer not null default 0 check (rotation_degrees between 0 and 359),
  foreign key (venue_id, wedding_id) references public.weddings (venue_id, id) on delete cascade,
  foreign key (venue_id, table_type_id) references public.table_types (venue_id, id),
  unique (venue_id, wedding_id, id),
  unique (wedding_id, label)
);

create table public.seat_assignments (
  venue_id uuid not null,
  wedding_id uuid not null,
  guest_id uuid primary key,
  layout_table_id uuid not null,
  seat_number integer not null check (seat_number > 0),
  foreign key (venue_id, wedding_id, guest_id)
    references public.guests (venue_id, wedding_id, id) on delete cascade,
  foreign key (venue_id, wedding_id, layout_table_id)
    references public.layout_tables (venue_id, wedding_id, id) on delete cascade,
  unique (layout_table_id, seat_number)
);
create index on public.seat_assignments (venue_id, wedding_id);

create table public.final_versions (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null,
  wedding_id uuid not null,
  version_number integer not null check (version_number > 0),
  snapshot jsonb not null,
  submitted_by uuid,
  submitted_at timestamptz not null default now(),
  foreign key (venue_id, wedding_id) references public.weddings (venue_id, id) on delete cascade,
  unique (wedding_id, version_number)
);
create index on public.final_versions (venue_id, wedding_id);

-- Never put names, allergy text or other dietary details in here.
create table public.audit_events (
  id bigint generated always as identity primary key,
  venue_id uuid not null references public.venues on delete cascade,
  wedding_id uuid,
  actor_id uuid,
  action text not null check (action <> ''),
  entity_type text not null check (entity_type <> ''),
  entity_id uuid,
  created_at timestamptz not null default now(),
  foreign key (venue_id, wedding_id) references public.weddings (venue_id, id) on delete cascade
);
create index on public.audit_events (venue_id, wedding_id);

-- ------------------------------------------------------------- read access

create schema private;
grant usage on schema private to authenticated;

-- security definer, so a policy can look up memberships without itself being
-- blocked by the policies on the membership tables.
create function private.my_venues() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select venue_id from public.venue_members where user_id = (select auth.uid())
$$;

create function private.my_weddings() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select wedding_id from public.wedding_members where user_id = (select auth.uid())
$$;

create function private.my_wedding_venues() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select venue_id from public.wedding_members where user_id = (select auth.uid())
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;

do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;

  -- Venue members, and couples marrying there.
  foreach t in array array['venue_branding', 'rooms', 'room_obstacles', 'table_types',
                           'menus', 'menu_courses', 'menu_items'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "Venue members and its couples can read" on public.%I
      for select to authenticated
      using (venue_id in (select private.my_venues())
          or venue_id in (select private.my_wedding_venues()))', t);
  end loop;

  -- Venue members, and that wedding's couple.
  foreach t in array array['wedding_members', 'wedding_menu_items', 'households', 'guests',
                           'guest_meal_choices', 'layout_tables', 'seat_assignments',
                           'final_versions'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "Venue members and the couple can read" on public.%I
      for select to authenticated
      using (venue_id in (select private.my_venues())
          or wedding_id in (select private.my_weddings()))', t);
  end loop;

  -- Venue members only.
  foreach t in array array['venue_members', 'invitations', 'audit_events'] loop
    execute format('create policy "Venue members can read" on public.%I
      for select to authenticated
      using (venue_id in (select private.my_venues()))', t);
  end loop;
end
$$;

grant select on public.venues, public.weddings, public.venue_members, public.audit_events to authenticated;

create policy "Venue members and its couples can read" on public.venues
  for select to authenticated
  using (id in (select private.my_venues()) or id in (select private.my_wedding_venues()));

create policy "Venue members and the couple can read" on public.weddings
  for select to authenticated
  using (venue_id in (select private.my_venues()) or id in (select private.my_weddings()));

-- Everything except token_hash.
grant select (id, venue_id, wedding_id, kind, role, email, expires_at, accepted_at,
              accepted_by, revoked_at, created_by, created_at)
  on public.invitations to authenticated;

-- Submitted versions never change. They can still be deleted with their wedding.
create function private.refuse_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Final versions cannot be changed';
end
$$;

create trigger final_versions_never_change
  before update on public.final_versions
  for each row execute function private.refuse_update();

-- ------------------------------------------------------- server functions
-- Each does several writes as one step. Only the server may call them.

-- Inviting the same person to the same place again cancels the earlier link.
create function public.create_invitation(
  p_venue_id uuid, p_wedding_id uuid, p_role text, p_email text,
  p_token_hash text, p_expires_at timestamptz, p_actor_id uuid
) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_id uuid;
begin
  -- One at a time per venue, so two requests can't both leave a live link.
  perform 1 from public.venues where id = p_venue_id for update;

  update public.invitations set revoked_at = now()
  where venue_id = p_venue_id and wedding_id is not distinct from p_wedding_id
    and email = lower(p_email) and accepted_at is null and revoked_at is null;

  insert into public.invitations
    (venue_id, wedding_id, kind, role, email, token_hash, expires_at, created_by)
  values
    (p_venue_id, p_wedding_id, case when p_wedding_id is null then 'venue' else 'couple' end,
     p_role, lower(p_email), p_token_hash, p_expires_at, p_actor_id)
  returning id into v_id;

  insert into public.audit_events (venue_id, wedding_id, actor_id, action, entity_type, entity_id)
  values (p_venue_id, p_wedding_id, p_actor_id, 'created', 'invitation', v_id);

  return v_id;
end
$$;

-- Returns false, and changes nothing, if the invitation can't be used.
-- security definer because it reads the account's email from auth.users.
create function public.accept_invitation(p_token_hash text, p_user_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_invitation public.invitations;
begin
  -- The lock makes a second, simultaneous attempt wait and then find it used.
  select * into v_invitation from public.invitations where token_hash = p_token_hash for update;

  if not found
    or v_invitation.accepted_at is not null
    or v_invitation.revoked_at is not null
    or v_invitation.expires_at <= now()
    or not exists (select 1 from auth.users
                   where id = p_user_id and lower(email) = v_invitation.email)
  then
    return false;
  end if;

  update public.invitations set accepted_at = now(), accepted_by = p_user_id
  where id = v_invitation.id;

  -- Someone who is already a member keeps the role they have.
  if v_invitation.kind = 'venue' then
    insert into public.venue_members (venue_id, user_id, role)
    values (v_invitation.venue_id, p_user_id, v_invitation.role)
    on conflict do nothing;
  else
    insert into public.wedding_members (venue_id, wedding_id, user_id)
    values (v_invitation.venue_id, v_invitation.wedding_id, p_user_id)
    on conflict do nothing;
  end if;

  insert into public.audit_events (venue_id, wedding_id, actor_id, action, entity_type, entity_id)
  values (v_invitation.venue_id, v_invitation.wedding_id, p_user_id, 'accepted', 'invitation', v_invitation.id);

  return true;
end
$$;

create function public.create_venue(p_name text, p_slug text, p_time_zone text) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone) then
    raise exception 'Unknown time zone: %', p_time_zone;
  end if;
  insert into public.venues (name, slug, time_zone) values (p_name, p_slug, p_time_zone) returning id into v_id;
  insert into public.venue_branding (venue_id) values (v_id);
  return v_id;
end
$$;

revoke all on function
  public.create_invitation, public.accept_invitation, public.create_venue
  from public, anon, authenticated;
grant execute on function
  public.create_invitation, public.accept_invitation, public.create_venue
  to service_role;
