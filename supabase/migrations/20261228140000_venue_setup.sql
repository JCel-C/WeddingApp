-- Phase 2: what the venue console needs to save its forms.
--
-- Errors with code UE404 and UE409 carry a message that is safe to show.

alter table public.venue_branding
  add constraint venue_branding_font_check check (font in ('system', 'playfair', 'lora', 'montserrat')),
  add constraint venue_branding_welcome_text_check check (length(welcome_text) <= 500);

-- Raised on every save, so a form loaded earlier can't overwrite a newer one.
alter table public.rooms add column version integer not null default 1;
alter table public.menus add column version integer not null default 1;

alter table public.menu_items add column position integer not null default 0 check (position >= 0);

-- Logos and cover photos. Anyone with the address can see them, because guests
-- don't sign in. With no policies, only the server can add, change or list them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('venue-assets', 'venue-assets', true, 5242880, '{image/webp}');

create function private.audit(
  p_venue_id uuid, p_wedding_id uuid, p_actor_id uuid, p_action text, p_entity_type text, p_entity_id uuid
) returns void
language sql set search_path = '' as $$
  insert into public.audit_events (venue_id, wedding_id, actor_id, action, entity_type, entity_id)
  values (p_venue_id, p_wedding_id, p_actor_id, p_action, p_entity_type, p_entity_id)
$$;

