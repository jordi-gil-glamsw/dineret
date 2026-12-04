-- Dineret · settings that follow the account across devices and browsers. Run after 0007_encryption.sql.
-- Mirrors SyncedSettings in src/sync/settings.ts: for now only `wallets` (the personal / family
-- wallet split, which shows the wallet switcher). The rest of the settings stay per device.
-- Optional for older app versions: until this runs, the app keeps the setting on each device.
--
-- One row per account. Encrypted accounts send `wallets` as null and keep it in `payload`
-- (see 0007_encryption.sql): only owner_id and the timestamps stay in clear.

create table public.user_settings (
  owner_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  wallets     boolean,
  payload     text check (payload ~ '^v[0-9]+\.'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint user_settings_encrypted_clear check (payload is null or wallets is null)
);

-- touch_updated_at() comes from 0001_init.sql.
create trigger user_settings_touch before update on public.user_settings for each row execute function public.touch_updated_at();

alter table public.user_settings enable row level security;

create policy "own settings" on public.user_settings
  for all using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.user_settings to authenticated;
