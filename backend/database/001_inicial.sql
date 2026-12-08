-- =====================================================================
-- TVerso · Multiplayer · Script 001 (inicial)
-- Cole TUDO no Supabase: SQL Editor → New query → Run.
-- Pode rodar de novo sem problema (é idempotente).
-- =====================================================================

-- ---------- Perfis (1 por conta) ----------
create table if not exists public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  usuario text not null unique check (usuario ~ '^[a-z0-9_]{3,20}$'),
  criado_em timestamptz not null default now()
);

-- Cria o perfil automaticamente quando a conta é criada
create or replace function public.criar_perfil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfis (id, usuario)
  values (new.id, lower(new.raw_user_meta_data ->> 'usuario'));
  return new;
end;
$$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil();

-- ---------- Regiões ----------
create table if not exists public.regioes (
  id text primary key,
  nome text not null,
  pop numeric not null -- milhões de telespectadores
);

insert into public.regioes (id, nome, pop) values
  ('sp', 'São Paulo', 21), ('rj', 'Rio de Janeiro', 13), ('bh', 'Belo Horizonte', 6),
  ('bsb', 'Brasília', 4.8), ('poa', 'Porto Alegre', 4.4), ('rec', 'Recife', 4),
  ('ssa', 'Salvador', 4), ('for', 'Fortaleza', 4), ('cwb', 'Curitiba', 3.7), ('mao', 'Manaus', 2.4)
on conflict (id) do update set nome = excluded.nome, pop = excluded.pop;

-- ---------- Emissoras ----------
create table if not exists public.emissoras (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null unique references public.perfis (id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 24),
  cor text not null default '#ff4d58' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  logo text check (logo is null or char_length(logo) < 120000),
  tipo text not null check (tipo in ('aberta', 'cabo', 'dupla')),
  regiao text not null references public.regioes (id),
  numero int,
  concessao boolean not null default false,
  transmissor text,
  contrato_cabo boolean not null default false,
  no_ar boolean not null default false,
  caixa bigint not null,
  prestigio int not null default 25,
  cobertura numeric not null default 0,
  assinantes numeric not null default 0,
  criado_em timestamptz not null default now()
);

create unique index if not exists emissoras_nome_unico on public.emissoras (lower(nome));
-- Um número de canal aberto só pode ter um dono por região
create unique index if not exists emissoras_canal_regiao on public.emissoras (regiao, numero) where concessao;

-- ---------- Segurança (RLS) ----------
alter table public.perfis enable row level security;
alter table public.regioes enable row level security;
alter table public.emissoras enable row level security;

drop policy if exists "perfis visiveis" on public.perfis;
create policy "perfis visiveis" on public.perfis for select using (true);

drop policy if exists "regioes visiveis" on public.regioes;
create policy "regioes visiveis" on public.regioes for select using (true);

drop policy if exists "emissoras visiveis" on public.emissoras;
create policy "emissoras visiveis" on public.emissoras for select using (true);

drop policy if exists "dono edita a marca" on public.emissoras;
create policy "dono edita a marca" on public.emissoras for update
  using (dono = auth.uid()) with check (dono = auth.uid());

-- Todos podem ler. O dono só pode mudar cor e logo direto.
-- Dinheiro, canal, equipamentos etc. só mudam pelas funções abaixo (no servidor).
revoke all on public.perfis, public.regioes, public.emissoras from anon, authenticated;
grant select on public.perfis, public.regioes, public.emissoras to anon, authenticated;
grant update (cor, logo) on public.emissoras to authenticated;

-- ---------- Funções do jogo (rodam no servidor) ----------
create or replace function public.minha_emissora()
returns public.emissoras
language sql
stable
security definer
set search_path = public
as $$
  select * from public.emissoras where dono = auth.uid();
$$;

create or replace function public.fundar_emissora(p_nome text, p_cor text, p_logo text, p_tipo text, p_regiao text)
returns public.emissoras
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pop numeric;
  v_emissora public.emissoras;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro.'; end if;
  if exists (select 1 from public.emissoras where dono = auth.uid()) then
    raise exception 'Você já tem uma emissora.';
  end if;
  select pop into v_pop from public.regioes where id = p_regiao;
  if v_pop is null then raise exception 'Região inválida.'; end if;
  if exists (select 1 from public.emissoras where lower(nome) = lower(trim(p_nome))) then
    raise exception 'Já existe uma emissora com esse nome.';
  end if;

  insert into public.emissoras (dono, nome, cor, logo, tipo, regiao, caixa)
  values (auth.uid(), trim(p_nome), p_cor, p_logo, p_tipo, p_regiao, round(6000000 * v_pop / 13 / 1000) * 1000)
  returning * into v_emissora;
  return v_emissora;
