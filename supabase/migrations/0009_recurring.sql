-- Dineret · recurring debts (rent, shared subscriptions). Run after 0007_encryption.sql (and 0008),
-- BEFORE shipping an app version that syncs recurring rules (the app pulls this table on every sync).
-- Mirrors RecurringRule in src/domain/types.ts. Only the rule is stored: the debts it creates
-- are derived in the app (src/domain/recurring.ts), so two devices can never duplicate them.
--
-- Encrypted accounts send every readable column as null and keep the data in `payload`
-- (see 0007_encryption.sql): only id, owner_id, contact_id and the sync timestamps stay in clear.

create table public.recurring (
  id            uuid primary key,
  owner_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  contact_id    uuid not null references public.contacts (id) on delete cascade,
  direction     text check (direction in ('owed', 'owe')),
  amount_cents  bigint check (amount_cents > 0),
  concept       text,
  note          text,
  wallet        text check (wallet in ('familia')),   -- null = personal
  frequency     text check (frequency in ('weekly', 'monthly', 'yearly')),
  start_date    date,                                  -- sets the weekday / day of month / day of year
  end_date      date,                                  -- last day with an occurrence (inclusive); null = no end
  skipped       date[],                                -- occurrences removed one by one
  payload       text check (payload ~ '^v[0-9]+\.'),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  -- A row in clear needs its data; an encrypted (or deleted) one keeps nothing readable.
  constraint recurring_clear_shape check (
    payload is not null or deleted_at is not null
    or (direction is not null and amount_cents is not null and concept is not null
        and frequency is not null and start_date is not null)
  ),
  constraint recurring_encrypted_clear check (
    payload is null or (direction is null and amount_cents is null and concept is null and note is null
      and wallet is null and frequency is null and start_date is null and end_date is null and skipped is null)
  )
);

create index recurring_owner_updated_idx on public.recurring (owner_id, updated_at);
create index recurring_contact_idx       on public.recurring (contact_id);

-- touch_updated_at() comes from 0001_init.sql.
create trigger recurring_touch before update on public.recurring for each row execute function public.touch_updated_at();

alter table public.recurring enable row level security;

create policy "own recurring" on public.recurring
  for all using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.recurring to authenticated;
