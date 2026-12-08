-- =====================================================================
-- TVerso · Script 003 · Preferências da conta, save na nuvem e contas inativas
-- Rode DEPOIS do 001 e do 002: SQL Editor → New query → colar → Run.
-- Pode rodar de novo sem problema.
-- =====================================================================

-- ---------- Preferências e último acesso no perfil ----------
alter table public.perfis add column if not exists modo text check (modo in ('single', 'multi'));
alter table public.perfis add column if not exists funcao text;
alter table public.perfis add column if not exists ultimo_acesso timestamptz not null default now();

-- O dono pode mudar só as próprias preferências (o resto do perfil é protegido)
drop policy if exists "dono edita preferencias" on public.perfis;
create policy "dono edita preferencias" on public.perfis for update
  using (id = auth.uid()) with check (id = auth.uid());
grant update (modo, funcao) on public.perfis to authenticated;

-- Registra que o jogador entrou (chamado pelo jogo ao abrir e de tempos em tempos)
create or replace function public.registrar_acesso()
returns void
language sql
security definer
set search_path = public
as $$
  update public.perfis set ultimo_acesso = now() where id = auth.uid();
$$;

-- ---------- Save do single player na nuvem ----------
create table if not exists public.saves (
  dono uuid primary key references public.perfis (id) on delete cascade,
  versao int not null,
  dados jsonb not null,
  atualizado_em timestamptz not null default now(),
  check (octet_length(dados::text) < 3000000)
);

alter table public.saves enable row level security;
drop policy if exists "meu save" on public.saves;
create policy "meu save" on public.saves for all using (dono = auth.uid()) with check (dono = auth.uid());

revoke all on public.saves from anon, authenticated;
grant select, insert, update, delete on public.saves to authenticated;

-- ---------- Contas inativas ----------
-- Apaga as contas sem acesso há mais de N dias. Tudo da conta vai junto
-- (perfil, emissora online, save, amigos, mensagens, posts) e o nome de usuário fica livre.
create or replace function public.limpar_inativos(p_dias int default 90)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total int;
begin
  with apagados as (
    delete from auth.users u
     using public.perfis p
     where p.id = u.id and p.ultimo_acesso < now() - make_interval(days => p_dias)
    returning u.id
  )
  select count(*) into v_total from apagados;
  return v_total;
end;
$$;

revoke all on function public.limpar_inativos(int) from public, anon, authenticated;
revoke all on function public.registrar_acesso() from public, anon;
grant execute on function public.registrar_acesso() to authenticated;

-- Agenda a limpeza todo dia às 04:00 (UTC), usando o pg_cron do Supabase
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'tverso-limpar-inativos';
select cron.schedule('tverso-limpar-inativos', '0 4 * * *', $$select public.limpar_inativos(90)$$);
