import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api, isDemo } from '../api';
import { casa, useAuth } from '../lib/auth.jsx';
import { Campo, Passos, useToast } from '../components/ui.jsx';
import { guardarPapel } from '../lib/util';

function FormConta({ criar, rotulo }) {
  const [email, setEmail] = useState(''); const [senha, setSenha] = useState(''); const [ocupado, setOcupado] = useState(false);
  const toast = useToast(); const nav = useNavigate();
  async function enviar(e) {
    e.preventDefault(); setOcupado(true);
    try { await (criar && !isDemo ? api.criarConta(email.trim(), senha) : api.entrar(email.trim(), senha)); nav('/entrar'); }
    catch (err) { toast(err.message, true); } finally { setOcupado(false); }
  }
  return (
    <form onSubmit={enviar}>
      <Campo id="email" rotulo="Seu e-mail"><input id="email" name="email" spellCheck={false} type="email" required autoComplete="username" placeholder="voce@exemplo.com…" value={email} onChange={e => setEmail(e.target.value)} /></Campo>
      {!isDemo && <div style={{ marginTop: 14 }}><Campo id="senha" rotulo={criar ? 'Crie uma senha' : 'Senha'} dica={criar ? 'Pelo menos 8 caracteres. Anote: ainda não há recuperação por e-mail.' : undefined}><input id="senha" name="password" type="password" required minLength={criar ? 8 : undefined} autoComplete={criar ? 'new-password' : 'current-password'} value={senha} onChange={e => setSenha(e.target.value)} /></Campo></div>}
      <button className="pri g" disabled={ocupado} style={{ width: '100%', marginTop: 18 }}>{ocupado ? 'Um instante…' : rotulo}</button>
      {isDemo && <p className="sm mut" style={{ margin: '12px 0 0' }}>Nesta demonstração, qualquer e-mail entra na hora, sem senha.</p>}
    </form>
  );
}

const TEXTOS = {
  tutor: ['Vamos cadastrar seu pet', 'Primeiro, crie a sua conta. Os chamados aparecem aqui no site e, se você quiser, também no seu WhatsApp.', 'Continuar'],
  clinica: ['Peça acesso para a sua clínica', 'Crie a conta com o e-mail da clínica. A curadoria confere os dados e libera o acesso.', 'Continuar'],
  entrar: ['Entrar', 'Tutores, clínicas e curadoria entram por aqui.', 'Entrar'],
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
      <FormConta key={modo} criar={modo !== 'entrar'} rotulo={botao} />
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
