-- TVerso · 009 · Pacotes de cabo por proposta/convite e multissinal no multiplayer
-- Rode depois do 001 a 008. Pode rodar de novo sem problema.
--
-- * Operadora de jogador convida emissoras para o pacote, ou a emissora envia proposta para a operadora.
--   O outro lado aceita ou recusa. Aceitando, o canal passa a ser transmitido por aquela operadora.
-- * Multissinal: TV aberta vira aberta + cabo (para entrar num pacote) e TV a cabo vira aberta + cabo
--   (depois compra concessão e transmissor). O conteúdo do canal não muda.
-- * A rede (operadora/streaming) do jogador começa do zero: sem clientes.

-- ---------- rede começa do zero ----------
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
          0, round(25000000 * v_pop / 13 / 1000) * 1000, case when p_tipo = 'cabo' then 79 else 25 end)
  returning * into r;
  return r;
end $$;

-- ---------- propostas de pacote ----------
create table if not exists public.propostas_pacote (
  id uuid primary key default gen_random_uuid(),
  rede uuid not null references public.redes (id) on delete cascade,
  emissora uuid not null references public.emissoras (id) on delete cascade,
  de text not null check (de in ('rede', 'emissora')),
  valor numeric not null default 0 check (valor >= 0 and valor <= 20),
  status text not null default 'aberta' check (status in ('aberta', 'aceita', 'recusada', 'cancelada')),
  criado_em timestamptz not null default now(),
  respondido_em timestamptz
);
create unique index if not exists propostas_pacote_uma_aberta on public.propostas_pacote (rede, emissora) where status = 'aberta';
create index if not exists propostas_pacote_rede on public.propostas_pacote (rede);
create index if not exists propostas_pacote_emissora on public.propostas_pacote (emissora);

alter table public.propostas_pacote enable row level security;
grant select on public.propostas_pacote to authenticated;
drop policy if exists propostas_pacote_ler on public.propostas_pacote;
create policy propostas_pacote_ler on public.propostas_pacote for select to authenticated using (
  exists (select 1 from public.redes r where r.id = rede and r.dono = auth.uid())
  or exists (select 1 from public.emissoras e where e.id = emissora and e.dono = auth.uid())
);

-- quem chama é a operadora (dona da rede) ou a emissora
create or replace function public.propor_pacote(p_rede uuid, p_emissora uuid, p_valor numeric)
returns public.propostas_pacote
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.redes;
  e public.emissoras;
  v_de text;
  p public.propostas_pacote;
begin
  select * into r from public.redes where id = p_rede;
  select * into e from public.emissoras where id = p_emissora;
  if r.id is null or e.id is null then raise exception 'Operadora ou emissora não encontrada.'; end if;
  if r.tipo <> 'cabo' then raise exception 'Só operadoras de cabo têm pacote de canais.'; end if;
  if r.regiao <> e.regiao then raise exception 'A operadora e a emissora precisam ser da mesma região.'; end if;
  if r.dono = auth.uid() then v_de := 'rede';
  elsif e.dono = auth.uid() then v_de := 'emissora';
  else raise exception 'Sem permissão.'; end if;
  if v_de = 'emissora' and e.tipo = 'aberta' then raise exception 'Ative o multissinal (aberta + cabo) antes de propor.'; end if;
  if e.operadora = r.id then raise exception 'Esse canal já está no pacote.'; end if;
  if (select count(*) from public.propostas_pacote x where x.status = 'aberta'
        and ((v_de = 'rede' and x.rede = r.id) or (v_de = 'emissora' and x.emissora = e.id))) >= 20 then
    raise exception 'Muitas propostas abertas. Espere as respostas.';
  end if;
  insert into public.propostas_pacote (rede, emissora, de, valor)
  values (r.id, e.id, v_de, greatest(0, least(20, coalesce(p_valor, 0))))
  returning * into p;
  return p;
end $$;

