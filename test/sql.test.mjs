import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const f = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let db = new PGlite();
process.on('uncaughtException', e => { console.log('ERRO:', String(e.message).slice(0, 300)); process.exit(2); });
const ARQUIVOS = ['demo/shim.sql', 'supabase/migrations/0001_patas_doadoras.sql', 'supabase/migrations/0002_bancos_e_rotina.sql', 'supabase/migrations/0002_bancos_e_rotina.sql', 'supabase/migrations/0003_login_com_senha.sql', 'supabase/migrations/0004_convite_whatsapp.sql', 'demo/demo_funcs.sql', 'demo/seed.sql']; // a 0002 roda duas vezes para provar que pode repetir
for (const p of ARQUIVOS) await db.exec(f(p));

const U = { ana: 'a0000000-0000-4000-8000-000000000001', carlos: 'a0000000-0000-4000-8000-000000000002', juliana: 'a0000000-0000-4000-8000-000000000003',
  vetsul: 'a0000000-0000-4000-8000-000000000011', pata: 'a0000000-0000-4000-8000-000000000012', admin: 'a0000000-0000-4000-8000-000000000099' };
let fails = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fails++; console.log('  FAIL', m); } else console.log('  ok  ', m); };
async function call(uid, fn, args = {}) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid || '']);
  await db.exec(uid ? 'set role authenticated' : 'set role anon');
  try { const r = await db.query(`select ${fn}($1::jsonb) as r`, [JSON.stringify(args)]); return r.rows[0].r; }
  finally { await db.exec('reset role'); }
}
const fail = async (uid, fn, args, frag) => { try { await call(uid, fn, args); ok(false, `${fn} deveria falhar (${frag})`); } catch (e) { ok(e.message.includes(frag), `${fn} bloqueado: ${e.message.slice(0, 70)}`); } };
const q = async s => (await db.query(s)).rows;
const status = async nome => (await q(`select status from pets where nome='${nome}'`))[0].status;

console.log('\n# Segurança');
await db.exec('set role authenticated');
try { await db.query('select * from pets'); ok(false, 'tabela pets não deveria ser legível'); } catch (e) { ok(/permission denied/.test(e.message), 'tabelas bloqueadas para a API'); }
await db.exec('reset role');
await fail(U.carlos, 'radar_buscar', { especie: 'CAO' }, 'Ação não permitida');
await fail(U.pata, 'radar_buscar', { especie: 'CAO' }, 'ainda não verificada');
await fail(U.carlos, 'admin_painel', {}, 'Ação não permitida');
await fail(null, 'tutor_painel', {}, 'permission denied');

const sp = await call(null, 'stats_publicas'); ok(sp.disponiveis >= 1 && sp.clinicas === 1 && !JSON.stringify(sp).match(/nome|telefone/), 'estatísticas públicas sem dados pessoais');
console.log('\n# UC07 resposta por link (sem login) e privacidade');
let v = await call(null, 'convite_ver', { token: 'demobruce-critico' });
ok(v.status === 'PENDING_TUTOR' && v.clinica.telefone === null, 'link mostra o chamado e não vaza telefone da clínica antes do aceite');
await call(U.carlos, 'tutor_whatsapp', { aceita: false }); // sem autorização, vale o sigilo total até o aceite
let cp = await call(U.vetsul, 'clinica_painel');
ok(cp.chamados[0].convites[0].contato === null, 'clínica não vê contato do tutor antes do aceite');
ok(!JSON.stringify(cp).includes('Carlos') && !JSON.stringify(cp).includes('99555'), 'sem autorização, nada do tutor trafega no painel da clínica');
v = await call(null, 'convite_aceitar', { token: 'demobruce-critico' });
ok(v.status === 'ACCEPTED' && v.prazo_chegada, 'aceite efetivado com prazo de chegada');
ok(await status('Bruce') === 'RESERVED', 'pet fica Reservado');
cp = await call(U.vetsul, 'clinica_painel');
ok(cp.chamados[0].convites[0].contato?.tutor === 'Carlos Menezes', 'contato do tutor liberado só após o aceite');
await fail(null, 'convite_aceitar', { token: 'demobruce-critico' }, 'não está mais aberto');
await fail(U.carlos, 'pet_pausar', { pet_id: 'b0000000-0000-4000-8000-000000000004' }, 'reservado');

