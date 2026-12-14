import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { Abas, Campo, Carregando, Erro, Selo, TiposClinica, Vazio, useAcao, usePainel, useToast } from '../components/ui.jsx';
import { CIDADES, CLI_ST, cnpjOk, fmt, geocodificar, nomeTipos } from '../lib/util';

const ROTULOS = {
  idade_min: 'Idade mínima (anos)', idade_max: 'Idade máxima (anos, exclusivo)', peso_min_cao: 'Peso mínimo cão (kg)', peso_min_gato: 'Peso mínimo gato (kg)',
  ht_min_cao: 'Hematócrito mínimo cão (%)', ht_min_gato: 'Hematócrito mínimo gato (%)', quarentena_dias: 'Descanso pós-doação (dias)', pausa_gestacao_dias: 'Pausa de gestação/lactação (dias)',
  pausa_triagem_dias: 'Pausa após reprovação na triagem (dias)', max_convites: 'Máximo de convites por chamado',
};

function Config({ config, rodar, ocupado }) {
  const [v, setV] = useState({});
  const mudou = Object.keys(v).filter(k => v[k] !== '' && Number(v[k]) !== Number(config[k]));
  const salvar = async e => {
    e.preventDefault();
    const r = await rodar(async () => { for (const k of mudou) await api.rpc('admin_config_salvar', { chave: k, valor: Number(v[k]) }); return true; }, 'Critérios salvos.');
    if (r) setV({});
  };
  return (
    <form className="card" onSubmit={salvar}>
      <p className="mut" style={{ marginTop: 0 }}>Valores de referências públicas. Um médico-veterinário precisa validar.</p>
      <div className="f">{Object.keys(ROTULOS).map(k => <Campo key={k} id={'cfg' + k} rotulo={ROTULOS[k]}><input id={'cfg' + k} type="number" step="any" required value={v[k] ?? config[k]} onChange={e => setV({ ...v, [k]: e.target.value })} /></Campo>)}</div>
      <div style={{ marginTop: 18 }}><button className="pri" disabled={ocupado || !mudou.length}>Salvar critérios</button></div>
    </form>
  );
}

function NovaClinica({ rodar, ocupado, aoFechar }) {
  const [f, setF] = useState({ tipos: ['CLINICA'], email: '', razao_social: '', fantasia: '', cnpj: '', registro_pj: '', telefone: '', cidade: 'Porto Alegre', bairro: '', rt_nome: '', rt_crmv: '', alvara: '' }); const toast = useToast();
  const set = k => e => setF({ ...f, [k]: e.target.value });
  async function enviar(e) {
    e.preventDefault(); if (!cnpjOk(f.cnpj)) return toast('CNPJ inválido.', true);
    if (!f.tipos.length) return toast('Escolha se é clínica, hospital ou banco de sangue.', true);
    const g = await geocodificar(f.cidade, f.bairro);
    const r = await rodar(() => api.rpc('admin_clinica_cadastrar', { ...f, lat: g.lat, lng: g.lng }), 'Clínica cadastrada. Peça que ela crie a conta com este e-mail; depois, confirme por telefone e aprove.');
    if (r) aoFechar();
  }
  return (
    <form className="card" onSubmit={enviar}>
      <h3>Nova clínica parceira</h3>
      <div className="f">
        <div className="w"><TiposClinica valor={f.tipos} aoMudar={tipos => setF({ ...f, tipos })} /></div>
        <Campo id="ae" rotulo="E-mail de acesso"><input id="ae" type="email" required value={f.email} onChange={set('email')} /></Campo>
        <Campo id="ar" rotulo="Razão social"><input id="ar" required value={f.razao_social} onChange={set('razao_social')} /></Campo>
        <Campo id="af" rotulo="Nome fantasia"><input id="af" required value={f.fantasia} onChange={set('fantasia')} /></Campo>
        <Campo id="ac" rotulo="CNPJ"><input id="ac" required value={f.cnpj} onChange={set('cnpj')} /></Campo>
        <Campo id="ap" rotulo="Registro PJ no CRMV-RS"><input id="ap" required value={f.registro_pj} onChange={set('registro_pj')} /></Campo>
        <Campo id="at" rotulo="Telefone"><input id="at" required value={f.telefone} onChange={set('telefone')} /></Campo>
        <Campo id="ad" rotulo="Cidade"><select id="ad" value={f.cidade} onChange={set('cidade')}>{Object.keys(CIDADES).map(c => <option key={c}>{c}</option>)}</select></Campo>
        <Campo id="ab" rotulo="Bairro"><input id="ab" required value={f.bairro} onChange={set('bairro')} /></Campo>
        <Campo id="an" rotulo="Responsável técnico"><input id="an" required value={f.rt_nome} onChange={set('rt_nome')} /></Campo>
        <Campo id="av" rotulo="CRMV do responsável"><input id="av" required value={f.rt_crmv} onChange={set('rt_crmv')} /></Campo>
      </div>
      <div className="row" style={{ marginTop: 18 }}><button className="pri" disabled={ocupado}>Cadastrar clínica</button><button type="button" onClick={aoFechar}>Cancelar</button></div>
    </form>
  );
}