-- o outro lado responde
create or replace function public.responder_pacote(p_id uuid, p_aceitar boolean)
returns public.propostas_pacote
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.propostas_pacote;
  r public.redes;
  e public.emissoras;
  v_pop numeric;
begin
  select * into p from public.propostas_pacote where id = p_id for update;
  if p.id is null or p.status <> 'aberta' then raise exception 'Proposta não está mais aberta.'; end if;
  select * into r from public.redes where id = p.rede;
  select * into e from public.emissoras where id = p.emissora for update;
  if (p.de = 'rede' and e.dono <> auth.uid()) or (p.de = 'emissora' and r.dono <> auth.uid()) then
    raise exception 'Só o outro lado pode responder.';
  end if;
  if p_aceitar then
    if e.tipo = 'aberta' then raise exception 'Ative o multissinal (aberta + cabo) antes de aceitar.'; end if;
    select pop into v_pop from public.regioes where id = e.regiao;
    update public.emissoras
       set operadora = r.id,
           contrato_cabo = true,
           assinantes = greatest(assinantes, round(v_pop * 0.05, 2)),
           numero = case when tipo = 'cabo' and numero is null then 30 + floor(random() * 70)::int else numero end
     where id = e.id;
    update public.propostas_pacote set status = 'aceita', respondido_em = now() where id = p.id returning * into p;
  else
    update public.propostas_pacote set status = 'recusada', respondido_em = now() where id = p.id returning * into p;
  end if;
  return p;
end $$;

create or replace function public.cancelar_pacote(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.propostas_pacote x set status = 'cancelada', respondido_em = now()
   where x.id = p_id and x.status = 'aberta'
     and ((x.de = 'rede' and exists (select 1 from public.redes r where r.id = x.rede and r.dono = auth.uid()))
       or (x.de = 'emissora' and exists (select 1 from public.emissoras e where e.id = x.emissora and e.dono = auth.uid())));
end $$;

-- operadora tira um canal do pacote
create or replace function public.remover_do_pacote(p_emissora uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.emissoras set operadora = null
   where id = p_emissora and operadora in (select id from public.redes where dono = auth.uid());
end $$;

-- emissora só escolhe sair da operadora do jogador (entrar é por proposta)
create or replace function public.escolher_operadora(p_rede uuid)
returns public.emissoras
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.emissoras;
begin
  if p_rede is not null then raise exception 'Para entrar numa operadora de jogador, envie uma proposta.'; end if;
  update public.emissoras set operadora = null where dono = auth.uid() returning * into e;
  if e.id is null then raise exception 'Funde sua emissora primeiro.'; end if;
  return e;
end $$;

-- ---------- multissinal ----------
create or replace function public.expandir_emissora(p_para text)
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
  if not ((p_para = 'cabo' and e.tipo = 'aberta') or (p_para = 'aberta' and e.tipo = 'cabo')) then
    raise exception 'Seu canal já tem esse sinal.';
  end if;
  select pop into v_pop from public.regioes where id = e.regiao;
  v_preco := case when p_para = 'aberta' then round(2000000 * v_pop / 13 / 1000) * 1000 else 0 end;
  if e.caixa < v_preco then raise exception 'Caixa insuficiente.'; end if;
  update public.emissoras set tipo = 'dupla', caixa = caixa - v_preco where id = e.id returning * into e;
  return e;
end $$;

revoke all on function public.propor_pacote(uuid, uuid, numeric), public.responder_pacote(uuid, boolean), public.cancelar_pacote(uuid),
  public.remover_do_pacote(uuid), public.escolher_operadora(uuid), public.expandir_emissora(text), public.fundar_rede(text, text, text, text, text) from public, anon;
grant execute on function public.propor_pacote(uuid, uuid, numeric), public.responder_pacote(uuid, boolean), public.cancelar_pacote(uuid),
  public.remover_do_pacote(uuid), public.escolher_operadora(uuid), public.expandir_emissora(text), public.fundar_rede(text, text, text, text, text) to authenticated;
