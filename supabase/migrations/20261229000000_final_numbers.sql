-- Phase 6: final numbers. One picture of a wedding is used to check it, to show
-- it live, and as the version that is kept, so the three can never disagree.

create function public.wedding_snapshot(p_wedding_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'format', 1,
    'coupleNames', w.couple_names,
    'weddingDate', w.wedding_date,
    'roomName', (select r.name from public.rooms r where r.venue_id = w.venue_id and r.id = w.room_id),
    'rules', public.layout_rules(w.id),
    -- Only the dishes the couple offers.
    'courses', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'dishes', coalesce((
          select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name) order by i.position, i.id)
          from public.wedding_menu_items o
          join public.menu_items i on i.venue_id = o.venue_id and i.course_id = o.course_id and i.id = o.item_id
          where o.wedding_id = w.id and o.course_id = c.id), '[]')) order by c.position, c.id)
      from public.menu_courses c where c.venue_id = w.venue_id and c.menu_id = w.menu_id), '[]'),
    'tables', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'tableTypeId', t.table_type_id, 'label', t.label,
                                          'xMm', t.x_mm, 'yMm', t.y_mm, 'rotationDegrees', t.rotation_degrees) order by t.id)
      from public.layout_tables t where t.wedding_id = w.id), '[]'),
    'guests', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', g.id, 'name', g.name, 'household', h.display_name, 'ageGroup', g.age_group, 'rsvp', g.rsvp,
          'dietaryTags', to_jsonb(g.dietary_tags), 'allergyText', g.allergy_text,
          'meals', coalesce((select jsonb_object_agg(m.course_id, m.item_id)
                             from public.guest_meal_choices m where m.guest_id = g.id), '{}'),
          'seat', (select jsonb_build_object('tableId', s.layout_table_id, 'seatNumber', s.seat_number)
                   from public.seat_assignments s where s.guest_id = g.id))
        order by h.display_name, h.id, g.position, g.id)
      from public.guests g
      join public.households h on h.wedding_id = g.wedding_id and h.id = g.household_id
      where g.wedding_id = w.id), '[]'))
  from public.weddings w where w.id = p_wedding_id
$$;

-- The API has checked this snapshot against rule 9. It is kept only if it is
-- still true once nothing can change any more. Returns the version number.
create function public.submit_final(p_wedding_id uuid, p_actor_id uuid, p_snapshot jsonb) returns integer
language plpgsql set search_path = '' as $$
declare
  v_wedding public.weddings := private.open_wedding(p_wedding_id);
  v_version integer;
begin
  -- The venue can't change the room, its tables or the menu while this saves.
  perform 1 from public.rooms where venue_id = v_wedding.venue_id and id = v_wedding.room_id for share;
  perform 1 from public.table_types where venue_id = v_wedding.venue_id order by id for share;
  perform 1 from public.menus where venue_id = v_wedding.venue_id and id = v_wedding.menu_id for share;
  if public.wedding_snapshot(p_wedding_id) is distinct from p_snapshot then
    raise exception using errcode = 'UE409',
      message = 'Something has just changed, perhaps a guest’s reply. Check the numbers, then submit again.';
  end if;

  insert into public.final_versions (venue_id, wedding_id, version_number, snapshot, submitted_by)
    select v_wedding.venue_id, p_wedding_id, coalesce(max(version_number), 0) + 1, p_snapshot, p_actor_id
    from public.final_versions where wedding_id = p_wedding_id
    returning version_number into v_version;
  update public.weddings set status = 'finalised' where id = p_wedding_id;
  perform private.audit(v_wedding.venue_id, p_wedding_id, p_actor_id, 'submitted', 'final_version', p_wedding_id);
  return v_version;
end
$$;

-- Lets the couple and guests make changes again. Submitted versions stay.
create function public.reopen_wedding(p_venue_id uuid, p_actor_id uuid, p_wedding_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_status text;
begin
  select status into v_status from public.weddings where venue_id = p_venue_id and id = p_wedding_id for update;
  if not found then
    raise exception using errcode = 'UE404', message = 'That wedding was not found.';
  end if;
  if v_status <> 'finalised' then
    raise exception using errcode = 'UE409', message = 'This wedding is already open for changes.';
  end if;
  update public.weddings set status = 'planning' where id = p_wedding_id;
  perform private.audit(p_venue_id, p_wedding_id, p_actor_id, 'reopened', 'wedding', p_wedding_id);
end
$$;

do $$
declare
  f regprocedure;
begin
  for f in select oid::regprocedure from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('wedding_snapshot', 'submit_final', 'reopen_wedding') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end
$$;
