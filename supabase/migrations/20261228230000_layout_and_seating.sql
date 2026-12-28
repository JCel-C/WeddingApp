-- Room plans and seats. A table's position is its middle, and it turns clockwise.

alter table public.weddings add column layout_version integer not null default 1;

-- Checked once per statement, so two tables can swap names.
alter table public.layout_tables
  drop constraint layout_tables_wedding_id_label_key,
  add constraint layout_tables_wedding_id_label_key unique (wedding_id, label) deferrable initially immediate;

-- What a plan has to fit. The API checks a plan against this, and hands it back
-- to save_layout, which refuses the plan if any of it has changed since.
create function public.layout_rules(p_wedding_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'room', (
      select jsonb_build_object(
        'widthMm', r.width_mm, 'lengthMm', r.length_mm, 'maxSeatedGuests', r.max_seated_guests,
        'obstacles', coalesce((
          select jsonb_agg(jsonb_build_object('label', o.label, 'xMm', o.x_mm, 'yMm', o.y_mm,
                                              'widthMm', o.width_mm, 'lengthMm', o.length_mm) order by o.id)
          from public.room_obstacles o where o.venue_id = r.venue_id and o.room_id = r.id), '[]'))
      from public.rooms r where r.venue_id = w.venue_id and r.id = w.room_id),
    'tableTypes', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'shape', t.shape, 'widthMm', t.width_mm,
                                          'lengthMm', t.length_mm, 'seats', t.seats,
                                          'quantityOwned', t.quantity_owned) order by t.id)
      from public.table_types t where t.venue_id = w.venue_id), '[]'))
  from public.weddings w where w.id = p_wedding_id
$$;

-- Returns {"saved": false, "guests": n} and changes nothing, if removed tables
-- have guests that the person hasn't been told about.
create function public.save_layout(
  p_wedding_id uuid, p_actor_id uuid, p_version integer, p_rules jsonb, p_confirmed_guests integer, p_tables jsonb
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_wedding public.weddings := private.open_wedding(p_wedding_id);
  v_guests integer;
begin
  if v_wedding.layout_version is distinct from p_version then
    raise exception using errcode = 'UE409',
      message = 'The room plan has changed since you opened it, perhaps by your partner. Your changes aren’t saved. Go back to see the latest plan.';
  end if;

  -- The venue can't change the room or its tables while this saves.
  perform 1 from public.rooms where venue_id = v_wedding.venue_id and id = v_wedding.room_id for share;
  perform 1 from public.table_types where venue_id = v_wedding.venue_id order by id for share;
  if public.layout_rules(p_wedding_id) is distinct from p_rules then
    raise exception using errcode = 'UE409',
      message = 'Your venue has just changed the room or its tables. Go back and open the plan again.';
  end if;

  create temporary table new_layout on commit drop as
    select * from jsonb_to_recordset(p_tables) as t (
      "id" uuid, "tableTypeId" uuid, "label" text, "xMm" integer, "yMm" integer, "rotationDegrees" integer);

  if exists (
    select 1 from pg_temp.new_layout n where n."id" is not null and not exists (
      select 1 from public.layout_tables t
      where t.wedding_id = p_wedding_id and t.id = n."id" and t.table_type_id = n."tableTypeId")) then
    raise exception using errcode = 'UE409', message = 'One of these tables is no longer in your room plan.';
  end if;

  select count(*) into v_guests from public.seat_assignments s
    where s.wedding_id = p_wedding_id
      and not exists (select 1 from pg_temp.new_layout n where n."id" = s.layout_table_id);
  if v_guests > coalesce(p_confirmed_guests, 0) then
    drop table pg_temp.new_layout;
    return jsonb_build_object('saved', false, 'guests', v_guests);
  end if;

  delete from public.layout_tables t where t.wedding_id = p_wedding_id
    and not exists (select 1 from pg_temp.new_layout n where n."id" = t.id);
  update public.layout_tables t set
      label = n."label", x_mm = n."xMm", y_mm = n."yMm", rotation_degrees = n."rotationDegrees"
    from pg_temp.new_layout n where t.wedding_id = p_wedding_id and t.id = n."id";
  insert into public.layout_tables (venue_id, wedding_id, table_type_id, label, x_mm, y_mm, rotation_degrees)
    select v_wedding.venue_id, p_wedding_id, n."tableTypeId", n."label", n."xMm", n."yMm", n."rotationDegrees"
    from pg_temp.new_layout n where n."id" is null;
  drop table pg_temp.new_layout;

  update public.weddings set layout_version = layout_version + 1 where id = p_wedding_id;
  perform private.audit(v_wedding.venue_id, p_wedding_id, p_actor_id, 'saved', 'layout', p_wedding_id);
  return jsonb_build_object('saved', true);
end
$$;

-- Gives a guest a seat, moves them, or takes them off a table (rule 4). `from`
-- is where the person saw them, so one partner never undoes the other's change.
create function public.assign_seat(
  p_wedding_id uuid, p_actor_id uuid, p_guest_id uuid,
  p_from_table uuid, p_from_seat integer, p_to_table uuid, p_to_seat integer
) returns void
language plpgsql set search_path = '' as $$
declare
  v_wedding public.weddings := private.open_wedding(p_wedding_id);
  v_rsvp text;
  v_now public.seat_assignments;
  v_seats integer;
begin
  select rsvp into v_rsvp from public.guests where wedding_id = p_wedding_id and id = p_guest_id for update;
  if not found then
    raise exception using errcode = 'UE404', message = 'That guest is no longer on your list.';
  end if;
  select * into v_now from public.seat_assignments where guest_id = p_guest_id;
  if v_now.layout_table_id is distinct from p_from_table or v_now.seat_number is distinct from p_from_seat then
    raise exception using errcode = 'UE409',
      message = 'This guest’s seat has just changed, perhaps by your partner. Check where they sit now.';
  end if;

  delete from public.seat_assignments where guest_id = p_guest_id;
  if p_to_table is not null then
    if v_rsvp <> 'attending' then
      raise exception using errcode = 'UE409', message = 'Only guests who are coming can have a seat.';
    end if;
    select k.seats into v_seats from public.layout_tables t
      join public.table_types k on k.venue_id = t.venue_id and k.id = t.table_type_id
      where t.wedding_id = p_wedding_id and t.id = p_to_table
      for share of k;
    if not found then
      raise exception using errcode = 'UE404', message = 'That table is no longer in your room plan.';
    end if;
    if p_to_seat not between 1 and v_seats then
      raise exception using errcode = 'UE409', message = 'This table doesn’t have that seat.';
    end if;
    if exists (select 1 from public.seat_assignments where layout_table_id = p_to_table and seat_number = p_to_seat) then
      raise exception using errcode = 'UE409', message = 'Someone already has that seat.';
    end if;
    insert into public.seat_assignments (venue_id, wedding_id, guest_id, layout_table_id, seat_number)
      values (v_wedding.venue_id, p_wedding_id, p_guest_id, p_to_table, p_to_seat);
  end if;
  perform private.audit(v_wedding.venue_id, p_wedding_id, p_actor_id, 'seated', 'guest', p_guest_id);
end
$$;

do $$
declare
  f regprocedure;
begin
  for f in select oid::regprocedure from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('layout_rules', 'save_layout', 'assign_seat') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end
$$;
