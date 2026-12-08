-- TVerso · 006 · Público-alvo dos canais fechados
-- Rode depois do 005. Pode rodar de novo sem problema.
-- TV aberta (e dupla) é sempre "livre"; só canais a cabo escolhem infantil, adolescente, adulto ou nostálgico.

alter table public.emissoras add column if not exists publico text not null default 'livre';
alter table public.emissoras drop constraint if exists emissoras_publico_valido;
alter table public.emissoras add constraint emissoras_publico_valido
  check (publico in ('livre', 'infantil', 'adolescente', 'adulto', 'nostalgico') and (tipo = 'cabo' or publico = 'livre'));

-- Escolher/trocar o público. Depois da primeira escolha, trocar custa 5 de prestígio.
create or replace function public.definir_publico(p_publico text)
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
  if e.tipo <> 'cabo' then raise exception 'Só canais fechados (a cabo) escolhem público. TV aberta é sempre livre.'; end if;
  if p_publico not in ('livre', 'infantil', 'adolescente', 'adulto', 'nostalgico') then raise exception 'Público inválido.'; end if;
  if e.publico = p_publico then return e; end if;
  update public.emissoras
     set publico = p_publico,
         prestigio = case when e.publico = 'livre' then prestigio else greatest(0, prestigio - 5) end
   where id = e.id
  returning * into e;
  return e;
end $$;

revoke all on function public.definir_publico(text) from public, anon;
grant execute on function public.definir_publico(text) to authenticated;
