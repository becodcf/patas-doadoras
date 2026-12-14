import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth, casa } from '../lib/auth.jsx';
import { Bolsa, CenaHero, DozeVidas, Rosto } from '../components/arte.jsx';
import { Check } from '../components/ui.jsx';
import { guardarTeste, kg } from '../lib/util';

// Mesmos critérios da função _avaliar no SQL; idade e peso vêm do banco (a curadoria pode editar), com estes valores de reserva. `campos` são os itens do cadastro que o teste já deixa respondidos.
const PADRAO = { idade_min: 1, idade_max: 8, peso_min_cao: 25, peso_min_gato: 4 };
const COMUNS = [
  { id: 'vac', texto: 'Está com a vacina anual e o vermífugo em dia', campos: ['vacina', 'verm'] },
  { id: 'tra', texto: 'Nunca recebeu transfusão de sangue' },
  { id: 'fem', texto: 'Se for fêmea: não está gestante, amamentando nem no cio' },
];
const idade = c => ({ id: 'ida', texto: `Tem de ${c.idade_min} a ${c.idade_max - 1} anos` });
const peso = n => ({ id: 'pes', texto: `Pesa ${kg(n)} ou mais` });
const requisitos = c => ({
  CAO: [idade(c), peso(c.peso_min_cao), { id: 'doc', texto: 'É dócil, mesmo com quem não conhece', campos: ['docil'] }, ...COMUNS],
  GATO: [idade(c), peso(c.peso_min_gato), { id: 'rua', texto: 'Vive dentro de casa, sem acesso à rua' }, { id: 'fiv', texto: 'Nunca testou positivo para FIV ou FeLV' }, ...COMUNS],
});

function Teste({ destino }) {
  const [especie, setEspecie] = useState('CAO'); const [ok, setOk] = useState({});
  const [crit, setCrit] = useState(PADRAO);
  useEffect(() => { api.rpc('stats_publicas').then(s => s?.criterios && setCrit(s.criterios)).catch(() => { /* fica com os valores de reserva */ }); }, []);
  const lista = requisitos(crit)[especie]; const feitos = lista.filter(r => ok[r.id]).length; const faltam = lista.length - feitos;
  const trocar = e => { setEspecie(e); setOk({}); };
  const levar = () => guardarTeste({ especie, ...Object.fromEntries(lista.filter(r => ok[r.id]).flatMap(r => r.campos || []).map(c => [c, true])) });
  return (
    <div className="teste">
      <div>
        <div className="escolha" role="group" aria-label="Espécie do seu pet">
          {[['CAO', 'Cão'], ['GATO', 'Gato']].map(([k, n]) => <button type="button" key={k} aria-pressed={especie === k} onClick={() => trocar(k)}><Rosto especie={k} />{n}</button>)}
        </div>
        <div className="lista">
          {lista.map(r => <Check key={especie + r.id} id={'rq-' + r.id} checked={!!ok[r.id]} onChange={e => setOk({ ...ok, [r.id]: e.target.checked })}>{r.texto}</Check>)}
        </div>
      </div>
      <div className="resultado">
        <Bolsa nivel={feitos / lista.length} />
        <p aria-live="polite">{faltam === 0 ? <><b>Seu pet pode entrar na reserva.</b> A clínica confirma tudo antes da coleta.</>
          : feitos === 0 ? 'Marque o que vale para o seu pet e veja a bolsa encher.' : faltam === 1 ? 'Falta 1 requisito.' : `Faltam ${faltam} requisitos.`}</p>
        <Link className={'btn g' + (faltam ? '' : ' pri')} to={destino} onClick={levar}>Cadastrar meu pet</Link>
      </div>
    </div>
  );
}

const ETAPAS = [
  ['Você cadastra', 'Seu pet entra na reserva. As clínicas veem os dados dele e o bairro, mas não sabem quem você é.'],
  ['A clínica chama', 'Chega um convite para uma emergência por perto ou uma doação marcada. Você aceita ou diz que não pode.'],
  ['O veterinário examina', 'Exame físico, hematócrito, tipagem e teste infeccioso vêm antes da coleta.'],
  ['Seu pet descansa', 'Depois de doar, são 90 dias fora da reserva. Ele volta sozinho quando o prazo termina.'],
];

// Cada link foi lido e confere com a descrição ao lado (dezembro de 2026).
const REFERENCIAS = [
  ['No Brasil', [
    ['LACVet, da UFRGS', 'https://www.ufrgs.br/prorext/?p=35661', 'critérios para cães, em Porto Alegre'],
    ['Projeto Pet Doador, da Vetex', 'https://vetex.vet.br/projeto-pet-doador/', 'intervalo de três meses e até quatro doações por ano'],
    ['Entrevista com o Pet Care Hemovet', 'https://www.em.com.br/saude/2024/11/6997048-caes-e-gatos-podem-ser-doadores-de-sangue.html', 'critérios para cães, gatos e fêmeas, no jornal Estado de Minas'],
  ]],
  ['No mundo', [
    ['Palou, na Alemanha', 'https://palou.app/blood-donation', 'critérios para cães e gatos, e busca de doadores por perto'],
    ['Pet Blood Bank, no Reino Unido', 'https://www.petbloodbankuk.org/pet-owners/dog-blood-donation/dog-owner-faqs/', 'banco de sangue com doadores voluntários'],
    ['Universidade Konkuk, na Coreia do Sul', 'https://www.frontiersin.org/articles/10.3389/fvets.2024.1402459/full', 'estudo sobre doação de sangue canino'],
    ['Campanha coreana I’m Dognor', 'https://www.koreaherald.com/article/10846963', 'reportagem sobre a rede de doadores voluntários'],
  ]],
];

