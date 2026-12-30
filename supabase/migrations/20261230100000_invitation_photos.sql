-- Two more photos for the invitation: where the ceremony and the reception are.
-- Like the cover photo, they show as soon as they are saved.

alter table public.venue_branding
  add column ceremony_photo_path text,
  add column reception_photo_path text;

-- Returns the path of the image it replaces, so the file can be deleted.
create or replace function public.set_branding_image(p_venue_id uuid, p_actor_id uuid, p_kind text, p_path text) returns text
language plpgsql set search_path = '' as $$
declare
  v_old public.venue_branding;
begin
  if p_kind not in ('logo', 'cover', 'ceremony', 'reception') then
    raise exception 'Unknown image: %', p_kind;
  end if;
  select * into strict v_old from public.venue_branding where venue_id = p_venue_id for update;
  update public.venue_branding set
    logo_path = case p_kind when 'logo' then p_path else logo_path end,
    cover_photo_path = case p_kind when 'cover' then p_path else cover_photo_path end,
    ceremony_photo_path = case p_kind when 'ceremony' then p_path else ceremony_photo_path end,
    reception_photo_path = case p_kind when 'reception' then p_path else reception_photo_path end
  where venue_id = p_venue_id;
  perform private.audit(p_venue_id, null, p_actor_id, 'saved', p_kind, p_venue_id);
  return case p_kind
    when 'logo' then v_old.logo_path
    when 'cover' then v_old.cover_photo_path
    when 'ceremony' then v_old.ceremony_photo_path
    else v_old.reception_photo_path
  end;
end
$$;
