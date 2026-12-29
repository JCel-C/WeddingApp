-- What a venue tells its couples and their guests. The draft has a table of its
-- own, because a couple may read whole rows of what is published.

create table public.venue_drafts (
  venue_id uuid primary key references public.venues on delete cascade,
  details jsonb not null check (jsonb_typeof(details) = 'object'),
  -- Raised on every save, so a page loaded earlier can't overwrite or publish a newer one.
  version integer not null default 1
);

create table public.venue_details (
  venue_id uuid primary key references public.venues on delete cascade,
  details jsonb not null check (jsonb_typeof(details) = 'object'),
  published_at timestamptz not null default now()
);

do $$
declare
  t text;
begin
  foreach t in array array['venue_drafts', 'venue_details'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end
$$;
create policy "Venue members can read" on public.venue_drafts
  for select to authenticated using (venue_id in (select private.my_venues()));
create policy "Venue members and its couples can read" on public.venue_details
  for select to authenticated
  using (venue_id in (select private.my_venues()) or venue_id in (select private.my_wedding_venues()));

-- Returns the new version. p_version is 0 when nothing was saved yet.
create function public.save_venue_draft(p_venue_id uuid, p_actor_id uuid, p_version integer, p_data jsonb) returns integer
language plpgsql set search_path = '' as $$
declare
  v_version integer;
begin
  -- Saving and publishing take turns, also for the very first save.
  perform 1 from public.venues where id = p_venue_id for update;
  if not found then
    raise exception using errcode = 'UE404', message = 'That venue was not found.';
  end if;
  select version into v_version from public.venue_drafts where venue_id = p_venue_id;
  if coalesce(v_version, 0) <> p_version then
    raise exception using errcode = 'UE409',
      message = 'Someone else changed this. Reload the page to see their version.';
  end if;
  insert into public.venue_drafts (venue_id, details) values (p_venue_id, p_data)
    on conflict (venue_id) do update set details = excluded.details, version = public.venue_drafts.version + 1
    returning version into v_version;
  perform private.audit(p_venue_id, null, p_actor_id, 'saved', 'venue_details', p_venue_id);
  return v_version;
end
$$;

-- Publishes exactly the draft that the person saw in the preview.
create function public.publish_venue_details(p_venue_id uuid, p_actor_id uuid, p_version integer) returns void
language plpgsql set search_path = '' as $$
declare
  v_draft public.venue_drafts;
begin
  perform 1 from public.venues where id = p_venue_id for update;
  select * into v_draft from public.venue_drafts where venue_id = p_venue_id;
  if not found then
    raise exception using errcode = 'UE409', message = 'Save the details before you publish them.';
  end if;
  if v_draft.version <> p_version then
    raise exception using errcode = 'UE409',
      message = 'The details changed since you opened this page. Reload it, and check the preview again.';
  end if;
  insert into public.venue_details (venue_id, details) values (p_venue_id, v_draft.details)
    on conflict (venue_id) do update set details = excluded.details, published_at = now();
  perform private.audit(p_venue_id, null, p_actor_id, 'published', 'venue_details', p_venue_id);
end
$$;

revoke all on function public.save_venue_draft, public.publish_venue_details from public, anon, authenticated;
grant execute on function public.save_venue_draft, public.publish_venue_details to service_role;
