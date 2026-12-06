-- One computer at a time (2026-12-06): signing in on another computer signs the earlier one out.
-- pc_claim_session(): called right after a sign-in; deletes the person's other auth sessions, which also
--   deletes their refresh tokens (refresh_tokens.session_id cascades), so the other computer can no longer
--   renew its sign-in. Returns how many other sessions were ended.
-- pc_session_ok(): the app asks this every 30 s and on focus; false when this sign-in's session no longer
--   exists (ended by a sign-in elsewhere, signed out, or expired), and the app then signs out at once
--   instead of waiting for its access token to expire.
-- The session id is the session_id claim of the caller's access token; nothing is read from the request body.

create or replace function public.pc_claim_session()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  n integer;
begin
  if uid is null or sid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  delete from auth.sessions s where s.user_id = uid and s.id <> sid;
  get diagnostics n = row_count;
  return n;
end;
$$;

create or replace function public.pc_session_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.sessions s
    where s.user_id = auth.uid()
      and s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid
  );
$$;

revoke all on function public.pc_claim_session() from public, anon;
revoke all on function public.pc_session_ok() from public, anon;
grant execute on function public.pc_claim_session() to authenticated;
grant execute on function public.pc_session_ok() to authenticated;