create function public.save_branding(p_venue_id uuid, p_actor_id uuid, p_data jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  update public.venues set name = p_data->>'name' where id = p_venue_id;
  update public.venue_branding set
    primary_colour = p_data->>'primaryColour',
    accent_colour = p_data->>'accentColour',
    font = p_data->>'font',
    welcome_text = p_data->>'welcomeText'
  where venue_id = p_venue_id;
  perform private.audit(p_venue_id, null, p_actor_id, 'saved', 'branding', p_venue_id);
end
$$;

-- Returns the path of the image it replaces, so the file can be deleted.
create function public.set_branding_image(p_venue_id uuid, p_actor_id uuid, p_kind text, p_path text) returns text
language plpgsql set search_path = '' as $$
declare
  v_old public.venue_branding;
begin
  select * into strict v_old from public.venue_branding where venue_id = p_venue_id for update;
  if p_kind = 'logo' then
    update public.venue_branding set logo_path = p_path where venue_id = p_venue_id;
  elsif p_kind = 'cover' then
    update public.venue_branding set cover_photo_path = p_path where venue_id = p_venue_id;
  else
    raise exception 'Unknown image: %', p_kind;
  end if;
  perform private.audit(p_venue_id, null, p_actor_id, 'saved', p_kind, p_venue_id);
  return case p_kind when 'logo' then v_old.logo_path else v_old.cover_photo_path end;
end
$$;

create function public.save_room(p_venue_id uuid, p_actor_id uuid, p_id uuid, p_version integer, p_data jsonb)
returns uuid
language plpgsql set search_path = '' as $$
declare
  v_id uuid := p_id;
  v_version integer;
begin
  if v_id is null then
    insert into public.rooms (venue_id, name, width_mm, length_mm, max_seated_guests)
    values (p_venue_id, p_data->>'name', (p_data->>'widthMm')::integer, (p_data->>'lengthMm')::integer,
            (p_data->>'maxSeatedGuests')::integer)
    returning id into v_id;
  else
    select version into v_version from public.rooms where venue_id = p_venue_id and id = v_id for update;
    if not found then
      raise exception using errcode = 'UE404', message = 'That room was not found.';
    end if;
    if v_version is distinct from p_version then
      raise exception using errcode = 'UE409',
        message = 'Someone else has changed this room. Reload the page to see their version, then try again.';
    end if;
    update public.rooms set
      name = p_data->>'name', width_mm = (p_data->>'widthMm')::integer, length_mm = (p_data->>'lengthMm')::integer,
      max_seated_guests = (p_data->>'maxSeatedGuests')::integer, version = version + 1
    where id = v_id;
    delete from public.room_obstacles where venue_id = p_venue_id and room_id = v_id;
  end if;

  insert into public.room_obstacles (venue_id, room_id, label, x_mm, y_mm, width_mm, length_mm)
  select p_venue_id, v_id, o."label", o."xMm", o."yMm", o."widthMm", o."lengthMm"
  from jsonb_to_recordset(p_data->'obstacles')
    as o ("label" text, "xMm" integer, "yMm" integer, "widthMm" integer, "lengthMm" integer);

  perform private.audit(p_venue_id, null, p_actor_id, 'saved', 'room', v_id);
  return v_id;
end
$$;

create function public.save_table_type(p_venue_id uuid, p_actor_id uuid, p_id uuid, p_data jsonb) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_id uuid := p_id;
  v_placed bigint;
  v_seat integer;
begin
  if v_id is null then
    insert into public.table_types (venue_id, name, shape, width_mm, length_mm, seats, quantity_owned)
    values (p_venue_id, p_data->>'name', p_data->>'shape', (p_data->>'widthMm')::integer,
            (p_data->>'lengthMm')::integer, (p_data->>'seats')::integer, (p_data->>'quantityOwned')::integer)
    returning id into v_id;
  else
    perform 1 from public.table_types where venue_id = p_venue_id and id = v_id for update;
    if not found then
      raise exception using errcode = 'UE404', message = 'That table was not found.';
    end if;

    -- A wedding may already rely on these numbers.
    select coalesce(max(placed), 0) into v_placed from (
      select count(*) as placed from public.layout_tables
      where venue_id = p_venue_id and table_type_id = v_id group by wedding_id) as per_wedding;
    if (p_data->>'quantityOwned')::integer < v_placed then
      raise exception using errcode = 'UE409',
        message = format('A wedding’s room plan already uses %s of these tables, so you can’t own fewer.', v_placed);
    end if;
    select coalesce(max(s.seat_number), 0) into v_seat
    from public.seat_assignments s join public.layout_tables t on t.id = s.layout_table_id
    where t.venue_id = p_venue_id and t.table_type_id = v_id;
    if (p_data->>'seats')::integer < v_seat then
      raise exception using errcode = 'UE409',
        message = format('A guest already sits in seat %s at one of these tables, so it can’t have fewer seats.', v_seat);
    end if;

    update public.table_types set
      name = p_data->>'name', shape = p_data->>'shape', width_mm = (p_data->>'widthMm')::integer,
      length_mm = (p_data->>'lengthMm')::integer, seats = (p_data->>'seats')::integer,
      quantity_owned = (p_data->>'quantityOwned')::integer
    where id = v_id;
  end if;

  perform private.audit(p_venue_id, null, p_actor_id, 'saved', 'table_type', v_id);
  return v_id;
end
$$;

-- Removing a dish that couples offer needs a confirmation first (rule 7). It
-- then returns {"saved": false, "guests": n, "weddings": n} and changes nothing.
-- Guests who chose the dish lose that choice, which marks them as needing a new one.
create function public.save_menu(
  p_venue_id uuid, p_actor_id uuid, p_id uuid, p_version integer, p_confirmed_guests integer, p_data jsonb
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_id uuid := p_id;
  v_version integer;
  v_removed uuid[];
  v_guests integer;
  v_weddings integer;
  v_course record;
  v_item record;
  v_course_id uuid;
begin
  if v_id is null then
    insert into public.menus (venue_id, name) values (p_venue_id, p_data->>'name') returning id into v_id;
  else
    select version into v_version from public.menus where venue_id = p_venue_id and id = v_id for update;
    if not found then
      raise exception using errcode = 'UE404', message = 'That menu was not found.';
    end if;
    if v_version is distinct from p_version then
      raise exception using errcode = 'UE409',
        message = 'Someone else has changed this menu. Reload the page to see their version, then try again.';
    end if;

    -- Dishes that are gone, or now sit under another course.
    select coalesce(array_agg(i.id), '{}') into v_removed
    from public.menu_items i
    where i.venue_id = p_venue_id and i.menu_id = v_id and not exists (
      select 1 from jsonb_array_elements(p_data->'courses') c, jsonb_array_elements(c->'items') d
      where (d->>'id')::uuid = i.id and (c->>'id')::uuid = i.course_id);

    -- Stops guests choosing these dishes until this save is finished.
    perform 1 from public.menu_items where id = any (v_removed) for update;

    if exists (select 1 from public.wedding_menu_items o join public.weddings w on w.id = o.wedding_id
               where o.item_id = any (v_removed) and w.status = 'finalised') then
      raise exception using errcode = 'UE409',
        message = 'A wedding with final numbers uses a dish you removed. Reopen that wedding first, or keep the dish.';
    end if;

    select count(distinct guest_id) into v_guests
      from public.guest_meal_choices where item_id = any (v_removed);
    select count(distinct wedding_id) into v_weddings
      from public.wedding_menu_items where item_id = any (v_removed);
    if v_weddings > 0 and (p_confirmed_guests is null or p_confirmed_guests < v_guests) then
      return jsonb_build_object('saved', false, 'guests', v_guests, 'weddings', v_weddings);
    end if;

    delete from public.menu_items where id = any (v_removed);
    delete from public.menu_courses c
      where c.venue_id = p_venue_id and c.menu_id = v_id and not exists (
        select 1 from jsonb_array_elements(p_data->'courses') d where (d->>'id')::uuid = c.id);
    update public.menus set name = p_data->>'name', version = version + 1 where id = v_id;
  end if;

  for v_course in
    select value as data, (ordinality - 1)::integer as position
    from jsonb_array_elements(p_data->'courses') with ordinality
  loop
    -- An unknown ID matches nothing here, so it becomes a new course.
    update public.menu_courses set name = v_course.data->>'name', position = v_course.position
      where venue_id = p_venue_id and menu_id = v_id and id = (v_course.data->>'id')::uuid
      returning id into v_course_id;
    if not found then
      insert into public.menu_courses (venue_id, menu_id, name, position)
      values (p_venue_id, v_id, v_course.data->>'name', v_course.position) returning id into v_course_id;
    end if;

    for v_item in
      select value as data, (ordinality - 1)::integer as position,
             array(select jsonb_array_elements_text(value->'dietaryTags')) as tags
      from jsonb_array_elements(v_course.data->'items') with ordinality
    loop
      update public.menu_items set
          name = v_item.data->>'name', description = v_item.data->>'description',
          dietary_tags = v_item.tags, position = v_item.position
        where venue_id = p_venue_id and course_id = v_course_id and id = (v_item.data->>'id')::uuid;
      if not found then
        insert into public.menu_items (venue_id, menu_id, course_id, name, description, dietary_tags, position)
        values (p_venue_id, v_id, v_course_id, v_item.data->>'name', v_item.data->>'description',
                v_item.tags, v_item.position);
      end if;
    end loop;
  end loop;

  perform private.audit(p_venue_id, null, p_actor_id, 'saved', 'menu', v_id);
  return jsonb_build_object('saved', true, 'id', v_id);
end
$$;

-- Changing the menu clears what the couple and guests picked from the old one,
-- so it asks for confirmation in the same way as save_menu.
create function public.save_wedding(
  p_venue_id uuid, p_actor_id uuid, p_id uuid, p_confirmed_guests integer, p_data jsonb
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_id uuid := p_id;
  v_old public.weddings;
  v_room uuid := (p_data->>'roomId')::uuid;
  v_menu uuid := (p_data->>'menuId')::uuid;
  v_zone text;
  v_deadline timestamptz;
  v_guests integer;
begin
  if v_room is not null and not exists (select 1 from public.rooms where venue_id = p_venue_id and id = v_room) then
    raise exception using errcode = 'UE404', message = 'That room was not found.';
  end if;
  if v_menu is not null and not exists (select 1 from public.menus where venue_id = p_venue_id and id = v_menu) then
    raise exception using errcode = 'UE404', message = 'That menu was not found.';
  end if;

  -- The end of the last day to reply, by the venue's clock.
  select time_zone into v_zone from public.venues where id = p_venue_id;
  v_deadline := ((p_data->>'rsvpDeadline')::date + time '23:59:59') at time zone v_zone;

  if v_id is null then
    if (p_data->>'weddingDate')::date < (now() at time zone v_zone)::date then
      raise exception using errcode = 'UE409', message = 'The wedding date is in the past.';
    end if;
    insert into public.weddings (venue_id, couple_names, wedding_date, room_id, menu_id, rsvp_deadline)
    values (p_venue_id, p_data->>'coupleNames', (p_data->>'weddingDate')::date, v_room, v_menu, v_deadline)
    returning id into v_id;
  else
    select * into v_old from public.weddings where venue_id = p_venue_id and id = v_id for update;
    if not found then
      raise exception using errcode = 'UE404', message = 'That wedding was not found.';
    end if;
    if v_old.status = 'finalised' then
      raise exception using errcode = 'UE409', message = 'This wedding has final numbers. Reopen it before changing it.';
    end if;
    if v_old.room_id is distinct from v_room
      and exists (select 1 from public.layout_tables where wedding_id = v_id) then
      raise exception using errcode = 'UE409',
        message = 'Tables are already placed in the current room. The couple must remove them before the room can change.';
    end if;
    if v_old.menu_id is distinct from v_menu
      and exists (select 1 from public.wedding_menu_items where wedding_id = v_id) then
      select count(distinct guest_id) into v_guests from public.guest_meal_choices where wedding_id = v_id;
      if p_confirmed_guests is null or p_confirmed_guests < v_guests then
        return jsonb_build_object('saved', false, 'guests', v_guests, 'weddings', 1);
      end if;
      delete from public.wedding_menu_items where wedding_id = v_id;
    end if;
    update public.weddings set
      couple_names = p_data->>'coupleNames', wedding_date = (p_data->>'weddingDate')::date,
      room_id = v_room, menu_id = v_menu, rsvp_deadline = v_deadline
    where id = v_id;
  end if;

  perform private.audit(p_venue_id, v_id, p_actor_id, 'saved', 'wedding', v_id);
  return jsonb_build_object('saved', true, 'id', v_id);
end
$$;

create function public.delete_setup(p_venue_id uuid, p_actor_id uuid, p_kind text, p_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if p_kind not in ('room', 'table_type', 'menu') then
    raise exception 'Unknown kind: %', p_kind;
  end if;
  begin
    if p_kind = 'room' then
      delete from public.rooms where venue_id = p_venue_id and id = p_id;
    elsif p_kind = 'table_type' then
      delete from public.table_types where venue_id = p_venue_id and id = p_id;
    else
      delete from public.menus where venue_id = p_venue_id and id = p_id;
    end if;
    if not found then
      raise exception using errcode = 'UE404', message = 'That was not found. It may already be deleted.';
    end if;
  exception when foreign_key_violation then
    raise exception using errcode = 'UE409', message = 'A wedding is using this, so it can’t be deleted.';
  end;
  perform private.audit(p_venue_id, null, p_actor_id, 'deleted', p_kind, p_id);
end
$$;

create function public.revoke_invitation(p_venue_id uuid, p_actor_id uuid, p_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_wedding uuid;
begin
  update public.invitations set revoked_at = now()
  where venue_id = p_venue_id and id = p_id and accepted_at is null and revoked_at is null
  returning wedding_id into v_wedding;
  if not found then
    raise exception using errcode = 'UE409', message = 'This invitation was already accepted or cancelled.';
  end if;
  perform private.audit(p_venue_id, v_wedding, p_actor_id, 'cancelled', 'invitation', p_id);
end
$$;

create function public.remove_venue_member(p_venue_id uuid, p_actor_id uuid, p_user_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  -- One at a time per venue, so two admins can't remove each other at once.
  perform 1 from public.venues where id = p_venue_id for update;
  delete from public.venue_members where venue_id = p_venue_id and user_id = p_user_id;
  if not found then
    raise exception using errcode = 'UE404', message = 'That person is not on the team.';
  end if;
  if not exists (select 1 from public.venue_members where venue_id = p_venue_id and role = 'admin') then
    raise exception using errcode = 'UE409', message = 'A venue needs at least one admin.';
  end if;
  perform private.audit(p_venue_id, null, p_actor_id, 'removed', 'venue_member', p_user_id);
end
$$;

grant usage on schema private to service_role;
revoke all on function private.audit from public;
grant execute on function private.audit to service_role;

do $$
declare
  f regprocedure;
begin
  for f in select oid::regprocedure from pg_proc where pronamespace = 'public'::regnamespace loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end
$$;
