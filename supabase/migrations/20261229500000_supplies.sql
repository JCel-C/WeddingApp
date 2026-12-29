-- Phase 9: what each wedding needs, how many, from whom, and by when. Only the
-- venue's team sees it.

-- What the venue usually needs. Every new wedding starts with a copy.
create table public.supply_items (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues on delete cascade,
  name text not null check (btrim(name) <> '' and length(name) <= 100),
  category text not null check (category in
    ('furniture', 'linen', 'tableware', 'flowers', 'decor', 'drinks', 'food', 'equipment', 'other')),
  -- "2 for every 10 guests" is an amount of 2, per 10.
  basis text not null check (basis in ('guest', 'table', 'fixed')),
  amount integer not null check (amount between 1 and 10000),
  per integer not null default 1 check (per between 1 and 1000),
  spare_percent integer not null default 0 check (spare_percent between 0 and 100),
  supplier text not null default '' check (length(supplier) <= 100),
  order_days_before integer not null check (order_days_before between 0 and 365),
  -- Raised on every save, so a form loaded earlier can't overwrite a newer one.
  version integer not null default 1,
  unique (venue_id, id)
);

-- A copy, so that changing the usual list never alters what was already ordered.
create table public.wedding_supplies (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null,
  wedding_id uuid not null,
  -- Empty for something only this wedding needs.
  supply_item_id uuid,
  name text not null check (btrim(name) <> '' and length(name) <= 100),
  category text not null check (category in
    ('furniture', 'linen', 'tableware', 'flowers', 'decor', 'drinks', 'food', 'equipment', 'other')),
  basis text not null check (basis in ('guest', 'table', 'fixed')),
  amount integer not null check (amount between 1 and 10000),
  per integer not null default 1 check (per between 1 and 1000),
  spare_percent integer not null default 0 check (spare_percent between 0 and 100),
  supplier text not null default '' check (length(supplier) <= 100),
  order_days_before integer not null check (order_days_before between 0 and 365),
  version integer not null default 1,
  status text not null default 'to_order' check (status in ('to_order', 'ordered', 'arrived')),
  ordered_quantity integer check (ordered_quantity between 1 and 10000000),
  check ((status = 'to_order') = (ordered_quantity is null)),
  foreign key (venue_id, wedding_id) references public.weddings (venue_id, id) on delete cascade,
  foreign key (venue_id, supply_item_id) references public.supply_items (venue_id, id)
    on delete set null (supply_item_id),
  unique (venue_id, wedding_id, id),
  unique (wedding_id, supply_item_id)
);
create index on public.wedding_supplies (venue_id, supply_item_id);

do $$
declare
  t text;
