import { useEffect, useState } from 'react';
import { isDemo } from '../api';

/* ---------- relógio sincronizado com o servidor ---------- */
let desvio = 0;
export const sincronizar = iso => { if (iso) desvio = new Date(iso).getTime() - Date.now(); };
export const agora = () => Date.now() + desvio;
export function useAgora() {
  const [t, setT] = useState(agora());
  useEffect(() => { const i = setInterval(() => setT(agora()), 1000); return () => clearInterval(i); }, []);
  return t;
}

/* ---------- formatação ---------- */
const p2 = n => String(n).padStart(2, '0');
export const fmt = iso => { if (!iso) return '—'; const d = new Date(iso); return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
export const fmtData = iso => (iso ? fmt(iso).slice(0, 10) : '—');
export const rel = ms => {
  if (ms <= 0) return 'vencido';
  const m = Math.ceil(ms / 60000);
  if (m < 60) return `${m} min`;
  if (m < 2880) return `${Math.floor(m / 60)} h ${p2(m % 60)} min`;
  return `${Math.round(m / 1440)} dias`;
};
export const kg = n => `${String(n).replace('.', ',')} kg`;
export const digitos = s => String(s || '').replace(/\D/g, '');
export const linkWhats = (tel, msg) => {
  let d = digitos(tel);
  if (d.length <= 11) d = '55' + d;
  return `https://wa.me/${d}?text=${encodeURIComponent(msg)}`;
};
export const ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const paraLocal = d => `${ymd(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}`;

/* ---------- rótulos de estado ---------- */
export const PET_ST = { AVAILABLE: ['Disponível', 'ok'], PAUSED: ['Pausado', 'warn'], RESERVED: ['Reservado', 'info'], COOLDOWN: ['Em descanso', 'cool'], INELIGIBLE: ['Inapto clínico', 'bad'], INELIGIBLE_AGE: ['Aposentado', 'mute'] };
export const CONV_ST = {
  PENDING_TUTOR: ['Aguardando tutor', 'warn'], ACCEPTED: ['Aceito, a caminho', 'info'], STANDBY: ['Lista de espera', 'cool'], ARRIVED: ['Na clínica', 'info'],
  SCREENED: ['Triagem aprovada', 'ok'], COMPLETED: ['Doação concluída', 'ok'], DECLINED: ['Recusado', 'mute'], EXPIRED: ['Expirado', 'mute'],
  CANCELLED_BY_MATCH: ['Demanda suprida', 'mute'], CANCELLED_BY_CLINIC: ['Cancelado pela clínica', 'mute'], CANCELLED_BY_TUTOR: ['Desistência do tutor', 'mute'],
  NO_SHOW: ['Não compareceu', 'bad'], SCREEN_FAILED: ['Reprovado na triagem', 'bad'], UNAVAILABLE: ['Pet indisponível', 'mute'] };
export const CLI_ST = { PENDING_VERIFICATION: ['Em análise', 'warn'], VERIFIED: ['Verificada', 'ok'], REJECTED: ['Rejeitada', 'bad'], SUSPENDED: ['Suspensa', 'bad'] };
export const TIPOS_CLINICA = { CLINICA: 'Clínica', HOSPITAL: 'Hospital veterinário', BANCO: 'Banco de sangue' };
export const nomeTipos = t => (t?.length ? t : ['CLINICA']).map(x => TIPOS_CLINICA[x]).join(', ').replace(/, ([^,]+)$/, (_, x) => ' e ' + x.toLowerCase());
export const URGENCIA = { CRITICA: ['Crítica', 'bad'], URGENTE: ['Urgente', 'warn'], AGENDADA: ['Agendada', 'info'] };
export const TIPAGENS = { CAO: ['DESCONHECIDA', 'DEA 1.1 NEGATIVO', 'DEA 1.1 POSITIVO'], GATO: ['DESCONHECIDA', 'TIPO A', 'TIPO B', 'TIPO AB'] };
export const ESPECIE = { CAO: 'Cão', GATO: 'Gato' };

export const tipo = t => (!t || t === 'DESCONHECIDA' ? 'tipagem desconhecida' : t.replace('TIPO', 'tipo').replace('NEGATIVO', 'negativo').replace('POSITIVO', 'positivo'));

/* ---------- do site para o cadastro: o que a pessoa já respondeu não é perguntado de novo ---------- */
const ler = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export const guardarTeste = r => localStorage.setItem('patas-teste', JSON.stringify(r));
export const pegarTeste = () => ler('patas-teste') || {};
export const limparTeste = () => localStorage.removeItem('patas-teste');
export const guardarPapel = p => localStorage.setItem('patas-papel', JSON.stringify(p));
export const pegarPapel = () => (ler('patas-papel') === 'clinica' ? 'clinica' : 'tutor');

/* ---------- localização (RMPA) ---------- */
// Centros aproximados dos municípios; servem de reserva quando a busca de endereço falha.
export const CIDADES = {
  'Porto Alegre': [-30.0346, -51.2177], 'Canoas': [-29.9178, -51.1839], 'Novo Hamburgo': [-29.6783, -51.1309], 'São Leopoldo': [-29.7604, -51.1472],
  'Gravataí': [-29.944, -50.9919], 'Viamão': [-30.0811, -51.0233], 'Alvorada': [-29.99, -51.0831], 'Cachoeirinha': [-29.9472, -51.0936],
  'Esteio': [-29.8519, -51.1792], 'Sapucaia do Sul': [-29.8276, -51.145], 'Guaíba': [-30.1136, -51.325], 'Sapiranga': [-29.637, -51.0069],
  'Campo Bom': [-29.6747, -51.0611], 'Estância Velha': [-29.6536, -51.1736], 'Ivoti': [-29.5917, -51.1544], 'Dois Irmãos': [-29.5844, -51.0889],
  'Eldorado do Sul': [-30.0847, -51.6186], 'Charqueadas': [-29.9622, -51.6256], 'Nova Santa Rita': [-29.8517, -51.2828], 'Portão': [-29.7003, -51.2425],
  'Montenegro': [-29.6886, -51.4617], 'Taquara': [-29.6503, -50.7778], 'Triunfo': [-29.9308, -51.7058], 'Glorinha': [-29.8794, -50.7706],
};
function aproximar(cidade, bairro) {
  const c = CIDADES[cidade] || CIDADES['Porto Alegre'];
  let s = 7; for (const ch of (bairro || '').toLowerCase()) s = (s * 31 + ch.charCodeAt(0)) % 1000003;
  return { lat: c[0] + ((s % 200) - 100) / 6000, lng: c[1] + ((Math.floor(s / 200) % 200) - 100) / 6000, aproximado: true };
}
// Converte cidade e bairro em coordenadas. Usa o Nominatim (OpenStreetMap) e cai para o centro do município.
export async function geocodificar(cidade, bairro) {
  if (!isDemo) {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
      const q = encodeURIComponent(`${bairro}, ${cidade}, Rio Grande do Sul, Brasil`);
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=${q}`, { signal: ctl.signal });
      clearTimeout(t);
      const j = await r.json();
      if (j[0]) return { lat: +j[0].lat, lng: +j[0].lon, aproximado: false };
    } catch { /* usa a aproximação */ }
  }
  return aproximar(cidade, bairro);
}

export function cnpjOk(c) {
  const d = digitos(c);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const dv = n => { let w = n - 7, s = 0; for (let i = 0; i < n; i++) { s += +d[i] * w; w--; if (w < 2) w = 9; } const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return dv(12) === +d[12] && dv(13) === +d[13];
}
