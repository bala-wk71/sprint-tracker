-- Kiss Bank and birthday wishes: a personal gift for one account.
-- Who the recipient and the giver are is set by server env vars, never here
-- (the repo is public). Rows are written only by the server with the service
-- role after it has checked the caller's email, so there are no write policies.

create table public.kiss_ledger (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('deposit', 'claim')),
  amount integer not null check (amount <> 0),
  note text not null check (char_length(note) between 1 and 200),
  -- Seeded deposits carry a key so a second page load can't add them twice.
  dedupe_key text unique,
  created_at timestamptz not null default now()
);

create index kiss_ledger_recipient_idx
  on public.kiss_ledger (recipient_id, created_at desc);

create table public.birthday_wishes (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  wish text check (char_length(wish) between 1 and 500),
  used_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (recipient_id, slot)
);

alter table public.kiss_ledger enable row level security;
alter table public.birthday_wishes enable row level security;

create policy "Recipients read their own kisses"
  on public.kiss_ledger for select to authenticated
  using (recipient_id = (select auth.uid()));

create policy "Recipients read their own wishes"
  on public.birthday_wishes for select to authenticated
  using (recipient_id = (select auth.uid()));
