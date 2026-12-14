import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Rosto } from '../components/arte.jsx';
import { useAuth } from '../lib/auth.jsx';
import { Campo, Carregando, Check, Contagem, Erro, Passos, Selo, useAcao, usePainel, useToast } from '../components/ui.jsx';
import { CONV_ST, ESPECIE, PET_ST, TIPAGENS, URGENCIA, fmt, fmtData, kg, limparTeste, pegarTeste, tipo, ymd } from '../lib/util';

const VAZIO = { especie: 'CAO', nome: '', raca: '', nascimento: '', peso: '', sexo: 'M', tipagem: 'DESCONHECIDA', transporte: false, aceita_rotina: true, vacina: false, verm: false, transfusao: false, docil: false, fiv_positivo: false, acesso_rua: false, prenhe: false };

function FormPet({ aoSalvar, aoCancelar }) {
  const [f, setF] = useState(() => ({ ...VAZIO, ...pegarTeste() })); const [av, setAv] = useState(null); const [ocupado, setOcupado] = useState(false); const toast = useToast(); const seq = useRef(0);
  const set = k => e => { const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; setF(x => ({ ...x, [k]: v, ...(k === 'especie' ? { tipagem: 'DESCONHECIDA' } : {}) })); };
  useEffect(() => {
    const n = ++seq.current;
    const t = setTimeout(async () => { try { const r = await api.rpc('pet_avaliar', { ...f, peso: f.peso || null }); if (n === seq.current) setAv(r); } catch { /* ignora */ } }, 300);
    return () => clearTimeout(t);
  }, [f]);
  async function salvar(e) {
    e.preventDefault(); setOcupado(true);
    try { const r = await api.rpc('pet_cadastrar', { ...f, peso: Number(f.peso) }); toast(r.status === 'PAUSED' ? `${f.nome} cadastrado e pausado: ${r.pausa_motivo}` : `${f.nome} entrou na reserva!`); limparTeste(); aoSalvar(); }
    catch (err) { toast(err.message, true); } finally { setOcupado(false); }
  }
  const cao = f.especie === 'CAO'; const preenchido = f.nome && f.nascimento && f.peso;
  return (
    <form className="card" onSubmit={salvar}>
      <div className="escolha" role="group" aria-label="Espécie">
        {Object.entries(ESPECIE).map(([k, n]) => <button type="button" key={k} aria-pressed={f.especie === k} onClick={() => set('especie')({ target: { value: k } })}><Rosto especie={k} />{n}</button>)}
      </div>
      <div className="f">
        <Campo id="pn" rotulo="Nome"><input id="pn" autoComplete="off" required value={f.nome} onChange={set('nome')} /></Campo>
        <Campo id="pr" rotulo="Raça" dica="Deixe em branco se for sem raça definida."><input id="pr" value={f.raca} onChange={set('raca')} /></Campo>
        <Campo id="pd" rotulo="Data de nascimento"><input id="pd" type="date" required max={ymd(new Date())} value={f.nascimento} onChange={set('nascimento')} /></Campo>
        <Campo id="pp" rotulo="Peso (kg)"><input id="pp" type="number" inputMode="decimal" step="0.1" min="0" required value={f.peso} onChange={set('peso')} /></Campo>
        <Campo id="ps" rotulo="Sexo"><select id="ps" value={f.sexo} onChange={set('sexo')}><option value="M">Macho</option><option value="F">Fêmea</option></select></Campo>
        <Campo id="pt" rotulo="Tipagem sanguínea" dica="Não sabe? Deixe assim: a clínica descobre antes da coleta."><select id="pt" value={f.tipagem} onChange={set('tipagem')}>{TIPAGENS[f.especie].map(t => <option key={t} value={t}>{t === 'DESCONHECIDA' ? 'Não sei' : tipo(t).replace(/^t/, 'T')}</option>)}</select></Campo>
        <Campo id="pa" rotulo="Quando podem chamar?" dica="Doação marcada é para cirurgia, tratamento ou estoque. Dá para mudar depois."><select id="pa" value={f.aceita_rotina ? 'sim' : 'nao'} onChange={e => setF(x => ({ ...x, aceita_rotina: e.target.value === 'sim' }))}><option value="sim">Qualquer doação</option><option value="nao">Só emergências</option></select></Campo>
        <div className="w">
          <Check id="c1" checked={f.vacina} onChange={set('vacina')}>Vacinação anual em dia</Check>
          <Check id="c2" checked={f.verm} onChange={set('verm')}>Vermifugação em dia</Check>
          <Check id="c3" checked={f.transfusao} onChange={set('transfusao')}>Já recebeu transfusão de sangue</Check>
          {cao && <Check id="c4" checked={f.docil} onChange={set('docil')}>É dócil e tolera bem ser manipulado por estranhos</Check>}
          {!cao && <Check id="c5" checked={f.fiv_positivo} onChange={set('fiv_positivo')}>Já testou positivo para FIV ou FeLV</Check>}
          {!cao && <Check id="c6" checked={f.acesso_rua} onChange={set('acesso_rua')}>Tem acesso à rua</Check>}
          {f.sexo === 'F' && <Check id="c7" checked={f.prenhe} onChange={set('prenhe')}>Está gestante, em lactação ou no cio</Check>}
          <Check id="c8" checked={f.transporte} onChange={set('transporte')}>Tenho como levar o pet até a clínica</Check>
        </div>
      </div>
      {av && <div className={'pv ' + (!av.ok ? (preenchido ? 'bad' : '') : av.status === 'PAUSED' ? 'warn' : 'ok')} aria-live="polite">
        {!av.ok ? <><b>{preenchido ? 'Ainda não dá para cadastrar:' : 'Para entrar na reserva, falta:'}</b><ul>{av.motivos.map(m => <li key={m}>{m}</li>)}</ul></>
          : av.status === 'PAUSED' ? <><b>Pode cadastrar, mas ficará pausado.</b> {av.pausa_motivo}</> : <b>Tudo certo: {f.nome || 'seu pet'} entra direto na reserva.</b>}
      </div>}
      <div className="row" style={{ marginTop: 14 }}><button className="pri" disabled={ocupado || !av?.ok}>{ocupado ? 'Salvando…' : 'Cadastrar pet'}</button>{aoCancelar && <button type="button" onClick={aoCancelar}>Cancelar</button>}</div>
    </form>
  );
}

