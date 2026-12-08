-- TVerso · 005 · Multiplayer jogável (fase 2b)
-- Rode depois do 001, 002, 003 e 004. Pode rodar de novo sem problema.
--
-- Como funciona:
-- * Cada jogador simula a própria emissora no aparelho (mesmo motor do single), com o relógio real.
-- * A grade da semana é publicada no servidor (grade_pub). O aparelho de cada jogador baixa a grade
--   das outras emissoras da região e calcula a disputa de audiência com elas, minuto a minuto.
-- * O dinheiro de verdade fica no servidor: o aparelho envia o resultado (receitas - custos) e o
--   servidor aceita dentro de um limite por hora jogada, para ninguém inventar dinheiro.
-- * O save do multiplayer (acervo, grade, contratos) fica na tabela saves, separado do single.

-- ---------- saves: um por modo ----------
alter table public.saves add column if not exists modo text not null default 'single';
do $$
begin
  if exists (select 1 from pg_constraint where conname = 'saves_pkey' and conrelid = 'public.saves'::regclass)
     and (select count(*) from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
          where i.indrelid = 'public.saves'::regclass and i.indisprimary) = 1 then
    alter table public.saves drop constraint saves_pkey;
    alter table public.saves add primary key (dono, modo);
  end if;
end $$;
alter table public.saves drop constraint if exists saves_modo_valido;
alter table public.saves add constraint saves_modo_valido check (modo in ('single', 'multi'));

-- ---------- emissoras: grade publicada e números do jogo ----------
alter table public.emissoras add column if not exists grade_pub jsonb;
alter table public.emissoras add column if not exists grade_horas int not null default 0;
alter table public.emissoras add column if not exists aud_pub numeric not null default 0;
alter table public.emissoras add column if not exists aud_semana numeric not null default 0;
alter table public.emissoras add column if not exists trofeus int not null default 0;
alter table public.emissoras add column if not exists ultimo_sync timestamptz not null default now();
alter table public.emissoras drop constraint if exists emissoras_grade_tamanho;
alter table public.emissoras add constraint emissoras_grade_tamanho check (grade_pub is null or octet_length(grade_pub::text) < 250000);

create index if not exists emissoras_regiao on public.emissoras (regiao);

-- ---------- publicar a grade ----------
create or replace function public.publicar_grade(p_grade jsonb, p_horas int)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if jsonb_typeof(p_grade) <> 'array' or jsonb_array_length(p_grade) <> 7 then
    raise exception 'Grade inválida.';
  end if;
  update public.emissoras
     set grade_pub = p_grade, grade_horas = greatest(0, least(168, coalesce(p_horas, 0)))
   where dono = auth.uid();
  if not found then raise exception 'Funde sua emissora primeiro.'; end if;
end $$;

-- ---------- entrar no ar ----------
create or replace function public.colocar_no_ar()
returns public.emissoras
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.emissoras;
begin
  select * into e from public.emissoras where dono = auth.uid() for update;
  if e.id is null then raise exception 'Funde sua emissora primeiro.'; end if;
  if e.no_ar then return e; end if;
  if e.tipo in ('aberta', 'dupla') and not e.concessao then raise exception 'Falta a concessão de canal.'; end if;
  if e.tipo in ('aberta', 'dupla') and e.transmissor is null then raise exception 'Falta o transmissor.'; end if;
  if e.tipo in ('cabo', 'dupla') and not e.contrato_cabo then raise exception 'Falta o contrato com a operadora de cabo.'; end if;
  if e.grade_horas < 84 then raise exception 'A grade precisa de pelo menos 84 horas na semana (tem %).', e.grade_horas; end if;
  update public.emissoras set no_ar = true, ultimo_sync = now() where id = e.id returning * into e;
  return e;
end $$;

-- ---------- resultado do jogo (dinheiro, audiência, prestígio, alcance) ----------
-- p_delta: quanto o caixa mudou no aparelho desde o último envio (pode ser negativo).
-- O ganho aceito é limitado por hora desde o último envio (até 3 dias, como o jogo).
create or replace function public.sincronizar_emissora(
  p_delta bigint, p_aud numeric, p_aud_semana numeric, p_prestigio int, p_cobertura numeric, p_assinantes numeric, p_trofeus int
)
returns public.emissoras
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.emissoras;
  v_pop numeric;
  v_horas numeric;
  v_max bigint;
  v_delta bigint;
begin
  select * into e from public.emissoras where dono = auth.uid() for update;
  if e.id is null then raise exception 'Funde sua emissora primeiro.'; end if;
  select pop into v_pop from public.regioes where id = e.regiao;
  v_horas := least(72, greatest(0.02, extract(epoch from (now() - e.ultimo_sync)) / 3600));
  -- teto de lucro: R$ 6 milhões por hora no Rio (proporcional ao tamanho da região)
  v_max := round(6000000 * v_pop / 13 * v_horas);
  v_delta := greatest(-5000000000, least(coalesce(p_delta, 0), v_max));
  if not e.no_ar then v_delta := least(v_delta, 0); end if;

  update public.emissoras
     set caixa = caixa + v_delta,
         aud_pub = greatest(0, least(100, coalesce(p_aud, 0))),
         aud_semana = greatest(0, least(100, coalesce(p_aud_semana, 0))),
         prestigio = greatest(0, least(100, greatest(prestigio - 5, least(prestigio + 5, coalesce(p_prestigio, prestigio))))),
         -- alcance só cresce aos poucos (expansão de antenas e campanhas custam dinheiro no jogo)
         cobertura = case when e.tipo = 'cabo' or e.transmissor is null then cobertura
                          else greatest(cobertura, least(1, cobertura + 0.03 * v_horas, coalesce(p_cobertura, cobertura))) end,
         assinantes = case when e.tipo = 'aberta' or not e.contrato_cabo then assinantes
                           else greatest(0, least(v_pop * 0.66, greatest(assinantes * 0.8, least(assinantes * (1 + 0.05 * v_horas) + 0.02, coalesce(p_assinantes, assinantes))))) end,
         trofeus = greatest(trofeus, least(trofeus + 11, coalesce(p_trofeus, trofeus))),
         ultimo_sync = now()
   where id = e.id
  returning * into e;
  return e;
end $$;

revoke all on function public.publicar_grade(jsonb, int), public.colocar_no_ar(),
  public.sincronizar_emissora(bigint, numeric, numeric, int, numeric, numeric, int) from public, anon;
grant execute on function public.publicar_grade(jsonb, int), public.colocar_no_ar(),
  public.sincronizar_emissora(bigint, numeric, numeric, int, numeric, numeric, int) to authenticated;
