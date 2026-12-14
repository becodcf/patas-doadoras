// Modo demo: o MESMO SQL do Supabase roda no navegador (PGlite). Dados ficam no IndexedDB.
import { PGlite } from '@electric-sql/pglite';
import shim from '@db/demo/shim.sql?raw';
import migracao from '@db/supabase/migrations/0001_patas_doadoras.sql?raw';
import bancos from '@db/supabase/migrations/0002_bancos_e_rotina.sql?raw';
import login from '@db/supabase/migrations/0003_login_com_senha.sql?raw';
import whatsapp from '@db/supabase/migrations/0004_convite_whatsapp.sql?raw';
import funcoes from '@db/demo/demo_funcs.sql?raw';
import seed from '@db/demo/seed.sql?raw';

const BANCO = 'patas-demo-v5', CHAVE = 'patas-demo-usuario';
let uid = localStorage.getItem(CHAVE) || null;
const ouvintes = new Set();
let pronto;

function banco() {
  return (pronto ??= (async () => {
    const d = new PGlite('idb://' + BANCO);
    await d.waitReady;
    const r = await d.query("select to_regclass('public.config') as t");
    if (!r.rows[0].t) await d.transaction(async tx => { for (const sql of [shim, migracao, bancos, login, whatsapp, funcoes, seed]) await tx.exec(sql); }); // tudo ou nada: recarregar no meio não deixa o banco pela metade
    return d;
  })());
}
const emitir = u => ouvintes.forEach(f => f(u));
async function usuarioAtual() {
  if (!uid) return null;
  const d = await banco();
  const r = await d.query('select id, email from auth.users where id = $1', [uid]);
  return r.rows[0] ?? null;
}

export const PERSONAS = [
  { id: 'a0000000-0000-4000-8000-000000000001', nome: 'Ana Ribeiro', papel: 'Tutora', detalhe: '3 pets, um deles pausado até 1 ano' },
  { id: 'a0000000-0000-4000-8000-000000000002', nome: 'Carlos Menezes', papel: 'Tutor', detalhe: 'Tem um chamado crítico aguardando resposta' },
  { id: 'a0000000-0000-4000-8000-000000000003', nome: 'Juliana Prates', papel: 'Tutora', detalhe: 'Cão em descanso e gata perto dos 8 anos' },
  { id: 'a0000000-0000-4000-8000-000000000011', nome: 'VetSul 24h', papel: 'Clínica verificada', detalhe: 'Acessa o radar e aciona doadores' },
  { id: 'a0000000-0000-4000-8000-000000000012', nome: 'Pata Amiga', papel: 'Clínica em análise', detalhe: 'Ainda sem acesso ao radar' },
  { id: 'a0000000-0000-4000-8000-000000000099', nome: 'Curadoria', papel: 'Administrador', detalhe: 'Aprova clínicas e vê a auditoria' },
];

export default {
  demo: true,
  configurado: true,
  personas: PERSONAS,
  async rpc(nome, args = {}) {
    if (!/^[a-z_]+$/.test(nome)) throw new Error('Função inválida.');
    const d = await banco();
    return d.transaction(async tx => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [uid || '']);
      const r = await tx.query(`select ${nome}($1::jsonb) as r`, [JSON.stringify(args)]);
      return r.rows[0].r;
    });
  },
  usuario: usuarioAtual,
  onAuth(cb) { ouvintes.add(cb); return () => ouvintes.delete(cb); },
  // No demo não há e-mail: qualquer endereço entra na hora (endereço novo = conta nova, sem cadastro).
  async entrar(email) {
    const d = await banco();
    const e = String(email).trim().toLowerCase();
    let r = await d.query('select id from auth.users where lower(email) = $1', [e]);
    if (!r.rows[0]) r = await d.query('insert into auth.users(id, email) values (gen_random_uuid(), $1) returning id', [e]);
    return this.entrarComo(r.rows[0].id);
  },
  async entrarComo(id) {
    uid = id; localStorage.setItem(CHAVE, id);
    emitir(await usuarioAtual());
    return { imediato: true };
  },
  async sair() { uid = null; localStorage.removeItem(CHAVE); emitir(null); },
  async avancar(minutos) { return this.rpc('demo_avancar', { minutos }); },
  async resetar() {
    localStorage.removeItem(CHAVE);
    try { (await banco()).close?.(); } catch { /* ignora */ }
    await new Promise(ok => { const r = indexedDB.deleteDatabase('/pglite/' + BANCO); r.onsuccess = r.onerror = r.onblocked = () => ok(); });
    location.href = '/';
  },
};
