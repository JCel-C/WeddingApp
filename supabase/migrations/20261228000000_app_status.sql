-- Proves that the web and mobile apps can read the local database.
-- Holds no venue or wedding data, so it has no tenant columns.
create table public.app_status (
  id smallint primary key check (id = 1),
  message text not null check (message <> '')
);

alter table public.app_status enable row level security;

revoke all on public.app_status from anon, authenticated;
grant select on public.app_status to anon, authenticated;

create policy "Anyone can read the app status"
  on public.app_status for select
  to anon, authenticated
  using (true);
