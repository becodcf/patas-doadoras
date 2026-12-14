import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { Abas, Campo, Carregando, Contagem, Erro, Selo, Vazio, useAcao, usePainel, useToast } from '../components/ui.jsx';
import { CIDADES, CLI_ST, CONV_ST, ESPECIE, TIPAGENS, URGENCIA, fmt, kg, linkWhats, nomeTipos, paraLocal, tipo } from '../lib/util';

const MAX = 5;

function Radar({ equipe, banco, aoCriar }) {
  const [q, setQ] = useState({ especie: 'CAO', tipagem: 'QUALQUER', peso_min: '', raio_km: '', cidade: '', rotina: false });
  const [res, setRes] = useState(null); const [sel, setSel] = useState([]); const [ocupado, setOcupado] = useState(false); const toast = useToast();
  const [ch, setCh] = useState({ urgencia: 'URGENTE', necessarios: 1, vet_crmv: equipe[0]?.crmv || '', resumo: '', agendado_para: '', motivo: 'PACIENTE' });
  const set = k => e => setQ({ ...q, [k]: e.target.value }); const setC = k => e => setCh({ ...ch, [k]: e.target.value });
  async function buscar(e) {
    e.preventDefault(); setOcupado(true);
    try { setRes(await api.rpc('radar_buscar', q)); setSel([]); } catch (err) { toast(err.message, true); } finally { setOcupado(false); }
  }
  const quando = e => { const rotina = e.target.value === 'marcada'; setQ({ ...q, rotina }); setCh({ ...ch, urgencia: rotina ? 'AGENDADA' : 'URGENTE', motivo: 'PACIENTE' }); setRes(null); setSel([]); };
  const estoque = ch.motivo === 'ESTOQUE';
  const alternar = cod => setSel(s => s.includes(cod) ? s.filter(x => x !== cod) : s.length >= MAX ? (toast(`No máximo ${MAX} doadores por chamado.`, true), s) : [...s, cod]);
  async function disparar(e) {
    e.preventDefault(); setOcupado(true);
    const vet = equipe.find(v => v.crmv === ch.vet_crmv);
    try {
      const r = await api.rpc('chamado_criar', { ...ch, vet_nome: vet?.nome, necessarios: Number(ch.necessarios), codigos: sel, agendado_para: ch.urgencia === 'AGENDADA' && ch.agendado_para ? new Date(ch.agendado_para).toISOString() : null });
      toast(`Chamado #${r.numero} criado. Agora avise ${r.convites === 1 ? 'o tutor' : 'os tutores'} pelo WhatsApp.`); setRes(null); setSel([]); setCh({ ...ch, resumo: '' }); aoCriar();
    } catch (err) { toast(err.message, true); } finally { setOcupado(false); }
  }
  return (
    <section aria-labelledby="radar">
      <h2 id="radar">Quem pode doar por perto</h2>
      <form className="card" onSubmit={buscar}>
        <div className="f curto">
          <Campo id="rq" rotulo="Para quando"><select id="rq" value={q.rotina ? 'marcada' : 'agora'} onChange={quando}><option value="agora">Emergência</option><option value="marcada">Coleta marcada</option></select></Campo>
          <Campo id="re" rotulo="Espécie"><select id="re" value={q.especie} onChange={e => setQ({ ...q, especie: e.target.value, tipagem: 'QUALQUER' })}><option value="CAO">Cão</option><option value="GATO">Gato</option></select></Campo>
          <Campo id="rt" rotulo="Tipagem"><select id="rt" value={q.tipagem} onChange={set('tipagem')}><option value="QUALQUER">Qualquer</option>{TIPAGENS[q.especie].map(t => <option key={t} value={t}>{t === 'DESCONHECIDA' ? 'Desconhecida' : tipo(t).replace(/^t/, 'T')}</option>)}</select></Campo>
          <Campo id="rp" rotulo="Peso mínimo (kg)"><input id="rp" type="number" min="0" step="1" value={q.peso_min} onChange={set('peso_min')} /></Campo>
          <Campo id="rr" rotulo="Raio (km)" dica="Em branco, busca em toda a região."><input id="rr" type="number" min="0" value={q.raio_km} onChange={set('raio_km')} /></Campo>
          <Campo id="rc" rotulo="Cidade"><select id="rc" value={q.cidade} onChange={set('cidade')}><option value="">Todas</option>{Object.keys(CIDADES).map(c => <option key={c}>{c}</option>)}</select></Campo>
        </div>
        <div style={{ marginTop: 12 }}><button className="pri" disabled={ocupado}>Buscar doadores</button></div>
      </form>
      {res && (res.length ? (
        <form className="card sec" onSubmit={disparar}>
          <h3>{res.length} {res.length === 1 ? 'doador disponível' : 'doadores disponíveis'}</h3>
          <p className="sm mut">Selecione até {MAX}. Depois de chamar, você avisa pelo WhatsApp quem autorizou.</p>
          <div className="scroll"><table className="stack"><thead><tr><th></th><th>Código</th><th>Raça</th><th>Idade</th><th className="n">Peso</th><th>Tipagem</th><th>Local</th><th className="n">Distância</th><th>Leva o pet</th></tr></thead><tbody>
            {res.map(r => <tr key={r.codigo} className={sel.includes(r.codigo) ? 'sel' : undefined}>
              <td data-l="Selecionar"><input type="checkbox" aria-label={`Selecionar ${r.codigo}`} checked={sel.includes(r.codigo)} onChange={() => alternar(r.codigo)} /></td>
              <td data-l="Código"><b>{r.codigo}</b></td><td data-l="Raça">{r.raca}</td><td data-l="Idade">{r.idade}</td><td className="n" data-l="Peso">{kg(r.peso)}</td>
              <td data-l="Tipagem">{r.tipagem === 'DESCONHECIDA' ? 'desconhecida' : tipo(r.tipagem)}{r.tipagem_confirmada && ' (confirmada)'}</td>
              <td data-l="Local">{r.bairro}, {r.cidade}</td><td className="n" data-l="Distância">{r.km} km</td><td data-l="Leva o pet">{r.transporte ? 'sim' : 'não'}</td></tr>)}
          </tbody></table></div>
          {sel.length > 0 && <><h3 style={{ marginTop: 28 }}>{q.rotina ? 'Sobre a coleta' : 'Sobre o caso'}</h3>
          <div className="f">
            {q.rotina && banco && <Campo id="cm" rotulo="Motivo"><select id="cm" value={ch.motivo} onChange={setC('motivo')}><option value="PACIENTE">Cirurgia ou tratamento</option><option value="ESTOQUE">Repor o estoque</option></select></Campo>}
            {!q.rotina && <Campo id="cu" rotulo="Urgência"><select id="cu" value={ch.urgencia} onChange={setC('urgencia')}>{Object.entries(URGENCIA).filter(([k]) => k !== 'AGENDADA').map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></Campo>}
            <Campo id="cn" rotulo="Doadores necessários"><input id="cn" type="number" min="1" max={Math.max(1, sel.length)} value={ch.necessarios} onChange={setC('necessarios')} /></Campo>
            <Campo id="cv" rotulo="Veterinário solicitante"><select id="cv" value={ch.vet_crmv} onChange={setC('vet_crmv')}>{equipe.map(v => <option key={v.crmv} value={v.crmv}>{v.nome}, {v.crmv}</option>)}</select></Campo>
            {ch.urgencia === 'AGENDADA' && <Campo id="ca" rotulo="Data e hora da coleta"><input id="ca" type="datetime-local" required min={paraLocal(new Date())} value={ch.agendado_para} onChange={setC('agendado_para')} /></Campo>}
            <div className="w"><Campo id="cs" rotulo={estoque ? 'Recado para o tutor (opcional)' : 'O que aconteceu com o paciente'} dica="O tutor lê isto no convite. Não inclua dados pessoais."><textarea id="cs" required={!estoque} rows="2" value={ch.resumo} onChange={setC('resumo')} /></Campo></div>
          </div>
          <div style={{ marginTop: 18 }}><button className="pri g" disabled={ocupado}>{ocupado ? 'Enviando…' : `Chamar ${sel.length} ${sel.length === 1 ? 'tutor' : 'tutores'}`}</button></div></>}
        </form>
      ) : <Vazio>Nenhum doador encontrado com esses filtros. Aumente o raio ou deixe o peso e a tipagem em branco.</Vazio>)}
    </section>
  );
}

function Convite({ cv, ch, clinica, rodar, ocupado }) {
  const [ht, setHt] = useState(''); const [tip, setTip] = useState(''); const [inf, setInf] = useState(false); const [fis, setFis] = useState(true); const [abrir, setAbrir] = useState(false); const [avisou, setAvisou] = useState(false);
  const ct = cv.contato; const cz = cv.convidar;
  const msg = ct ? `Olá ${ct.tutor}, aqui é da ${clinica.fantasia}. Obrigado por aceitar o chamado para ${ct.pet}! Combinamos a chegada?` : '';
  const convite = cz ? `Olá! Aqui é da ${clinica.fantasia}, pelo Patas Doadoras. ${ch.urgencia === 'AGENDADA' ? `Temos uma coleta marcada para ${fmt(ch.agendado_para)}, e ${cz.pet} pode doar.` : `Temos um paciente precisando de sangue agora, e ${cz.pet} pode ajudar.`} Você consegue vir? Responda por este link até ${fmt(cv.expira_em)}: ${window.location.origin}/c/${cz.token}` : '';
  const tipagens = TIPAGENS[cv.especie].slice(1);
  const triar = async e => {
    e.preventDefault();
    await rodar(() => api.rpc('convite_triagem', { id: cv.id, ht: Number(ht), tipagem: tip || cv.tipagem, infeccioso_positivo: inf, exame_ok: fis }), r => ({ SCREENED: 'Triagem aprovada. Pode coletar.', PAUSED: 'Pet reprovado hoje e pausado.', INELIGIBLE: 'Pet marcado como inapto.' }[r.resultado]));
    setAbrir(false);
  };
  const [nome, cor] = CONV_ST[cv.status] || [cv.status, 'mute'];
  return (
    <li style={{ padding: '10px 0', borderTop: '1px solid var(--line)' }}>
      <div className="row sp"><span className="row"><b>{cv.codigo}</b> <span className={`b b-${cor}`}>{nome}</span></span>
        {cv.status === 'PENDING_TUTOR' && <span className="sm">responde em <Contagem ate={cv.expira_em} /></span>}
        {cv.status === 'ACCEPTED' && <span className="sm">chega em <Contagem ate={cv.prazo_chegada} /></span>}</div>
      {ct ? <p className="contact" style={{ margin: '8px 0' }}><b>{ct.tutor}</b>, {ct.telefone}. Pet: {ct.pet} ({ct.raca}). <a href={linkWhats(ct.telefone, msg)} target="_blank" rel="noopener">Chamar no WhatsApp</a></p>
        : null}
      {cz && <div className="row" style={{ margin: '8px 0' }}><a className={avisou ? 'btn' : 'btn pri'} href={linkWhats(cz.telefone, convite)} target="_blank" rel="noopener" onClick={() => setAvisou(true)}>{avisou ? 'Abrir o WhatsApp de novo' : 'Chamar no WhatsApp'}</a><span className="sm mut">{cz.telefone}</span></div>}
      {cv.status === 'PENDING_TUTOR' && !cz && <p className="sm mut" style={{ margin: '8px 0' }}>Este tutor não liberou o WhatsApp. O chamado aparece para ele aqui no site.</p>}
      {cv.triagem && <p className="sm mut">Triagem: hematócrito {cv.triagem.ht}%, {tipo(cv.triagem.tipagem)}</p>}
      <div className="row">
        {cv.status === 'ACCEPTED' && <><button className="pri" disabled={ocupado} onClick={() => rodar(() => api.rpc('convite_chegou', { id: cv.id }), 'Chegada registrada.')}>Chegou</button><button disabled={ocupado} onClick={() => rodar(() => api.rpc('convite_nao_compareceu', { id: cv.id }), 'Não comparecimento registrado.')}>Não veio</button></>}
        {cv.status === 'ARRIVED' && !abrir && <button className="pri" onClick={() => { setAbrir(true); setTip(cv.tipagem !== 'DESCONHECIDA' ? cv.tipagem : ''); }}>Registrar triagem</button>}
        {cv.status === 'SCREENED' && <button className="pri" disabled={ocupado} onClick={() => rodar(() => api.rpc('convite_coleta', { id: cv.id }), 'Doação registrada. O pet entra em descanso.')}>Registrar coleta</button>}
      </div>
      {abrir && <form onSubmit={triar} className="card" style={{ marginTop: 8 }}>
        <p className="sm mut" style={{ marginTop: 0 }}>Faça a triagem e a tipagem rápida/prova cruzada antes da coleta.</p>
        <div className="f">
          <Campo id={'ht' + cv.id} rotulo="Hematócrito (%)"><input id={'ht' + cv.id} type="number" step="0.1" required value={ht} onChange={e => setHt(e.target.value)} /></Campo>
          <Campo id={'tp' + cv.id} rotulo="Tipagem confirmada"><select id={'tp' + cv.id} required value={tip} onChange={e => setTip(e.target.value)}><option value="">Escolher…</option>{tipagens.map(t => <option key={t} value={t}>{tipo(t).replace(/^t/, 'T')}</option>)}</select></Campo>
        </div>
        <label className="ck"><input type="checkbox" checked={fis} onChange={e => setFis(e.target.checked)} />Exame físico sem alterações</label>
        <label className="ck"><input type="checkbox" checked={inf} onChange={e => setInf(e.target.checked)} />Teste infeccioso positivo (FIV/FeLV ou outro)</label>
        <div className="row"><button className="pri" disabled={ocupado}>Salvar triagem</button><button type="button" onClick={() => setAbrir(false)}>Cancelar</button></div>
      </form>}
    </li>
  );
}

function Chamado({ ch, clinica, rodar, ocupado }) {
  const [mot, setMot] = useState(''); const [cancelando, setCancelando] = useState(false);
  const [un, uc] = URGENCIA[ch.urgencia];
  return (
    <article className="card">
      <div className="row sp"><h3 style={{ margin: 0 }}>Chamado #{ch.numero} para {ESPECIE[ch.especie].toLowerCase()}</h3><span className="row"><span className={`b b-${uc}`}>{ch.motivo === 'ESTOQUE' ? 'Estoque' : un}</span><span className={`b b-${ch.status === 'ABERTO' ? 'info' : ch.status === 'ATENDIDO' ? 'ok' : 'mute'}`}>{ch.status === 'ABERTO' ? 'Aberto' : ch.status === 'ATENDIDO' ? 'Atendido' : 'Cancelado'}</span></span></div>
      <p className="sm mut" style={{ margin: '4px 0' }}>{ch.concluidas} de {ch.necessarios} {ch.necessarios === 1 ? 'doação' : 'doações'}. Pedido por {ch.vet.replace(' · ', ', ')} em {fmt(ch.criado)}{ch.agendado_para && `. Coleta em ${fmt(ch.agendado_para)}`}</p>
      <p style={{ margin: '6px 0' }}>{ch.resumo}</p>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>{ch.convites.map(cv => <Convite key={cv.id} cv={cv} ch={ch} clinica={clinica} rodar={rodar} ocupado={ocupado} />)}</ul>
      {ch.status === 'ABERTO' && (cancelando
        ? <div className="row" style={{ marginTop: 10 }}><input aria-label="Motivo do cancelamento" placeholder="Motivo…" value={mot} onChange={e => setMot(e.target.value)} style={{ flex: 1 }} /><button className="pri" disabled={ocupado} onClick={() => rodar(() => api.rpc('chamado_cancelar', { id: ch.id, motivo: mot }), 'Chamado cancelado e tutores avisados.')}>Confirmar cancelamento</button><button onClick={() => setCancelando(false)}>Voltar</button></div>
        : <div style={{ marginTop: 10 }}><button onClick={() => setCancelando(true)}>Cancelar chamado</button></div>)}
    </article>
  );
}

function Equipe({ equipe, rodar, ocupado }) {
  const [f, setF] = useState({ nome: '', crmv: '' });
  return (
    <section aria-labelledby="eq"><h2 id="eq">Equipe veterinária</h2>
      <div className="card"><ul style={{ paddingLeft: 18, marginTop: 0 }}>{equipe.map(v => <li key={v.crmv}>{v.nome}, {v.crmv}</li>)}</ul>
        <form className="row" onSubmit={async e => { e.preventDefault(); await rodar(() => api.rpc('clinica_equipe_adicionar', f), 'Veterinário adicionado.'); setF({ nome: '', crmv: '' }); }}>
          <input aria-label="Nome do veterinário" placeholder="Nome…" required value={f.nome} onChange={e => setF({ ...f, nome: e.target.value })} style={{ flex: '1 1 180px' }} />
          <input aria-label="CRMV" placeholder="CRMV-RS 0000…" required value={f.crmv} onChange={e => setF({ ...f, crmv: e.target.value })} style={{ flex: '1 1 140px' }} />
          <button disabled={ocupado}>Adicionar</button></form></div></section>
  );
}

export default function Clinica() {
  const { dados: d, erro, recarregar } = usePainel(() => api.rpc('clinica_painel'));
  const [rodar, ocupado] = useAcao(recarregar); const [params, setParams] = useSearchParams();
  if (erro && !d) return <Erro msg={erro} onRetry={recarregar} />;
  if (!d) return <Carregando />;
  const c = d.clinica; const abertos = d.chamados.filter(ch => ch.status === 'ABERTO'); const fechados = d.chamados.filter(ch => ch.status !== 'ABERTO');
  const aba = params.get('aba') || (abertos.length ? 'chamados' : 'buscar'); const ir = a => setParams({ aba: a });
  const lista = l => <div className="grid">{l.map(ch => <Chamado key={ch.id} ch={ch} clinica={c} rodar={rodar} ocupado={ocupado} />)}</div>;
  return (
    <>
      <div className="row"><h1 style={{ margin: 0 }}>{c.fantasia}</h1><Selo st={c.status} mapa={CLI_ST} /></div>
      <p className="mut" style={{ margin: '6px 0 24px' }}>{nomeTipos(c.tipos)} em {c.bairro}, {c.cidade}</p>
      {c.status !== 'VERIFIED' ? (
        <div className={'pv ' + (c.status === 'PENDING_VERIFICATION' ? 'warn' : 'bad')}>
          {c.status === 'PENDING_VERIFICATION' ? 'Seu cadastro está em análise pela curadoria. A busca de doadores abre assim que for aprovado.' : <>Acesso indisponível. {c.justificativa && <>Motivo: {c.justificativa}</>}</>}
        </div>
      ) : (
        <>
          <Abas atual={aba} aoTrocar={ir} itens={[['buscar', 'Buscar doadores'], ['chamados', `Chamados (${abertos.length})`], ['equipe', 'Equipe'], ['avisos', 'Avisos']]} />
          {aba === 'buscar' && <Radar equipe={d.equipe} banco={!!c.tipos?.includes('BANCO')} aoCriar={async () => { await recarregar(); ir('chamados'); }} />}
          {aba === 'chamados' && <section aria-label="Chamados">
            {abertos.length ? lista(abertos) : <div className="empty">Nenhum chamado aberto. <button className="txt" onClick={() => ir('buscar')}>Buscar doadores</button></div>}
            {fechados.length > 0 && <div className="sec"><h2>Encerrados</h2>{lista(fechados)}</div>}
          </section>}
          {aba === 'equipe' && <Equipe equipe={d.equipe} rodar={rodar} ocupado={ocupado} />}
          {aba === 'avisos' && (d.notificacoes.length ? <div className="card">{d.notificacoes.map((n, i) => <div className="notif" key={i}><b>{n.titulo}</b> <span className="sm mut">{fmt(n.criado)}</span><br /><span className="sm">{n.texto}</span></div>)}</div> : <Vazio>Nenhum aviso por enquanto.</Vazio>)}
        </>
      )}
    </>
  );
}
