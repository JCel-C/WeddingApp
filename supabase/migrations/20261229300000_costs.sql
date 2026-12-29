-- Phase 8, step 1: what a couple owes their venue, and the payments the venue
-- received outside the app. All amounts are whole cents, in rand.

create table public.wedding_costs (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null,
  wedding_id uuid not null,
  description text not null check (btrim(description) <> '' and length(description) <= 200),
  quantity integer not null check (quantity between 1 and 10000),
  unit_price_cents bigint not null check (unit_price_cents between 1 and 1000000000),
  due_date date,
  -- Raised on every save, so a form loaded earlier can't overwrite a newer one.
  version integer not null default 1,
  created_at timestamptz not null default now(),
  foreign key (venue_id, wedding_id) references public.weddings (venue_id, id) on delete cascade,
  unique (venue_id, wedding_id, id)
);

-- Never changed or removed, except by cancelling, or with the whole wedding.
create table public.wedding_payments (
  id uuid primary key,
  venue_id uuid not null,
  wedding_id uuid not null,
  cost_id uuid not null,
  amount_cents bigint not null check (amount_cents > 0),
  method text not null check (method in ('bank_transfer', 'cash', 'card')),
  paid_on date not null,
  reference text not null default '' check (length(reference) <= 100),
  recorded_by uuid,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid,
  cancel_reason text check (length(cancel_reason) <= 200),
  check ((cancelled_at is null) = (cancel_reason is null)),
  foreign key (venue_id, wedding_id, cost_id)
    references public.wedding_costs (venue_id, wedding_id, id) on delete cascade
);
create index on public.wedding_payments (venue_id, wedding_id, cost_id);

do $$
declare
  t text;
