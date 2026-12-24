-- Kiss Bank without the service role: every read and write goes through
-- these SECURITY DEFINER functions, called with the user's own session.
-- Who the recipient and giver are lives in love_config, filled in by hand
-- (the repo is public, so no email is written here).

create table public.love_config (
  id smallint primary key default 1 check (id = 1),
  recipient_email text not null,
  giver_email text not null
);
alter table public.love_config enable row level security;
revoke all on public.love_config from anon, authenticated;

create or replace function public.kiss_bank_state()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  cfg public.love_config;
  v_role text;
  rid uuid;
begin
  select * into cfg from public.love_config where id = 1;
  if cfg is null or me = '' then return null; end if;

  if me = lower(cfg.recipient_email) then
    v_role := 'recipient';
    rid := auth.uid();
    -- Opening deposits and the three wishes, put in place once.
    insert into public.kiss_ledger (recipient_id, kind, amount, note, dedupe_key, created_at)
    values
      (rid, 'deposit', 16800, 'Saved before your birthday', rid || ':saved-before', '2026-12-23T18:30:00Z'),
      (rid, 'deposit', 10000, 'Birthday deposit from Bala', rid || ':birthday-2026', '2026-12-23T18:30:01Z')
    on conflict (dedupe_key) do nothing;
    insert into public.birthday_wishes (recipient_id, slot, expires_at)
    select rid, s, '2026-12-24T23:59:59+05:30' from generate_series(1, 3) s
    on conflict (recipient_id, slot) do nothing;
  elsif me = lower(cfg.giver_email) then
    v_role := 'giver';
    select u.id into rid from public.users u where lower(u.email) = lower(cfg.recipient_email);
    if rid is null then return jsonb_build_object('role', v_role, 'ready', false); end if;
  else
    return null;
  end if;

  return jsonb_build_object(
    'role', v_role,
    'ready', true,
    'balance', (select coalesce(sum(amount), 0) from public.kiss_ledger where recipient_id = rid),
    'claimedTotal', (select coalesce(-sum(amount), 0) from public.kiss_ledger where recipient_id = rid and kind = 'claim'),
    'recent', coalesce((
      select jsonb_agg(r order by r.created_at desc) from (
        select id, kind, amount, note, created_at from public.kiss_ledger
        where recipient_id = rid order by created_at desc limit 12
      ) r), '[]'::jsonb),
    'wishes', coalesce((
      select jsonb_agg(w order by w.slot) from (
        select slot, wish, used_at, expires_at from public.birthday_wishes
        where recipient_id = rid
      ) w), '[]'::jsonb)
  );
end;
$$;

create or replace function public.kiss_claim()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  state jsonb := public.kiss_bank_state();
begin
  if state is null or state ->> 'role' <> 'recipient' then
    raise exception 'not_recipient';
  end if;
  if (state ->> 'balance')::int <= 0 then
    raise exception 'bank_empty';
  end if;
  insert into public.kiss_ledger (recipient_id, kind, amount, note)
  values (auth.uid(), 'claim', -1, 'Claimed a kiss');
  return public.kiss_bank_state();
end;
$$;

create or replace function public.kiss_use_wish(p_slot int, p_text text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  state jsonb := public.kiss_bank_state();
  txt text := btrim(coalesce(p_text, ''));
begin
  if state is null or state ->> 'role' <> 'recipient' then
    raise exception 'not_recipient';
  end if;
  if txt = '' or char_length(txt) > 500 or p_slot not between 1 and 3 then
    raise exception 'bad_wish';
  end if;
  update public.birthday_wishes
     set wish = txt, used_at = now()
   where recipient_id = auth.uid() and slot = p_slot
     and used_at is null and expires_at > now();
  if not found then raise exception 'wish_closed'; end if;
  return public.kiss_bank_state();
end;
$$;

revoke all on function public.kiss_bank_state() from public, anon;
revoke all on function public.kiss_claim() from public, anon;
revoke all on function public.kiss_use_wish(int, text) from public, anon;
grant execute on function public.kiss_bank_state() to authenticated;
grant execute on function public.kiss_claim() to authenticated;
grant execute on function public.kiss_use_wish(int, text) to authenticated;
