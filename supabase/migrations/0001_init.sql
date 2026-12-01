-- Per-IP daily AI call counter (cost guard for the edge functions).
create table if not exists public.ai_usage (
  day date not null default current_date,
  ip text not null,
  n int not null default 0,
  primary key (day, ip)
);
alter table public.ai_usage enable row level security; -- no policies: only the service role touches it

create or replace function public.ai_hit(p_ip text) returns int
language sql security definer set search_path = public as $$
  insert into ai_usage (day, ip, n) values (current_date, p_ip, 1)
  on conflict (day, ip) do update set n = ai_usage.n + 1
  returning n;
$$;
revoke all on function public.ai_hit(text) from public, anon, authenticated;
