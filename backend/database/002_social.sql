-- =====================================================================
-- TVerso · Script 002 · Amigos, convites, chat privado e rede social
-- Rode DEPOIS do 001_inicial.sql: SQL Editor → New query → colar → Run.
-- Pode rodar de novo sem problema.
-- =====================================================================

-- ---------- Convites de amizade ----------
create table if not exists public.convites (
  id uuid primary key default gen_random_uuid(),
  de uuid not null references public.perfis (id) on delete cascade,
  para uuid not null references public.perfis (id) on delete cascade,
  status text not null default 'pendente' check (status in ('pendente', 'aceito', 'recusado')),
  criado_em timestamptz not null default now(),
  check (de <> para),
  unique (de, para)
);

-- São amigos se existe um convite aceito em qualquer direção
create or replace function public.sao_amigos(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.convites
    where status = 'aceito' and ((de = a and para = b) or (de = b and para = a))
  );
$$;

-- ---------- Mensagens privadas ----------
create table if not exists public.mensagens (
  id bigint generated always as identity primary key,
  de uuid not null references public.perfis (id) on delete cascade,
  para uuid not null references public.perfis (id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 1000),
  lida boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists mensagens_conversa on public.mensagens (least(de, para), greatest(de, para), criado_em);

-- ---------- Rede social (multiplayer) ----------
create table if not exists public.posts (
  id bigint generated always as identity primary key,
  autor uuid not null references public.perfis (id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 500),
  criado_em timestamptz not null default now()
);
create index if not exists posts_recentes on public.posts (criado_em desc);

-- ---------- Segurança ----------
alter table public.convites enable row level security;
alter table public.mensagens enable row level security;
alter table public.posts enable row level security;

drop policy if exists "ver meus convites" on public.convites;
create policy "ver meus convites" on public.convites for select using (auth.uid() in (de, para));
drop policy if exists "responder convite" on public.convites;
create policy "responder convite" on public.convites for update using (para = auth.uid()) with check (para = auth.uid());

drop policy if exists "ver minhas conversas" on public.mensagens;
create policy "ver minhas conversas" on public.mensagens for select using (auth.uid() in (de, para));
drop policy if exists "mandar para amigos" on public.mensagens;
create policy "mandar para amigos" on public.mensagens for insert
  with check (de = auth.uid() and public.sao_amigos(de, para));
drop policy if exists "marcar como lida" on public.mensagens;
create policy "marcar como lida" on public.mensagens for update using (para = auth.uid()) with check (para = auth.uid());

drop policy if exists "posts visiveis" on public.posts;
create policy "posts visiveis" on public.posts for select using (true);
drop policy if exists "publicar como eu" on public.posts;
create policy "publicar como eu" on public.posts for insert with check (autor = auth.uid());
drop policy if exists "apagar meu post" on public.posts;
create policy "apagar meu post" on public.posts for delete using (autor = auth.uid());

revoke all on public.convites, public.mensagens, public.posts from anon, authenticated;
grant select on public.convites, public.mensagens to authenticated;
grant update (status) on public.convites to authenticated;
grant insert (para, texto) on public.mensagens to authenticated;
grant update (lida) on public.mensagens to authenticated;
grant select on public.posts to anon, authenticated;
grant insert (texto) on public.posts to authenticated;
grant delete on public.posts to authenticated;

-- Preenche automaticamente o remetente/autor com quem está logado
alter table public.mensagens alter column de set default auth.uid();
alter table public.posts alter column autor set default auth.uid();

-- ---------- Enviar convite pelo nome de usuário ----------
create or replace function public.convidar(p_usuario text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_para uuid;
  v_existente public.convites;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro.'; end if;
  select id into v_para from public.perfis where usuario = lower(trim(p_usuario));
  if v_para is null then raise exception 'Usuário não encontrado.'; end if;
  if v_para = auth.uid() then raise exception 'Você não pode adicionar a si mesmo.'; end if;
  if public.sao_amigos(auth.uid(), v_para) then raise exception 'Vocês já são amigos.'; end if;

  -- se a outra pessoa já tinha me convidado, aceita direto
  select * into v_existente from public.convites where de = v_para and para = auth.uid();
  if v_existente.id is not null then
    update public.convites set status = 'aceito' where id = v_existente.id;
    return 'aceito';
  end if;

  insert into public.convites (de, para) values (auth.uid(), v_para)
  on conflict (de, para) do update set status = 'pendente', criado_em = now();
  return 'enviado';
end;
$$;

revoke all on function public.convidar(text), public.sao_amigos(uuid, uuid) from public, anon;
grant execute on function public.convidar(text), public.sao_amigos(uuid, uuid) to authenticated;