console.log('\n# UC08 triagem antes da coleta + quarentena');
const cid = cp.chamados[0].convites[0].id;
await fail(U.vetsul, 'convite_triagem', { id: cid, ht: 45, tipagem: 'DEA 1.1 NEGATIVO' }, 'situação deste doador mudou');
await call(U.vetsul, 'convite_chegou', { id: cid });
await fail(U.vetsul, 'convite_coleta', { id: cid }, 'situação deste doador mudou');
let t = await call(U.vetsul, 'convite_triagem', { id: cid, ht: 45, infeccioso_positivo: false, exame_ok: true, tipagem: 'DEA 1.1 NEGATIVO' });
ok(t.resultado === 'SCREENED', 'triagem aprovada');
await call(U.vetsul, 'convite_coleta', { id: cid });
let b = (await q("select status, tipagem, tipagem_confirmada, doacoes, proxima_doacao > now() + interval '89 days' as q from pets where nome='Bruce'"))[0];
ok(b.status === 'COOLDOWN' && b.tipagem === 'DEA 1.1 NEGATIVO' && b.tipagem_confirmada && b.doacoes === 1 && b.q, 'Bruce em quarentena de 90 dias, tipagem confirmada');
ok((await q("select status from chamados where numero=2"))[0].status === 'ATENDIDO', 'chamado atendido');
await fail(U.carlos, 'pet_reativar', { pet_id: 'b0000000-0000-4000-8000-000000000004' }, 'descanso');

console.log('\n# UC05 radar anonimizado');
let radar = await call(U.vetsul, 'radar_buscar', { especie: 'CAO', tipagem: 'QUALQUER', peso_min: 25, raio_km: 0 });
ok(radar.length === 2 && radar.map(r => r.raca).sort().join() === 'Boxer,Pastor Alemão', 'só pets Disponíveis (Thor, Fred), ordenados por distância');
ok(radar[0].raca === 'Pastor Alemão', 'mais perto primeiro');
const keys = Object.keys(radar[0]).sort().join();
ok(keys === 'bairro,cidade,codigo,idade,km,peso,raca,tipagem,tipagem_confirmada,transporte', 'campos do radar sem nome, telefone, CPF ou endereço');
ok(!/Ana|Juliana|99555/.test(JSON.stringify(radar)), 'sem dados pessoais na resposta');
let radar2 = await call(U.vetsul, 'radar_buscar', { especie: 'CAO', tipagem: 'QUALQUER', peso_min: 25, raio_km: 0 });
ok(radar[0].codigo !== radar2[0].codigo, 'código muda a cada consulta');
ok((await call(U.vetsul, 'radar_buscar', { especie: 'CAO', tipagem: 'DEA 1.1 NEGATIVO', peso_min: 25, raio_km: 0 })).length === 1, 'filtro por tipagem');
ok((await call(U.vetsul, 'radar_buscar', { especie: 'GATO', tipagem: 'QUALQUER', raio_km: 0 })).length === 2, 'gatos: Mel e Nina');
ok((await q("select count(*)::int n from auditoria where acao like 'Consulta ao radar%'"))[0].n >= 5, 'consultas gravadas na auditoria');

