-- Dados fictícios para o modo demo. Pessoas, clínicas, CNPJs e telefones não existem.
insert into auth.users(id, email) values
 ('a0000000-0000-4000-8000-000000000001', 'ana@exemplo.com'),
 ('a0000000-0000-4000-8000-000000000002', 'carlos@exemplo.com'),
 ('a0000000-0000-4000-8000-000000000003', 'juliana@exemplo.com'),
 ('a0000000-0000-4000-8000-000000000011', 'vetsul@exemplo.com'),
 ('a0000000-0000-4000-8000-000000000012', 'pataamiga@exemplo.com'),
 ('a0000000-0000-4000-8000-000000000099', 'admin@exemplo.com');

insert into perfis(id, papel, nome, email, telefone, criado) values
 ('a0000000-0000-4000-8000-000000000001', 'tutor', 'Ana Ribeiro',    'ana@exemplo.com',    '(51) 99555-0101', now() - interval '150 days'),
 ('a0000000-0000-4000-8000-000000000002', 'tutor', 'Carlos Menezes', 'carlos@exemplo.com', '(51) 99555-0102', now() - interval '90 days'),
 ('a0000000-0000-4000-8000-000000000003', 'tutor', 'Juliana Prates', 'juliana@exemplo.com', '(51) 99555-0103', now() - interval '300 days'),
 ('a0000000-0000-4000-8000-000000000011', 'clinica', 'Dra. Marina Kessler', 'vetsul@exemplo.com', '(51) 3555-0101', now() - interval '200 days'),
 ('a0000000-0000-4000-8000-000000000012', 'clinica', 'Dr. Rafael Tonin', 'pataamiga@exemplo.com', '(51) 3555-0202', now() - interval '2 days'),
 ('a0000000-0000-4000-8000-000000000099', 'admin', 'Equipe Patas Doadoras', 'admin@exemplo.com', null, now());

insert into tutores(id, cidade, bairro, lat, lng, consentimento_em) values
 ('a0000000-0000-4000-8000-000000000001', 'Porto Alegre', 'Menino Deus', -30.0507, -51.2236, now() - interval '150 days'),
 ('a0000000-0000-4000-8000-000000000002', 'Canoas', 'Marechal Rondon', -29.9300, -51.1700, now() - interval '90 days'),
 ('a0000000-0000-4000-8000-000000000003', 'Cachoeirinha', 'Vila Imbuí', -29.9500, -51.0900, now() - interval '300 days');

insert into clinicas(id, perfil_id, email, razao_social, fantasia, cnpj, registro_pj, telefone, cidade, bairro, lat, lng, rt_nome, rt_crmv, alvara, status, verified_at, criado) values
 ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000011', 'vetsul@exemplo.com', 'Hospital Veterinário Sul Ltda', 'VetSul 24h', '11.222.333/0001-81', 'CRMV-RS PJ 04512', '(51) 3555-0101', 'Porto Alegre', 'Petrópolis', -30.0430, -51.1790, 'Dra. Marina Kessler', 'CRMV-RS 9876', 'alvara-vetsul-2026.pdf', 'VERIFIED', now() - interval '200 days', now() - interval '210 days'),
 ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000012', 'pataamiga@exemplo.com', 'Clínica Pata Amiga ME', 'Pata Amiga', '11.444.777/0001-61', 'CRMV-RS PJ 07788', '(51) 3555-0202', 'Canoas', 'Centro', -29.9178, -51.1839, 'Dr. Rafael Tonin', 'CRMV-RS 14550', 'alvara-pata-amiga.pdf', 'PENDING_VERIFICATION', null, now() - interval '2 days');
insert into clinica_vets(clinica_id, nome, crmv) values
 ('c0000000-0000-4000-8000-000000000001', 'Dra. Marina Kessler', 'CRMV-RS 9876'),
 ('c0000000-0000-4000-8000-000000000001', 'Dr. Paulo Azevedo', 'CRMV-RS 11223'),
 ('c0000000-0000-4000-8000-000000000002', 'Dr. Rafael Tonin', 'CRMV-RS 14550');

