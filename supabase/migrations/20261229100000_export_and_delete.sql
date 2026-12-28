-- Phase 7: a venue admin can take a copy of a wedding's data, or delete it.
-- Both run as their owner, because only it may read or remove sign-ins.

create function public.export_wedding(p_venue_id uuid, p_actor_id uuid, p_wedding_id uuid) returns jsonb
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
    'activity', coalesce((
      select jsonb_agg(jsonb_build_object('at', a.created_at, 'action', a.action, 'what', a.entity_type) order by a.id)
      from public.audit_events a where a.wedding_id = p_wedding_id), '[]'));
end
$$;

-- Everything that belongs to a wedding goes with it. So do the couple's
-- sign-ins, unless they are also used for another wedding or a venue.
create function public.delete_wedding(p_venue_id uuid, p_actor_id uuid, p_wedding_id uuid, p_couple_names text) returns void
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
      and proname in ('export_wedding', 'delete_wedding') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end
$$;