console.log('\n# UC06 chamado com 2 convites e 1 vaga; lista de espera; demanda suprida');
await fail(U.vetsul, 'chamado_criar', { codigos: radar2.map(r => r.codigo), urgencia: 'CRITICA', resumo: 'x', vet_nome: 'Fulano', vet_crmv: 'CRMV-RS 1', necessarios: 1 }, 'não pertence à equipe');
await fail(U.vetsul, 'chamado_criar', { codigos: radar2.map(r => r.codigo), urgencia: 'CRITICA', resumo: 'x', vet_nome: 'Dr. Paulo Azevedo', vet_crmv: 'CRMV-RS 11223', necessarios: 3 }, 'entre 1');
await fail(U.vetsul, 'chamado_criar', { codigos: radar2.map(r => r.codigo), urgencia: 'AGENDADA', resumo: 'x', vet_nome: 'Dr. Paulo Azevedo', vet_crmv: 'CRMV-RS 11223', necessarios: 1 }, 'data e hora');
const ch = await call(U.vetsul, 'chamado_criar', { codigos: radar2.map(r => r.codigo), urgencia: 'URGENTE', resumo: 'Cão com anemia grave', vet_nome: 'Dr. Paulo Azevedo', vet_crmv: 'CRMV-RS 11223', necessarios: 1 });
ok(ch.convites === 2, 'dois convites criados');
const toks = await q("select token, codigo, p.nome from convites c join pets p on p.id=c.pet_id where chamado_id=(select id from chamados where numero=" + ch.numero + ") order by p.nome");
const tok = Object.fromEntries(toks.map(r => [r.nome, r.token]));
ok((await q("select count(*)::int n from notificacoes where link like '/c/%' and criado >= now() - interval '1 minute'"))[0].n >= 2, 'tutores notificados com link seguro');
await call(null, 'convite_aceitar', { token: tok.Thor });
const f2 = await call(null, 'convite_aceitar', { token: tok.Fred });
ok(f2.status === 'STANDBY' && await status('Fred') === 'AVAILABLE', 'segundo aceite vai para a lista de espera e o pet continua Disponível');
// Thor desiste: Fred é convocado
await call(null, 'convite_desistir', { token: tok.Thor });
ok(await status('Thor') === 'AVAILABLE' && await status('Fred') === 'RESERVED', 'desistência libera Thor e convoca Fred da lista de espera');
// Fred chega e há 1 necessário: nada mais a cancelar; clínica registra não comparecimento de outro cenário abaixo
let cp2 = await call(U.vetsul, 'clinica_painel');
const cvFred = cp2.chamados.find(c => c.numero === ch.numero).convites.find(x => x.status === 'ACCEPTED');
await call(U.vetsul, 'convite_nao_compareceu', { id: cvFred.id });
ok(await status('Fred') === 'AVAILABLE', 'não comparecimento libera o pet');
ok((await q("select count(*)::int n from notificacoes where titulo like '%sem doadores ativos%'"))[0].n >= 1, 'clínica avisada quando não resta doador ativo');

console.log('\n# Demanda suprida cancela excedentes');
radar = await call(U.vetsul, 'radar_buscar', { especie: 'CAO', peso_min: 25, raio_km: 0 });
const ch2 = await call(U.vetsul, 'chamado_criar', { codigos: radar.map(r => r.codigo), urgencia: 'CRITICA', resumo: 'Hemorragia', vet_nome: 'Dra. Marina Kessler', vet_crmv: 'CRMV-RS 9876', necessarios: 1 });
const tk = await q("select token, p.nome from convites c join pets p on p.id=c.pet_id where chamado_id=(select id from chamados where numero=" + ch2.numero + ")");
const tt = Object.fromEntries(tk.map(r => [r.nome, r.token]));
await call(null, 'convite_aceitar', { token: tt.Thor });
cp2 = await call(U.vetsul, 'clinica_painel');
const cvThor = cp2.chamados.find(c => c.numero === ch2.numero).convites.find(x => x.status === 'ACCEPTED');
await call(U.vetsul, 'convite_chegou', { id: cvThor.id });
ok((await q(`select status from convites where token='${tt.Fred}'`))[0].status === 'CANCELLED_BY_MATCH', 'Fred cancelado automaticamente (demanda suprida)');
// reprovação temporária por hematócrito
t = await call(U.vetsul, 'convite_triagem', { id: cvThor.id, ht: 30, exame_ok: true, tipagem: 'DEA 1.1 NEGATIVO' });
ok(t.resultado === 'PAUSED' && await status('Thor') === 'PAUSED', 'hematócrito baixo: pausa temporária, sem quarentena');
ok((await q("select pausa_sistema, doacoes from pets where nome='Thor'"))[0].pausa_sistema === true, 'pausa de triagem é do sistema (tutor não reativa)');
await fail(U.ana, 'pet_reativar', { pet_id: 'b0000000-0000-4000-8000-000000000001' }, 'definida pelo sistema');

