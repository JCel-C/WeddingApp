-- What a couple tells their guests on the invitation: a message, the time, the
-- address, what to wear, the programme and a note. One for each wedding.

create table public.invitation_cards (
  wedding_id uuid primary key,
  venue_id uuid not null,
  message text not null default '' check (length(message) <= 600),
  -- At the venue, such as 15:00.
  start_time text check (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  address text not null default '' check (length(address) <= 300),
  dress_code text not null default '' check (length(dress_code) <= 100),
  -- A list of {"time": "15:00", "title": "Ceremony"}, in the couple's order.
  programme jsonb not null default '[]' check (jsonb_typeof(programme) = 'array'),
  note text not null default '' check (length(note) <= 600),
  -- Raised on every save, so one partner can't overwrite the other's newer words.
  version integer not null default 1,
  foreign key (venue_id, wedding_id) references public.weddings (venue_id, id) on delete cascade,
  unique (venue_id, wedding_id)
);

alter table public.invitation_cards enable row level security;
revoke all on public.invitation_cards from public, anon, authenticated;
grant select, insert, update, delete on public.invitation_cards to service_role;
grant select on public.invitation_cards to authenticated;
create policy "Venue members and the couple can read" on public.invitation_cards
  for select to authenticated
  using (venue_id in (select private.my_venues())
      or wedding_id in (select private.my_weddings()));

-- Returns the new version. p_version is 0 when nothing was written yet.
create function public.save_invitation_card(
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
      (venue_id, wedding_id, message, start_time, address, dress_code, programme, note)
    values (v_wedding.venue_id, p_wedding_id, p_data->>'message', p_data->>'startTime', p_data->>'address',
            p_data->>'dressCode', p_data->'programme', p_data->>'note')
    on conflict (wedding_id) do update set
      message = excluded.message, start_time = excluded.start_time, address = excluded.address,
      dress_code = excluded.dress_code, programme = excluded.programme, note = excluded.note,
      version = c.version + 1
    returning version into v_version;
  perform private.audit(v_wedding.venue_id, p_wedding_id, p_actor_id, 'saved', 'invitation_card', p_wedding_id);
  return v_version;
end
$$;
revoke all on function public.save_invitation_card from public, anon, authenticated;
grant execute on function public.save_invitation_card to service_role;

-- The same as before, with the invitation's words added.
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
    'activity', coalesce((
      select jsonb_agg(jsonb_build_object('at', a.created_at, 'action', a.action, 'what', a.entity_type) order by a.id)
      from public.audit_events a where a.wedding_id = p_wedding_id), '[]'));
end
$$;
