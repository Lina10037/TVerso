-- TVerso · 007 · Concessão de qualquer canal de 2 a 69
-- Rode depois do 006. Pode rodar de novo sem problema.
-- O jogador digita o número do canal; o servidor confere se está livre na região.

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
  v_dono text;
begin
  select * into e from public.emissoras where dono = auth.uid() for update;
  if e.id is null then raise exception 'Funde sua emissora primeiro.'; end if;
  if e.tipo = 'cabo' then raise exception 'TV a cabo não precisa de concessão.'; end if;
  if e.concessao then raise exception 'Você já tem uma concessão.'; end if;
  if p_numero is null or p_numero < 2 or p_numero > 69 then raise exception 'Número de canal inválido: use de 2 a 69.'; end if;
  select nome into v_dono from public.emissoras where regiao = e.regiao and numero = p_numero and concessao;
  if v_dono is not null then raise exception 'O canal % já é da %.', p_numero, v_dono; end if;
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

revoke all on function public.comprar_concessao(int) from public, anon;
grant execute on function public.comprar_concessao(int) to authenticated;