console.log('\n# Triagem com doença: inapto + aviso neutro');
radar = await call(U.vetsul, 'radar_buscar', { especie: 'GATO', raio_km: 0 });
const ch3 = await call(U.vetsul, 'chamado_criar', { codigos: radar.map(r => r.codigo).slice(0, 1), urgencia: 'URGENTE', resumo: 'Gato anêmico', vet_nome: 'Dra. Marina Kessler', vet_crmv: 'CRMV-RS 9876', necessarios: 1 });
const tg = (await q("select token, p.nome from convites c join pets p on p.id=c.pet_id where chamado_id=(select id from chamados where numero=" + ch3.numero + ")"))[0];
await call(null, 'convite_aceitar', { token: tg.token });
cp2 = await call(U.vetsul, 'clinica_painel');
const cvG = cp2.chamados.find(c => c.numero === ch3.numero).convites[0];
await call(U.vetsul, 'convite_chegou', { id: cvG.id });
await fail(U.vetsul, 'convite_triagem', { id: cvG.id, ht: 35, tipagem: 'DEA 1.1 NEGATIVO' }, 'tipagem confirmada');
await call(U.vetsul, 'convite_triagem', { id: cvG.id, ht: 35, infeccioso_positivo: true, tipagem: 'TIPO A' });
ok(await status(tg.nome) === 'INELIGIBLE', 'teste positivo: pet Inapto clínico');
const nt = (await q(`select texto from notificacoes where titulo like 'Atualização sobre ${tg.nome}%'`))[0];
ok(nt && !/FeLV|FIV|positivo/i.test(nt.texto), 'aviso ao tutor não revela o diagnóstico');

console.log('\n# UC01 elegibilidade');
const base = { especie: 'CAO', nome: 'Rex', raca: 'SRD', nascimento: '2022-03-01', peso: 30, sexo: 'M', vacina: true, verm: true, docil: true };
let a = await call(U.ana, 'pet_avaliar', base); ok(a.ok && a.status === 'AVAILABLE', 'cão apto entra Disponível');
a = await call(U.ana, 'pet_avaliar', { ...base, peso: 20, transfusao: true, docil: false });
ok(!a.ok && a.motivos.length === 3, 'cão leve + transfusão + arisco: 3 motivos listados');
a = await call(U.ana, 'pet_avaliar', { ...base, especie: 'GATO', peso: 5, docil: false, fiv_positivo: true }); ok(!a.ok && a.motivos.some(m => m.includes('FIV')), 'gato FIV positivo bloqueado');
a = await call(U.ana, 'pet_avaliar', { ...base, especie: 'GATO', peso: 5, docil: false, acesso_rua: true }); ok(!a.ok && a.motivos.some(m => m.includes('rua')), 'gato com acesso à rua bloqueado');
a = await call(U.ana, 'pet_avaliar', { ...base, especie: 'GATO', peso: 5, docil: false }); ok(a.ok, 'gato sem teste de FIV/FeLV entra normalmente (teste é na clínica)');
a = await call(U.ana, 'pet_avaliar', { ...base, nascimento: '2015-01-01' }); ok(!a.ok && a.motivos.some(m => m.includes('idade máxima')), 'mais de 8 anos bloqueado');
const nasc = new Date(); nasc.setMonth(nasc.getMonth() - 7);
a = await call(U.ana, 'pet_avaliar', { ...base, nascimento: nasc.toISOString().slice(0, 10) }); ok(a.ok && a.status === 'PAUSED' && a.pausa_sistema, 'filhote: apto, entra Pausado até 1 ano (não é inapto)');
a = await call(U.ana, 'pet_avaliar', { ...base, sexo: 'F', prenhe: true }); ok(a.status === 'PAUSED' && a.pausa_motivo.includes('Gestação'), 'fêmea prenhe: pausa de 90 dias');
await fail(U.ana, 'pet_cadastrar', { ...base, peso: 10 }, 'Pet não elegível');
const novo = await call(U.ana, 'pet_cadastrar', base); ok(novo.status === 'AVAILABLE', 'pet cadastrado');
await call(U.ana, 'pet_pausar', { pet_id: novo.id, motivo: 'Viagem', ate: new Date(Date.now() + 5 * 864e5).toISOString() });
ok(await status('Rex') === 'PAUSED', 'tutor pausa o pet (UC02)');
await call(U.ana, 'pet_reativar', { pet_id: novo.id }); ok(await status('Rex') === 'AVAILABLE', 'tutor reativa pausa manual');
await fail(U.carlos, 'pet_pausar', { pet_id: novo.id }, 'não encontrado');
await fail(U.ana, 'pet_pausar', { pet_id: 'b0000000-0000-4000-8000-000000000002' }, 'disponível');

