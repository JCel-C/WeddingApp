-- Phase 4: guest links, replies, and the couple's edits to those replies.

-- Writes one guest's answers. Someone who isn't coming keeps no dietary
-- details, because the kitchen doesn't need them.
create function private.save_answers(p_wedding public.weddings, p_guest_id uuid, p_data jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  v_coming boolean := p_data->>'rsvp' = 'attending';
  v_meals jsonb := p_data->'meals';
  v_saved integer;
begin
  update public.guests set
      rsvp = p_data->>'rsvp',
      dietary_tags = case when v_coming then array(select jsonb_array_elements_text(p_data->'dietaryTags')) else '{}' end,
      allergy_text = case when v_coming then p_data->>'allergyText' else '' end
    where id = p_guest_id and wedding_id = p_wedding.id;

  delete from public.guest_meal_choices where guest_id = p_guest_id;
  if not v_coming then
    return;
  end if;
  -- Rule 6: only dishes that the couple offers.
  insert into public.guest_meal_choices (venue_id, wedding_id, guest_id, course_id, item_id)
    select o.venue_id, o.wedding_id, p_guest_id, o.course_id, o.item_id
    from jsonb_each_text(v_meals) m
    join public.wedding_menu_items o
      on o.wedding_id = p_wedding.id and o.course_id = m.key::uuid and o.item_id = m.value::uuid;
  get diagnostics v_saved = row_count;
  if v_saved <> (select count(*) from jsonb_object_keys(v_meals)) then
    raise exception using errcode = 'UE409',
      message = 'A dish you chose is no longer offered. Reload to see the latest dishes, then choose again.';
  end if;
end
$$;
revoke all on function private.save_answers from public;
grant execute on function private.save_answers to service_role;

-- As before, but it now saves each guest's answers too.
create or replace function public.save_household(
  p_wedding_id uuid, p_actor_id uuid, p_id uuid, p_version integer, p_data jsonb
) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_wedding public.weddings := private.open_wedding(p_wedding_id);
  v_id uuid := p_id;
  v_version integer;
  v_guest record;
  v_guest_id uuid;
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
  end if;

  for v_guest in
    select value as data, (ordinality - 1)::integer as position
    from jsonb_array_elements(p_data->'guests') with ordinality
  loop
    -- An ID that isn't in this household matches nothing, so it becomes a new guest.
    update public.guests set
        name = v_guest.data->>'name', age_group = v_guest.data->>'ageGroup', position = v_guest.position
      where household_id = v_id and id = (v_guest.data->>'id')::uuid
      returning id into v_guest_id;
    if not found then
      insert into public.guests (venue_id, wedding_id, household_id, name, age_group, position)
        values (v_wedding.venue_id, p_wedding_id, v_id, v_guest.data->>'name', v_guest.data->>'ageGroup', v_guest.position)
        returning id into v_guest_id;
    end if;
    perform private.save_answers(v_wedding, v_guest_id, v_guest.data);
  end loop;

  perform private.check_guest_total(p_wedding_id);
  perform private.audit(v_wedding.venue_id, p_wedding_id, p_actor_id, 'saved', 'household', v_id);
  return v_id;
end
$$;

-- A guest's reply. The server has already checked the link's signature and age.
-- Returns the household's new version.
create function public.save_reply(
  p_household_id uuid, p_link_version integer, p_version integer, p_guests jsonb
) returns integer
language plpgsql set search_path = '' as $$
declare
  v_wedding public.weddings;
  v_version integer;
  v_guest jsonb;
begin
  -- The wedding is locked first, in the same order as the couple's changes.
  select w.* into v_wedding from public.weddings w
    where w.id = (select wedding_id from public.households where id = p_household_id) for update;
  select version into v_version from public.households
    where id = p_household_id and link_version = p_link_version for update;
  if not found then
    raise exception using errcode = 'UE404', message = 'This link doesn’t work any more. Ask the couple for a new one.';
  end if;
  if v_wedding.status = 'finalised' or v_wedding.rsvp_deadline < now() then
    raise exception using errcode = 'UE409',
      message = 'Replies are closed. Contact the couple if something needs to change.';
  end if;
  if v_version is distinct from p_version then
    raise exception using errcode = 'UE409',
      message = 'This reply has changed since you opened it. Reload to see the latest, then try again.';
  end if;

  for v_guest in select value from jsonb_array_elements(p_guests) loop
    if not exists (select 1 from public.guests where household_id = p_household_id and id = (v_guest->>'id')::uuid) then
      raise exception using errcode = 'UE409',
        message = 'This reply has changed since you opened it. Reload to see the latest, then try again.';
    end if;
    perform private.save_answers(v_wedding, (v_guest->>'id')::uuid, v_guest);
  end loop;

  update public.households set version = version + 1, last_replied_at = now()
    where id = p_household_id returning version into v_version;
  perform private.audit(v_wedding.venue_id, v_wedding.id, null, 'replied', 'household', p_household_id);
  return v_version;
end
$$;

-- Allowed even when finalised: it stops a link, and changes no reply.
create function public.cancel_guest_link(p_wedding_id uuid, p_actor_id uuid, p_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_venue uuid;
begin
  update public.households set link_version = link_version + 1
    where wedding_id = p_wedding_id and id = p_id returning venue_id into v_venue;
  if not found then
    raise exception using errcode = 'UE404', message = 'That household is no longer on your list.';
  end if;
  perform private.audit(v_venue, p_wedding_id, p_actor_id, 'cancelled', 'guest_link', p_id);
end
$$;

-- Counts recent requests. Keys are scrambled by the server, so no addresses are
-- stored. Unlogged, because losing the counts does no harm.
create unlogged table private.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 1
);
alter table private.rate_limits enable row level security;
grant select, insert, update, delete on private.rate_limits to service_role;

create function public.allow_request(p_key text, p_limit integer, p_seconds integer) returns boolean
language plpgsql set search_path = '' as $$
declare
  v_oldest timestamptz := now() - make_interval(secs => p_seconds);
  v_hits integer;
begin
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '1 day';
  end if;
  insert into private.rate_limits as r (key) values (p_key)
    on conflict (key) do update set
      hits = case when r.window_start < v_oldest then 1 else r.hits + 1 end,
      window_start = case when r.window_start < v_oldest then now() else r.window_start end
    returning hits into v_hits;
  return v_hits <= p_limit;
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
