-- A new venue starts with the colours of the app's makers, until it sets its own.
-- Venues that exist already keep what they have.
alter table public.venue_branding
  alter column primary_colour set default '#152241',
  alter column accent_colour set default '#24262b';