console.log('\n# UC09 e UC10 rotinas (viagem no tempo)');
radar = await call(U.vetsul, 'radar_buscar', { especie: 'CAO', peso_min: 25, raio_km: 0, tipagem: 'QUALQUER' });
const exp = await call(U.vetsul, 'chamado_criar', { codigos: radar.map(r => r.codigo).slice(0, 1), urgencia: 'CRITICA', resumo: 'Teste expiração', vet_nome: 'Dra. Marina Kessler', vet_crmv: 'CRMV-RS 9876', necessarios: 1 });
const ex = (await q("select token, p.nome from convites c join pets p on p.id=c.pet_id where chamado_id=(select id from chamados where numero=" + exp.numero + ")"))[0];
await call(null, 'demo_avancar', { minutos: 20 });
ok((await call(null, 'convite_ver', { token: ex.token })).status === 'PENDING_TUTOR', 'após 20 min (prazo crítico = 30) o convite segue aberto');
await call(null, 'demo_avancar', { minutos: 15 });
ok((await call(null, 'convite_ver', { token: ex.token })).status === 'EXPIRED', 'após 35 min o convite crítico expira');
await fail(null, 'convite_aceitar', { token: ex.token }, 'não está mais aberto');
ok(await status(ex.nome) === 'AVAILABLE', 'pet que não respondeu continua Disponível (nunca esteve reservado)');
// aceito que não chega
radar = await call(U.vetsul, 'radar_buscar', { especie: 'CAO', peso_min: 25, raio_km: 0 });
const nc = await call(U.vetsul, 'chamado_criar', { codigos: radar.map(r => r.codigo).slice(0, 1), urgencia: 'CRITICA', resumo: 'Teste no-show', vet_nome: 'Dra. Marina Kessler', vet_crmv: 'CRMV-RS 9876', necessarios: 1 });
const nn = (await q("select token, p.nome from convites c join pets p on p.id=c.pet_id where chamado_id=(select id from chamados where numero=" + nc.numero + ")"))[0];
await call(null, 'convite_aceitar', { token: nn.token });
ok(await status(nn.nome) === 'RESERVED', 'aceito: reservado');
await call(null, 'demo_avancar', { minutos: 121 });
ok(await status(nn.nome) === 'AVAILABLE' && (await q(`select status from convites where token='${nn.token}'`))[0].status === 'NO_SHOW', 'não chegou em 2 h: Não compareceu e pet liberado');
await call(null, 'demo_avancar', { minutos: 60 * 24 * 7 });
ok(await status('Pipoca') === 'AVAILABLE' || (await q("select pausa_ate from pets where nome='Pipoca'"))[0].pausa_ate !== null, 'pausas com data são verificadas');
ok(await status('Luna') === 'PAUSED', 'Luna segue pausada (cio dura 10 dias)');
ok(await status('Nina') === 'INELIGIBLE_AGE', 'Nina completou 8 anos e foi aposentada');
ok((await q("select count(*)::int n from notificacoes where titulo like 'Certificado%'"))[0].n === 1, 'certificado de gratidão enviado');
await call(null, 'demo_avancar', { minutos: 60 * 24 * 90 });
ok(await status('Bruce') === 'AVAILABLE', 'Bruce sai da quarentena após 90 dias');
ok(await status('Luna') === 'AVAILABLE', 'Luna volta do cio automaticamente');
ok(await status('Pipoca') === 'AVAILABLE', 'Pipoca (1 ano completo) volta sozinha à reserva');

