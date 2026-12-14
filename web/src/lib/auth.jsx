import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { api, isDemo } from '../api';
import { Carregando } from '../components/ui.jsx';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);
export const casa = papel => ({ tutor: '/tutor', clinica: '/clinica', admin: '/admin' }[papel] || '/entrar');

export function AuthProvider({ children }) {
  const [estado, setEstado] = useState({ carregando: true, user: null, perfil: null, erro: null });
  const carregar = useCallback(async user => {
    try {
      const perfil = user ? await api.rpc('perfil_atual') : null;
      setEstado({ carregando: false, user, perfil, erro: null });
    } catch (e) { setEstado({ carregando: false, user, perfil: null, erro: e.message }); }
  }, []);
  useEffect(() => {
    api.usuario().then(carregar);
    return api.onAuth(u => carregar(u));
  }, [carregar]);
  const sair = useCallback(async () => { await api.sair(); setEstado({ carregando: false, user: null, perfil: null, erro: null }); }, []);
  return <Ctx.Provider value={{ ...estado, atualizar: async () => carregar(await api.usuario()), sair }}>{children}</Ctx.Provider>;
}

/* Protege uma página: exige login, cadastro completo e o papel certo */
export function Protegido({ papel, children }) {
  const { carregando, user, perfil, erro } = useAuth(); const loc = useLocation();
  if (carregando) return <Carregando />;
  if (erro) return <div className="pv bad">Erro ao carregar seu perfil: {erro}</div>;
  if (!user) return <Navigate to="/entrar" state={{ de: loc.pathname }} replace />;
  if (!perfil) return <Navigate to="/cadastro" replace />;
  if (perfil.papel !== papel) return <Navigate to={casa(perfil.papel)} replace />;
  return <>{children}{!isDemo && <p className="sm" style={{ marginTop: 48 }}><Link to="/senha">Trocar senha</Link></p>}</>;
}
