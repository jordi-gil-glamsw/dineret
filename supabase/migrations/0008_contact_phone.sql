-- Pagaret · phone number of each person (picked from the address book or typed in).
-- Run after 0007_encryption.sql, BEFORE shipping an app version that syncs phones
-- (the app always sends this column).
--
-- Stored as the international number in digits, country calling code included and no "+"
-- (E.164 without the plus, e.g. 34612345678), ready for https://wa.me/<phone>.
-- null = no phone, so rows written by older app versions stay valid.

alter table public.contacts
  add column phone text check (phone ~ '^[1-9][0-9]{7,14}$');

-- An encrypted row keeps nothing readable: the phone travels inside `payload` too.
alter table public.contacts drop constraint contacts_encrypted_clear;
alter table public.contacts add constraint contacts_encrypted_clear
  check (payload is null or (name is null and phone is null));