console.log('\n# UC03/UC04 credenciamento e curadoria');
await fail(U.admin, 'admin_clinica_cadastrar', { email: 'x@x.com', razao_social: 'X', fantasia: 'X', cnpj: '11.111.111/1111-11', telefone: '1', cidade: 'Canoas', bairro: 'Centro', rt_nome: 'A', rt_crmv: '1' }, 'CNPJ inválido');
await fail(U.pata, 'radar_buscar', { especie: 'CAO' }, 'ainda não verificada');
await fail(U.admin, 'admin_clinica_status', { id: 'c0000000-0000-4000-8000-000000000002', status: 'REJECTED' }, 'justificativa');
await call(U.admin, 'admin_clinica_status', { id: 'c0000000-0000-4000-8000-000000000002', status: 'REJECTED', justificativa: 'CRMV do responsável não confere.' });
await fail(U.pata, 'radar_buscar', { especie: 'CAO' }, 'ainda não verificada');
await call(U.admin, 'admin_clinica_status', { id: 'c0000000-0000-4000-8000-000000000002', status: 'VERIFIED' });
ok((await call(U.pata, 'radar_buscar', { especie: 'CAO', raio_km: 0 })).length >= 0, 'clínica aprovada acessa o radar');
await call(U.admin, 'admin_clinica_status', { id: 'c0000000-0000-4000-8000-000000000002', status: 'SUSPENDED', justificativa: 'Alvará vencido.' });
await fail(U.pata, 'radar_buscar', { especie: 'CAO' }, 'ainda não verificada');
const nid = await call(U.admin, 'admin_clinica_cadastrar', { email: 'Nova@Clinica.com', razao_social: 'Nova Vet Ltda', fantasia: 'Nova Vet', cnpj: '11.222.333/0001-81', telefone: '(51) 3000-0000', cidade: 'Canoas', bairro: 'Centro', rt_nome: 'Dra. A', rt_crmv: 'CRMV-RS 1', lat: -29.9, lng: -51.18 }).catch(e => e.message);
ok(String(nid).includes('mesmo CNPJ') || String(nid).includes('Já existe'), 'CNPJ duplicado rejeitado');
const nid2 = await call(U.admin, 'admin_clinica_cadastrar', { email: 'Nova@Clinica.com', razao_social: 'Nova Vet Ltda', fantasia: 'Nova Vet', cnpj: '11.444.777/0001-61'.replace('61', '61'), telefone: '(51) 3000-0000', cidade: 'Canoas', bairro: 'Centro', rt_nome: 'Dra. A', rt_crmv: 'CRMV-RS 1', lat: -29.9, lng: -51.18 }).catch(e => e.message);
ok(String(nid2).includes('Já existe'), 'CNPJ já usado por outra clínica é bloqueado');
// vinculação por e-mail: usuário novo cuja e-mail bate com clínica pré-cadastrada
await db.exec("insert into auth.users(id,email) values ('a0000000-0000-4000-8000-0000000000aa','dono@novavet.com')");
await call(U.admin, 'admin_clinica_cadastrar', { email: 'Dono@NovaVet.com', razao_social: 'Nova Vet Ltda', fantasia: 'Nova Vet', cnpj: '45.723.174/0001-10', telefone: '(51) 3000-0000', cidade: 'Canoas', bairro: 'Centro', rt_nome: 'Dra. A', rt_crmv: 'CRMV-RS 1', lat: -29.9, lng: -51.18 });
const pf = await call('a0000000-0000-4000-8000-0000000000aa', 'perfil_atual');
ok(pf?.papel === 'clinica' && pf.clinica.status === 'PENDING_VERIFICATION', 'clínica cadastrada pela curadoria é ligada à conta, mas volta para análise');
await fail('a0000000-0000-4000-8000-0000000000aa', 'radar_buscar', { especie: 'CAO' }, 'ainda não verificada');
await call(U.admin, 'admin_clinica_status', { id: pf.clinica.id, status: 'VERIFIED' });
ok((await call('a0000000-0000-4000-8000-0000000000aa', 'perfil_atual')).clinica.status === 'VERIFIED', 'depois da confirmação da curadoria, o acesso abre e não volta para análise');
// novo tutor
await db.exec("insert into auth.users(id,email) values ('a0000000-0000-4000-8000-0000000000bb','novo@tutor.com')");
ok((await call('a0000000-0000-4000-8000-0000000000bb', 'perfil_atual')) === null, 'login sem cadastro retorna vazio (front mostra o cadastro)');
await fail('a0000000-0000-4000-8000-0000000000bb', 'tutor_registrar', { nome: 'Novo', telefone: '51999990000', cidade: 'Canoas', bairro: 'X', lat: 1, lng: 1 }, 'consentimento');
const nt2 = await call('a0000000-0000-4000-8000-0000000000bb', 'tutor_registrar', { nome: 'Novo', telefone: '51999990000', cidade: 'Canoas', bairro: 'X', lat: -29.9, lng: -51.1, consentimento: true });
ok(nt2.papel === 'tutor', 'tutor se cadastra com consentimento LGPD');
// administrador nunca é criado pelo e-mail digitado
await db.exec("update config set valor='[\"chefe@patas.com\"]' where chave='admin_emails'; insert into auth.users(id,email) values ('a0000000-0000-4000-8000-0000000000cc','Chefe@Patas.com')");
ok((await call('a0000000-0000-4000-8000-0000000000cc', 'perfil_atual')) === null, 'criar conta com e-mail de administrador não dá acesso de administrador');
const ap = await call(U.admin, 'admin_painel');
ok(ap.auditoria.length > 5 && ap.rotinas.length > 0 && ap.config.quarentena_dias === 90, 'painel admin traz auditoria, rotinas e parâmetros');
await fail(U.carlos, 'admin_config_salvar', { chave: 'quarentena_dias', valor: 1 }, 'Ação não permitida');
await call(U.admin, 'admin_config_salvar', { chave: 'peso_min_cao', valor: 26 });
ok((await call(null, 'stats_publicas')).criterios.peso_min_cao === 26, 'página inicial recebe os critérios editados pela curadoria');
await call(U.admin, 'admin_config_salvar', { chave: 'peso_min_cao', valor: 25 });
await call(U.admin, 'admin_config_salvar', { chave: 'quarentena_dias', valor: 60 });
await fail(U.admin, 'admin_config_salvar', { chave: 'admin_emails', valor: [] }, 'inválido');