begin
  foreach t in array array['wedding_costs', 'wedding_payments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "Venue members and the couple can read" on public.%I
      for select to authenticated
      using (venue_id in (select private.my_venues())
          or wedding_id in (select private.my_weddings()))', t);
  end loop;
end
$$;

-- The lock makes changes to one cost and its payments take turns.
create function private.lock_cost(p_venue_id uuid, p_wedding_id uuid, p_id uuid) returns public.wedding_costs
language plpgsql set search_path = '' as $$
declare
  v_cost public.wedding_costs;
begin
  select * into v_cost from public.wedding_costs
    where venue_id = p_venue_id and wedding_id = p_wedding_id and id = p_id for update;
  if not found then
    raise exception using errcode = 'UE404', message = 'That cost was not found. It may already be deleted.';
  end if;
  return v_cost;
end
$$;

create function private.paid_cents(p_cost_id uuid) returns bigint
language sql stable set search_path = '' as $$
  select coalesce(sum(amount_cents), 0)::bigint from public.wedding_payments
  where cost_id = p_cost_id and cancelled_at is null
$$;
revoke all on function private.lock_cost, private.paid_cents from public;
grant execute on function private.lock_cost, private.paid_cents to service_role;

-- Costs can change after the final numbers are in, because extras still come up.
create function public.save_cost(
  p_venue_id uuid, p_actor_id uuid, p_wedding_id uuid, p_id uuid, p_version integer, p_data jsonb
) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_id uuid := p_id;
  v_cost public.wedding_costs;
begin
  if p_id is null then
    perform 1 from public.weddings where venue_id = p_venue_id and id = p_wedding_id for share;
    if not found then
      raise exception using errcode = 'UE404', message = 'That wedding was not found.';
    end if;
    insert into public.wedding_costs (venue_id, wedding_id, description, quantity, unit_price_cents, due_date)
      values (p_venue_id, p_wedding_id, p_data->>'description', (p_data->>'quantity')::integer,
              (p_data->>'unitPriceCents')::bigint, (p_data->>'dueDate')::date)
      returning id into v_id;
  else
    v_cost := private.lock_cost(p_venue_id, p_wedding_id, p_id);
    if v_cost.version is distinct from p_version then
      raise exception using errcode = 'UE409',
        message = 'Someone else changed this cost. Reload the page to see their version.';
    end if;
    if (p_data->>'quantity')::bigint * (p_data->>'unitPriceCents')::bigint < private.paid_cents(p_id) then
      raise exception using errcode = 'UE409',
        message = 'More than that is already paid. Enter a higher price, or cancel a payment first.';
    end if;
    update public.wedding_costs set
      description = p_data->>'description',
      quantity = (p_data->>'quantity')::integer,
      unit_price_cents = (p_data->>'unitPriceCents')::bigint,
      due_date = (p_data->>'dueDate')::date,
      version = version + 1
    where id = p_id;
  end if;
  perform private.audit(p_venue_id, p_wedding_id, p_actor_id, 'saved', 'cost', v_id);
  return v_id;
end
$$;

create function public.delete_cost(p_venue_id uuid, p_actor_id uuid, p_wedding_id uuid, p_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform private.lock_cost(p_venue_id, p_wedding_id, p_id);
  -- Cancelled ones too, because they stay on record.
  if exists (select 1 from public.wedding_payments where cost_id = p_id) then
    raise exception using errcode = 'UE409', message = 'Payments were recorded for this cost, so it can’t be deleted.';
  end if;
  delete from public.wedding_costs where id = p_id;
  perform private.audit(p_venue_id, p_wedding_id, p_actor_id, 'deleted', 'cost', p_id);
end
$$;

create function public.record_payment(
  p_venue_id uuid, p_actor_id uuid, p_wedding_id uuid, p_cost_id uuid, p_data jsonb
) returns void
language plpgsql set search_path = '' as $$
declare
  v_cost public.wedding_costs := private.lock_cost(p_venue_id, p_wedding_id, p_cost_id);
  v_id uuid := (p_data->>'id')::uuid;
  v_amount bigint := (p_data->>'amountCents')::bigint;
begin
  -- The same form sent twice, for example after a lost connection.
  if exists (select 1 from public.wedding_payments where id = v_id and cost_id = p_cost_id) then
    return;
  end if;
  if v_amount > v_cost.quantity * v_cost.unit_price_cents - private.paid_cents(p_cost_id) then
    raise exception using errcode = 'UE409', message = 'That is more than is still owed for this cost.';
  end if;
  if (p_data->>'paidOn')::date > (now() at time zone (select time_zone from public.venues where id = p_venue_id))::date then
    raise exception using errcode = 'UE409', message = 'The payment date can’t be in the future.';
  end if;
  insert into public.wedding_payments
      (id, venue_id, wedding_id, cost_id, amount_cents, method, paid_on, reference, recorded_by)
    values (v_id, p_venue_id, p_wedding_id, p_cost_id, v_amount, p_data->>'method',
            (p_data->>'paidOn')::date, p_data->>'reference', p_actor_id);
  perform private.audit(p_venue_id, p_wedding_id, p_actor_id, 'recorded', 'payment', v_id);
exception when unique_violation then
  raise exception using errcode = 'UE409', message = 'That payment couldn’t be recorded. Reload the page and try again.';
end
$$;

create function public.cancel_payment(
  p_venue_id uuid, p_actor_id uuid, p_wedding_id uuid, p_id uuid, p_reason text
) returns void
language plpgsql set search_path = '' as $$
declare
  v_cost uuid;
begin
  select cost_id into v_cost from public.wedding_payments
    where venue_id = p_venue_id and wedding_id = p_wedding_id and id = p_id;
  if not found then
    raise exception using errcode = 'UE404', message = 'That payment was not found.';
  end if;
  perform private.lock_cost(p_venue_id, p_wedding_id, v_cost);
  update public.wedding_payments set cancelled_at = now(), cancelled_by = p_actor_id, cancel_reason = p_reason
    where id = p_id and cancelled_at is null;
  if not found then
    raise exception using errcode = 'UE409', message = 'That payment is already cancelled.';
  end if;
  perform private.audit(p_venue_id, p_wedding_id, p_actor_id, 'cancelled', 'payment', p_id);
end
$$;

-- The same as before, with costs and payments added.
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
    'activity', coalesce((
      select jsonb_agg(jsonb_build_object('at', a.created_at, 'action', a.action, 'what', a.entity_type) order by a.id)
      from public.audit_events a where a.wedding_id = p_wedding_id), '[]'));
end
$$;

-- The same as before, except that recorded payments must be downloaded first.
create or replace function public.delete_wedding(p_venue_id uuid, p_actor_id uuid, p_wedding_id uuid, p_couple_names text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_names text;
  v_users uuid[];
begin
  select couple_names into v_names from public.weddings where venue_id = p_venue_id and id = p_wedding_id for update;
  if not found then
    raise exception using errcode = 'UE404', message = 'That wedding was not found.';
  end if;
  if btrim(p_couple_names) is distinct from btrim(v_names) then
    raise exception using errcode = 'UE409', message = 'Those aren’t the couple’s names. Type them exactly as shown.';
  end if;

  -- Venues may have to keep records of money. Events are numbered in order, so
  -- this asks for a copy that was taken after the last change to them.
  if exists (select 1 from public.wedding_payments where wedding_id = p_wedding_id)
    and coalesce((select max(id) from public.audit_events where wedding_id = p_wedding_id and action = 'exported'), 0)
     <= coalesce((select max(id) from public.audit_events where wedding_id = p_wedding_id and entity_type in ('cost', 'payment')), 0)
  then
    raise exception using errcode = 'UE409',
      message = 'This wedding has recorded payments. Download the data first, because you may need to keep them.';
  end if;

  -- Locked, so nobody can join another wedding between the check and the delete.
  select coalesce(array_agg(id), '{}') into v_users from (
    select id from auth.users
    where id in (select user_id from public.wedding_members where wedding_id = p_wedding_id)
    order by id for update) people;
  delete from public.weddings where id = p_wedding_id;
  delete from auth.users u where u.id = any (v_users)
    and not exists (select 1 from public.wedding_members m where m.user_id = u.id)
    and not exists (select 1 from public.venue_members m where m.user_id = u.id);
  -- Says that it happened, and to which ID, but not whose wedding it was.
  perform private.audit(p_venue_id, null, p_actor_id, 'deleted', 'wedding', p_wedding_id);
end
$$;

do $$
declare
  f regprocedure;
begin
  for f in select oid::regprocedure from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('save_cost', 'delete_cost', 'record_payment', 'cancel_payment') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end
$$;
