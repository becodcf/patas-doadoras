-- Bancos de sangue, doações marcadas e escolha do tutor. Rode DEPOIS da 0001. Pode rodar de novo sem perder dados.
-- Clínica, hospital e banco de sangue usam o mesmo acesso: "tipos" só descreve o parceiro e libera o chamado para repor estoque.
alter table clinicas add column if not exists tipos text[] not null default '{CLINICA}';
alter table clinicas drop constraint if exists clinicas_tipos_ok;
alter table clinicas add constraint clinicas_tipos_ok check (cardinality(tipos) >= 1 and tipos <@ array['CLINICA','HOSPITAL','BANCO']);
-- O tutor escolhe se aceita só emergências ou também doações marcadas (cirurgia, tratamento, estoque).
alter table pets add column if not exists aceita_rotina boolean not null default true;
alter table chamados add column if not exists motivo text not null default 'PACIENTE';
alter table chamados drop constraint if exists chamados_motivo_ok;
alter table chamados add constraint chamados_motivo_ok check (motivo = 'PACIENTE' or (motivo = 'ESTOQUE' and urgencia = 'AGENDADA'));

create or replace function _tipos(p jsonb) returns text[] language plpgsql immutable set search_path = public, pg_temp as $$
declare v text[];
begin
  if jsonb_typeof(p -> 'tipos') is distinct from 'array' then return array['CLINICA']; end if;
  select array_agg(distinct x order by x) into v from jsonb_array_elements_text(p -> 'tipos') x;
  if v is null or not v <@ array['CLINICA','HOSPITAL','BANCO'] then raise exception 'Escolha se é clínica, hospital ou banco de sangue.'; end if;
  return v;
end $$;

create or replace function pet_preferencia(p jsonb) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform _exigir('tutor');
  if jsonb_typeof(p -> 'aceita_rotina') is distinct from 'boolean' then raise exception 'Escolha inválida.'; end if;
  update pets set aceita_rotina = (p ->> 'aceita_rotina')::boolean where id = (p ->> 'pet_id')::uuid and tutor_id = auth.uid();
  if not found then raise exception 'Pet não encontrado.'; end if;
end $$;

