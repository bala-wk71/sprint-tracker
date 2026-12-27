-- 20261227000001_mcp_tokens.sql
--
-- Personal access keys for /api/mcp, for an assistant that runs on its own on
-- another machine and can't do OAuth's browser sign-in or hourly renewals.
--
-- Only a SHA-256 hash of each key is stored; the key itself is shown once when
-- it is made. `token_prefix` is the first few characters, kept so the Settings
-- list can tell keys apart.
--
-- A request with a key runs as its owner under the ordinary RLS policies, not
-- the service role: /api/mcp asks mcp_token_owner() who the key belongs to,
-- then mints a short-lived user JWT for that owner. mcp_token_owner() is the
-- only way to read this table without being its owner, and it answers only
-- for the exact hash of a live key.

create table if not exists public.mcp_tokens (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references public.users(id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 1 and 80),
  token_hash    text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  token_prefix  text not null check (char_length(token_prefix) between 4 and 24),
  scopes        text[] not null default '{read}'
                check (
                  cardinality(scopes) >= 1
                  and scopes <@ array['read', 'log', 'notes:write']::text[]
                ),
  last_used_at  timestamptz,
  revoked_at    timestamptz,
  created_at    timestamptz not null default now()
);

create index if not exists mcp_tokens_owner_idx
  on public.mcp_tokens (owner_id, created_at desc);

alter table public.mcp_tokens enable row level security;

-- The owner lists, creates and revokes their own keys. There is no update of
-- the hash or the scopes from the app: a key with different rights is a new
-- key. Revoking is an update of revoked_at, and the column grant below is the
-- only update anyone gets.
create policy "owner_select_mcp_tokens" on public.mcp_tokens
  for select to authenticated using (owner_id = (select auth.uid()));

create policy "owner_insert_mcp_tokens" on public.mcp_tokens
  for insert to authenticated with check (owner_id = (select auth.uid()));

create policy "owner_update_mcp_tokens" on public.mcp_tokens
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "owner_delete_mcp_tokens" on public.mcp_tokens
  for delete to authenticated using (owner_id = (select auth.uid()));

revoke all on public.mcp_tokens from anon, authenticated;
grant select (id, owner_id, name, token_prefix, scopes, last_used_at, revoked_at, created_at)
  on public.mcp_tokens to authenticated;
grant insert (owner_id, name, token_hash, token_prefix, scopes)
  on public.mcp_tokens to authenticated;
grant update (revoked_at) on public.mcp_tokens to authenticated;
grant delete on public.mcp_tokens to authenticated;

-- Who a key belongs to, for /api/mcp. Called before anyone is signed in, so
-- it runs as definer, but it reveals nothing without the hash of a live key:
-- no listing, no partial match, and the hash never comes back out. Marks the
-- key used, at most once a minute so a busy assistant doesn't write on every
-- call.
create or replace function public.mcp_token_owner(p_token_hash text)
returns table (token_id uuid, owner_id uuid, scopes text[])
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    return;
  end if;

  return query
  update public.mcp_tokens t
     set last_used_at = now()
   where t.token_hash = p_token_hash
     and t.revoked_at is null
     and (t.last_used_at is null or t.last_used_at < now() - interval '1 minute')
  returning t.id, t.owner_id, t.scopes;

  if not found then
    return query
    select t.id, t.owner_id, t.scopes
      from public.mcp_tokens t
     where t.token_hash = p_token_hash
       and t.revoked_at is null;
  end if;
end;
$$;

revoke all on function public.mcp_token_owner(text) from public;
grant execute on function public.mcp_token_owner(text) to anon, authenticated;
