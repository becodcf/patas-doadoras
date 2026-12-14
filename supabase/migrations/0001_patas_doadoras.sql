-- Patas Doadoras · schema + regras de negócio (UC01 a UC11)
-- Todas as regras vivem aqui, em funções RPC. O front-end só chama funções e nunca acessa tabelas.
-- Requer Postgres 15+ (Supabase). Roda igual no modo demo (PGlite).

-- ============ CONFIGURAÇÃO ============
create table if not exists config (chave text primary key, valor jsonb not null);

insert into config(chave, valor) values
 ('idade_min', '1'), ('idade_max', '8'),
 ('peso_min_cao', '25'), ('peso_min_gato', '4'),
 ('ht_min_cao', '40'), ('ht_min_gato', '30'),
 ('quarentena_dias', '90'), ('pausa_gestacao_dias', '90'), ('pausa_triagem_dias', '30'),
 ('max_convites', '5'),
 ('sla_resposta_min', '{"CRITICA":30,"URGENTE":120,"AGENDADA":720}'),
 ('sla_chegada_min',  '{"CRITICA":120,"URGENTE":240,"AGENDADA":120}'),
 ('admin_emails', '[]')
on conflict (chave) do nothing;

create or replace function cfg(k text) returns jsonb language sql stable as $$ select valor from config where chave = k $$;
create or replace function cfg_n(k text) returns numeric language sql stable as $$ select (valor #>> '{}')::numeric from config where chave = k $$;
-- relógio do sistema (no demo, 'offset_minutos' permite viajar no tempo)
create or replace function agora() returns timestamptz language sql stable as $$
  select now() + make_interval(mins => coalesce((select (valor #>> '{}')::int from config where chave = 'offset_minutos'), 0)) $$;

-- ============ TABELAS ============
create table if not exists perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  papel text not null check (papel in ('tutor','clinica','admin')),
  nome text not null, email text, telefone text,
  criado timestamptz not null default now());

create table if not exists tutores (
  id uuid primary key references perfis(id) on delete cascade,
  cidade text not null, bairro text not null,
  lat double precision not null, lng double precision not null,
  consentimento_em timestamptz not null);

create table if not exists clinicas (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid unique references perfis(id) on delete set null,
  email text not null unique,
  razao_social text not null, fantasia text not null,
  cnpj text not null unique, registro_pj text,
  telefone text not null, cidade text not null, bairro text not null,
  lat double precision, lng double precision,
  rt_nome text not null, rt_crmv text not null, alvara text,
  status text not null default 'PENDING_VERIFICATION'
    check (status in ('PENDING_VERIFICATION','VERIFIED','REJECTED','SUSPENDED')),
  justificativa text, verified_at timestamptz,
  criado timestamptz not null default now());

create table if not exists clinica_vets (
  id uuid primary key default gen_random_uuid(),
  clinica_id uuid not null references clinicas(id) on delete cascade,
  nome text not null, crmv text not null);

create table if not exists pets (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references tutores(id) on delete cascade,
  especie text not null check (especie in ('CAO','GATO')),
  nome text not null, raca text not null default 'SRD',
  nascimento date not null, peso numeric(5,1) not null,
  sexo text not null check (sexo in ('M','F')),
  transporte boolean not null default false,
  tipagem text not null default 'DESCONHECIDA',
  tipagem_confirmada boolean not null default false,
  status text not null default 'AVAILABLE'
    check (status in ('AVAILABLE','PAUSED','RESERVED','COOLDOWN','INELIGIBLE','INELIGIBLE_AGE')),
  pausa_ate timestamptz, pausa_motivo text, pausa_sistema boolean not null default false,
  proxima_doacao timestamptz, doacoes int not null default 0,
  criado timestamptz not null default now());
create index if not exists pets_status_idx on pets(status, especie);

create table if not exists pet_historico (
  id bigserial primary key, pet_id uuid not null references pets(id) on delete cascade,
  quando timestamptz not null, de text, para text not null, motivo text);

create table if not exists radar_resultados (
  codigo text primary key, clinica_id uuid not null references clinicas(id) on delete cascade,
  pet_id uuid not null references pets(id) on delete cascade, criado timestamptz not null);

create table if not exists chamados (
  id uuid primary key default gen_random_uuid(), numero serial,
  clinica_id uuid not null references clinicas(id),
  especie text not null, urgencia text not null check (urgencia in ('CRITICA','URGENTE','AGENDADA')),
  resumo text not null, vet_nome text not null, vet_crmv text not null,
  necessarios int not null check (necessarios >= 1),
  agendado_para timestamptz,
  status text not null default 'ABERTO' check (status in ('ABERTO','ATENDIDO','CANCELADO')),
  cancelado_motivo text, criado timestamptz not null);

create table if not exists convites (
  id uuid primary key default gen_random_uuid(),
  chamado_id uuid not null references chamados(id) on delete cascade,
  pet_id uuid not null references pets(id),
  codigo text not null, token text not null unique,
  status text not null check (status in ('PENDING_TUTOR','ACCEPTED','STANDBY','ARRIVED','SCREENED','COMPLETED',
    'DECLINED','EXPIRED','CANCELLED_BY_MATCH','CANCELLED_BY_CLINIC','CANCELLED_BY_TUTOR','NO_SHOW','SCREEN_FAILED','UNAVAILABLE')),
  expira_em timestamptz, prazo_chegada timestamptz,
  respondido_em timestamptz, chegada_em timestamptz, triagem jsonb, concluido_em timestamptz,
  criado timestamptz not null);
create index if not exists convites_pet_idx on convites(pet_id);
create index if not exists convites_chamado_idx on convites(chamado_id);

create table if not exists notificacoes (
  id bigserial primary key, perfil_id uuid references perfis(id) on delete cascade,
  email text, titulo text not null, texto text not null, link text,
  criado timestamptz not null, enviado_em timestamptz, erro text);
create index if not exists notif_perfil_idx on notificacoes(perfil_id, criado desc);

create table if not exists auditoria (
  id bigserial primary key, quando timestamptz not null, ator text not null, acao text not null, detalhe text);
create table if not exists rotinas_log (
  id bigserial primary key, quando timestamptz not null, uc text not null, mensagem text not null);

-- Nenhuma tabela é acessível pela API: tudo passa pelas funções abaixo (security definer).
alter table config enable row level security;
alter table perfis enable row level security;
alter table tutores enable row level security;
alter table clinicas enable row level security;
alter table clinica_vets enable row level security;
alter table pets enable row level security;
alter table pet_historico enable row level security;
alter table radar_resultados enable row level security;
alter table chamados enable row level security;
alter table convites enable row level security;
alter table notificacoes enable row level security;
alter table auditoria enable row level security;
alter table rotinas_log enable row level security;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- ============ AUXILIARES ============
create or replace function dist_km(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371 * asin(sqrt(power(sin(radians(lat2 - lat1) / 2), 2)
       + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2))) $$;

create or replace function idade_anos(n date) returns int language sql stable as $$
  select date_part('year', age(agora()::date, n))::int $$;

create or replace function idade_txt(n date) returns text language sql stable as $$
  select case when a >= 1 then a || case when a = 1 then ' ano' else ' anos' end
              else m || case when m = 1 then ' mês' else ' meses' end end
  from (select date_part('year', age(agora()::date, n))::int a,
               (date_part('year', age(agora()::date, n)) * 12 + date_part('month', age(agora()::date, n)))::int m) x $$;

create or replace function cnpj_valido(c text) returns boolean language plpgsql immutable as $$
declare d text := regexp_replace(coalesce(c, ''), '\D', '', 'g'); s int; w int; i int; r int;
begin
  if length(d) <> 14 or d ~ '^(\d)\1+$' then return false; end if;
  for n in 12..13 loop
    s := 0; w := n - 7;
    for i in 1..n loop s := s + substr(d, i, 1)::int * w; w := w - 1; if w < 2 then w := 9; end if; end loop;
    r := s % 11; r := case when r < 2 then 0 else 11 - r end;
    if r <> substr(d, n + 1, 1)::int then return false; end if;
  end loop;
  return true;
end $$;

create or replace function _papel() returns text language sql stable security definer set search_path = public, pg_temp as $$
  select papel from perfis where id = auth.uid() $$;

create or replace function _exigir(p text) returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Faça login para continuar.'; end if;
  if coalesce(_papel(), '') <> p then raise exception 'Ação não permitida para o seu perfil.'; end if;
end $$;

create or replace function _clinica_ativa() returns clinicas language plpgsql security definer set search_path = public, pg_temp as $$
declare c clinicas;
begin
  perform _exigir('clinica');
  select * into c from clinicas where perfil_id = auth.uid();
  if c.id is null then raise exception 'Clínica não encontrada.'; end if;
  if c.status <> 'VERIFIED' then raise exception 'Clínica ainda não verificada pela curadoria.'; end if;
  return c;
end $$;

create or replace function _aud(a text, ac text, d text) returns void language sql security definer set search_path = public, pg_temp as $$
  insert into auditoria(quando, ator, acao, detalhe) values (agora(), a, ac, d) $$;

create or replace function _notif_tutor(p_perfil uuid, t text, x text, l text default null) returns void language sql security definer set search_path = public, pg_temp as $$
  insert into notificacoes(perfil_id, email, titulo, texto, link, criado)
  select id, email, t, x, l, agora() from perfis where id = p_perfil $$;

create or replace function _notif_clinica(p_clinica uuid, t text, x text, l text default null) returns void language sql security definer set search_path = public, pg_temp as $$
  insert into notificacoes(perfil_id, email, titulo, texto, link, criado)
  select perfil_id, email, t, x, l, agora() from clinicas where id = p_clinica $$;

-- Máquina de estados do pet (única porta de mudança de status)
create or replace function _pet_para(p_pet uuid, p_para text, p_motivo text, p_ate timestamptz default null, p_pmot text default null, p_sistema boolean default false)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v pets; ok boolean;
begin
  select * into v from pets where id = p_pet for update;
  ok := case v.status
    when 'AVAILABLE' then p_para in ('PAUSED','RESERVED','INELIGIBLE','INELIGIBLE_AGE')
    when 'PAUSED'    then p_para in ('AVAILABLE','INELIGIBLE','INELIGIBLE_AGE')
    when 'RESERVED'  then p_para in ('AVAILABLE','COOLDOWN','PAUSED','INELIGIBLE')
    when 'COOLDOWN'  then p_para in ('AVAILABLE','INELIGIBLE','INELIGIBLE_AGE')
    else false end;
  if not ok then raise exception 'Transição não permitida: % → %', v.status, p_para; end if;
  update pets set status = p_para,
    pausa_ate = case when p_para = 'PAUSED' then p_ate end,
    pausa_motivo = case when p_para = 'PAUSED' then p_pmot end,
    pausa_sistema = case when p_para = 'PAUSED' then p_sistema else false end,
    proxima_doacao = case when p_para = 'COOLDOWN' then proxima_doacao end
  where id = p_pet;
  insert into pet_historico(pet_id, quando, de, para, motivo) values (p_pet, agora(), v.status, p_para, p_motivo);
end $$;

create or replace function _ocupadas(p_ch uuid) returns int language sql stable as $$
  select count(*)::int from convites where chamado_id = p_ch and status in ('ACCEPTED','ARRIVED','SCREENED','COMPLETED') $$;
create or replace function _presentes(p_ch uuid) returns int language sql stable as $$
  select count(*)::int from convites where chamado_id = p_ch and status in ('ARRIVED','SCREENED','COMPLETED') $$;

-- Encerra convites abertos do mesmo pet em outros chamados
create or replace function _invalidar_outros(p_pet uuid, p_exceto uuid, p_motivo text) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare r record;
begin
  for r in select v.id vid, v.codigo, c.numero, c.clinica_id from convites v join chamados c on c.id = v.chamado_id
           where v.pet_id = p_pet and v.id is distinct from p_exceto and v.status in ('PENDING_TUTOR','STANDBY') loop
    update convites set status = 'UNAVAILABLE' where id = r.vid;
    perform _notif_clinica(r.clinica_id, 'Doador ' || r.codigo || ' ficou indisponível', p_motivo || '. Convite do chamado #' || r.numero || ' encerrado.');
  end loop;
end $$;

-- Efetiva um aceite: reserva o pet e libera o contato do tutor à clínica (UC07)
create or replace function _efetivar(p_conv uuid, p_por text) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare cv convites; ch chamados; pe pets; tu perfis;
begin
  select * into cv from convites where id = p_conv;
  select * into ch from chamados where id = cv.chamado_id;
  select * into pe from pets where id = cv.pet_id;
  update convites set status = 'ACCEPTED', respondido_em = coalesce(respondido_em, agora()),
    prazo_chegada = case when ch.urgencia = 'AGENDADA'
      then ch.agendado_para + make_interval(mins => (cfg('sla_chegada_min') ->> 'AGENDADA')::int)
      else agora() + make_interval(mins => (cfg('sla_chegada_min') ->> ch.urgencia)::int) end
  where id = p_conv;
  perform _pet_para(pe.id, 'RESERVED', p_por || ' · chamado #' || ch.numero);
  perform _invalidar_outros(pe.id, p_conv, 'O pet foi reservado por outro chamado');
  select * into tu from perfis where id = pe.tutor_id;
  perform _notif_clinica(ch.clinica_id, 'Doador ' || cv.codigo || ' confirmou: contato liberado',
    pe.nome || ' vai até a clínica. Nome e WhatsApp do tutor já estão no painel (chamado #' || ch.numero || ').');
  perform _aud('Sistema', 'Contato do tutor liberado (UC07)', 'Chamado #' || ch.numero || ' · ' || cv.codigo);
end $$;

-- Convoca a lista de espera quando abre vaga (UC07)
create or replace function _preencher_vagas(p_ch uuid) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare ch chamados; v convites; pe pets;
begin
  select * into ch from chamados where id = p_ch;
  if ch.status <> 'ABERTO' then return; end if;
  loop
    exit when _ocupadas(p_ch) >= ch.necessarios;
    select * into v from convites cv where cv.chamado_id = p_ch and cv.status = 'STANDBY'
      and exists (select 1 from pets where id = cv.pet_id and status = 'AVAILABLE') order by cv.respondido_em limit 1;
    exit when v.id is null;
    perform _efetivar(v.id, 'Convocado da lista de espera');
    select * into pe from pets where id = v.pet_id;
    perform _notif_tutor(pe.tutor_id, 'Você foi convocado!', 'Abriu uma vaga no chamado da clínica. Confira o prazo para comparecer.', '/c/' || v.token);
  end loop;
  if _ocupadas(p_ch) < ch.necessarios
     and not exists (select 1 from convites where chamado_id = p_ch and status in ('PENDING_TUTOR','ACCEPTED','STANDBY','ARRIVED','SCREENED')) then
    perform _notif_clinica(ch.clinica_id, 'Chamado #' || ch.numero || ' sem doadores ativos',
      'Faltam ' || (ch.necessarios - _ocupadas(p_ch)) || ' doador(es). Acione outros pelo radar.');
  end if;
end $$;

-- Demanda suprida: quando há doadores suficientes na clínica, cancela o restante (UC07)
create or replace function _checar_demanda(p_ch uuid) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare ch chamados; r record;
begin
  select * into ch from chamados where id = p_ch;
  if _presentes(p_ch) < ch.necessarios then return; end if;
  for r in select v.id, p.tutor_id from convites v join pets p on p.id = v.pet_id
           where v.chamado_id = p_ch and v.status in ('PENDING_TUTOR','STANDBY') loop
    update convites set status = 'CANCELLED_BY_MATCH' where id = r.id;
    perform _notif_tutor(r.tutor_id, 'Obrigado! A demanda já foi suprida', 'O chamado já tem doadores na clínica. Não é preciso se deslocar.');
  end loop;
end $$;

-- ============ ELEGIBILIDADE (UC01) ============
create or replace function _avaliar(p jsonb) returns jsonb language plpgsql stable set search_path = public, pg_temp as $$
declare m text[] := '{}'; esp text := p ->> 'especie'; nasc date; peso numeric := nullif(p ->> 'peso', '')::numeric;
        idade int; pmin numeric; st text := 'AVAILABLE'; ate timestamptz; mot text; sist boolean := false;
begin
  begin nasc := nullif(p ->> 'nascimento', '')::date; exception when others then nasc := null; end;
  if coalesce(trim(p ->> 'nome'), '') = '' then m := array_append(m, 'Informe o nome do pet.'); end if;
  if esp not in ('CAO','GATO') then m := array_append(m, 'Escolha cão ou gato.'); end if;
  if nasc is null then m := array_append(m, 'Informe a data de nascimento.');
  elsif nasc > agora()::date then m := array_append(m, 'A data de nascimento está no futuro.');
  else
    idade := idade_anos(nasc);
    if idade >= cfg_n('idade_max') then m := array_append(m, ('Com ' || idade || ' anos, o pet passou da idade máxima (menos de ' || trim_scale(cfg_n('idade_max')) || ' anos).')); end if;
  end if;
  if esp in ('CAO','GATO') then
    pmin := cfg_n('peso_min_' || lower(esp));
    if peso is null or peso < pmin then
      m := m || ('Peso mínimo para ' || case when esp = 'CAO' then 'cães' else 'gatos' end || ': ' || trim_scale(pmin) || ' kg.');
    end if;
  end if;
  if coalesce((p ->> 'transfusao')::boolean, false) then m := array_append(m, 'Pets que já receberam transfusão não podem doar.'); end if;
  if not coalesce((p ->> 'vacina')::boolean, false) then m := array_append(m, 'A vacinação anual precisa estar em dia.'); end if;
  if not coalesce((p ->> 'verm')::boolean, false) then m := array_append(m, 'A vermifugação precisa estar em dia.'); end if;
  if esp = 'GATO' then
    if coalesce((p ->> 'fiv_positivo')::boolean, false) then m := array_append(m, 'Gatos com FIV ou FeLV positivo não podem doar.'); end if;
    if coalesce((p ->> 'acesso_rua')::boolean, false) then m := array_append(m, 'Gatos com acesso à rua não entram na reserva.'); end if;
  end if;
  if esp = 'CAO' and not coalesce((p ->> 'docil')::boolean, false) then m := array_append(m, 'O cão precisa ter temperamento dócil para a coleta.'); end if;
  if cardinality(m) = 0 then
    if idade < cfg_n('idade_min') then
      st := 'PAUSED'; ate := (nasc + make_interval(years => cfg_n('idade_min')::int))::timestamptz;
      mot := 'Aguardando completar 1 ano'; sist := true;
    elsif p ->> 'sexo' = 'F' and coalesce((p ->> 'prenhe')::boolean, false) then
      st := 'PAUSED'; ate := agora() + make_interval(days => cfg_n('pausa_gestacao_dias')::int);
      mot := 'Gestação ou lactação'; sist := true;
    end if;
  end if;
  return jsonb_build_object('ok', cardinality(m) = 0, 'motivos', to_jsonb(m), 'status', st,
                            'pausa_ate', ate, 'pausa_motivo', mot, 'pausa_sistema', sist);
end $$;

create or replace function pet_avaliar(p jsonb) returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select _avaliar(p) $$;

-- ============ PERFIL / CADASTRO ============
create or replace function perfil_atual(p jsonb default '{}') returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare u uuid := auth.uid(); v_email text; pf perfis; v_cl clinicas;
begin
  if u is null then return null; end if;
  select * into pf from perfis where id = u;
  if pf.id is null then
    select lower(email) into v_email from auth.users where id = u;
    if v_email is null then return null; end if;
    if exists (select 1 from config where chave = 'admin_emails' and valor @> to_jsonb(v_email)) then
      insert into perfis(id, papel, nome, email) values (u, 'admin', 'Equipe Patas Doadoras', v_email);
    else
      select * into v_cl from clinicas where lower(email) = v_email and perfil_id is null;
      if v_cl.id is not null then
        insert into perfis(id, papel, nome, email, telefone) values (u, 'clinica', v_cl.rt_nome, v_email, v_cl.telefone);
        update clinicas set perfil_id = u where id = v_cl.id;
      end if;
    end if;
    select * into pf from perfis where id = u;
    if pf.id is null then return null; end if;
  end if;
  return jsonb_build_object('id', pf.id, 'papel', pf.papel, 'nome', pf.nome, 'email', pf.email, 'telefone', pf.telefone,
    'tutor', (select to_jsonb(t) from tutores t where t.id = pf.id),
    'clinica', (select to_jsonb(c) - 'perfil_id' from clinicas c where c.perfil_id = pf.id));
end $$;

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
  insert into tutores(id, cidade, bairro, lat, lng, consentimento_em)
  values (u, trim(p ->> 'cidade'), trim(p ->> 'bairro'), (p ->> 'lat')::double precision, (p ->> 'lng')::double precision, agora());
  perform _aud(trim(p ->> 'nome'), 'Conta de tutor criada', 'Consentimento LGPD registrado');
  return perfil_atual();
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
  insert into clinicas(perfil_id, email, razao_social, fantasia, cnpj, registro_pj, telefone, cidade, bairro, lat, lng, rt_nome, rt_crmv, alvara, criado)
  values (u, v_email, trim(p ->> 'razao_social'), trim(p ->> 'fantasia'), trim(p ->> 'cnpj'), p ->> 'registro_pj', trim(p ->> 'telefone'),
    trim(p ->> 'cidade'), trim(p ->> 'bairro'), (p ->> 'lat')::double precision, (p ->> 'lng')::double precision,
    trim(p ->> 'rt_nome'), trim(p ->> 'rt_crmv'), p ->> 'alvara', agora()) returning id into v_id;
  insert into clinica_vets(clinica_id, nome, crmv) values (v_id, trim(p ->> 'rt_nome'), trim(p ->> 'rt_crmv'));
  perform _aud(trim(p ->> 'fantasia'), 'Credenciamento solicitado (UC03)', p ->> 'cnpj');
  return perfil_atual();
end $$;

-- ============ PETS (UC01, UC02) ============
create or replace function pet_cadastrar(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare a jsonb; v_tip text := coalesce(p ->> 'tipagem', 'DESCONHECIDA'); v_id uuid;
begin
  perform _exigir('tutor');
  a := _avaliar(p);
  if not (a ->> 'ok')::boolean then raise exception 'Pet não elegível: %', (select string_agg(x, ' ') from jsonb_array_elements_text(a -> 'motivos') x); end if;
  if v_tip <> 'DESCONHECIDA' and not (
     (p ->> 'especie' = 'CAO' and v_tip in ('DEA 1.1 NEGATIVO','DEA 1.1 POSITIVO')) or
     (p ->> 'especie' = 'GATO' and v_tip in ('TIPO A','TIPO B','TIPO AB'))) then raise exception 'Tipagem inválida para a espécie.'; end if;
  insert into pets(tutor_id, especie, nome, raca, nascimento, peso, sexo, transporte, tipagem, status, pausa_ate, pausa_motivo, pausa_sistema, criado)
  values (auth.uid(), p ->> 'especie', trim(p ->> 'nome'), coalesce(nullif(trim(p ->> 'raca'), ''), 'SRD'), (p ->> 'nascimento')::date,
    (p ->> 'peso')::numeric, coalesce(p ->> 'sexo', 'M'), coalesce((p ->> 'transporte')::boolean, false), v_tip, a ->> 'status',
    (a ->> 'pausa_ate')::timestamptz, a ->> 'pausa_motivo', coalesce((a ->> 'pausa_sistema')::boolean, false), agora()) returning id into v_id;
  insert into pet_historico(pet_id, quando, de, para, motivo) values (v_id, agora(), null, a ->> 'status', 'Cadastro pelo tutor (UC01)');
  return jsonb_build_object('id', v_id, 'status', a ->> 'status', 'pausa_ate', a -> 'pausa_ate', 'pausa_motivo', a -> 'pausa_motivo');
end $$;

create or replace function pet_pausar(p jsonb) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare pe pets; ate timestamptz := nullif(p ->> 'ate', '')::timestamptz;
begin
  perform _exigir('tutor');
  select * into pe from pets where id = (p ->> 'pet_id')::uuid and tutor_id = auth.uid();
  if pe.id is null then raise exception 'Pet não encontrado.'; end if;
  if pe.status = 'RESERVED' then raise exception 'O pet está reservado para um chamado. Desista do chamado antes de pausar.'; end if;
  if pe.status <> 'AVAILABLE' then raise exception 'Só é possível pausar um pet disponível.'; end if;
  if ate is not null and ate <= agora() then raise exception 'A data de retorno precisa ser futura.'; end if;
  perform _pet_para(pe.id, 'PAUSED', 'Pausado pelo tutor (UC02)', ate, coalesce(nullif(p ->> 'motivo', ''), 'Pausa manual'), false);
end $$;

create or replace function pet_reativar(p jsonb) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare pe pets;
begin
  perform _exigir('tutor');
  select * into pe from pets where id = (p ->> 'pet_id')::uuid and tutor_id = auth.uid();
  if pe.id is null then raise exception 'Pet não encontrado.'; end if;
  if pe.status = 'COOLDOWN' then raise exception 'O pet está em descanso pós-doação e volta sozinho em %.', to_char(pe.proxima_doacao, 'DD/MM/YYYY'); end if;
  if pe.status <> 'PAUSED' then raise exception 'Só é possível reativar um pet pausado.'; end if;
  if pe.pausa_sistema then raise exception 'Esta pausa foi definida pelo sistema; a reativação é automática.'; end if;
  perform _pet_para(pe.id, 'AVAILABLE', 'Reativado pelo tutor (UC02)');
end $$;

-- ============ RADAR E CHAMADOS (UC05, UC06) ============
create or replace function radar_buscar(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare c clinicas; v_esp text := p ->> 'especie'; v_tip text := coalesce(nullif(p ->> 'tipagem', ''), 'QUALQUER');
        v_peso numeric := coalesce(nullif(p ->> 'peso_min', '')::numeric, 0); v_raio numeric := coalesce(nullif(p ->> 'raio_km', '')::numeric, 0);
        v_cid text := nullif(p ->> 'cidade', ''); r record; res jsonb := '[]'::jsonb; cod text;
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
      where pe.status = 'AVAILABLE' and pe.especie = v_esp and pe.peso >= v_peso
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
    || ' kg · ' || case when v_raio = 0 then 'toda a RMPA' else 'raio ' || trim_scale(v_raio) || ' km' end || coalesce(' · ' || v_cid, '') || ' → ' || jsonb_array_length(res) || ' resultado(s)');
  return res;
end $$;

create or replace function chamado_criar(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare c clinicas; cods text[]; urg text := p ->> 'urgencia'; nec int := (p ->> 'necessarios')::int; ag timestamptz := nullif(p ->> 'agendado_para', '')::timestamptz;
        v_ch uuid; v_num int; cod text; rr radar_resultados; pe pets; tu tutores; v_tok text; v_exp timestamptz; n int := 0; km_ int;
begin
  c := _clinica_ativa();
  if urg not in ('CRITICA','URGENTE','AGENDADA') then raise exception 'Escolha a urgência.'; end if;
  if coalesce(trim(p ->> 'resumo'), '') = '' then raise exception 'Descreva o caso do paciente receptor.'; end if;
  if not exists (select 1 from clinica_vets where clinica_id = c.id and crmv = p ->> 'vet_crmv') then raise exception 'Veterinário solicitante não pertence à equipe da clínica.'; end if;
  select array(select jsonb_array_elements_text(p -> 'codigos')) into cods;
  if cardinality(cods) = 0 then raise exception 'Selecione ao menos um doador.'; end if;
  if cardinality(cods) > cfg_n('max_convites') then raise exception 'Máximo de % convites por chamado.', cfg_n('max_convites')::int; end if;
  if nec is null or nec < 1 or nec > cardinality(cods) then raise exception 'O número de doadores necessários deve ficar entre 1 e a quantidade selecionada.'; end if;
  if urg = 'AGENDADA' and (ag is null or ag <= agora()) then raise exception 'Informe a data e hora da coleta (no futuro).'; end if;
  insert into chamados(clinica_id, especie, urgencia, resumo, vet_nome, vet_crmv, necessarios, agendado_para, criado)
  values (c.id, 'CAO', urg, trim(p ->> 'resumo'), p ->> 'vet_nome', p ->> 'vet_crmv', nec, case when urg = 'AGENDADA' then ag end, agora())
  returning id, numero into v_ch, v_num;
  foreach cod in array cods loop
    select * into rr from radar_resultados where codigo = cod and clinica_id = c.id and criado > agora() - interval '6 hours';
    if rr.codigo is null then continue; end if;
    select * into pe from pets where id = rr.pet_id for share;
    if pe.status <> 'AVAILABLE' then continue; end if;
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
  perform _aud(c.fantasia, 'Chamado disparado (UC06)', '#' || v_num || ' · ' || urg || ' · ' || n || ' convite(s), ' || least(nec, n) || ' necessário(s)');
  return jsonb_build_object('id', v_ch, 'numero', v_num, 'convites', n);
end $$;

-- ============ RESPOSTA DO TUTOR POR TOKEN (UC07) ============
create or replace function _conv_json(p_tok text) returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r record;
begin
  select v.id, v.status, v.expira_em, v.prazo_chegada, v.token, v.codigo, ch.urgencia, ch.resumo, ch.agendado_para, ch.numero, ch.necessarios,
         c.fantasia, c.bairro cbairro, c.cidade ccidade, c.telefone ctel, pe.nome pet, pe.id pet_id,
         greatest(1, ceil(dist_km(c.lat, c.lng, t.lat, t.lng))) km
    into r
  from convites v join chamados ch on ch.id = v.chamado_id join clinicas c on c.id = ch.clinica_id
       join pets pe on pe.id = v.pet_id join tutores t on t.id = pe.tutor_id
  where v.token = p_tok;
  if r.id is null then return null; end if;
  return jsonb_build_object('token', r.token, 'status', r.status, 'urgencia', r.urgencia, 'resumo', r.resumo, 'agendado_para', r.agendado_para,
    'numero', r.numero, 'expira_em', r.expira_em, 'prazo_chegada', r.prazo_chegada, 'pet', r.pet, 'km', r.km,
    'clinica', jsonb_build_object('fantasia', r.fantasia, 'bairro', r.cbairro, 'cidade', r.ccidade,
       'telefone', case when r.status in ('ACCEPTED','ARRIVED','SCREENED') then r.ctel end),
    'agora', agora());
end $$;

create or replace function convite_ver(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform rodar_rotinas();
  return _conv_json(p ->> 'token');
end $$;

create or replace function convite_aceitar(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v convites; ch chamados; pe pets;
begin
  perform rodar_rotinas();
  select * into v from convites where token = p ->> 'token' for update;
  if v.id is null then raise exception 'Link inválido.'; end if;
  if v.status <> 'PENDING_TUTOR' then raise exception 'Este chamado não está mais aberto.'; end if;
  select * into ch from chamados where id = v.chamado_id for update;
  if ch.status <> 'ABERTO' then raise exception 'Este chamado não está mais aberto.'; end if;
  select * into pe from pets where id = v.pet_id for update;
  if pe.status <> 'AVAILABLE' then
    update convites set status = 'UNAVAILABLE' where id = v.id;
    raise exception 'O pet não está disponível agora.';
  end if;
  update convites set respondido_em = agora() where id = v.id;
  if _ocupadas(ch.id) >= ch.necessarios then
    update convites set status = 'STANDBY' where id = v.id;
    perform _notif_clinica(ch.clinica_id, 'Doador ' || v.codigo || ' entrou na lista de espera', 'As vagas do chamado #' || ch.numero || ' já estavam preenchidas.');
    return _conv_json(v.token);
  end if;
  perform _efetivar(v.id, 'Aceite do tutor (UC07)');
  return _conv_json(v.token);
end $$;

create or replace function convite_recusar(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v convites; ch chamados;
begin
  select * into v from convites where token = p ->> 'token' for update;
  if v.id is null then raise exception 'Link inválido.'; end if;
  if v.status <> 'PENDING_TUTOR' then raise exception 'Este chamado não está mais aberto.'; end if;
  select * into ch from chamados where id = v.chamado_id;
  update convites set status = 'DECLINED', respondido_em = agora() where id = v.id;
  perform _notif_clinica(ch.clinica_id, 'Doador ' || v.codigo || ' não pode agora', 'O contato permanece oculto. Acione outro doador se necessário.');
  perform _preencher_vagas(ch.id);
  return _conv_json(v.token);
end $$;

create or replace function convite_desistir(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v convites; ch chamados; era text;
begin
  select * into v from convites where token = p ->> 'token' for update;
  if v.id is null then raise exception 'Link inválido.'; end if;
  if v.status not in ('ACCEPTED','STANDBY') then raise exception 'Não é possível desistir neste momento.'; end if;
  era := v.status;
  select * into ch from chamados where id = v.chamado_id;
  update convites set status = 'CANCELLED_BY_TUTOR' where id = v.id;
  if era = 'ACCEPTED' then
    perform _pet_para(v.pet_id, 'AVAILABLE', 'Desistência do tutor (UC07)');
    perform _notif_clinica(ch.clinica_id, 'Doador ' || v.codigo || ' desistiu', 'A reserva foi liberada e o contato voltou a ficar oculto.');
    perform _preencher_vagas(ch.id);
  end if;
  return _conv_json(v.token);
end $$;

-- ============ OPERAÇÃO DA CLÍNICA (UC08, UC11) ============
create or replace function _conv_da_clinica(p_id uuid, p_exigir text[]) returns convites language plpgsql security definer set search_path = public, pg_temp as $$
declare c clinicas; v convites;
begin
  c := _clinica_ativa();
  select cv.* into v from convites cv join chamados ch on ch.id = cv.chamado_id where cv.id = p_id and ch.clinica_id = c.id for update of cv;
  if v.id is null then raise exception 'Convite não encontrado.'; end if;
  if not (v.status = any (p_exigir)) then raise exception 'A situação deste doador mudou. Atualize a tela.'; end if;
  return v;
end $$;

create or replace function convite_chegou(p jsonb) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v convites;
begin
  v := _conv_da_clinica((p ->> 'id')::uuid, array['ACCEPTED']);
  update convites set status = 'ARRIVED', chegada_em = agora() where id = v.id;
  perform _checar_demanda(v.chamado_id);
end $$;

create or replace function convite_nao_compareceu(p jsonb) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v convites; pe pets;
begin
  v := _conv_da_clinica((p ->> 'id')::uuid, array['ACCEPTED']);
  update convites set status = 'NO_SHOW' where id = v.id;
  perform _pet_para(v.pet_id, 'AVAILABLE', 'Não comparecimento registrado pela clínica');
  select * into pe from pets where id = v.pet_id;
  perform _notif_tutor(pe.tutor_id, 'Reserva liberada', 'A clínica registrou que o pet não compareceu.');
  perform _preencher_vagas(v.chamado_id);
end $$;

-- Triagem pré-doação, ANTES da coleta (UC08)
create or replace function convite_triagem(p jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v convites; pe pets; ch chamados; ht numeric := (p ->> 'ht')::numeric; inf boolean := coalesce((p ->> 'infeccioso_positivo')::boolean, false);
        fis boolean := coalesce((p ->> 'exame_ok')::boolean, true); tip text := p ->> 'tipagem'; hmin numeric; res text;
begin
  v := _conv_da_clinica((p ->> 'id')::uuid, array['ARRIVED']);
  select * into pe from pets where id = v.pet_id;
  select * into ch from chamados where id = v.chamado_id;
  if ht is null then raise exception 'Informe o hematócrito.'; end if;
  hmin := cfg_n('ht_min_' || lower(pe.especie));
  if tip is null or not ((pe.especie = 'CAO' and tip in ('DEA 1.1 NEGATIVO','DEA 1.1 POSITIVO')) or (pe.especie = 'GATO' and tip in ('TIPO A','TIPO B','TIPO AB'))) then
    raise exception 'Informe a tipagem confirmada.'; end if;
  update convites set triagem = jsonb_build_object('ht', ht, 'infeccioso_positivo', inf, 'exame_ok', fis, 'tipagem', tip, 'quando', agora()) where id = v.id;
  if inf then
    update convites set status = 'SCREEN_FAILED' where id = v.id;
    perform _pet_para(pe.id, 'INELIGIBLE', 'Triagem: teste infeccioso positivo · chamado #' || ch.numero);
    perform _invalidar_outros(pe.id, v.id, 'O pet foi considerado inapto');
    perform _notif_tutor(pe.tutor_id, 'Atualização sobre ' || pe.nome, pe.nome || ' não pôde doar desta vez e saiu da reserva. Procure orientação veterinária; a clínica pode explicar o resultado.');
    res := 'INELIGIBLE';
  elsif not fis or ht < hmin then
    update convites set status = 'SCREEN_FAILED' where id = v.id;
    perform _pet_para(pe.id, 'PAUSED', 'Triagem: ' || case when not fis then 'exame físico alterado' else 'hematócrito ' || trim_scale(ht) || '%' end || ' · chamado #' || ch.numero,
      agora() + make_interval(days => cfg_n('pausa_triagem_dias')::int), 'Reprovação temporária na triagem', true);
    perform _notif_tutor(pe.tutor_id, pe.nome || ' não doou desta vez', 'Na triagem, ' || pe.nome || ' não atingiu os critérios do dia. Fica pausado por ' || cfg_n('pausa_triagem_dias')::int || ' dias e volta sozinho à reserva.');
    res := 'PAUSED';
  else
    update convites set status = 'SCREENED' where id = v.id;
    update pets set tipagem = tip, tipagem_confirmada = true where id = pe.id;
    res := 'SCREENED';
  end if;
  if res <> 'SCREENED' then perform _preencher_vagas(ch.id); end if;
  return jsonb_build_object('resultado', res);
end $$;

create or replace function convite_coleta(p jsonb) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v convites; pe pets; ch chamados;
begin
  v := _conv_da_clinica((p ->> 'id')::uuid, array['SCREENED']);
  select * into pe from pets where id = v.pet_id;
  select * into ch from chamados where id = v.chamado_id;
  update convites set status = 'COMPLETED', concluido_em = agora() where id = v.id;
  perform _pet_para(pe.id, 'COOLDOWN', 'Doação concluída · chamado #' || ch.numero || ' (UC08)');
  update pets set proxima_doacao = agora() + make_interval(days => cfg_n('quarentena_dias')::int), doacoes = doacoes + 1 where id = pe.id;
  perform _notif_tutor(pe.tutor_id, 'Obrigado! ' || pe.nome || ' ajudou a salvar uma vida',
    'A doação foi registrada. ' || pe.nome || ' descansa por ' || cfg_n('quarentena_dias')::int || ' dias e depois volta à reserva automaticamente.');
  if (select count(*) from convites where chamado_id = ch.id and status = 'COMPLETED') >= ch.necessarios then
    update chamados set status = 'ATENDIDO' where id = ch.id;
    perform _aud((select fantasia from clinicas where id = ch.clinica_id), 'Chamado atendido', '#' || ch.numero);
  end if;
end $$;

create or replace function chamado_cancelar(p jsonb) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare c clinicas; ch chamados; r record; mot text := coalesce(nullif(trim(p ->> 'motivo'), ''), 'Outro motivo');
begin
  c := _clinica_ativa();
  select * into ch from chamados where id = (p ->> 'id')::uuid and clinica_id = c.id for update;
  if ch.id is null then raise exception 'Chamado não encontrado.'; end if;
  if ch.status <> 'ABERTO' then raise exception 'Este chamado já foi encerrado.'; end if;
  for r in select v.id, v.status, v.pet_id, pe.tutor_id from convites v join pets pe on pe.id = v.pet_id
           where v.chamado_id = ch.id and v.status in ('PENDING_TUTOR','ACCEPTED','STANDBY','ARRIVED','SCREENED') loop
    if r.status in ('ACCEPTED','ARRIVED','SCREENED') then perform _pet_para(r.pet_id, 'AVAILABLE', 'Chamado #' || ch.numero || ' cancelado pela clínica'); end if;
    update convites set status = 'CANCELLED_BY_CLINIC' where id = r.id;
    perform _notif_tutor(r.tutor_id, 'Chamado cancelado', c.fantasia || ' cancelou o chamado (' || mot || '). Não é preciso se deslocar.');
  end loop;
  update chamados set status = 'CANCELADO', cancelado_motivo = mot where id = ch.id;
  perform _aud(c.fantasia, 'Chamado cancelado (UC11)', '#' || ch.numero || ': ' || mot);
end $$;

create or replace function clinica_equipe_adicionar(p jsonb) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare c clinicas;
begin
  c := _clinica_ativa();
  if coalesce(trim(p ->> 'nome'), '') = '' or coalesce(trim(p ->> 'crmv'), '') = '' then raise exception 'Informe nome e CRMV do veterinário.'; end if;
  insert into clinica_vets(clinica_id, nome, crmv) values (c.id, trim(p ->> 'nome'), trim(p ->> 'crmv'));
end $$;

-- ============ PAINÉIS (leitura) ============
create or replace function tutor_painel(p jsonb default '{}') returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare u uuid;
begin
  perform _exigir('tutor'); perform rodar_rotinas(); u := auth.uid();
  return jsonb_build_object('agora', agora(),
    'pets', coalesce((select jsonb_agg(to_jsonb(x) order by x.criado) from (
        select pe.id, pe.especie, pe.nome, pe.raca, pe.nascimento, idade_txt(pe.nascimento) idade, pe.peso, pe.sexo, pe.status, pe.tipagem, pe.tipagem_confirmada,
               pe.pausa_ate, pe.pausa_motivo, pe.pausa_sistema, pe.proxima_doacao, pe.doacoes, pe.criado,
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
          'vet', ch.vet_nome || ' · ' || ch.vet_crmv, 'necessarios', ch.necessarios, 'agendado_para', ch.agendado_para, 'status', ch.status,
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

-- ============ CURADORIA (UC03, UC04) ============
create or replace function admin_painel(p jsonb default '{}') returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform _exigir('admin'); perform rodar_rotinas();
  return jsonb_build_object('agora', agora(),
    'clinicas', coalesce((select jsonb_agg(to_jsonb(c) - 'perfil_id' order by c.criado desc) from clinicas c), '[]'),
    'auditoria', coalesce((select jsonb_agg(to_jsonb(a) order by a.id desc) from (select quando, ator, acao, detalhe, id from auditoria order by id desc limit 80) a), '[]'),
    'rotinas', coalesce((select jsonb_agg(to_jsonb(r) order by r.id desc) from (select quando, uc, mensagem, id from rotinas_log order by id desc limit 40) r), '[]'),
    'config', (select jsonb_object_agg(chave, valor) from config where chave not in ('admin_emails', 'offset_minutos')),
    'stats', jsonb_build_object(
      'pets', (select jsonb_object_agg(status, n) from (select status, count(*) n from pets group by status) s),
      'tutores', (select count(*) from tutores), 'chamados', (select count(*) from chamados),
      'doacoes', (select coalesce(sum(doacoes), 0) from pets)));
end $$;

create or replace function admin_clinica_cadastrar(p jsonb) returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  perform _exigir('admin');
  if not cnpj_valido(p ->> 'cnpj') then raise exception 'CNPJ inválido: confira os dígitos.'; end if;
  if exists (select 1 from clinicas where regexp_replace(cnpj, '\D', '', 'g') = regexp_replace(p ->> 'cnpj', '\D', '', 'g')) then raise exception 'Já existe uma clínica com este CNPJ.'; end if;
  if exists (select 1 from clinicas where lower(email) = lower(p ->> 'email')) then raise exception 'Já existe uma clínica com este e-mail.'; end if;
  insert into clinicas(email, razao_social, fantasia, cnpj, registro_pj, telefone, cidade, bairro, lat, lng, rt_nome, rt_crmv, alvara, status, verified_at, criado)
  values (lower(trim(p ->> 'email')), trim(p ->> 'razao_social'), trim(p ->> 'fantasia'), trim(p ->> 'cnpj'), p ->> 'registro_pj', trim(p ->> 'telefone'),
    trim(p ->> 'cidade'), trim(p ->> 'bairro'), (p ->> 'lat')::double precision, (p ->> 'lng')::double precision, trim(p ->> 'rt_nome'), trim(p ->> 'rt_crmv'),
    p ->> 'alvara', 'VERIFIED', agora(), agora()) returning id into v_id;
  insert into clinica_vets(clinica_id, nome, crmv) values (v_id, trim(p ->> 'rt_nome'), trim(p ->> 'rt_crmv'));
  perform _aud('Curadoria', 'Clínica parceira cadastrada', trim(p ->> 'fantasia'));
  return v_id;
end $$;

create or replace function admin_clinica_status(p jsonb) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare c clinicas; st text := p ->> 'status'; j text := nullif(trim(p ->> 'justificativa'), '');
begin
  perform _exigir('admin');
  select * into c from clinicas where id = (p ->> 'id')::uuid for update;
  if c.id is null then raise exception 'Clínica não encontrada.'; end if;
  if st not in ('VERIFIED','REJECTED','SUSPENDED') then raise exception 'Situação inválida.'; end if;
  if st in ('REJECTED','SUSPENDED') and j is null then raise exception 'Escreva a justificativa.'; end if;
  update clinicas set status = st, justificativa = case when st = 'VERIFIED' then null else j end,
    verified_at = case when st = 'VERIFIED' then coalesce(verified_at, agora()) else verified_at end where id = c.id;
  perform _notif_clinica(c.id, case st when 'VERIFIED' then 'Credenciamento aprovado' when 'REJECTED' then 'Credenciamento rejeitado' else 'Acesso suspenso' end,
    case st when 'VERIFIED' then 'O radar de doadores da RMPA está liberado.' else j end);
  perform _aud('Curadoria', case st when 'VERIFIED' then 'Clínica aprovada (UC04)' when 'REJECTED' then 'Clínica rejeitada (UC04)' else 'Clínica suspensa' end,
    c.fantasia || coalesce(': ' || j, ''));
end $$;

create or replace function admin_config_salvar(p jsonb) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform _exigir('admin');
  if p ->> 'chave' in ('admin_emails', 'offset_minutos') or not exists (select 1 from config where chave = p ->> 'chave') then raise exception 'Parâmetro inválido.'; end if;
  update config set valor = p -> 'valor' where chave = p ->> 'chave';
  perform _aud('Curadoria', 'Parâmetro alterado', (p ->> 'chave') || ' = ' || (p ->> 'valor'));
end $$;

-- ============ ROTINAS AUTOMÁTICAS (UC09, UC10) ============
create or replace function rodar_rotinas(p jsonb default '{}') returns int language plpgsql security definer set search_path = public, pg_temp as $$
declare r record; n int := 0; chs uuid[] := '{}'; v_ch uuid;
begin
  if not pg_try_advisory_xact_lock(884422) then return 0; end if;
  -- UC09: convite sem resposta no prazo expira (o pet ainda não estava reservado)
  for r in select v.id, v.codigo, ch.id cid, ch.numero, ch.urgencia, ch.clinica_id, pe.tutor_id from convites v
           join chamados ch on ch.id = v.chamado_id join pets pe on pe.id = v.pet_id
           where v.status = 'PENDING_TUTOR' and v.expira_em < agora() loop
    update convites set status = 'EXPIRED' where id = r.id; n := n + 1; chs := chs || r.cid;
    insert into rotinas_log(quando, uc, mensagem) values (agora(), 'UC09', 'Convite ' || r.codigo || ' (chamado #' || r.numero || ') expirou sem resposta');
    perform _notif_clinica(r.clinica_id, 'Convite ' || r.codigo || ' expirou', 'Sem resposta no prazo. Acione outro doador pelo radar.');
    perform _notif_tutor(r.tutor_id, 'Chamado encerrado', 'O prazo para responder ao chamado terminou.');
  end loop;
  -- UC09: aceito que não chegou no prazo vira não comparecimento e libera o pet
  for r in select v.id, v.codigo, ch.id cid, ch.numero, ch.clinica_id, pe.id pid, pe.nome, pe.tutor_id from convites v
           join chamados ch on ch.id = v.chamado_id join pets pe on pe.id = v.pet_id
           where v.status = 'ACCEPTED' and v.prazo_chegada < agora() loop
    update convites set status = 'NO_SHOW' where id = r.id; n := n + 1; chs := chs || r.cid;
    perform _pet_para(r.pid, 'AVAILABLE', 'Não comparecimento no prazo (UC09)');
    insert into rotinas_log(quando, uc, mensagem) values (agora(), 'UC09', r.nome || ' não compareceu no prazo do chamado #' || r.numero || '; reserva liberada');
    perform _notif_clinica(r.clinica_id, 'Doador ' || r.codigo || ' não compareceu', 'A reserva foi liberada e o contato voltou a ficar oculto.');
    perform _notif_tutor(r.tutor_id, 'Reserva liberada', 'O prazo de comparecimento terminou e a reserva foi liberada.');
  end loop;
  -- UC10: aposentadoria por idade (antes das reativações)
  for r in select id, nome, tutor_id, doacoes from pets where status in ('AVAILABLE','PAUSED','COOLDOWN') and idade_anos(nascimento) >= cfg_n('idade_max') loop
    perform _pet_para(r.id, 'INELIGIBLE_AGE', 'Aposentadoria por idade (UC10)');
    perform _invalidar_outros(r.id, null, 'O pet completou ' || cfg_n('idade_max')::int || ' anos e foi aposentado'); n := n + 1;
    insert into rotinas_log(quando, uc, mensagem) values (agora(), 'UC10', r.nome || ' completou ' || cfg_n('idade_max')::int || ' anos e foi aposentado');
    perform _notif_tutor(r.tutor_id, 'Certificado de gratidão: ' || r.nome, r.nome || ' se aposenta da reserva após ' || r.doacoes || ' doação(ões). Obrigado!');
  end loop;
  -- UC10: fim da quarentena
  for r in select id, nome, tutor_id from pets where status = 'COOLDOWN' and proxima_doacao <= agora() loop
    perform _pet_para(r.id, 'AVAILABLE', 'Fim do descanso (UC10)'); n := n + 1;
    insert into rotinas_log(quando, uc, mensagem) values (agora(), 'UC10', r.nome || ' terminou o descanso e voltou à reserva');
    perform _notif_tutor(r.tutor_id, r.nome || ' já pode salvar vidas novamente', 'O descanso terminou e o pet voltou a ficar disponível.');
  end loop;
  -- UC10: fim de pausa com data (idade mínima, gestação, triagem, pausa manual)
  for r in select id, nome, tutor_id, pausa_motivo from pets where status = 'PAUSED' and pausa_ate is not null and pausa_ate <= agora() loop
    perform _pet_para(r.id, 'AVAILABLE', 'Fim da pausa: ' || coalesce(r.pausa_motivo, '') || ' (UC10)'); n := n + 1;
    insert into rotinas_log(quando, uc, mensagem) values (agora(), 'UC10', r.nome || ': fim da pausa (' || coalesce(r.pausa_motivo, '') || ')');
    perform _notif_tutor(r.tutor_id, r.nome || ' voltou à reserva', 'A pausa terminou e o pet está disponível de novo.');
  end loop;
  for v_ch in select distinct unnest(chs) loop perform _preencher_vagas(v_ch); end loop;
  delete from radar_resultados where criado < agora() - interval '6 hours';
  return n;
end $$;

-- ============ ESTATÍSTICAS PÚBLICAS (página de conscientização) ============
create or replace function stats_publicas(p jsonb default '{}') returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'agora', agora(),
    'reserva', (select count(*) from pets where status in ('AVAILABLE','RESERVED','COOLDOWN','PAUSED')),
    'disponiveis', (select count(*) from pets where status = 'AVAILABLE'),
    'doacoes', (select coalesce(sum(doacoes), 0) from pets),
    'clinicas', (select count(*) from clinicas where status = 'VERIFIED'),
    'criterios', jsonb_build_object('idade_min', cfg_n('idade_min'), 'idade_max', cfg_n('idade_max'), 'peso_min_cao', cfg_n('peso_min_cao'), 'peso_min_gato', cfg_n('peso_min_gato'))) $$;

-- ============ PERMISSÕES ============
revoke all on all functions in schema public from public, anon, authenticated;
grant execute on function convite_ver(jsonb), convite_aceitar(jsonb), convite_recusar(jsonb), convite_desistir(jsonb), rodar_rotinas(jsonb), stats_publicas(jsonb) to anon, authenticated;
grant execute on function pet_avaliar(jsonb), perfil_atual(jsonb), tutor_registrar(jsonb), clinica_solicitar(jsonb), pet_cadastrar(jsonb), pet_pausar(jsonb), pet_reativar(jsonb),
  radar_buscar(jsonb), chamado_criar(jsonb), convite_chegou(jsonb), convite_nao_compareceu(jsonb), convite_triagem(jsonb), convite_coleta(jsonb), chamado_cancelar(jsonb),
  clinica_equipe_adicionar(jsonb), tutor_painel(jsonb), clinica_painel(jsonb), admin_painel(jsonb), admin_clinica_cadastrar(jsonb), admin_clinica_status(jsonb),
  admin_config_salvar(jsonb) to authenticated;
