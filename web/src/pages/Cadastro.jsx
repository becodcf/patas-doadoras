import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { casa, useAuth } from '../lib/auth.jsx';
import { Campo, Check, Passos, TiposClinica, useToast } from '../components/ui.jsx';
import { CIDADES, cnpjOk, geocodificar, guardarPapel, pegarPapel } from '../lib/util';

const cidades = Object.keys(CIDADES);
const val = e => e.target.value;

function FormTutor({ aoFim }) {
  const [f, setF] = useState({ nome: '', telefone: '', cidade: 'Porto Alegre', bairro: '', aceita_whatsapp: false, consentimento: false });
  const [ocupado, setOcupado] = useState(false); const toast = useToast();
  const set = k => e => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : val(e) });
  async function enviar(e) {
    e.preventDefault(); setOcupado(true);
    try { const g = await geocodificar(f.cidade, f.bairro); await api.rpc('tutor_registrar', { ...f, lat: g.lat, lng: g.lng }); await aoFim('/tutor'); }
    catch (err) { toast(err.message, true); } finally { setOcupado(false); }
  }
  return (
    <form onSubmit={enviar}>
      <div className="f">
        <Campo id="tn" rotulo="Nome completo"><input id="tn" name="name" autoComplete="name" required value={f.nome} onChange={set('nome')} /></Campo>
        <Campo id="tt" rotulo="WhatsApp com DDD" dica="É por ele que a clínica combina a chegada com você."><input id="tt" name="tel" type="tel" autoComplete="tel-national" required placeholder="(51) 99999-0000…" value={f.telefone} onChange={set('telefone')} /></Campo>
        <Campo id="tc" rotulo="Cidade"><select id="tc" value={f.cidade} onChange={set('cidade')}>{cidades.map(c => <option key={c}>{c}</option>)}</select></Campo>
        <Campo id="tb" rotulo="Bairro" dica="Serve para calcular a distância até a clínica."><input id="tb" required value={f.bairro} onChange={set('bairro')} /></Campo>
        <div className="w">
          <Check id="tw" checked={f.aceita_whatsapp} onChange={set('aceita_whatsapp')}>Aceito que clínicas verificadas me chamem pelo WhatsApp quando meu pet puder ajudar. Elas veem meu número antes de eu responder. Opcional, e dá para mudar depois.</Check>
          <Check id="tl" required checked={f.consentimento} onChange={set('consentimento')}>Autorizo que os dados do meu pet apareçam de forma anônima para clínicas verificadas e que meu nome e WhatsApp sejam liberados à clínica cujo chamado eu aceitar (LGPD).</Check>
        </div>
        <div className="w"><button className="pri g" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Continuar para o pet'}</button></div>
      </div>
    </form>
  );
}

function FormClinica({ aoFim }) {
  const [f, setF] = useState({ tipos: ['CLINICA'], razao_social: '', fantasia: '', cnpj: '', registro_pj: '', telefone: '', cidade: 'Porto Alegre', bairro: '', rt_nome: '', rt_crmv: '', alvara: '' });
  const [ocupado, setOcupado] = useState(false); const toast = useToast();
  const set = k => e => setF({ ...f, [k]: val(e) });
  async function enviar(e) {
    e.preventDefault();
    if (!cnpjOk(f.cnpj)) return toast('CNPJ inválido: confira os dígitos.', true);
    if (!f.tipos.length) return toast('Escolha se é clínica, hospital ou banco de sangue.', true);
    setOcupado(true);
    try { const g = await geocodificar(f.cidade, f.bairro); await api.rpc('clinica_solicitar', { ...f, lat: g.lat, lng: g.lng }); toast('Enviado. A curadoria vai analisar o cadastro.'); await aoFim('/clinica'); }
    catch (err) { toast(err.message, true); } finally { setOcupado(false); }
  }
  return (
    <form onSubmit={enviar}>
      <div className="f">
        <div className="w"><TiposClinica valor={f.tipos} aoMudar={tipos => setF({ ...f, tipos })} /></div>
        <Campo id="cr" rotulo="Razão social"><input id="cr" required value={f.razao_social} onChange={set('razao_social')} /></Campo>
        <Campo id="cf" rotulo="Nome fantasia"><input id="cf" required value={f.fantasia} onChange={set('fantasia')} /></Campo>
        <Campo id="cc" rotulo="CNPJ"><input id="cc" required inputMode="numeric" placeholder="00.000.000/0000-00…" value={f.cnpj} onChange={set('cnpj')} /></Campo>
        <Campo id="cp" rotulo="Registro da clínica no CRMV-RS"><input id="cp" required value={f.registro_pj} onChange={set('registro_pj')} /></Campo>
        <Campo id="ct" rotulo="Telefone institucional"><input id="ct" name="tel" type="tel" autoComplete="tel" required value={f.telefone} onChange={set('telefone')} /></Campo>
        <Campo id="ccd" rotulo="Cidade"><select id="ccd" value={f.cidade} onChange={set('cidade')}>{cidades.map(c => <option key={c}>{c}</option>)}</select></Campo>
        <Campo id="cb" rotulo="Bairro"><input id="cb" required value={f.bairro} onChange={set('bairro')} /></Campo>
        <Campo id="crn" rotulo="Responsável técnico"><input id="crn" required value={f.rt_nome} onChange={set('rt_nome')} /></Campo>
        <Campo id="crc" rotulo="CRMV do responsável técnico"><input id="crc" required placeholder="CRMV-RS 0000…" value={f.rt_crmv} onChange={set('rt_crmv')} /></Campo>
        <Campo id="ca" rotulo="Alvará ou comprovante de regularidade (opcional)" dica="Só o nome do arquivo é registrado. A curadoria pode pedir o documento depois."><input id="ca" type="file" accept=".pdf,.jpg,.png" onChange={e => setF({ ...f, alvara: e.target.files[0]?.name || '' })} /></Campo>
        <div className="w"><button className="pri g" disabled={ocupado}>{ocupado ? 'Enviando…' : 'Enviar para análise'}</button></div>
      </div>
    </form>
  );
}

export default function Cadastro() {
  const { carregando, user, perfil, atualizar } = useAuth(); const nav = useNavigate();
  const [papel, setPapel] = useState(pegarPapel);
  if (carregando) return null;
  if (!user) return <Navigate to="/entrar" replace />;
  if (perfil) return <Navigate to={casa(perfil.papel)} replace />;
  const fim = async destino => { await atualizar(); nav(destino); };
  const trocar = p => { guardarPapel(p); setPapel(p); };
  const tutor = papel === 'tutor';
  return (
    <div className="estreito">
      {tutor && <Passos atual={2} />}
      <h1>{tutor ? 'Como a clínica fala com você?' : 'Dados da clínica'}</h1>
      <p className="mut" style={{ marginBottom: 24 }}>{tutor ? 'Você escolhe se a clínica pode chamar no WhatsApp ou só falar com você depois do seu sim.' : 'A curadoria confere os dados antes de liberar a busca de doadores.'}</p>
      {tutor ? <FormTutor aoFim={fim} /> : <FormClinica aoFim={fim} />}
      <p className="sm" style={{ marginTop: 28 }}>{tutor ? 'É de uma clínica, hospital ou banco de sangue?' : 'Quer cadastrar um pet?'} <button className="txt" onClick={() => trocar(tutor ? 'clinica' : 'tutor')}>{tutor ? 'Pedir acesso para a clínica' : 'Ir para o cadastro de tutor'}</button></p>
    </div>
  );
}
