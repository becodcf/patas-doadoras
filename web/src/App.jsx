import { useEffect } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { api, isDemo } from './api';
import { casa, Protegido, useAuth } from './lib/auth.jsx';
import { fmt, sincronizar, useAgora, agora } from './lib/util';
import { Campo, useToast } from './components/ui.jsx';
import Landing from './pages/Landing.jsx';
import Entrar from './pages/Entrar.jsx';
import Cadastro from './pages/Cadastro.jsx';
import Tutor from './pages/Tutor.jsx';
import Convite from './pages/Convite.jsx';
import Clinica from './pages/Clinica.jsx';
import Admin from './pages/Admin.jsx';
import Senha from './pages/Senha.jsx';

const Logo = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5C12 1.5 3.5 10.8 3.5 15.6a8.5 8.5 0 0017 0C20.5 10.8 12 1.5 12 1.5z" fill="#fff" /><g fill="#a50f29"><ellipse cx="12" cy="17.6" rx="3.1" ry="2.5" /><circle cx="8.6" cy="13.6" r="1.25" /><circle cx="11" cy="11.9" r="1.25" /><circle cx="13.6" cy="11.9" r="1.25" /><circle cx="15.8" cy="13.8" r="1.25" /></g></svg>
);

function Cabecalho() {
  const { perfil, user, sair } = useAuth(); const nav = useNavigate();
  return (
    <header className="top">
      <div className="wrap">
        <Link className="brand" to="/" translate="no"><Logo />Patas Doadoras</Link>
        <nav aria-label="Principal">
          {perfil && <NavLink to={casa(perfil.papel)} className={({ isActive }) => (isActive ? 'on' : '')}>{{ tutor: 'Meus pets', clinica: 'Minha clínica', admin: 'Curadoria' }[perfil.papel]}</NavLink>}
          {user && !perfil && <Link to="/cadastro">Completar cadastro</Link>}
          {user ? <button onClick={async () => { await sair(); nav('/'); }}>Sair</button>
            : <><Link to="/entrar">Entrar</Link><Link className="cta so-largo" to="/entrar?novo=tutor">Cadastrar meu pet</Link></>}
        </nav>
      </div>
    </header>
  );
}

function BarraDemo() {
  const { user } = useAuth(); const nav = useNavigate(); const toast = useToast(); useAgora();
  useEffect(() => { api.rpc('stats_publicas').then(d => sincronizar(d.agora)).catch(() => {}); }, [user]);
  const avancar = async min => {
    try { const n = await api.avancar(min); sincronizar((await api.rpc('stats_publicas')).agora); window.dispatchEvent(new Event('patas:atualizar')); toast(`Relógio adiantado. ${n} evento(s) processados pelas rotinas.`); }
    catch (e) { toast(e.message, true); }
  };
  const trocar = async id => { if (!id) return; await api.entrarComo(id); nav('/entrar'); };
  return (
    <details className="demo">
      <summary>Demonstração</summary>
      <div>
        <p className="sm">Os dados são fictícios e ficam só neste navegador.</p>
        <Campo id="demo-perfil" rotulo="Ver como">
          <select id="demo-perfil" value="" onChange={e => trocar(e.target.value)}>
            <option value="">Escolher perfil…</option>{api.personas.map(p => <option key={p.id} value={p.id}>{p.nome} ({p.papel})</option>)}
          </select>
        </Campo>
        <p style={{ margin: '14px 0 0' }}>Relógio: <b className="cnt">{fmt(agora())}</b></p>
        <div className="tempo">
          <button onClick={() => avancar(30)}>+30 min</button><button onClick={() => avancar(1440)}>+1 dia</button>
          <button onClick={() => avancar(10080)}>+7 dias</button><button onClick={() => avancar(129600)}>+90 dias</button>
        </div>
        <button className="txt" onClick={() => { if (confirm('Apagar tudo e restaurar os dados de exemplo?')) api.resetar(); }}>Restaurar dados de exemplo</button>
      </div>
    </details>
  );
}

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);
  return (
    <>
      <a className="pular" href="#conteudo">Pular para o conteúdo</a>
      <Cabecalho />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/entrar" element={<Main><Entrar /></Main>} />
        <Route path="/senha" element={<Main><Senha /></Main>} />
        <Route path="/cadastro" element={<Main><Cadastro /></Main>} />
        <Route path="/c/:token" element={<Main><Convite /></Main>} />
        <Route path="/tutor" element={<Main><Protegido papel="tutor"><Tutor /></Protegido></Main>} />
        <Route path="/clinica" element={<Main><Protegido papel="clinica"><Clinica /></Protegido></Main>} />
        <Route path="/admin" element={<Main><Protegido papel="admin"><Admin /></Protegido></Main>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {isDemo && <BarraDemo />}
    </>
  );
}
export const Main = ({ children }) => <main className="wrap" id="conteudo">{children}</main>;