end;
$$;

create or replace function public.comprar_concessao(p_numero int)
returns public.emissoras
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.emissoras;
  v_pop numeric;
  v_preco bigint;
begin
  select * into e from public.emissoras where dono = auth.uid() for update;
  if e.id is null then raise exception 'Funde sua emissora primeiro.'; end if;
  if e.tipo = 'cabo' then raise exception 'TV a cabo não precisa de concessão.'; end if;
  if e.concessao then raise exception 'Você já tem uma concessão.'; end if;
  if p_numero not in (2, 4, 5, 7, 9, 11, 13, 16, 22, 28, 34, 41, 47, 53) then raise exception 'Número de canal inválido.'; end if;
  if exists (select 1 from public.emissoras where regiao = e.regiao and numero = p_numero and concessao) then
    raise exception 'Esse canal já tem dono na sua região.';
  end if;
  select pop into v_pop from public.regioes where id = e.regiao;
  v_preco := round((case when p_numero <= 13 then 1800000 else 1000000 end) * v_pop / 13 / 1000) * 1000;
  if e.caixa < v_preco then raise exception 'Caixa insuficiente.'; end if;

  update public.emissoras
     set concessao = true, numero = p_numero, caixa = caixa - v_preco,
         cobertura = case when transmissor is not null and p_numero <= 13 then cobertura + 0.05 else cobertura end
   where id = e.id
  returning * into e;
  return e;
end;
$$;

create or replace function public.comprar_transmissor(p_id text)
returns public.emissoras
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.emissoras;
  v_pop numeric;
  v_preco bigint;
  v_cob numeric;
begin
  select * into e from public.emissoras where dono = auth.uid() for update;
  if e.id is null then raise exception 'Funde sua emissora primeiro.'; end if;
  if e.tipo = 'cabo' then raise exception 'TV a cabo não usa transmissor.'; end if;
  if e.transmissor is not null then raise exception 'Você já tem um transmissor.'; end if;
  case p_id
    when 'basico' then v_preco := 500000; v_cob := 0.30;
    when 'pro' then v_preco := 1100000; v_cob := 0.45;
    when 'digital' then v_preco := 2000000; v_cob := 0.60;
    else raise exception 'Transmissor inválido.';
  end case;
  select pop into v_pop from public.regioes where id = e.regiao;
  v_preco := round(v_preco * v_pop / 13 / 1000) * 1000;
  if e.caixa < v_preco then raise exception 'Caixa insuficiente.'; end if;

  update public.emissoras
     set transmissor = p_id, caixa = caixa - v_preco,
         cobertura = v_cob + case when concessao and numero <= 13 then 0.05 else 0 end
   where id = e.id
  returning * into e;
  return e;
end;
$$;

create or replace function public.contratar_operadora()
returns public.emissoras
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.emissoras;
  v_pop numeric;
  v_preco bigint;
begin
  select * into e from public.emissoras where dono = auth.uid() for update;
  if e.id is null then raise exception 'Funde sua emissora primeiro.'; end if;
  if e.tipo = 'aberta' then raise exception 'TV aberta não precisa de operadora.'; end if;
  if e.contrato_cabo then raise exception 'Contrato já assinado.'; end if;
  select pop into v_pop from public.regioes where id = e.regiao;
  v_preco := round(900000 * v_pop / 13 / 1000) * 1000;
  if e.caixa < v_preco then raise exception 'Caixa insuficiente.'; end if;

  update public.emissoras
     set contrato_cabo = true, caixa = caixa - v_preco,
         assinantes = round(v_pop * 0.25, 2),
         numero = case when tipo = 'cabo' then 30 + floor(random() * 70)::int else numero end
   where id = e.id
  returning * into e;
  return e;
end;
$$;

revoke all on function public.minha_emissora(), public.fundar_emissora(text, text, text, text, text),
  public.comprar_concessao(int), public.comprar_transmissor(text), public.contratar_operadora() from public, anon;
grant execute on function public.minha_emissora(), public.fundar_emissora(text, text, text, text, text),
  public.comprar_concessao(int), public.comprar_transmissor(text), public.contratar_operadora() to authenticated;