create or replace function clinica_solicitar(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare u uuid := auth.uid(); v_email text; v_id uuid;
begin
  if u is null then raise exception 'Faça login para continuar.'; end if;
  if exists (select 1 from perfis where id = u) then raise exception 'Este login já tem cadastro.'; end if;
  select lower(email) into v_email from auth.users where id = u;
  if exists (select 1 from clinicas where lower(email) = v_email) then raise exception 'Já existe um cadastro de clínica com este e-mail.'; end if;
  if not cnpj_valido(p ->> 'cnpj') then raise exception 'CNPJ inválido: confira os dígitos.'; end if;
  if exists (select 1 from clinicas where regexp_replace(cnpj, '\D', '', 'g') = regexp_replace(p ->> 'cnpj', '\D', '', 'g')) then raise exception 'Já existe uma clínica com este CNPJ.'; end if;
  if coalesce(trim(p ->> 'razao_social'), '') = '' or coalesce(trim(p ->> 'fantasia'), '') = '' or coalesce(trim(p ->> 'rt_nome'), '') = ''
     or coalesce(trim(p ->> 'rt_crmv'), '') = '' or coalesce(trim(p ->> 'telefone'), '') = '' or coalesce(trim(p ->> 'bairro'), '') = '' then
    raise exception 'Preencha todos os campos obrigatórios.'; end if;
  insert into perfis(id, papel, nome, email, telefone) values (u, 'clinica', trim(p ->> 'rt_nome'), v_email, trim(p ->> 'telefone'));
  insert into clinicas(perfil_id, email, razao_social, fantasia, cnpj, registro_pj, telefone, cidade, bairro, lat, lng, rt_nome, rt_crmv, alvara, tipos, criado)
  values (u, v_email, trim(p ->> 'razao_social'), trim(p ->> 'fantasia'), trim(p ->> 'cnpj'), p ->> 'registro_pj', trim(p ->> 'telefone'),
    trim(p ->> 'cidade'), trim(p ->> 'bairro'), (p ->> 'lat')::double precision, (p ->> 'lng')::double precision,
    trim(p ->> 'rt_nome'), trim(p ->> 'rt_crmv'), p ->> 'alvara', _tipos(p), agora()) returning id into v_id;
  insert into clinica_vets(clinica_id, nome, crmv) values (v_id, trim(p ->> 'rt_nome'), trim(p ->> 'rt_crmv'));
  perform _aud(trim(p ->> 'fantasia'), 'Credenciamento solicitado (UC03)', p ->> 'cnpj');
  return perfil_atual();
end $$;

create or replace function admin_clinica_cadastrar(p jsonb) returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  perform _exigir('admin');
  if not cnpj_valido(p ->> 'cnpj') then raise exception 'CNPJ inválido: confira os dígitos.'; end if;
  if exists (select 1 from clinicas where regexp_replace(cnpj, '\D', '', 'g') = regexp_replace(p ->> 'cnpj', '\D', '', 'g')) then raise exception 'Já existe uma clínica com este CNPJ.'; end if;
  if exists (select 1 from clinicas where lower(email) = lower(p ->> 'email')) then raise exception 'Já existe uma clínica com este e-mail.'; end if;
  insert into clinicas(email, razao_social, fantasia, cnpj, registro_pj, telefone, cidade, bairro, lat, lng, rt_nome, rt_crmv, alvara, tipos, status, verified_at, criado)
  values (lower(trim(p ->> 'email')), trim(p ->> 'razao_social'), trim(p ->> 'fantasia'), trim(p ->> 'cnpj'), p ->> 'registro_pj', trim(p ->> 'telefone'),
    trim(p ->> 'cidade'), trim(p ->> 'bairro'), (p ->> 'lat')::double precision, (p ->> 'lng')::double precision, trim(p ->> 'rt_nome'), trim(p ->> 'rt_crmv'),
    p ->> 'alvara', _tipos(p), 'VERIFIED', agora(), agora()) returning id into v_id;
  insert into clinica_vets(clinica_id, nome, crmv) values (v_id, trim(p ->> 'rt_nome'), trim(p ->> 'rt_crmv'));
  perform _aud('Curadoria', 'Clínica parceira cadastrada', trim(p ->> 'fantasia'));
  return v_id;
end $$;

create or replace function pet_cadastrar(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare a jsonb; v_tip text := coalesce(p ->> 'tipagem', 'DESCONHECIDA'); v_id uuid;
begin
  perform _exigir('tutor');
  a := _avaliar(p);
  if not (a ->> 'ok')::boolean then raise exception 'Pet não elegível: %', (select string_agg(x, ' ') from jsonb_array_elements_text(a -> 'motivos') x); end if;
  if v_tip <> 'DESCONHECIDA' and not (
     (p ->> 'especie' = 'CAO' and v_tip in ('DEA 1.1 NEGATIVO','DEA 1.1 POSITIVO')) or
     (p ->> 'especie' = 'GATO' and v_tip in ('TIPO A','TIPO B','TIPO AB'))) then raise exception 'Tipagem inválida para a espécie.'; end if;
  insert into pets(tutor_id, especie, nome, raca, nascimento, peso, sexo, transporte, aceita_rotina, tipagem, status, pausa_ate, pausa_motivo, pausa_sistema, criado)
  values (auth.uid(), p ->> 'especie', trim(p ->> 'nome'), coalesce(nullif(trim(p ->> 'raca'), ''), 'SRD'), (p ->> 'nascimento')::date,
    (p ->> 'peso')::numeric, coalesce(p ->> 'sexo', 'M'), coalesce((p ->> 'transporte')::boolean, false), coalesce((p ->> 'aceita_rotina')::boolean, true), v_tip, a ->> 'status',
    (a ->> 'pausa_ate')::timestamptz, a ->> 'pausa_motivo', coalesce((a ->> 'pausa_sistema')::boolean, false), agora()) returning id into v_id;
  insert into pet_historico(pet_id, quando, de, para, motivo) values (v_id, agora(), null, a ->> 'status', 'Cadastro pelo tutor (UC01)');
  return jsonb_build_object('id', v_id, 'status', a ->> 'status', 'pausa_ate', a -> 'pausa_ate', 'pausa_motivo', a -> 'pausa_motivo');
end $$;

create or replace function radar_buscar(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare c clinicas; v_esp text := p ->> 'especie'; v_tip text := coalesce(nullif(p ->> 'tipagem', ''), 'QUALQUER');
        v_peso numeric := coalesce(nullif(p ->> 'peso_min', '')::numeric, 0); v_raio numeric := coalesce(nullif(p ->> 'raio_km', '')::numeric, 0);
        v_cid text := nullif(p ->> 'cidade', ''); r record; res jsonb := '[]'::jsonb; cod text;
        v_rot boolean := coalesce((p ->> 'rotina')::boolean, false); -- coleta marcada: só quem aceita rotina
begin
  c := _clinica_ativa();
  if v_esp not in ('CAO','GATO') then raise exception 'Informe a espécie.'; end if;
  if c.lat is null then raise exception 'Endereço da clínica sem coordenadas. Peça à curadoria para atualizar.'; end if;
  delete from radar_resultados where criado < agora() - interval '6 hours';
  for r in
    select x.* from (
      select pe.id, pe.raca, pe.nascimento, pe.peso, pe.tipagem, pe.tipagem_confirmada, pe.transporte, t.cidade, t.bairro,
             dist_km(c.lat, c.lng, t.lat, t.lng) d
      from pets pe join tutores t on t.id = pe.tutor_id
      where pe.status = 'AVAILABLE' and pe.especie = v_esp and pe.peso >= v_peso and (not v_rot or pe.aceita_rotina)
        and (v_tip = 'QUALQUER' or pe.tipagem = v_tip) and (v_cid is null or t.cidade = v_cid)
        and not exists (select 1 from convites cv join chamados ch on ch.id = cv.chamado_id
                        where cv.pet_id = pe.id and ch.clinica_id = c.id and cv.status in ('PENDING_TUTOR','ACCEPTED','STANDBY','ARRIVED','SCREENED'))
    ) x where v_raio = 0 or x.d <= v_raio order by x.d limit 50
  loop
    cod := 'D-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    insert into radar_resultados(codigo, clinica_id, pet_id, criado) values (cod, c.id, r.id, agora());
    res := res || jsonb_build_object('codigo', cod, 'raca', r.raca, 'idade', idade_txt(r.nascimento), 'peso', r.peso, 'tipagem', r.tipagem,
      'tipagem_confirmada', r.tipagem_confirmada, 'km', greatest(1, ceil(r.d)), 'bairro', r.bairro, 'cidade', r.cidade, 'transporte', r.transporte);
  end loop;
  perform _aud(c.fantasia, 'Consulta ao radar (UC05)', (case when v_esp = 'CAO' then 'Cão' else 'Gato' end) || ' · tipagem ' || lower(v_tip) || ' · peso ≥ ' || trim_scale(v_peso)
    || ' kg · ' || case when v_raio = 0 then 'toda a RMPA' else 'raio ' || trim_scale(v_raio) || ' km' end || coalesce(' · ' || v_cid, '') || case when v_rot then ' · coleta marcada' else '' end || ' → ' || jsonb_array_length(res) || ' resultado(s)');
  return res;
end $$;

create or replace function chamado_criar(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare c clinicas; cods text[]; urg text := p ->> 'urgencia'; nec int := (p ->> 'necessarios')::int; ag timestamptz := nullif(p ->> 'agendado_para', '')::timestamptz;
        v_ch uuid; v_num int; cod text; rr radar_resultados; pe pets; tu tutores; v_tok text; v_exp timestamptz; n int := 0; km_ int;
        v_mot text := coalesce(nullif(p ->> 'motivo', ''), 'PACIENTE'); v_res text := trim(coalesce(p ->> 'resumo', ''));
begin
  c := _clinica_ativa();
  if urg not in ('CRITICA','URGENTE','AGENDADA') then raise exception 'Escolha a urgência.'; end if;
  if v_mot not in ('PACIENTE','ESTOQUE') then raise exception 'Motivo inválido.'; end if;
  if v_mot = 'ESTOQUE' then
    if not 'BANCO' = any(c.tipos) then raise exception 'Só bancos de sangue podem chamar doadores para repor o estoque.'; end if;
    if urg <> 'AGENDADA' then raise exception 'Doação para o estoque precisa ter data marcada.'; end if;
    if v_res = '' then v_res := 'Doação para repor o estoque do banco de sangue.'; end if;
  end if;
  if v_res = '' then raise exception 'Descreva o caso do paciente receptor.'; end if;
  if not exists (select 1 from clinica_vets where clinica_id = c.id and crmv = p ->> 'vet_crmv') then raise exception 'Veterinário solicitante não pertence à equipe da clínica.'; end if;
  select array(select jsonb_array_elements_text(p -> 'codigos')) into cods;
  if cardinality(cods) = 0 then raise exception 'Selecione ao menos um doador.'; end if;
  if cardinality(cods) > cfg_n('max_convites') then raise exception 'Máximo de % convites por chamado.', cfg_n('max_convites')::int; end if;
  if nec is null or nec < 1 or nec > cardinality(cods) then raise exception 'O número de doadores necessários deve ficar entre 1 e a quantidade selecionada.'; end if;
  if urg = 'AGENDADA' and (ag is null or ag <= agora()) then raise exception 'Informe a data e hora da coleta (no futuro).'; end if;
  insert into chamados(clinica_id, especie, urgencia, resumo, vet_nome, vet_crmv, necessarios, agendado_para, motivo, criado)
  values (c.id, 'CAO', urg, v_res, p ->> 'vet_nome', p ->> 'vet_crmv', nec, case when urg = 'AGENDADA' then ag end, v_mot, agora())
  returning id, numero into v_ch, v_num;
  foreach cod in array cods loop
    select * into rr from radar_resultados where codigo = cod and clinica_id = c.id and criado > agora() - interval '6 hours';
    if rr.codigo is null then continue; end if;
    select * into pe from pets where id = rr.pet_id for share;
    if pe.status <> 'AVAILABLE' or (urg = 'AGENDADA' and not pe.aceita_rotina) then continue; end if;
    update chamados set especie = pe.especie where id = v_ch;
    select * into tu from tutores where id = pe.tutor_id;
    v_tok := replace(gen_random_uuid()::text, '-', '');
    v_exp := agora() + make_interval(mins => (cfg('sla_resposta_min') ->> urg)::int);
    if urg = 'AGENDADA' then v_exp := least(v_exp, ag); end if;
    insert into convites(chamado_id, pet_id, codigo, token, status, expira_em, criado) values (v_ch, pe.id, cod, v_tok, 'PENDING_TUTOR', v_exp, agora());
    km_ := greatest(1, ceil(dist_km(c.lat, c.lng, tu.lat, tu.lng)));
    perform _notif_tutor(pe.tutor_id, case urg when 'CRITICA' then 'Chamado CRÍTICO: ' when 'URGENTE' then 'Chamado urgente: ' else 'Chamado agendado: ' end || c.fantasia || ' precisa de ' || pe.nome,
      c.fantasia || ' (' || c.bairro || ', ' || c.cidade || '), a cerca de ' || km_ || ' km. Responda até ' || to_char(v_exp, 'DD/MM HH24:MI') || ' pelo link seguro.', '/c/' || v_tok);
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'Os doadores selecionados não estão mais disponíveis. Refaça a busca.'; end if;
  update chamados set necessarios = least(necessarios, n) where id = v_ch;
  perform _aud(c.fantasia, 'Chamado disparado (UC06)', '#' || v_num || ' · ' || urg || case when v_mot = 'ESTOQUE' then ' (estoque)' else '' end || ' · ' || n || ' convite(s), ' || least(nec, n) || ' necessário(s)');
  return jsonb_build_object('id', v_ch, 'numero', v_num, 'convites', n);
end $$;

create or replace function _conv_json(p_tok text) returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r record;
begin
  select v.id, v.status, v.expira_em, v.prazo_chegada, v.token, v.codigo, ch.urgencia, ch.resumo, ch.agendado_para, ch.motivo, ch.numero, ch.necessarios,
         c.fantasia, c.bairro cbairro, c.cidade ccidade, c.telefone ctel, pe.nome pet, pe.id pet_id,
         greatest(1, ceil(dist_km(c.lat, c.lng, t.lat, t.lng))) km
    into r
  from convites v join chamados ch on ch.id = v.chamado_id join clinicas c on c.id = ch.clinica_id
       join pets pe on pe.id = v.pet_id join tutores t on t.id = pe.tutor_id
  where v.token = p_tok;
  if r.id is null then return null; end if;
  return jsonb_build_object('token', r.token, 'status', r.status, 'urgencia', r.urgencia, 'resumo', r.resumo, 'agendado_para', r.agendado_para, 'motivo', r.motivo,
    'numero', r.numero, 'expira_em', r.expira_em, 'prazo_chegada', r.prazo_chegada, 'pet', r.pet, 'km', r.km,
    'clinica', jsonb_build_object('fantasia', r.fantasia, 'bairro', r.cbairro, 'cidade', r.ccidade,
       'telefone', case when r.status in ('ACCEPTED','ARRIVED','SCREENED') then r.ctel end),
    'agora', agora());
end $$;

create or replace function tutor_painel(p jsonb default '{}') returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare u uuid;
begin
  perform _exigir('tutor'); perform rodar_rotinas(); u := auth.uid();
  return jsonb_build_object('agora', agora(),
    'pets', coalesce((select jsonb_agg(to_jsonb(x) order by x.criado) from (
        select pe.id, pe.especie, pe.nome, pe.raca, pe.nascimento, idade_txt(pe.nascimento) idade, pe.peso, pe.sexo, pe.status, pe.tipagem, pe.tipagem_confirmada,
               pe.pausa_ate, pe.pausa_motivo, pe.pausa_sistema, pe.proxima_doacao, pe.aceita_rotina, pe.doacoes, pe.criado,
               (select coalesce(jsonb_agg(jsonb_build_object('quando', h.quando, 'de', h.de, 'para', h.para, 'motivo', h.motivo) order by h.id desc), '[]')
                  from pet_historico h where h.pet_id = pe.id) historico
        from pets pe where pe.tutor_id = u) x), '[]'),
    'convites', coalesce((select jsonb_agg(_conv_json(v.token) order by v.criado desc) from convites v join pets pe on pe.id = v.pet_id where pe.tutor_id = u), '[]'),
    'notificacoes', coalesce((select jsonb_agg(to_jsonb(n) order by n.criado desc) from (
        select titulo, texto, link, criado from notificacoes where perfil_id = u order by criado desc limit 30) n), '[]'));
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
              order by v.criado)
            from convites v join pets pe on pe.id = v.pet_id join perfis pf on pf.id = pe.tutor_id where v.chamado_id = ch.id), '[]')) x
        from chamados ch where ch.clinica_id = c.id order by ch.criado desc limit 50) s), '[]') end,
    'notificacoes', coalesce((select jsonb_agg(to_jsonb(n) order by n.criado desc) from (
        select titulo, texto, link, criado from notificacoes where perfil_id = c.perfil_id order by criado desc limit 30) n), '[]'));
end $$;

revoke all on function _tipos(jsonb), pet_preferencia(jsonb) from public, anon, authenticated;
grant execute on function pet_preferencia(jsonb) to authenticated;

-- Conferência: deve mostrar 3 colunas novas.
select count(*) as colunas_novas from information_schema.columns
where table_schema = 'public' and (table_name, column_name) in (('clinicas','tipos'), ('pets','aceita_rotina'), ('chamados','motivo'));