insert into pets(id, tutor_id, especie, nome, raca, nascimento, peso, sexo, transporte, tipagem, tipagem_confirmada, status, pausa_ate, pausa_motivo, pausa_sistema, proxima_doacao, doacoes, criado) values
 ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'CAO',  'Thor',   'Pastor Alemão',   (current_date - interval '5 years 40 days')::date,  34,  'M', true,  'DEA 1.1 NEGATIVO', true,  'AVAILABLE', null, null, false, null, 2, now() - interval '150 days'),
 ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'GATO', 'Mel',    'SRD',             (current_date - interval '3 years 100 days')::date, 5.2, 'F', false, 'DESCONHECIDA',    false, 'AVAILABLE', null, null, false, null, 0, now() - interval '150 days'),
 ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'CAO',  'Pipoca', 'SRD',             (current_date - interval '330 days')::date,         26,  'F', true,  'DESCONHECIDA',    false, 'PAUSED', (current_date + interval '35 days')::timestamptz, 'Aguardando completar 1 ano', true, null, 0, now() - interval '20 days'),
 ('b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000002', 'CAO',  'Bruce',  'Labrador',        (current_date - interval '6 years 10 days')::date, 31,  'M', true,  'DESCONHECIDA',    false, 'AVAILABLE', null, null, false, null, 0, now() - interval '90 days'),
 ('b0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000002', 'CAO',  'Luna',   'Golden Retriever',(current_date - interval '2 years 60 days')::date, 28,  'F', false, 'DEA 1.1 POSITIVO', true,  'PAUSED', (now() + interval '10 days'), 'Cio', false, null, 1, now() - interval '90 days'),
 ('b0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000003', 'CAO',  'Zeus',   'Rottweiler',      (current_date - interval '4 years 200 days')::date, 46,  'M', true,  'DEA 1.1 NEGATIVO', true,  'COOLDOWN', null, null, false, now() + interval '20 days', 3, now() - interval '300 days'),
 ('b0000000-0000-4000-8000-000000000007', 'a0000000-0000-4000-8000-000000000003', 'GATO', 'Nina',   'Maine Coon',      (current_date - interval '7 years 360 days')::date, 6.1, 'F', true,  'TIPO A',          true,  'AVAILABLE', null, null, false, null, 4, now() - interval '300 days'),
 ('b0000000-0000-4000-8000-000000000008', 'a0000000-0000-4000-8000-000000000003', 'CAO',  'Fred',   'Boxer',           (current_date - interval '3 years 20 days')::date,  33,  'M', false, 'DESCONHECIDA',    false, 'AVAILABLE', null, null, false, null, 0, now() - interval '300 days');
insert into pet_historico(pet_id, quando, de, para, motivo)
 select id, criado, null, status, 'Dados de exemplo' from pets;

-- um chamado crítico aberto para o Bruce e um chamado antigo já concluído
insert into chamados(id, clinica_id, especie, urgencia, resumo, vet_nome, vet_crmv, necessarios, agendado_para, status, criado) values
 ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'CAO', 'AGENDADA', 'Cirurgia eletiva de esplenectomia; reserva de sangue total.', 'Dra. Marina Kessler', 'CRMV-RS 9876', 1, now() - interval '70 days', 'ATENDIDO', now() - interval '71 days'),
 ('d0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'CAO', 'CRITICA',  'Cão SRD de 18 kg, atropelado, hematócrito 14%. Precisa de transfusão de sangue total.', 'Dr. Paulo Azevedo', 'CRMV-RS 11223', 1, null, 'ABERTO', now() - interval '5 minutes');
insert into convites(chamado_id, pet_id, codigo, token, status, expira_em, prazo_chegada, concluido_em, criado) values
 ('d0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000006', 'D-Z3W8A1', 'demozeus0001', 'COMPLETED', now() - interval '71 days', now() - interval '70 days', now() - interval '70 days', now() - interval '71 days'),
 ('d0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000004', 'D-7K2Q9B', 'demobruce-critico', 'PENDING_TUTOR', now() + interval '25 minutes', null, null, now() - interval '5 minutes');
insert into notificacoes(perfil_id, email, titulo, texto, link, criado) values
 ('a0000000-0000-4000-8000-000000000002', 'carlos@exemplo.com', 'Chamado CRÍTICO: VetSul 24h precisa de Bruce', 'VetSul 24h (Petrópolis, Porto Alegre), a cerca de 13 km. Responda em até 30 minutos pelo link seguro.', '/c/demobruce-critico', now() - interval '5 minutes');
insert into auditoria(quando, ator, acao, detalhe) values
 (now() - interval '6 minutes', 'VetSul 24h', 'Consulta ao radar (UC05)', 'Cão · tipagem qualquer · peso ≥ 25 kg · raio 20 km → 3 resultado(s)');
-- o VetSul também é banco de sangue; o Fred só atende emergências
update clinicas set tipos = '{BANCO,HOSPITAL}' where id = 'c0000000-0000-4000-8000-000000000001';
update pets set aceita_rotina = false where id = 'b0000000-0000-4000-8000-000000000008';
-- Ana e Carlos deixam a clínica chamar pelo WhatsApp; a Juliana não
update tutores set whatsapp_em = consentimento_em where id in ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002');