function LinhaClinica({ c, rodar, ocupado }) {
  const [just, setJust] = useState(''); const [acao, setAcao] = useState(null);
  const mudar = st => rodar(() => api.rpc('admin_clinica_status', { id: c.id, status: st, justificativa: just }), 'Situação atualizada.').then(() => setAcao(null));
  return (
    <article className="card">
      <div className="row sp"><h3 style={{ margin: 0 }}>{c.fantasia}</h3><Selo st={c.status} mapa={CLI_ST} /></div>
      <p className="sm mut" style={{ margin: '6px 0 12px' }}>{nomeTipos(c.tipos)}<br />{c.razao_social}, CNPJ {c.cnpj}<br />{c.bairro}, {c.cidade}<br />Responsável técnico: {c.rt_nome} ({c.rt_crmv})<br />{c.email}, {c.telefone}{c.justificativa && <><br />Observação: {c.justificativa}</>}</p>
      {acao ? <div className="row"><input aria-label="Justificativa" placeholder="Justificativa…" value={just} onChange={e => setJust(e.target.value)} style={{ flex: 1 }} /><button className="pri" disabled={ocupado} onClick={() => mudar(acao)}>Confirmar</button><button onClick={() => setAcao(null)}>Voltar</button></div>
        : <div className="row">
          {c.status !== 'VERIFIED' && <button className="pri" disabled={ocupado} onClick={() => mudar('VERIFIED')}>Aprovar</button>}
          {c.status === 'PENDING_VERIFICATION' && <button onClick={() => setAcao('REJECTED')}>Rejeitar</button>}
          {c.status === 'VERIFIED' && <button onClick={() => setAcao('SUSPENDED')}>Suspender</button>}
        </div>}
    </article>
  );
}

export default function Admin() {
  const { dados: d, erro, recarregar } = usePainel(() => api.rpc('admin_painel'));
  const [rodar, ocupado] = useAcao(recarregar); const [params, setParams] = useSearchParams(); const [nova, setNova] = useState(false);
  if (erro && !d) return <Erro msg={erro} onRetry={recarregar} />;
  if (!d) return <Carregando />;
  const pend = d.clinicas.filter(c => c.status === 'PENDING_VERIFICATION'); const resto = d.clinicas.filter(c => c.status !== 'PENDING_VERIFICATION');
  const pets = Object.values(d.stats.pets || {}).reduce((a, b) => a + b, 0); const aba = params.get('aba') || 'clinicas';
  const lista = l => <div className="grid g2">{l.map(c => <LinhaClinica key={c.id} c={c} rodar={rodar} ocupado={ocupado} />)}</div>;
  return (
    <>
      <h1>Curadoria</h1>
      <dl className="nums">
        {[[d.stats.tutores, 'tutores'], [pets, 'pets'], [d.stats.pets?.AVAILABLE || 0, 'disponíveis agora'], [d.stats.chamados, 'chamados'], [d.stats.doacoes, 'doações']].map(([n, r]) => <div key={r}><dt>{r}</dt><dd>{n}</dd></div>)}
      </dl>
      <Abas atual={aba} aoTrocar={a => setParams({ aba: a })} itens={[['clinicas', pend.length ? `Clínicas (${pend.length} em análise)` : 'Clínicas'], ['criterios', 'Critérios de doação'], ['historico', 'Histórico']]} />
      {aba === 'clinicas' && <>
        {pend.length > 0 && <section aria-labelledby="pd" style={{ marginBottom: 40 }}><h2 id="pd">Aguardando aprovação</h2>{lista(pend)}</section>}
        <section aria-labelledby="cl">
          <div className="row sp" style={{ marginBottom: 14 }}><h2 id="cl" style={{ margin: 0 }}>Parceiras</h2>{!nova && <button onClick={() => setNova(true)}>Cadastrar clínica</button>}</div>
          {nova && <div style={{ marginBottom: 16 }}><NovaClinica rodar={rodar} ocupado={ocupado} aoFechar={() => setNova(false)} /></div>}
          {resto.length ? lista(resto) : <Vazio>Nenhuma clínica parceira ainda.</Vazio>}
        </section>
      </>}
      {aba === 'criterios' && <Config config={d.config} rodar={rodar} ocupado={ocupado} />}
      {aba === 'historico' && <>
        <section aria-labelledby="au"><h2 id="au">Ações das pessoas</h2>
          <div className="card scroll">{d.auditoria.length ? <table className="stack"><thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Detalhe</th></tr></thead><tbody>
            {d.auditoria.map(a => <tr key={a.id}><td data-l="Quando" className="cnt">{fmt(a.quando)}</td><td data-l="Quem">{a.ator}</td><td data-l="Ação">{a.acao}</td><td data-l="Detalhe">{a.detalhe}</td></tr>)}</tbody></table> : <p className="mut" style={{ margin: 0 }}>Nenhuma ação registrada ainda.</p>}</div></section>
        {d.rotinas.length > 0 && <section className="sec" aria-labelledby="ro"><h2 id="ro">Ações automáticas do sistema</h2>
          <div className="card scroll"><table className="stack"><thead><tr><th>Quando</th><th>Evento</th></tr></thead><tbody>{d.rotinas.map(r => <tr key={r.id}><td data-l="Quando" className="cnt">{fmt(r.quando)}</td><td data-l="Evento">{r.mensagem}</td></tr>)}</tbody></table></div></section>}
      </>}
    </>
  );
}
