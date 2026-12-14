import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api, isDemo } from '../api';
import { Campo, Carregando, useToast } from '../components/ui.jsx';
import { useAuth } from '../lib/auth.jsx';

export default function Senha() {
  const { carregando, user } = useAuth(); const nav = useNavigate(); const toast = useToast();
  const [senha, setSenha] = useState(''); const [ocupado, setOcupado] = useState(false);
  if (carregando) return <Carregando />;
  if (!user || isDemo) return <Navigate to="/entrar" replace />;
  async function salvar(e) {
    e.preventDefault(); setOcupado(true);
    try { await api.trocarSenha(senha); toast('Senha salva. Use ela da próxima vez que entrar.'); nav('/entrar'); }
    catch (err) { toast(err.message, true); } finally { setOcupado(false); }
  }
  return (
    <div className="estreito" style={{ maxWidth: 520 }}>
      <h1>Trocar senha</h1>
      <p className="mut" style={{ marginBottom: 24 }}>Conta: {user.email}</p>
      <form onSubmit={salvar}>
        <input type="email" autoComplete="username" value={user.email} readOnly hidden />
        <Campo id="ns" rotulo="Senha nova" dica="Pelo menos 8 caracteres. Anote: ainda não há recuperação por e-mail."><input id="ns" type="password" autoComplete="new-password" required minLength={8} value={senha} onChange={e => setSenha(e.target.value)} /></Campo>
        <button className="pri g" disabled={ocupado} style={{ width: '100%', marginTop: 14 }}>{ocupado ? 'Salvando…' : 'Salvar senha'}</button>
      </form>
    </div>
  );
}