function CartaoPet({ pet, rodar, ocupado }) {
  const [ate, setAte] = useState(''); const [abrir, setAbrir] = useState(false);
  const pausar = async () => { await rodar(() => api.rpc('pet_pausar', { pet_id: pet.id, ate: ate ? new Date(ate + 'T23:59:00').toISOString() : null, motivo: 'Pausa manual' }), `${pet.nome} pausado.`); setAbrir(false); };
  return (
    <article className="card pet"><Rosto especie={pet.especie} /><div>
      <div className="row sp"><h3>{pet.nome}</h3><Selo st={pet.status} mapa={PET_ST} /></div>
      <p className="sm mut">{pet.raca}, {pet.idade}, {kg(pet.peso)}<br />{tipo(pet.tipagem).replace(/^t/, 'T')}{pet.tipagem_confirmada ? ' (confirmada)' : ''}</p>
      {pet.pausa_motivo && pet.status === 'PAUSED' && <p className="sm">{pet.pausa_motivo}{pet.pausa_ate && <>. Volta em {fmtData(pet.pausa_ate)}</>}</p>}
      {pet.status === 'COOLDOWN' && <p className="sm">Descansando até {fmtData(pet.proxima_doacao)}. Volta sozinho à reserva.</p>}
      {pet.status === 'RESERVED' && <p className="sm">Reservado para um chamado em andamento.</p>}
      {pet.doacoes > 0 && <p className="sm"><b>{pet.doacoes}</b> {pet.doacoes === 1 ? 'doação feita' : 'doações feitas'}</p>}
      <div className="row" style={{ marginTop: 12 }}>
        {pet.status === 'AVAILABLE' && !abrir && <button disabled={ocupado} onClick={() => setAbrir(true)}>Pausar</button>}
        {pet.status === 'PAUSED' && !pet.pausa_sistema && <button disabled={ocupado} onClick={() => rodar(() => api.rpc('pet_reativar', { pet_id: pet.id }), `${pet.nome} voltou à reserva.`)}>Reativar</button>}
      </div>
      {abrir && <div className="row" style={{ marginTop: 8 }}>
        <label htmlFor={'ate' + pet.id} className="sm" style={{ margin: 0 }}>Voltar em (opcional)</label>
        <input id={'ate' + pet.id} type="date" style={{ width: 'auto' }} min={ymd(new Date(Date.now() + 864e5))} value={ate} onChange={e => setAte(e.target.value)} />
        <button className="pri" disabled={ocupado} onClick={pausar}>Confirmar pausa</button><button onClick={() => setAbrir(false)}>Cancelar</button>
      </div>}
      {!['INELIGIBLE', 'INELIGIBLE_AGE'].includes(pet.status) && <label className="ck sm"><input type="checkbox" disabled={ocupado} checked={pet.aceita_rotina ?? true} onChange={e => { const v = e.target.checked; rodar(() => api.rpc('pet_preferencia', { pet_id: pet.id, aceita_rotina: v }), v ? `${pet.nome} recebe emergências e doações marcadas.` : `${pet.nome} só recebe emergências.`); }} />Aceita doações marcadas, além de emergências</label>}
      <details className="mais" style={{ marginTop: 6 }}><summary>Histórico</summary>
        <ul className="sm" style={{ paddingLeft: 18 }}>{pet.historico.map((h, i) => <li key={i}>{fmt(h.quando)} · {PET_ST[h.para]?.[0] || h.para}{h.motivo ? ` · ${h.motivo}` : ''}</li>)}</ul>
      </details>
    </div></article>
  );
}