begin
  foreach t in array array['supply_items', 'wedding_supplies'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "Venue members can read" on public.%I
      for select to authenticated using (venue_id in (select private.my_venues()))', t);
  end loop;
end
$$;

-- Copies what is not on the wedding's list yet, and says how many that were.
create function private.copy_usual_supplies(p_venue_id uuid, p_wedding_id uuid) returns integer
language plpgsql set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.wedding_supplies (venue_id, wedding_id, supply_item_id, name, category, basis, amount, per, spare_percent, supplier, order_days_before)
    select venue_id, p_wedding_id, id, name, category, basis, amount, per, spare_percent, supplier, order_days_before
    from public.supply_items where venue_id = p_venue_id
    on conflict (wedding_id, supply_item_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end
$$;

create function private.start_supplies() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform private.copy_usual_supplies(new.venue_id, new.id);
  return null;
end
$$;
create trigger start_supplies after insert on public.weddings
  for each row execute function private.start_supplies();

-- The lock makes changes to one line take turns.
create function private.lock_supply(p_venue_id uuid, p_wedding_id uuid, p_id uuid, p_version integer)
returns public.wedding_supplies
language plpgsql set search_path = '' as $$
declare
  v_supply public.wedding_supplies;
begin
  select * into v_supply from public.wedding_supplies
    where venue_id = p_venue_id and wedding_id = p_wedding_id and id = p_id for update;
  if not found then
    raise exception using errcode = 'UE404', message = 'That was not found. It may already be removed.';
  end if;
  if v_supply.version is distinct from p_version then
    raise exception using errcode = 'UE409',
      message = 'Someone else changed this. Reload the page to see their version.';
  end if;
  return v_supply;
end
$$;
revoke all on function private.copy_usual_supplies, private.start_supplies, private.lock_supply from public;
grant execute on function private.copy_usual_supplies, private.start_supplies, private.lock_supply to service_role;

create function public.save_supply_item(
  p_venue_id uuid, p_actor_id uuid, p_id uuid, p_version integer, p_data jsonb
) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_id uuid := p_id;
  v_version integer;
begin
  if p_id is null then
    insert into public.supply_items (venue_id, name, category, basis, amount, per, spare_percent, supplier, order_days_before)
    values (p_venue_id, p_data->>'name', p_data->>'category', p_data->>'basis', (p_data->>'amount')::integer,
            (p_data->>'per')::integer, (p_data->>'sparePercent')::integer, p_data->>'supplier',
            (p_data->>'orderDaysBefore')::integer)
    returning id into v_id;
  else
    select version into v_version from public.supply_items where venue_id = p_venue_id and id = p_id for update;
    if not found then
      raise exception using errcode = 'UE404', message = 'That was not found. It may already be deleted.';
    end if;
    if v_version is distinct from p_version then
      raise exception using errcode = 'UE409',
        message = 'Someone else changed this. Reload the page to see their version.';
    end if;
    update public.supply_items set
      name = p_data->>'name', category = p_data->>'category', basis = p_data->>'basis',
      amount = (p_data->>'amount')::integer, per = (p_data->>'per')::integer,
      spare_percent = (p_data->>'sparePercent')::integer, supplier = p_data->>'supplier',
      order_days_before = (p_data->>'orderDaysBefore')::integer, version = version + 1
    where id = p_id;
  end if;
  perform private.audit(p_venue_id, null, p_actor_id, 'saved', 'supply', v_id);
  return v_id;
end
$$;

-- Supplies can change after the final numbers are in, because that is when most are ordered.
create function public.save_wedding_supply(
  p_venue_id uuid, p_actor_id uuid, p_wedding_id uuid, p_id uuid, p_version integer, p_data jsonb
) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_id uuid := p_id;
begin
  if p_id is null then
    perform 1 from public.weddings where venue_id = p_venue_id and id = p_wedding_id for share;
    if not found then
      raise exception using errcode = 'UE404', message = 'That wedding was not found.';
    end if;
    insert into public.wedding_supplies (venue_id, wedding_id, name, category, basis, amount, per, spare_percent, supplier, order_days_before)
    values (p_venue_id, p_wedding_id, p_data->>'name', p_data->>'category', p_data->>'basis', (p_data->>'amount')::integer,
            (p_data->>'per')::integer, (p_data->>'sparePercent')::integer, p_data->>'supplier',
            (p_data->>'orderDaysBefore')::integer)
    returning id into v_id;
  else
    perform private.lock_supply(p_venue_id, p_wedding_id, p_id, p_version);
    update public.wedding_supplies set
      name = p_data->>'name', category = p_data->>'category', basis = p_data->>'basis',
      amount = (p_data->>'amount')::integer, per = (p_data->>'per')::integer,
      spare_percent = (p_data->>'sparePercent')::integer, supplier = p_data->>'supplier',
      order_days_before = (p_data->>'orderDaysBefore')::integer, version = version + 1
    where id = p_id;
  end if;
  perform private.audit(p_venue_id, p_wedding_id, p_actor_id, 'saved', 'supply', v_id);
  return v_id;
end
$$;

create function public.set_supply_order(
  p_venue_id uuid, p_actor_id uuid, p_wedding_id uuid, p_id uuid, p_version integer, p_status text, p_ordered_quantity integer
) returns void
language plpgsql set search_path = '' as $$
begin
  perform private.lock_supply(p_venue_id, p_wedding_id, p_id, p_version);
  update public.wedding_supplies set
    status = p_status, ordered_quantity = p_ordered_quantity, version = version + 1
  where id = p_id;
  perform private.audit(p_venue_id, p_wedding_id, p_actor_id, p_status, 'supply', p_id);
end
$$;

create function public.delete_wedding_supply(p_venue_id uuid, p_actor_id uuid, p_wedding_id uuid, p_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_status text;
begin
  select status into v_status from public.wedding_supplies
    where venue_id = p_venue_id and wedding_id = p_wedding_id and id = p_id for update;
  if not found then
    raise exception using errcode = 'UE404', message = 'That was not found. It may already be removed.';
  end if;
  if v_status <> 'to_order' then
    raise exception using errcode = 'UE409',
      message = 'This was already ordered. Change it back to “To order” before you remove it.';
  end if;
  delete from public.wedding_supplies where id = p_id;
  perform private.audit(p_venue_id, p_wedding_id, p_actor_id, 'deleted', 'supply', p_id);
end
$$;

-- For a wedding that is older than the usual list, or than something on it.
create function public.add_usual_supplies(p_venue_id uuid, p_actor_id uuid, p_wedding_id uuid) returns integer
language plpgsql set search_path = '' as $$
declare
  v_count integer;
begin
  perform 1 from public.weddings where venue_id = p_venue_id and id = p_wedding_id for share;
  if not found then
    raise exception using errcode = 'UE404', message = 'That wedding was not found.';
  end if;
  v_count := private.copy_usual_supplies(p_venue_id, p_wedding_id);
  if v_count > 0 then
    perform private.audit(p_venue_id, p_wedding_id, p_actor_id, 'added', 'usual_supplies', p_wedding_id);
  end if;
  return v_count;
end
$$;

revoke all on function public.save_supply_item, public.save_wedding_supply, public.set_supply_order,
  public.delete_wedding_supply, public.add_usual_supplies from public, anon, authenticated;
grant execute on function public.save_supply_item, public.save_wedding_supply, public.set_supply_order,
  public.delete_wedding_supply, public.add_usual_supplies to service_role;

-- The same as before, with the usual supplies added.
create or replace function public.delete_setup(p_venue_id uuid, p_actor_id uuid, p_kind text, p_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if p_kind not in ('room', 'table_type', 'menu', 'supply') then
    raise exception 'Unknown kind: %', p_kind;
  end if;
  begin
    if p_kind = 'room' then
      delete from public.rooms where venue_id = p_venue_id and id = p_id;
    elsif p_kind = 'table_type' then
      delete from public.table_types where venue_id = p_venue_id and id = p_id;
    elsif p_kind = 'supply' then
      delete from public.supply_items where venue_id = p_venue_id and id = p_id;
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

-- The same as before, with the wedding's supplies added.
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
      select jsonb_agg(jsonb_build_object('name', h.display_name, 'lastRepliedAt', h.last_replied_at) order by h.display_name, h.id)
      from public.households h where h.wedding_id = p_wedding_id), '[]'),
    -- Guests, replies, dishes, dietary needs, tables and seats.
    'now', public.wedding_snapshot(p_wedding_id),
    'submittedVersions', coalesce((
      select jsonb_agg(jsonb_build_object('number', f.version_number, 'submittedAt', f.submitted_at,
                                          'contents', f.snapshot) order by f.version_number)
      from public.final_versions f where f.wedding_id = p_wedding_id), '[]'),
    'invitationCard', (
      select jsonb_build_object('message', i.message, 'startTime', i.start_time, 'address', i.address,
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
