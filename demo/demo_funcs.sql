-- Apenas demo: viagem no tempo. Não existe em produção.
create or replace function demo_avancar(p jsonb) returns int language plpgsql security definer set search_path = public, pg_temp as $$
declare m int := coalesce((p ->> 'minutos')::int, 0); v int;
begin
  insert into config(chave, valor) values ('offset_minutos', to_jsonb(m))
  on conflict (chave) do update set valor = to_jsonb((config.valor #>> '{}')::int + m);
  v := rodar_rotinas();
  return v;
end $$;