function AutorizarWhats() {
  const { perfil, atualizar } = useAuth(); const [rodar, ocupado] = useAcao(atualizar); const sim = !!perfil?.tutor?.whatsapp_em;
  return (
    <div className="card" style={{ marginTop: 14 }}>
      <label className="ck" style={{ margin: 0 }}><input id="zap" type="checkbox" disabled={ocupado} checked={sim} onChange={() => rodar(() => api.rpc('tutor_whatsapp', { aceita: !sim }), sim ? 'Pronto. Seu número fica escondido até você aceitar um chamado.' : 'Pronto. A clínica pode chamar você no WhatsApp.')} />
        <span>Clínicas verificadas podem me chamar no WhatsApp quando meu pet puder ajudar</span></label>
      <p className="sm mut" style={{ margin: '4px 0 0 32px' }}>{sim ? 'Só a clínica que escolher seu pet para um chamado vê o seu número.' : 'Desligado: os chamados aparecem só aqui no site. Ligue para não perder uma emergência.'}</p>
    </div>
  );
}

export default function Tutor() {
  const { dados: d, erro, recarregar } = usePainel(() => api.rpc('tutor_painel'));
  const [rodar, ocupado] = useAcao(recarregar); const [novo, setNovo] = useState(false);
  if (erro && !d) return <Erro msg={erro} onRetry={recarregar} />;
  if (!d) return <Carregando />;
  if (!d.pets.length) return (
    <div className="estreito" style={{ maxWidth: 760 }}><Passos atual={3} /><h1>Conte sobre o seu pet</h1><p className="mut" style={{ marginBottom: 24 }}>Conferimos os requisitos enquanto você preenche.</p><FormPet aoSalvar={recarregar} /></div>
  );
  const abertos = d.convites.filter(c => ['PENDING_TUTOR', 'ACCEPTED', 'STANDBY', 'ARRIVED', 'SCREENED'].includes(c.status));
  const antigos = d.convites.filter(c => !abertos.includes(c));
  return (
    <>
      {abertos.length > 0 && <section aria-labelledby="ch">
        <h1 id="ch">{abertos.some(c => c.status === 'PENDING_TUTOR') ? 'Uma clínica precisa de você' : 'Chamado em andamento'}</h1>
        <div className="grid g2">{abertos.map(c => (
          <article className="card" key={c.token}>
            <div className="row sp"><h3 style={{ margin: 0 }}>{c.clinica.fantasia}</h3><span className={`b b-${URGENCIA[c.urgencia][1]}`}>{URGENCIA[c.urgencia][0]}</span></div>
            <p className="row sm mut" style={{ margin: '6px 0' }}><span>Para {c.pet}, a {c.km} km</span><Selo st={c.status} mapa={CONV_ST} /></p>
            <p>{c.resumo}</p>
            {c.status === 'PENDING_TUTOR' && <p className="sm">Responder em <Contagem ate={c.expira_em} /></p>}
            <Link className="btn pri" to={`/c/${c.token}`}>{c.status === 'PENDING_TUTOR' ? 'Ver e responder' : 'Abrir chamado'}</Link>
          </article>))}</div>
      </section>}

      <section className={abertos.length ? 'sec' : undefined} aria-labelledby="pets">
        <div className="row sp"><h1 id="pets" style={{ margin: 0 }}>Meus pets</h1>{!novo && <button className="pri" onClick={() => setNovo(true)}>Cadastrar outro pet</button>}</div>
        {novo && <div style={{ marginTop: 14 }}><FormPet aoSalvar={() => { setNovo(false); recarregar(); }} aoCancelar={() => setNovo(false)} /></div>}
        <div className="grid g2" style={{ marginTop: 14 }}>{d.pets.map(p => <CartaoPet key={p.id} pet={p} rodar={rodar} ocupado={ocupado} />)}</div>
      </section>

      <AutorizarWhats />

      {d.notificacoes.length > 0 && <section className="sec" aria-labelledby="not">
        <h2 id="not">Avisos</h2>
        <div className="card">{d.notificacoes.slice(0, 5).map((n, i) => (
          <div className="notif" key={i}><b>{n.titulo}</b> <span className="sm mut">{fmt(n.criado)}</span><br /><span className="sm">{n.texto}</span>{n.link && <> <Link className="sm" to={n.link}>abrir</Link></>}</div>
        ))}</div>
      </section>}

      {antigos.length > 0 && <section className="sec"><h2>Chamados anteriores</h2>
        <div className="card scroll"><table className="stack"><thead><tr><th>Clínica</th><th>Pet</th><th>Quando</th><th>Resultado</th></tr></thead><tbody>
          {antigos.map(c => <tr key={c.token}><td data-l="Clínica">{c.clinica.fantasia}</td><td data-l="Pet">{c.pet}</td><td data-l="Quando">{fmt(c.expira_em)}</td><td data-l="Resultado"><Selo st={c.status} mapa={CONV_ST} /></td></tr>)}
        </tbody></table></div></section>}
    </>
  );
}