console.log('\n# Bancos de sangue, coleta marcada e escolha do tutor (banco novo)');
db = new PGlite(); for (const p of ARQUIVOS) await db.exec(f(p));
const FRED = 'b0000000-0000-4000-8000-000000000008'; const VET = { vet_nome: 'Dra. Marina Kessler', vet_crmv: 'CRMV-RS 9876' };
const racas = async rotina => (await call(U.vetsul, 'radar_buscar', { especie: 'CAO', rotina }));
const emerg = await racas(false), marc = await racas(true);
ok(emerg.some(r => r.raca === 'Boxer'), 'emergência: quem só aceita emergência aparece');
ok(marc.length > 0 && !marc.some(r => r.raca === 'Boxer'), 'coleta marcada: quem só aceita emergência não aparece');
const dia = (await q("select (now() + interval '5 days') d"))[0].d;
const boxer = emerg.find(r => r.raca === 'Boxer').codigo;
await fail(U.vetsul, 'chamado_criar', { ...VET, codigos: [boxer], urgencia: 'AGENDADA', resumo: 'Cirurgia', agendado_para: dia, necessarios: 1 }, 'não estão mais disponíveis');
await fail(U.vetsul, 'chamado_criar', { ...VET, codigos: [marc[0].codigo], urgencia: 'CRITICA', motivo: 'ESTOQUE', necessarios: 1 }, 'data marcada');
await fail(U.vetsul, 'chamado_criar', { ...VET, codigos: [marc[0].codigo], urgencia: 'AGENDADA', agendado_para: dia, necessarios: 1 }, 'Descreva o caso');
await call(U.vetsul, 'chamado_criar', { ...VET, codigos: [marc[0].codigo], urgencia: 'AGENDADA', motivo: 'ESTOQUE', agendado_para: dia, necessarios: 1 });
const est = (await call(U.vetsul, 'clinica_painel')).chamados[0];
ok(est.motivo === 'ESTOQUE' && /estoque/.test(est.resumo), 'banco chama para repor estoque sem descrever paciente');
await db.exec("update clinicas set tipos = '{CLINICA}' where fantasia = 'VetSul 24h'");
await fail(U.vetsul, 'chamado_criar', { ...VET, codigos: [marc[0].codigo], urgencia: 'AGENDADA', motivo: 'ESTOQUE', agendado_para: dia, necessarios: 1 }, 'Só bancos de sangue');
await fail(U.ana, 'pet_preferencia', { pet_id: FRED, aceita_rotina: true }, 'Pet não encontrado');
await call(U.juliana, 'pet_preferencia', { pet_id: FRED, aceita_rotina: true });
ok((await racas(true)).some(r => r.raca === 'Boxer'), 'tutor muda de ideia e passa a receber coletas marcadas');
ok((await call(U.juliana, 'tutor_painel')).pets.find(x => x.nome === 'Fred').aceita_rotina === true, 'painel do tutor mostra a escolha');
const nova = { email: 'hv@exemplo.com', razao_social: 'HV', fantasia: 'HV', cnpj: '11.222.333/0002-62', telefone: '1', cidade: 'Porto Alegre', bairro: 'Centro', rt_nome: 'R', rt_crmv: 'C', lat: -30, lng: -51 };
await fail(U.admin, 'admin_clinica_cadastrar', { ...nova, tipos: ['LOJA'] }, 'clínica, hospital ou banco');
await fail(U.admin, 'admin_clinica_cadastrar', { ...nova, tipos: [] }, 'clínica, hospital ou banco');
await call(U.admin, 'admin_clinica_cadastrar', { ...nova, tipos: ['HOSPITAL', 'BANCO'] });
ok((await q("select tipos from clinicas where fantasia = 'HV'"))[0].tipos.length === 2, 'parceiro pode ser hospital e banco ao mesmo tempo');

