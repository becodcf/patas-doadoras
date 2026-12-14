import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api, isDemo } from '../api';
import { casa, useAuth } from '../lib/auth.jsx';
import { Passos, useToast } from '../components/ui.jsx';
import { guardarPapel } from '../lib/util';

export function FormEmail({ rotulo = 'Receber link de acesso', onFeito }) {
  const [email, setEmail] = useState(''); const [ocupado, setOcupado] = useState(false); const [enviado, setEnviado] = useState(false);
  const toast = useToast(); const nav = useNavigate();
  async function enviar(e) {
    e.preventDefault(); setOcupado(true);
    try { const r = await api.entrar(email.trim()); if (r.imediato) { onFeito?.(); nav('/entrar'); } else setEnviado(true); }
    catch (err) { toast(err.message, true); } finally { setOcupado(false); }
  }
  if (enviado) return <div className="pv ok"><b>Link enviado para {email}.</b> Abra o e-mail neste aparelho e toque no link para entrar. Se não chegar em alguns minutos, olhe o spam.</div>;
  return (
    <form onSubmit={enviar}>
      <label htmlFor="email">Seu e-mail</label>
      <input id="email" name="email" spellCheck={false} type="email" required autoComplete="email" placeholder="voce@exemplo.com…" value={email} onChange={e => setEmail(e.target.value)} />
      <button className="pri g" disabled={ocupado} style={{ width: '100%', marginTop: 14 }}>{ocupado ? 'Enviando…' : rotulo}</button>
      <p className="sm mut" style={{ margin: '12px 0 0' }}>{isDemo ? 'Nesta demonstração, qualquer e-mail entra na hora e nada é enviado.' : 'Sem senha: enviamos um link de acesso para o seu e-mail.'}</p>
    </form>
  );
}

const TEXTOS = {
  tutor: ['Vamos cadastrar seu pet', 'Comece pelo seu e-mail. Ele é o seu acesso e o canal onde os chamados chegam.', 'Continuar'],
  clinica: ['Peça acesso para a sua clínica', 'Informe o e-mail da clínica. Se a equipe já cadastrou vocês, o acesso abre direto.', 'Continuar'],
  entrar: ['Entrar', 'Tutores, clínicas e curadoria entram por aqui.', 'Receber link de acesso'],
};

export default function Entrar() {
  const { carregando, user, perfil } = useAuth(); const nav = useNavigate();
  const [params] = useSearchParams(); const novo = params.get('novo'); const modo = ['tutor', 'clinica'].includes(novo) ? novo : 'entrar';
  useEffect(() => { if (modo !== 'entrar') guardarPapel(modo); }, [modo]);
  if (!carregando && user && perfil) return <Navigate to={casa(perfil.papel)} replace />;
  if (!carregando && user && !perfil) return <Navigate to="/cadastro" replace />;
  const [titulo, texto, botao] = TEXTOS[modo];
  return (
    <div className="estreito" style={{ maxWidth: 520 }}>
      {modo === 'tutor' && <Passos atual={1} />}
      <h1>{titulo}</h1>
      <p className="mut" style={{ marginBottom: 24 }}>{texto}</p>
      {api.erroLink && <div className="pv bad" role="alert" style={{ marginBottom: 20 }}>{api.erroLink}</div>}
      <FormEmail rotulo={botao} />
      {modo === 'entrar' ? <p className="sm" style={{ marginTop: 28 }}>Primeira vez aqui? <Link to="/entrar?novo=tutor">Cadastre seu pet</Link> ou <Link to="/entrar?novo=clinica">sua clínica</Link>.</p>
        : <p className="sm" style={{ marginTop: 28 }}>Já tem cadastro? <Link to="/entrar">Entrar</Link></p>}
      {isDemo && modo === 'entrar' && (
        <section className="sec">
          <h2>Ou veja com um perfil de exemplo</h2>
          <div className="grid" style={{ gap: 8 }}>
            {api.personas.map(p => (
              <button key={p.id} onClick={async () => { await api.entrarComo(p.id); nav('/entrar'); }} style={{ justifyContent: 'flex-start', textAlign: 'left', flexDirection: 'column', alignItems: 'flex-start', gap: 4, padding: '12px 16px' }}>
                <span>{p.nome} <span className="mut" style={{ fontWeight: 400 }}>({p.papel.toLowerCase()})</span></span>
                <span className="sm mut" style={{ fontWeight: 400 }}>{p.detalhe}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