export default function Landing() {
  const { perfil } = useAuth();
  const destino = perfil ? casa(perfil.papel) : '/entrar?novo=tutor';
  return (
    <main id="conteudo">
      <section className="hero">
        <div className="wrap">
          <div className="texto">
            <h1>Seu pet pode salvar outro pet.</h1>
            <p>Cadastre seu cão ou gato como doador de sangue. Quando um animal da Grande Porto Alegre precisar de sangue, quem cuida dele chama você.</p>
            <div className="row"><Link className="btn claro g" to={destino}>Cadastrar meu pet</Link><a className="btn linha g" href="#requisitos">Ver se ele pode doar</a></div>
          </div>
          <CenaHero />
        </div>
      </section>

      <section className="faixa impacto" aria-labelledby="impacto">
        <div className="wrap duas">
          <DozeVidas />
          <div>
            <h2 id="impacto">Um doador pode ajudar até 12 vidas por ano</h2>
            <p>São até quatro doações em um ano, e cada uma pode ajudar até três animais.</p>
            <p>Mesmo assim, falta sangue. Um banco de sangue veterinário de Porto Alegre disponibiliza cerca de 90 bolsas por mês, menos do que a região precisa. Quando o estoque acaba, a clínica precisa achar um doador em poucas horas.</p>
          </div>
        </div>
      </section>

      <section className="faixa rosa" id="requisitos" aria-labelledby="req">
        <div className="wrap">
          <h2 id="req">Seu pet pode doar?</h2>
          <Teste destino={destino} />
          <p className="fonte" style={{ margin: '28px 0 0' }}>Ainda não fez 1 ano, está gestante ou amamentando? Cadastre mesmo assim: ele fica pausado e entra na reserva na hora certa.</p>
        </div>
      </section>

      <section className="faixa" aria-labelledby="como">
        <div className="wrap">
          <h2 id="como">Do cadastro à doação</h2>
          <ol className="etapas">{ETAPAS.map(([t, d], i) => <li key={t}><span className="n" aria-hidden="true">{i + 1}</span><h3>{t}</h3><p>{d}</p></li>)}</ol>
        </div>
      </section>

      <section className="wrap faq" aria-labelledby="faq" style={{ paddingBottom: 'clamp(56px,8vw,104px)' }}>
        <h2 id="faq">Antes de cadastrar</h2>
        <div>
          <details><summary>Quem vê meu telefone?</summary><p>Você escolhe. Se autorizar, a clínica verificada que chamar o seu pet vê o seu número e manda mensagem no WhatsApp. Se não, ele fica escondido até você aceitar um chamado.</p></details>
          <details><summary>Posso recusar um chamado?</summary><p>Pode, sempre. Seu pet continua na reserva para outros chamados, e você pode pausar o cadastro quando quiser.</p></details>
          <details><summary>Em que situações podem me chamar?</summary><p>Em emergências perto de você e em doações com data marcada, para cirurgias, tratamentos ou para o estoque de um banco de sangue. Se preferir, receba só as emergências.</p></details>
          <details><summary>Meu pet ganha algo por doar?</summary><p>A doação é voluntária e não é paga. Alguns lugares oferecem cuidados ao doador, como exames ou banho. Isso varia: pergunte a quem chamou.</p></details>
          <details><summary>Preciso saber o tipo sanguíneo?</summary><p>Não. A clínica faz a tipagem e confere a compatibilidade com o paciente antes da coleta.</p></details>
          <details><summary>Tem algum custo?</summary><p>O Patas Doadoras não cobra nada do tutor.</p></details>
        </div>
      </section>

      <section className="chamada faixa" aria-labelledby="final">
        <div className="wrap">
          <h2 id="final">A próxima emergência pode ser perto de você</h2>
          <p>O cadastro é grátis e leva uns 3 minutos.</p>
          <Link className="btn claro g" to={destino}>Cadastrar meu pet</Link>
        </div>
      </section>

      <section className="wrap paraclinicas" aria-labelledby="clinicas">
        <div><h2 id="clinicas">É de uma clínica, hospital ou banco de sangue?</h2><p>Parceiros encontram doadores por perto, para emergências, cirurgias marcadas ou estoque, e chamam até cinco por vez. Conferimos CNPJ, registro no CRMV-RS e responsável técnico antes de liberar o acesso.</p></div>
        <Link className="btn" to="/entrar?novo=clinica">Quero ser parceira</Link>
      </section>

      <footer className="rodape">
        <div className="wrap">
          <p><b>Patas Doadoras</b> é um projeto acadêmico e não substitui a avaliação de um médico-veterinário, que sempre confirma se o pet pode doar.</p>
          <details>
            <summary>Referências</summary>
            <p>Os critérios de doação mudam um pouco de um lugar para outro. A clínica sempre dá a palavra final.</p>
            <div className="refs">{REFERENCIAS.map(([grupo, itens]) => (
              <div key={grupo}><h3>{grupo}</h3><ul>{itens.map(([nome, url, oque]) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{nome}</a>: {oque}</li>)}</ul></div>))}
            </div>
          </details>
        </div>
      </footer>
    </main>
  );
}
