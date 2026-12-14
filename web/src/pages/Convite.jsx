import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api';
import { Carregando, Contagem, Selo, useAcao } from '../components/ui.jsx';
import { CONV_ST, URGENCIA, fmt, sincronizar } from '../lib/util';

export default function Convite() {
  const { token } = useParams(); const [c, setC] = useState(undefined); const [erro, setErro] = useState(null);
  const carregar = useCallback(async () => {
    try { const d = await api.rpc('convite_ver', { token }); if (d) sincronizar(d.agora); setC(d); } catch (e) { setErro(e.message); }
  }, [token]);
  useEffect(() => { carregar(); const i = setInterval(carregar, 15000); return () => clearInterval(i); }, [carregar]);
  const [rodar, ocupado] = useAcao(carregar);
  if (erro) return <div className="pv bad">{erro}</div>;
  if (c === undefined) return <Carregando />;
  if (c === null) return <div className="card"><h2>Este link não funciona</h2><p className="mut">Confira se o endereço está completo ou peça um novo à clínica.</p></div>;
  const aceitar = () => rodar(() => api.rpc('convite_aceitar', { token }), r => r?.status === 'STANDBY' ? 'Você entrou na lista de espera.' : 'Aceito! A clínica já pode ver seu contato.');
  const recusar = () => rodar(() => api.rpc('convite_recusar', { token }), 'Tudo bem. Obrigado por avisar.');
  const desistir = () => rodar(() => api.rpc('convite_desistir', { token }), 'Desistência registrada. A clínica foi avisada.');
  const [urgNome, urgCor] = URGENCIA[c.urgencia];
  const aberto = c.status === 'PENDING_TUTOR';
  const ativo = ['ACCEPTED', 'STANDBY'].includes(c.status);
  const msg = `Olá, aqui é o tutor de ${c.pet}. Aceitei o chamado #${c.numero} do Patas Doadoras e estou a caminho.`;
  const tel = c.clinica.telefone && c.clinica.telefone.replace(/\D/g, '');
  return (
    <div className="estreito" style={{ maxWidth: 560 }}>
      <section>
        <div className="row"><span className={`b b-${urgCor}`}>{urgNome}</span>{!aberto && <Selo st={c.status} mapa={CONV_ST} />}</div>
        <h1 style={{ margin: '12px 0 8px' }}>{aberto ? c.urgencia === 'AGENDADA' ? `${c.pet} pode doar em ${fmt(c.agendado_para).split(' ')[0].replace(',', '')}?` : `${c.pet} pode ajudar agora?` : `Chamado para ${c.pet}`}</h1>
        <p style={{ margin: 0 }}><b>{c.clinica.fantasia}</b>, em {c.clinica.bairro}, {c.clinica.cidade}. Fica a cerca de {c.km} km de você.</p>
        <p className="caso">{c.resumo}</p>
        {c.agendado_para && <p>Coleta marcada para <b>{fmt(c.agendado_para)}</b>.</p>}
        {aberto && <>
          <p style={{ margin: 0 }}>Tempo para responder<span className="prazo"><Contagem ate={c.expira_em} /></span></p>
          <div className="decisao"><button className="pri g" disabled={ocupado} onClick={aceitar}>Posso ir</button><button className="g" disabled={ocupado} onClick={recusar}>{c.urgencia === 'AGENDADA' ? 'Não posso nesse dia' : 'Não posso agora'}</button></div>
          <p className="sm mut">Se você aceitar, esta clínica recebe seu nome e seu WhatsApp. A coleta só acontece depois do exame veterinário.</p>
        </>}
        {c.status === 'STANDBY' && <p className="pv warn">Você está na lista de espera: a clínica já tem doadores suficientes por enquanto. Se alguém desistir, você será avisado.</p>}
        {c.status === 'ACCEPTED' && <>
          <p className="pv ok">Obrigado! Chegue até <b>{fmt(c.prazo_chegada)}</b> (<Contagem ate={c.prazo_chegada} />).</p>
          {tel && <p className="row"><a className="btn pri g" target="_blank" rel="noopener" href={`https://wa.me/${tel.length <= 11 ? '55' + tel : tel}?text=${encodeURIComponent(msg)}`}>Avisar a clínica no WhatsApp</a><span className="sm mut">Tel.: {c.clinica.telefone}</span></p>}
        </>}
        {c.status === 'ARRIVED' && <p className="pv ok">A clínica registrou sua chegada e está fazendo a triagem.</p>}
        {c.status === 'SCREENED' && <p className="pv ok">Triagem aprovada. A coleta será feita em seguida.</p>}
        {c.status === 'COMPLETED' && <p className="pv ok">Doação concluída. Obrigado por salvar uma vida!</p>}
        {ativo && <div style={{ marginTop: 12 }}><button disabled={ocupado} onClick={desistir}>Não consigo mais ir</button></div>}
      </section>
    </div>
  );
}
