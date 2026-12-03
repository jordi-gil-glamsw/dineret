-- Pagaret · end-to-end encryption of the synced data. Run after 0006_wallets.sql.
-- Safe to run before shipping the app that uses it: nothing changes for rows written in clear.
--
-- The app encrypts each row's data on the device (AES-256-GCM) into `payload` and sends the
-- readable columns as null. In clear stay only what sync needs: id, owner_id, created_at,
-- updated_at, deleted_at and the foreign keys movements.contact_id and expenses.group_id.
-- The data key lives only on the user's devices; the server keeps it encrypted with the
-- user's recovery code (public.user_keys), so it can't read it. Lose the code = lose the data.

-- ─── The account's key, encrypted with the recovery code ──────────────────────

create table public.user_keys (
  owner_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  key_id       uuid not null,
  wrapped_dek  text not null check (wrapped_dek ~ '^v[0-9]+\.'),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger user_keys_touch before update on public.user_keys for each row execute function public.touch_updated_at();

alter table public.user_keys enable row level security;

create policy "own key" on public.user_keys
  for all using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- key_id never changes: a new recovery code only re-wraps the same key.
grant select, insert, delete on public.user_keys to authenticated;
grant update (wrapped_dek) on public.user_keys to authenticated;

-- ─── Encrypted payload on every synced table ──────────────────────────────────

alter table public.contacts  add column payload text check (payload ~ '^v[0-9]+\.');
alter table public.groups    add column payload text check (payload ~ '^v[0-9]+\.');
alter table public.movements add column payload text check (payload ~ '^v[0-9]+\.');
alter table public.expenses  add column payload text check (payload ~ '^v[0-9]+\.');

-- Encrypted rows send their readable columns as null.
alter table public.contacts  alter column name drop not null;
alter table public.groups    alter column name drop not null,
                             alter column member_ids drop not null;
alter table public.movements alter column kind drop not null,
                             alter column direction drop not null,
                             alter column amount_cents drop not null,
                             alter column concept drop not null,
                             alter column date drop not null;
alter table public.expenses  alter column concept drop not null,
                             alter column amount_cents drop not null,
                             alter column date drop not null,
                             alter column participant_ids drop not null,
                             alter column includes_me drop not null,
                             alter column split drop not null;

-- An encrypted row keeps nothing readable. This also stops app versions without encryption
-- from overwriting an encrypted row with clear data: their write is rejected.
-- (movements.receipt is left out: it only exists with 0003 and holds a random file name.)
alter table public.contacts add constraint contacts_encrypted_clear
  check (payload is null or name is null);
alter table public.groups add constraint groups_encrypted_clear
  check (payload is null or (name is null and member_ids is null));
alter table public.movements add constraint movements_encrypted_clear
  check (payload is null or (kind is null and direction is null and amount_cents is null and concept is null
    and date is null and due_date is null and method is null and note is null and group_id is null and wallet is null));
alter table public.expenses add constraint expenses_encrypted_clear
  check (payload is null or (concept is null and amount_cents is null and date is null and paid_by is null
    and participant_ids is null and includes_me is null and split is null and shares is null and note is null
    and wallet is null));

-- Deleted rows only need their id: forget what they still held in clear.
update public.contacts  set name = null where deleted_at is not null;
update public.groups    set name = null, member_ids = null where deleted_at is not null;
update public.movements set kind = null, direction = null, amount_cents = null, concept = null, date = null,
                            due_date = null, method = null, note = null, group_id = null, wallet = null
                        where deleted_at is not null;
update public.expenses  set concept = null, amount_cents = null, date = null, paid_by = null,
                            participant_ids = null, includes_me = null, split = null, shares = null, note = null,
                            wallet = null
                        where deleted_at is not null;

-- Balances are computed in the app; the server can't add up encrypted amounts.
drop view if exists public.contact_balances;
