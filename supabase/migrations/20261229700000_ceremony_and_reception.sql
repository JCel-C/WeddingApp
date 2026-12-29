-- A couple can invite a household to the ceremony, the reception or both. Only
-- reception guests are fed and seated, so the others keep no meals, dietary
-- details or seats.

alter table public.households
  add column invited_to text not null default 'both' check (invited_to in ('both', 'ceremony', 'reception'));

-- start_time and address are the ceremony's. Each line of the programme may now
-- have a "part": ceremony, reception or both. Older lines have none, which means both.
alter table public.invitation_cards
  add column reception_time text check (reception_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  add column reception_address text not null default '' check (length(reception_address) <= 300);

create function private.clear_after_reception() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.seat_assignments s using public.guests g where g.household_id = new.id and s.guest_id = g.id;
  delete from public.guest_meal_choices m using public.guests g where g.household_id = new.id and m.guest_id = g.id;
  update public.guests set dietary_tags = '{}', allergy_text = '' where household_id = new.id;
  return null;
end
$$;
revoke all on function private.clear_after_reception from public;

create trigger households_clear_after_reception
  after update of invited_to on public.households
  for each row when (old.invited_to <> 'ceremony' and new.invited_to = 'ceremony')
  execute function private.clear_after_reception();

-- The functions below are as before, and now follow what a household is invited to.

create or replace function private.save_answers(p_wedding public.weddings, p_guest_id uuid, p_data jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  -- Only reception guests who are coming are fed.
  v_fed boolean := p_data->>'rsvp' = 'attending' and exists (
    select 1 from public.guests g join public.households h on h.id = g.household_id
    where g.id = p_guest_id and h.invited_to <> 'ceremony');
  v_meals jsonb := p_data->'meals';
  v_saved integer;
begin
  update public.guests set
      rsvp = p_data->>'rsvp',
      dietary_tags = case when v_fed then array(select jsonb_array_elements_text(p_data->'dietaryTags')) else '{}' end,
      allergy_text = case when v_fed then p_data->>'allergyText' else '' end
    where id = p_guest_id and wedding_id = p_wedding.id;

  delete from public.guest_meal_choices where guest_id = p_guest_id;
  if not v_fed then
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
    insert into public.households (venue_id, wedding_id, display_name, invited_to)
      values (v_wedding.venue_id, p_wedding_id, p_data->>'name', coalesce(p_data->>'invitedTo', 'both')) returning id into v_id;
  else
    select version into v_version from public.households where wedding_id = p_wedding_id and id = v_id for update;
    if not found then
      raise exception using errcode = 'UE404', message = 'That household is no longer on your list.';
    end if;
    if v_version is distinct from p_version then
      raise exception using errcode = 'UE409',
        message = 'This household has changed since you opened it. Go back and open it again to see the latest.';
    end if;
    update public.households set
        display_name = p_data->>'name', invited_to = coalesce(p_data->>'invitedTo', invited_to), version = version + 1
      where id = v_id;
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

create or replace function public.import_households(p_wedding_id uuid, p_actor_id uuid, p_data jsonb) returns integer
language plpgsql set search_path = '' as $$
declare
  v_wedding public.weddings := private.open_wedding(p_wedding_id);
  v_household jsonb;
  v_id uuid;
  v_added integer;
  v_total integer := 0;
begin
  for v_household in select value from jsonb_array_elements(p_data) loop
    insert into public.households (venue_id, wedding_id, display_name, invited_to)
      values (v_wedding.venue_id, p_wedding_id, v_household->>'name', coalesce(v_household->>'invitedTo', 'both')) returning id into v_id;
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

create or replace function public.assign_seat(
  p_wedding_id uuid, p_actor_id uuid, p_guest_id uuid,
  p_from_table uuid, p_from_seat integer, p_to_table uuid, p_to_seat integer
) returns void
language plpgsql set search_path = '' as $$
declare
  v_wedding public.weddings := private.open_wedding(p_wedding_id);
  v_rsvp text;
  v_invited_to text;
  v_now public.seat_assignments;
  v_seats integer;
begin
  select g.rsvp, h.invited_to into v_rsvp, v_invited_to
    from public.guests g join public.households h on h.id = g.household_id
    where g.wedding_id = p_wedding_id and g.id = p_guest_id for update of g;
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
    if v_invited_to = 'ceremony' then
      raise exception using errcode = 'UE409', message = 'This guest is invited to the ceremony only, so they don’t need a seat.';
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

create or replace function public.wedding_snapshot(p_wedding_id uuid) returns jsonb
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
          'id', g.id, 'name', g.name, 'household', h.display_name, 'invitedTo', h.invited_to,
          'ageGroup', g.age_group, 'rsvp', g.rsvp,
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

create or replace function public.save_invitation_card(
  p_wedding_id uuid, p_actor_id uuid, p_version integer, p_data jsonb
) returns integer
language plpgsql set search_path = '' as $$
declare
  -- Locks the wedding, so two saves take turns.
  v_wedding public.weddings := private.open_wedding(p_wedding_id);
  v_version integer;
begin
  select version into v_version from public.invitation_cards where wedding_id = p_wedding_id;
  if coalesce(v_version, 0) is distinct from p_version then
    raise exception using errcode = 'UE409',
      message = 'Your invitation has changed since you opened it. Go back and open it again to see the latest.';
  end if;
  insert into public.invitation_cards as c
      (venue_id, wedding_id, message, start_time, address, dress_code, programme, note, reception_time, reception_address)
    values (v_wedding.venue_id, p_wedding_id, p_data->>'message', p_data->>'startTime', p_data->>'address',
            p_data->>'dressCode', p_data->'programme', p_data->>'note',
            p_data->>'receptionTime', p_data->>'receptionAddress')
    on conflict (wedding_id) do update set
      message = excluded.message, start_time = excluded.start_time, address = excluded.address,
      dress_code = excluded.dress_code, programme = excluded.programme, note = excluded.note,
      reception_time = excluded.reception_time, reception_address = excluded.reception_address,
      version = c.version + 1
    returning version into v_version;
  perform private.audit(v_wedding.venue_id, p_wedding_id, p_actor_id, 'saved', 'invitation_card', p_wedding_id);
  return v_version;
end
$$;

create or replace function public.export_wedding(p_venue_id uuid, p_actor_id uuid, p_wedding_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_wedding public.weddings;
begin
  select * into v_wedding from public.weddings where venue_id = p_venue_id and id = p_wedding_id;
  if not found then
    raise exception using errcode = 'UE404', message = 'That wedding was not found.';
  end if;
  perform private.audit(p_venue_id, p_wedding_id, p_actor_id, 'exported', 'wedding', p_wedding_id);

  return jsonb_build_object(
    'exportedAt', now(),
    'venue', (select name from public.venues where id = p_venue_id),
    'status', v_wedding.status,
    'createdAt', v_wedding.created_at,
    'lastDayToReply', v_wedding.rsvp_deadline,
    'couple', coalesce((
      select jsonb_agg(jsonb_build_object('email', u.email, 'joinedAt', m.created_at) order by m.created_at, u.email)
      from public.wedding_members m join auth.users u on u.id = m.user_id where m.wedding_id = p_wedding_id), '[]'),
    'invitations', coalesce((
      select jsonb_agg(jsonb_build_object('email', i.email, 'sentAt', i.created_at, 'expiresAt', i.expires_at,
                                          'acceptedAt', i.accepted_at, 'cancelledAt', i.revoked_at) order by i.created_at)
      from public.invitations i where i.wedding_id = p_wedding_id), '[]'),
    'households', coalesce((
      select jsonb_agg(jsonb_build_object('name', h.display_name, 'invitedTo', h.invited_to, 'lastRepliedAt', h.last_replied_at) order by h.display_name, h.id)
      from public.households h where h.wedding_id = p_wedding_id), '[]'),
    -- Guests, replies, dishes, dietary needs, tables and seats.
    'now', public.wedding_snapshot(p_wedding_id),
    'submittedVersions', coalesce((
      select jsonb_agg(jsonb_build_object('number', f.version_number, 'submittedAt', f.submitted_at,
                                          'contents', f.snapshot) order by f.version_number)
      from public.final_versions f where f.wedding_id = p_wedding_id), '[]'),
    'invitationCard', (
      select jsonb_build_object('message', i.message, 'startTime', i.start_time, 'address', i.address,
                                'receptionTime', i.reception_time, 'receptionAddress', i.reception_address,
                                'dressCode', i.dress_code, 'programme', i.programme, 'note', i.note)
      from public.invitation_cards i where i.wedding_id = p_wedding_id),
    'costs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'description', c.description, 'quantity', c.quantity, 'unitPriceCents', c.unit_price_cents,
        'dueDate', c.due_date, 'addedAt', c.created_at,
        'payments', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', p.id, 'amountCents', p.amount_cents, 'method', p.method, 'paidOn', p.paid_on,
            'reference', p.reference, 'recordedAt', p.created_at, 'cancelledAt', p.cancelled_at,
            'cancelReason', p.cancel_reason) order by p.paid_on, p.created_at, p.id)
          from public.wedding_payments p where p.cost_id = c.id), '[]')) order by c.created_at, c.id)
      from public.wedding_costs c where c.wedding_id = p_wedding_id), '[]'),
    'supplies', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', s.name, 'category', s.category, 'basis', s.basis, 'amount', s.amount, 'per', s.per,
        'sparePercent', s.spare_percent, 'supplier', s.supplier, 'orderDaysBefore', s.order_days_before,
        'status', s.status, 'orderedQuantity', s.ordered_quantity) order by s.category, s.name, s.id)
      from public.wedding_supplies s where s.wedding_id = p_wedding_id), '[]'),
    'activity', coalesce((
      select jsonb_agg(jsonb_build_object('at', a.created_at, 'action', a.action, 'what', a.entity_type) order by a.id)
      from public.audit_events a where a.wedding_id = p_wedding_id), '[]'));
end
$$;
