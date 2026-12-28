-- Phase 3: what the couple's app needs to save its screens.

-- Raised on every change to a household, by the couple or its guests, so that
-- a form loaded earlier can't overwrite a newer reply.
alter table public.households add column version integer not null default 1;
alter table public.guests add column position integer not null default 0 check (position >= 0);

-- Rule 5, wherever the change comes from: someone who isn't attending has no
-- seat and no meal choices.
create function private.clear_after_rsvp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.seat_assignments where guest_id = new.id;
  delete from public.guest_meal_choices where guest_id = new.id;
  return null;
end
$$;
revoke all on function private.clear_after_rsvp from public;

create trigger guests_clear_after_rsvp
  after update of rsvp on public.guests
  for each row when (old.rsvp = 'attending' and new.rsvp <> 'attending')
  execute function private.clear_after_rsvp();

-- Every change by a couple starts here. The lock makes changes to one wedding
-- take turns, and rule 10 stops them once the numbers are final.
create function private.open_wedding(p_wedding_id uuid) returns public.weddings
language plpgsql set search_path = '' as $$
declare
  v_wedding public.weddings;
begin
  select * into v_wedding from public.weddings where id = p_wedding_id for update;
  if not found then
    raise exception using errcode = 'UE404', message = 'That wedding was not found.';
  end if;
  if v_wedding.status = 'finalised' then
    raise exception using errcode = 'UE409',
      message = 'Your final numbers are in, so nothing can change. Ask the venue if you need to reopen them.';
  end if;
  return v_wedding;
end
$$;
revoke all on function private.open_wedding from public;
grant execute on function private.open_wedding to service_role;

-- Returns {"saved": false, "guests": n} and changes nothing, if guests chose
-- the dish and the person hasn't been told how many (rule 7).
create function public.set_dish_offered(
  p_wedding_id uuid, p_actor_id uuid, p_item_id uuid, p_offered boolean, p_confirmed_guests integer
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_wedding public.weddings := private.open_wedding(p_wedding_id);
  v_course uuid;
  v_guests integer;
begin
  if p_offered then
    select course_id into v_course from public.menu_items
      where venue_id = v_wedding.venue_id and menu_id = v_wedding.menu_id and id = p_item_id;
    if not found then
      raise exception using errcode = 'UE404', message = 'That dish is no longer on your menu.';
    end if;
    insert into public.wedding_menu_items (venue_id, wedding_id, course_id, item_id)
      values (v_wedding.venue_id, p_wedding_id, v_course, p_item_id) on conflict do nothing;
  else
    select count(*) into v_guests from public.guest_meal_choices
      where wedding_id = p_wedding_id and item_id = p_item_id;
    if v_guests > coalesce(p_confirmed_guests, 0) then
      return jsonb_build_object('saved', false, 'guests', v_guests);
    end if;
    -- Also removes the guests' choices of this dish.
    delete from public.wedding_menu_items where wedding_id = p_wedding_id and item_id = p_item_id;
  end if;

  perform private.audit(v_wedding.venue_id, p_wedding_id, p_actor_id,
                        case when p_offered then 'offered' else 'withdrew' end, 'menu_item', p_item_id);
  return jsonb_build_object('saved', true);
end
$$;

create function private.check_guest_total(p_wedding_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.guests where wedding_id = p_wedding_id) > 1000 then
    raise exception using errcode = 'UE409', message = 'A wedding can have up to 1,000 guests.';
  end if;
end
$$;
revoke all on function private.check_guest_total from public;
grant execute on function private.check_guest_total to service_role;

create function public.save_household(
  p_wedding_id uuid, p_actor_id uuid, p_id uuid, p_version integer, p_data jsonb
) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_wedding public.weddings := private.open_wedding(p_wedding_id);
  v_id uuid := p_id;
  v_version integer;
begin
  if v_id is null then
    insert into public.households (venue_id, wedding_id, display_name)
      values (v_wedding.venue_id, p_wedding_id, p_data->>'name') returning id into v_id;
  else
    select version into v_version from public.households where wedding_id = p_wedding_id and id = v_id for update;
    if not found then
      raise exception using errcode = 'UE404', message = 'That household is no longer on your list.';
    end if;
    if v_version is distinct from p_version then
      raise exception using errcode = 'UE409',
        message = 'This household has changed since you opened it. Go back and open it again to see the latest.';
    end if;
    update public.households set display_name = p_data->>'name', version = version + 1 where id = v_id;
    delete from public.guests g where g.household_id = v_id and not exists (
      select 1 from jsonb_array_elements(p_data->'guests') d where (d->>'id')::uuid = g.id);
    update public.guests g set
        name = d.value->>'name', age_group = d.value->>'ageGroup', rsvp = d.value->>'rsvp',
        position = (d.ordinality - 1)::integer
      from jsonb_array_elements(p_data->'guests') with ordinality d
      where g.household_id = v_id and g.id = (d.value->>'id')::uuid;
  end if;

  -- New guests, and any whose ID isn't in this household.
  insert into public.guests (venue_id, wedding_id, household_id, name, age_group, rsvp, position)
  select v_wedding.venue_id, p_wedding_id, v_id, d.value->>'name', d.value->>'ageGroup', d.value->>'rsvp',
         (d.ordinality - 1)::integer
  from jsonb_array_elements(p_data->'guests') with ordinality d
  where not exists (select 1 from public.guests g where g.household_id = v_id and g.id = (d.value->>'id')::uuid);

  perform private.check_guest_total(p_wedding_id);
  perform private.audit(v_wedding.venue_id, p_wedding_id, p_actor_id, 'saved', 'household', v_id);
  return v_id;
end
$$;

create function public.delete_household(p_wedding_id uuid, p_actor_id uuid, p_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_wedding public.weddings := private.open_wedding(p_wedding_id);
begin
  delete from public.households where wedding_id = p_wedding_id and id = p_id;
  if not found then
    raise exception using errcode = 'UE404', message = 'That household is no longer on your list.';
  end if;
  perform private.audit(v_wedding.venue_id, p_wedding_id, p_actor_id, 'deleted', 'household', p_id);
end
$$;

-- All or nothing, so a failed import never leaves half a list.
create function public.import_households(p_wedding_id uuid, p_actor_id uuid, p_data jsonb) returns integer
language plpgsql set search_path = '' as $$
declare
  v_wedding public.weddings := private.open_wedding(p_wedding_id);
  v_household jsonb;
  v_id uuid;
  v_added integer;
  v_total integer := 0;
begin
  for v_household in select value from jsonb_array_elements(p_data) loop
    insert into public.households (venue_id, wedding_id, display_name)
      values (v_wedding.venue_id, p_wedding_id, v_household->>'name') returning id into v_id;
    insert into public.guests (venue_id, wedding_id, household_id, name, age_group, position)
      select v_wedding.venue_id, p_wedding_id, v_id, d.value->>'name', d.value->>'ageGroup', (d.ordinality - 1)::integer
      from jsonb_array_elements(v_household->'guests') with ordinality d;
    get diagnostics v_added = row_count;
    v_total := v_total + v_added;
  end loop;

  perform private.check_guest_total(p_wedding_id);
  perform private.audit(v_wedding.venue_id, p_wedding_id, p_actor_id, 'imported', 'household', null);
  return v_total;
end
$$;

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
