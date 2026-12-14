-- A clínica chama o tutor pelo WhatsApp antes do aceite, só quando o tutor autorizou. Rode DEPOIS da 0003. Pode rodar de novo sem perder dados.
-- whatsapp_em guarda quando a autorização foi dada; vazio = não autorizou (o telefone continua escondido até o aceite).
alter table tutores add column if not exists whatsapp_em timestamptz;

create or replace function tutor_registrar(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare u uuid := auth.uid(); v_email text;
begin
  if u is null then raise exception 'Faça login para continuar.'; end if;
  if exists (select 1 from perfis where id = u) then raise exception 'Este login já tem cadastro.'; end if;
  if not coalesce((p ->> 'consentimento')::boolean, false) then raise exception 'É preciso aceitar o termo de consentimento (LGPD).'; end if;
  if coalesce(trim(p ->> 'nome'), '') = '' or coalesce(trim(p ->> 'telefone'), '') = '' or coalesce(trim(p ->> 'cidade'), '') = ''
     or coalesce(trim(p ->> 'bairro'), '') = '' then raise exception 'Preencha nome, WhatsApp, cidade e bairro.'; end if;
  if length(regexp_replace(p ->> 'telefone', '\D', '', 'g')) < 10 then raise exception 'Informe o WhatsApp com DDD.'; end if;
  select lower(email) into v_email from auth.users where id = u;
  insert into perfis(id, papel, nome, email, telefone) values (u, 'tutor', trim(p ->> 'nome'), v_email, trim(p ->> 'telefone'));
  insert into tutores(id, cidade, bairro, lat, lng, consentimento_em, whatsapp_em)
  values (u, trim(p ->> 'cidade'), trim(p ->> 'bairro'), (p ->> 'lat')::double precision, (p ->> 'lng')::double precision, agora(),
    case when coalesce((p ->> 'aceita_whatsapp')::boolean, false) then agora() end);
  perform _aud(trim(p ->> 'nome'), 'Conta de tutor criada', 'Consentimento LGPD registrado');
  return perfil_atual();
end $$;

-- O tutor liga ou desliga a autorização quando quiser. Ao desligar, o telefone some dos convites ainda sem resposta.
create or replace function tutor_whatsapp(p jsonb) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform _exigir('tutor');
  if jsonb_typeof(p -> 'aceita') is distinct from 'boolean' then raise exception 'Escolha inválida.'; end if;
  update tutores set whatsapp_em = case when (p ->> 'aceita')::boolean then coalesce(whatsapp_em, agora()) end where id = auth.uid();
end $$;

create or replace function clinica_painel(p jsonb default '{}') returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare c clinicas;
begin
  perform _exigir('clinica'); perform rodar_rotinas();
  select * into c from clinicas where perfil_id = auth.uid();
  return jsonb_build_object('agora', agora(),
    'clinica', to_jsonb(c) - 'perfil_id',
    'equipe', coalesce((select jsonb_agg(jsonb_build_object('nome', nome, 'crmv', crmv) order by nome) from clinica_vets where clinica_id = c.id), '[]'),
    'chamados', case when c.status <> 'VERIFIED' then '[]'::jsonb else coalesce((
      select jsonb_agg(x order by (x ->> 'criado') desc) from (
        select jsonb_build_object('id', ch.id, 'numero', ch.numero, 'especie', ch.especie, 'urgencia', ch.urgencia, 'resumo', ch.resumo,
          'vet', ch.vet_nome || ' · ' || ch.vet_crmv, 'necessarios', ch.necessarios, 'agendado_para', ch.agendado_para, 'motivo', ch.motivo, 'status', ch.status,
          'cancelado_motivo', ch.cancelado_motivo, 'criado', ch.criado,
          'concluidas', (select count(*) from convites where chamado_id = ch.id and status = 'COMPLETED'),
          'ativos', (select count(*) from convites where chamado_id = ch.id and status in ('PENDING_TUTOR','ACCEPTED','STANDBY','ARRIVED','SCREENED')),
          'convites', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'codigo', v.codigo, 'status', v.status, 'expira_em', v.expira_em,
              'prazo_chegada', v.prazo_chegada, 'triagem', v.triagem, 'especie', pe.especie, 'tipagem', pe.tipagem,
              'contato', case when v.status in ('ACCEPTED','ARRIVED','SCREENED') then jsonb_build_object('tutor', pf.nome, 'telefone', pf.telefone, 'pet', pe.nome, 'raca', pe.raca) end)
              || case when v.status = 'PENDING_TUTOR' and ch.status = 'ABERTO' and tu.whatsapp_em is not null
                   then jsonb_build_object('convidar', jsonb_build_object('telefone', pf.telefone, 'pet', pe.nome, 'token', v.token)) else '{}'::jsonb end
              order by v.criado)
            from convites v join pets pe on pe.id = v.pet_id join perfis pf on pf.id = pe.tutor_id join tutores tu on tu.id = pe.tutor_id where v.chamado_id = ch.id), '[]')) x
        from chamados ch where ch.clinica_id = c.id order by ch.criado desc limit 50) s), '[]') end,
    'notificacoes', coalesce((select jsonb_agg(to_jsonb(n) order by n.criado desc) from (
        select titulo, texto, link, criado from notificacoes where perfil_id = c.perfil_id order by criado desc limit 30) n), '[]'));
end $$;

revoke all on function tutor_whatsapp(jsonb) from public, anon, authenticated;
grant execute on function tutor_whatsapp(jsonb) to authenticated;

-- Conferência: deve mostrar 1.
select count(*) as coluna_nova from information_schema.columns where table_schema = 'public' and table_name = 'tutores' and column_name = 'whatsapp_em';
