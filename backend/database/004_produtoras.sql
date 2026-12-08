-- =====================================================================
-- TVerso · Script 004 · Produtoras, produções e propostas (multiplayer)
-- Rode DEPOIS do 001, 002 e 003: SQL Editor → New query → colar → Run.
-- Pode rodar de novo sem problema.
-- =====================================================================

-- ---------- Produtoras ----------
create table if not exists public.produtoras (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null unique references public.perfis (id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 30),
  cor text not null default '#f5c451' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  logo text check (logo is null or char_length(logo) < 120000),
  caixa bigint not null default 4000000,
  prestigio int not null default 20,
  criado_em timestamptz not null default now()
);
create unique index if not exists produtoras_nome_unico on public.produtoras (lower(nome));

-- ---------- Produções ----------
create table if not exists public.producoes (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  titulo text not null default '' check (char_length(titulo) <= 80),
  genero text not null,
  status text not null default 'rascunho' check (status in ('rascunho', 'piloto', 'oferecida', 'vendida')),
  qualidade int check (qualidade between 0 and 100),
  custo_episodio bigint,
  episodios int not null default 1 check (episodios between 1 and 200),
  duracao int not null default 45 check (duracao between 5 and 240),
  dados jsonb not null default '{}'::jsonb check (octet_length(dados::text) < 400000),
  imagem text check (imagem is null or char_length(imagem) < 300000),
  comprador uuid references public.emissoras (id) on delete set null,
  valor_episodio bigint,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists producoes_mural on public.producoes (status, atualizado_em desc);

-- ---------- Propostas de emissoras ----------
create table if not exists public.propostas (
  id uuid primary key default gen_random_uuid(),
  producao_id uuid not null references public.producoes (id) on delete cascade,
  emissora_id uuid not null references public.emissoras (id) on delete cascade,
  dono_emissora uuid not null references public.perfis (id) on delete cascade,
  valor_episodio bigint not null check (valor_episodio > 0),
  episodios int not null,
  status text not null default 'pendente' check (status in ('pendente', 'aceita', 'recusada', 'cancelada')),
  criado_em timestamptz not null default now()
);
create unique index if not exists propostas_uma_pendente on public.propostas (producao_id, emissora_id) where status = 'pendente';

-- ---------- Segurança ----------
alter table public.produtoras enable row level security;
alter table public.producoes enable row level security;
alter table public.propostas enable row level security;

drop policy if exists "produtoras visiveis" on public.produtoras;
create policy "produtoras visiveis" on public.produtoras for select using (true);
drop policy if exists "dono edita marca da produtora" on public.produtoras;
create policy "dono edita marca da produtora" on public.produtoras for update using (dono = auth.uid()) with check (dono = auth.uid());

-- Rascunhos só o dono vê; pilotos, produções à venda e vendidas aparecem no mural para todos
drop policy if exists "ver producoes" on public.producoes;
create policy "ver producoes" on public.producoes for select using (dono = auth.uid() or status <> 'rascunho');
drop policy if exists "criar producao" on public.producoes;
create policy "criar producao" on public.producoes for insert with check (dono = auth.uid() and status = 'rascunho');
drop policy if exists "editar rascunho" on public.producoes;
create policy "editar rascunho" on public.producoes for update using (dono = auth.uid() and status = 'rascunho') with check (dono = auth.uid() and status = 'rascunho');
drop policy if exists "apagar producao" on public.producoes;
create policy "apagar producao" on public.producoes for delete using (dono = auth.uid() and status <> 'vendida');

drop policy if exists "ver propostas" on public.propostas;
create policy "ver propostas" on public.propostas for select using (
  dono_emissora = auth.uid() or exists (select 1 from public.producoes p where p.id = producao_id and p.dono = auth.uid())
);

revoke all on public.produtoras, public.producoes, public.propostas from anon, authenticated;
grant select on public.produtoras, public.producoes to anon, authenticated;
grant update (cor, logo) on public.produtoras to authenticated;
grant insert (titulo, genero, episodios, duracao, dados, imagem, qualidade) on public.producoes to authenticated;
grant update (titulo, genero, episodios, duracao, dados, imagem, qualidade, atualizado_em) on public.producoes to authenticated;
grant delete on public.producoes to authenticated;
grant select on public.propostas to authenticated;

-- ---------- Funções (rodam no servidor) ----------
create or replace function public.fundar_produtora(p_nome text, p_cor text, p_logo text)
returns public.produtoras
language plpgsql security definer set search_path = public
as $$
declare v public.produtoras;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro.'; end if;
  if exists (select 1 from public.produtoras where dono = auth.uid()) then raise exception 'Você já tem uma produtora.'; end if;
  if exists (select 1 from public.produtoras where lower(nome) = lower(trim(p_nome))) then raise exception 'Já existe uma produtora com esse nome.'; end if;
  insert into public.produtoras (dono, nome, cor, logo) values (auth.uid(), trim(p_nome), p_cor, p_logo) returning * into v;
  return v;
end;
$$;

-- Custo de 1 episódio calculado no servidor a partir da ficha técnica
create or replace function public.custo_producao(d jsonb, p_duracao int)
returns bigint
language sql immutable
as $$
  select (round((
      p_duracao * 2500
    + coalesce(jsonb_array_length(d -> 'cenarios'), 0) * 12000
    + case coalesce((d ->> 'efeitos')::int, 1) when 3 then 160000 when 2 then 70000 else 20000 end
    + coalesce((d ->> 'locacoes')::int, 0) * 30000
    + coalesce((select sum(coalesce((c ->> 'cache')::bigint, 20000)) from jsonb_array_elements(coalesce(d -> 'personagens', '[]'::jsonb)) c where c ->> 'atorId' is not null), 0)
    + coalesce((d ->> 'diretorCache')::bigint, 25000)
  ) / 1000) * 1000)::bigint;
$$;

create or replace function public.produzir_piloto(p_id uuid)
returns public.producoes
language plpgsql security definer set search_path = public
as $$
declare
  p public.producoes;
  pr public.produtoras;
  v_custo bigint;
begin
  select * into p from public.producoes where id = p_id and dono = auth.uid() for update;
  if p.id is null then raise exception 'Produção não encontrada.'; end if;
  if p.status <> 'rascunho' then raise exception 'O piloto já foi produzido.'; end if;
  if trim(p.titulo) = '' then raise exception 'Dê um título à produção.'; end if;
  if coalesce(trim(p.dados ->> 'roteiro'), '') = '' then raise exception 'Escreva ou encomende o roteiro do piloto.'; end if;
  if (p.dados ->> 'diretorId') is null then raise exception 'Contrate um diretor.'; end if;
  select * into pr from public.produtoras where dono = auth.uid() for update;
  if pr.id is null then raise exception 'Funde sua produtora primeiro.'; end if;
  v_custo := public.custo_producao(p.dados, p.duracao);
  if pr.caixa < v_custo then raise exception 'Caixa insuficiente para o piloto.'; end if;
  update public.produtoras set caixa = caixa - v_custo where id = pr.id;
  update public.producoes
     set status = 'piloto', custo_episodio = v_custo, qualidade = greatest(5, least(98, coalesce(qualidade, 20))), atualizado_em = now()
   where id = p.id
  returning * into p;
  return p;
end;
$$;

create or replace function public.oferecer_producao(p_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  update public.producoes set status = 'oferecida', atualizado_em = now()
   where id = p_id and dono = auth.uid() and status = 'piloto';
  if not found then raise exception 'Produza o piloto primeiro.'; end if;
end;
$$;

create or replace function public.fazer_proposta(p_producao uuid, p_valor bigint)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  e public.emissoras;
  p public.producoes;
begin
  select * into e from public.emissoras where dono = auth.uid();
  if e.id is null then raise exception 'Você precisa ter uma emissora para fazer propostas.'; end if;
  select * into p from public.producoes where id = p_producao;
  if p.id is null or p.status <> 'oferecida' then raise exception 'Essa produção não está à venda.'; end if;
  if p.dono = auth.uid() then raise exception 'Você não pode comprar a sua própria produção.'; end if;
  if p_valor < 1000 then raise exception 'Valor muito baixo.'; end if;
  if e.caixa < p_valor * p.episodios then raise exception 'Sua emissora não tem caixa para essa proposta.'; end if;
  insert into public.propostas (producao_id, emissora_id, dono_emissora, valor_episodio, episodios)
  values (p.id, e.id, auth.uid(), p_valor, p.episodios)
  on conflict (producao_id, emissora_id) where status = 'pendente' do update set valor_episodio = excluded.valor_episodio, criado_em = now();
end;
$$;

create or replace function public.aceitar_proposta(p_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  pr public.propostas;
  p public.producoes;
  e public.emissoras;
  v_total bigint;
begin
  select * into pr from public.propostas where id = p_id and status = 'pendente' for update;
  if pr.id is null then raise exception 'Proposta indisponível.'; end if;
  select * into p from public.producoes where id = pr.producao_id and dono = auth.uid() for update;
  if p.id is null then raise exception 'Essa produção não é sua.'; end if;
  if p.status <> 'oferecida' then raise exception 'Essa produção não está mais à venda.'; end if;
  select * into e from public.emissoras where id = pr.emissora_id for update;
  v_total := pr.valor_episodio * pr.episodios;
  if e.caixa < v_total then
    update public.propostas set status = 'cancelada' where id = pr.id;
    raise exception 'A emissora não tem mais caixa para pagar. Proposta cancelada.';
  end if;
  update public.emissoras set caixa = caixa - v_total where id = e.id;
  update public.produtoras
     set caixa = caixa + v_total - coalesce(p.custo_episodio, 0) * (p.episodios - 1),
         prestigio = least(100, prestigio + 3)
   where dono = auth.uid();
  update public.producoes set status = 'vendida', comprador = e.id, valor_episodio = pr.valor_episodio, atualizado_em = now() where id = p.id;
  update public.propostas set status = 'aceita' where id = pr.id;
  update public.propostas set status = 'recusada' where producao_id = p.id and status = 'pendente';
end;
$$;

create or replace function public.responder_proposta(p_id uuid, p_acao text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if p_acao = 'recusar' then
    update public.propostas pr set status = 'recusada'
     where pr.id = p_id and pr.status = 'pendente'
       and exists (select 1 from public.producoes p where p.id = pr.producao_id and p.dono = auth.uid());
  elsif p_acao = 'cancelar' then
    update public.propostas set status = 'cancelada' where id = p_id and status = 'pendente' and dono_emissora = auth.uid();
  else
    raise exception 'Ação inválida.';
  end if;
  if not found then raise exception 'Proposta indisponível.'; end if;
end;
$$;

revoke all on function public.fundar_produtora(text, text, text), public.produzir_piloto(uuid), public.oferecer_producao(uuid),
  public.fazer_proposta(uuid, bigint), public.aceitar_proposta(uuid), public.responder_proposta(uuid, text) from public, anon;
grant execute on function public.fundar_produtora(text, text, text), public.produzir_piloto(uuid), public.oferecer_producao(uuid),
  public.fazer_proposta(uuid, bigint), public.aceitar_proposta(uuid), public.responder_proposta(uuid, text) to authenticated;
