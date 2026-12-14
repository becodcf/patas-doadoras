-- Login por e-mail e senha, sem envio de e-mails. Rode DEPOIS da 0002. Pode rodar de novo sem perder dados.
-- Sem confirmação, o e-mail digitado não prova quem é a pessoa. Por isso ele não dá mais acesso sozinho:
--   * administrador: só por SQL (veja supabase/producao.sql);
--   * clínica já cadastrada pela curadoria: fica ligada à conta, mas volta para análise até a curadoria confirmar por telefone.
create or replace function perfil_atual(p jsonb default '{}') returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare u uuid := auth.uid(); v_email text; pf perfis; v_cl clinicas;
begin
  if u is null then return null; end if;
  select * into pf from perfis where id = u;
  if pf.id is null then
    select lower(email) into v_email from auth.users where id = u;
    if v_email is null then return null; end if;
    select * into v_cl from clinicas where lower(email) = v_email and perfil_id is null;
    if v_cl.id is not null then
      insert into perfis(id, papel, nome, email, telefone) values (u, 'clinica', v_cl.rt_nome, v_email, v_cl.telefone);
      update clinicas set perfil_id = u,
        status = case when status = 'VERIFIED' then 'PENDING_VERIFICATION' else status end,
        justificativa = case when status = 'VERIFIED' then 'Primeiro acesso: ligue para a clínica e confirme antes de aprovar.' else justificativa end
        where id = v_cl.id;
      perform _aud(v_cl.fantasia, 'Primeiro acesso da clínica', 'Aguardando confirmação da curadoria');
    end if;
    select * into pf from perfis where id = u;
    if pf.id is null then return null; end if;
  end if;
  return jsonb_build_object('id', pf.id, 'papel', pf.papel, 'nome', pf.nome, 'email', pf.email, 'telefone', pf.telefone,
    'tutor', (select to_jsonb(t) from tutores t where t.id = pf.id),
    'clinica', (select to_jsonb(c) - 'perfil_id' from clinicas c where c.perfil_id = pf.id));
end $$;