console.log('\n# Convite pelo WhatsApp (banco novo)');
db = new PGlite(); for (const p of ARQUIVOS) await db.exec(f(p));
const bruce = async () => (await call(U.vetsul, 'clinica_painel')).chamados.flatMap(c => c.convites).find(c => c.codigo === 'D-7K2Q9B');
let z = await bruce();
ok(z.convidar?.telefone === '(51) 99555-0102' && z.convidar.token === 'demobruce-critico' && !z.contato, 'tutor autorizou: a clínica que chamou vê telefone e link antes do aceite');
ok(!JSON.stringify(await call(U.vetsul, 'radar_buscar', { especie: 'CAO' })).includes('99555'), 'a busca continua sem telefone');
await call(U.carlos, 'tutor_whatsapp', { aceita: false });
ok(!JSON.stringify(await bruce()).includes('99555') && !(await bruce()).convidar, 'tutor desligou: telefone some do convite sem resposta');
await fail(U.vetsul, 'tutor_whatsapp', { aceita: true }, 'Ação não permitida');
await fail(U.carlos, 'tutor_whatsapp', {}, 'Escolha inválida');
await call(U.carlos, 'tutor_whatsapp', { aceita: true });
await call(null, 'convite_recusar', { token: 'demobruce-critico' });
ok(!(await bruce()).convidar, 'depois da recusa, o telefone volta a ficar escondido');
const reg = async (id, extra) => { await db.query('insert into auth.users(id,email) values ($1,$2)', [id, id + '@x.com']); return (await call(id, 'tutor_registrar', { nome: 'N', telefone: '51999990000', cidade: 'Canoas', bairro: 'X', lat: -29.9, lng: -51.1, consentimento: true, ...extra })).tutor.whatsapp_em; };
ok(!(await reg('a0000000-0000-4000-8000-0000000000d1', {})) && !!(await reg('a0000000-0000-4000-8000-0000000000d2', { aceita_whatsapp: true })), 'cadastro só registra a autorização de quem marcou');

console.log(`\n${total - fails}/${total} verificações passaram`);
process.exit(fails ? 1 : 0);
