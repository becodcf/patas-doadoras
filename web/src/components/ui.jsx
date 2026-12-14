import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { TIPOS_CLINICA, rel, useAgora, agora, sincronizar } from '../lib/util';

/* ---------- avisos ---------- */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [t, setT] = useState(null); const tm = useRef();
  const mostrar = useCallback((texto, erro = false) => { setT({ texto, erro }); clearTimeout(tm.current); tm.current = setTimeout(() => setT(null), 5000); }, []);
  return (
    <ToastCtx.Provider value={mostrar}>
      {children}
      <div id="toast" role="status" aria-live="polite" className={t ? 'on' + (t.erro ? ' err' : '') : ''}>{t?.texto}</div>
    </ToastCtx.Provider>
  );
}

/* ---------- peças pequenas ---------- */
export const Selo = ({ st, mapa }) => { const m = mapa[st] || [st, 'mute']; return <span className={`b b-${m[1]}`}>{m[0]}</span>; };
export const Contagem = ({ ate }) => { useAgora(); return <b className="cnt">{rel(new Date(ate).getTime() - agora())}</b>; };
export const Vazio = ({ children }) => <p className="empty">{children}</p>;
export const Carregando = () => <p className="mut" style={{ padding: '24px 0' }}>Carregando…</p>;
export const Erro = ({ msg, onRetry }) => (
  <div className="pv bad"><b>Não foi possível carregar.</b> {msg} {onRetry && <button onClick={onRetry} style={{ marginLeft: 8 }}>Tentar de novo</button>}</div>
);
export function Campo({ id, rotulo, children, dica }) {
  return <div><label htmlFor={id}>{rotulo}</label>{children}{dica && <p className="sm mut" style={{ margin: '4px 0 0' }}>{dica}</p>}</div>;
}
export const Check = ({ id, children, ...r }) => <label className="ck" htmlFor={id}><input type="checkbox" id={id} {...r} />{children}</label>;

export const TiposClinica = ({ valor, aoMudar }) => (
  <fieldset className="tipos"><legend>O que vocês são? Marque um ou mais.</legend>
    {Object.entries(TIPOS_CLINICA).map(([k, n]) => <Check key={k} id={'tipo' + k} checked={valor.includes(k)} onChange={e => aoMudar(e.target.checked ? [...valor, k] : valor.filter(x => x !== k))}>{n}</Check>)}
  </fieldset>
);

export const Passos = ({ atual }) => (
  <ol className="passos" aria-label="Etapas do cadastro">{['Seu e-mail', 'Seus dados', 'Seu pet'].map((p, i) => (
    <li key={p} className={i + 1 < atual ? 'feito' : undefined} aria-current={i + 1 === atual ? 'step' : undefined}>{p}</li>))}</ol>
);
/* abas guardadas no endereço (?aba=), para o link e o botão voltar funcionarem */
export function Abas({ itens, atual, aoTrocar }) {
  return <div className="tabs" role="group" aria-label="Seções">{itens.map(([k, n]) => <button key={k} aria-pressed={atual === k} onClick={() => aoTrocar(k)}>{n}</button>)}</div>;
}

/* ---------- carregamento periódico de painéis ---------- */
export function usePainel(fn, intervalo = 20000) {
  const [dados, setDados] = useState(null); const [erro, setErro] = useState(null);
  const ref = useRef(fn); ref.current = fn;
  const carregar = useCallback(async () => {
    try { const d = await ref.current(); sincronizar(d?.agora); setDados(d); setErro(null); }
    catch (e) { setErro(e.message); }
  }, []);
  useEffect(() => {
    carregar(); const i = setInterval(carregar, intervalo);
    window.addEventListener('patas:atualizar', carregar);
    return () => { clearInterval(i); window.removeEventListener('patas:atualizar', carregar); };
  }, [carregar, intervalo]);
  return { dados, erro, recarregar: carregar };
}

/* executa uma ação, mostra o resultado e recarrega */
export function useAcao(recarregar) {
  const toast = useToast(); const [ocupado, setOcupado] = useState(false);
  const rodar = useCallback(async (fn, msg) => {
    setOcupado(true);
    try { const r = await fn(); if (msg) toast(typeof msg === 'function' ? msg(r) : msg); await recarregar?.(); return r; }
    catch (e) { toast(e.message, true); return undefined; }
    finally { setOcupado(false); }
  }, [toast, recarregar]);
  return [rodar, ocupado];
}
