-- TVerso · 008 · Operadoras de cabo e streamings no multiplayer
-- Rode depois do 001 a 007. Pode rodar de novo sem problema.
--
-- Como funciona:
-- * Cada jogador pode ter UMA rede (operadora de cabo ou streaming) no multiplayer, além da emissora.
-- * A rede roda no aparelho do dono (mesmo motor do single) e publica aqui os números que os outros
--   jogadores precisam ver: clientes, avaliação, qualidade da rede, preço e a falha em andamento.
-- * Emissoras de cabo escolhem em qual operadora de jogador transmitem (emissoras.operadora).
--   Quando a rede do dono cai, o sinal das emissoras ligadas a ela cai junto, no aparelho de todos.
-- * O dinheiro da rede fica no servidor, com teto de lucro por hora (como nas emissoras).

create table if not exists public.redes (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null unique references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('cabo', 'streaming')),
  nome text not null check (char_length(nome) between 2 and 40),
  cor text not null default '#2563eb' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  logo text check (logo is null or char_length(logo) < 20000),
  regiao text not null references public.regioes (id),
  clientes numeric not null default 0,
  avaliacao numeric not null default 3.8,
  qualidade numeric not null default 80,
  preco int not null default 0,
  evento jsonb,
  caixa bigint not null default 0,
  ultimo_sync timestamptz not null default now(),
  criado_em timestamptz not null default now()
);
create unique index if not exists redes_nome_unico on public.redes (lower(nome));
create index if not exists redes_regiao on public.redes (regiao);
alter table public.redes drop constraint if exists redes_evento_tamanho;
alter table public.redes add constraint redes_evento_tamanho check (evento is null or octet_length(evento::text) < 2000);

alter table public.redes enable row level security;
drop policy if exists redes_ler on public.redes;
create policy redes_ler on public.redes for select to authenticated using (true);
grant select on public.redes to authenticated;
-- sem insert/update/delete direto: só pelas funções abaixo

-- emissoras: em qual operadora de jogador transmitem
alter table public.emissoras add column if not exists operadora uuid references public.redes (id) on delete set null;

-- saves: novo modo para a rede do multiplayer
alter table public.saves drop constraint if exists saves_modo_valido;
alter table public.saves add constraint saves_modo_valido check (modo in ('single', 'multi', 'rede'));

-- ---------- fundar ----------
create or replace function public.fundar_rede(p_tipo text, p_nome text, p_cor text, p_logo text, p_regiao text)
returns public.redes
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.redes;
  v_pop numeric;
begin
  if auth.uid() is null then raise exception 'Faça login.'; end if;
  if exists (select 1 from public.redes where dono = auth.uid()) then raise exception 'Você já tem uma rede.'; end if;
  select pop into v_pop from public.regioes where id = p_regiao;
  if v_pop is null then raise exception 'Região inválida.'; end if;
  insert into public.redes (dono, tipo, nome, cor, logo, regiao, clientes, caixa, preco)
  values (auth.uid(), p_tipo, trim(p_nome), p_cor, nullif(p_logo, ''), p_regiao,
          round(v_pop * 0.03, 2), round(25000000 * v_pop / 13 / 1000) * 1000, case when p_tipo = 'cabo' then 119 else 34 end)
  returning * into r;
  return r;
end $$;

-- ---------- sincronizar ----------
-- p_delta: quanto o caixa da rede mudou no aparelho desde o último envio.
create or replace function public.sincronizar_rede(
  p_delta bigint, p_clientes numeric, p_avaliacao numeric, p_qualidade numeric, p_preco int, p_evento jsonb
)
returns public.redes
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.redes;
  v_pop numeric;
  v_horas numeric;
  v_max bigint;
  v_delta bigint;
begin
  select * into r from public.redes where dono = auth.uid() for update;
  if r.id is null then raise exception 'Funde sua rede primeiro.'; end if;
  select pop into v_pop from public.regioes where id = r.regiao;
  v_horas := least(72, greatest(0.02, extract(epoch from (now() - r.ultimo_sync)) / 3600));
  -- teto de lucro: R$ 3 milhões por hora no Rio (proporcional à região)
  v_max := round(3000000 * v_pop / 13 * v_horas);
  v_delta := greatest(-5000000000, least(coalesce(p_delta, 0), v_max));
  update public.redes
     set caixa = caixa + v_delta,
         -- clientes crescem aos poucos (no máximo 4% por hora + 20 mil) e nunca passam da região
         clientes = greatest(0, least(v_pop * 0.7, least(clientes * (1 + 0.04 * v_horas) + 0.02, coalesce(p_clientes, clientes)))),
         avaliacao = greatest(1, least(5, coalesce(p_avaliacao, avaliacao))),
         qualidade = greatest(0, least(100, coalesce(p_qualidade, qualidade))),
         preco = greatest(0, least(999, coalesce(p_preco, preco))),
         evento = case when p_evento is null or jsonb_typeof(p_evento) = 'object' then p_evento else evento end,
         ultimo_sync = now()
   where id = r.id
  returning * into r;
  return r;
end $$;

-- ---------- emissora escolhe a operadora ----------
create or replace function public.escolher_operadora(p_rede uuid)
returns public.emissoras
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.emissoras;
  r public.redes;
begin
  select * into e from public.emissoras where dono = auth.uid() for update;
  if e.id is null then raise exception 'Funde sua emissora primeiro.'; end if;
  if p_rede is not null then
    select * into r from public.redes where id = p_rede;
    if r.id is null then raise exception 'Operadora não encontrada.'; end if;
    if r.tipo <> 'cabo' then raise exception 'Escolha uma operadora de cabo.'; end if;
    if r.regiao <> e.regiao then raise exception 'A operadora precisa ser da sua região.'; end if;
  end if;
  update public.emissoras set operadora = p_rede where id = e.id returning * into e;
  return e;
end $$;

revoke all on function public.fundar_rede(text, text, text, text, text),
  public.sincronizar_rede(bigint, numeric, numeric, numeric, int, jsonb),
  public.escolher_operadora(uuid) from public, anon;
grant execute on function public.fundar_rede(text, text, text, text, text),
  public.sincronizar_rede(bigint, numeric, numeric, numeric, int, jsonb),
  public.escolher_operadora(uuid) to authenticated;
