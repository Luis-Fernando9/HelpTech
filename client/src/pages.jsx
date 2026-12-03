import { useEffect, useState } from 'react';
import { api, STATUS, TIPOS, fmt, num } from './api.js';

const EQUIP = ['Computador', 'Impressora', 'Internet / rede', 'Monitor', 'Teclado / mouse', 'Outro'];
const Badge = ({ s }) => <span className={'badge ' + s}>{STATUS[s]}</span>;
const Linha = ({ c, ir }) => (
  <div className="linha" onClick={() => ir('detalhe', c.id_chamado)}>
    <span className="n">{num(c.id_chamado)}</span>
    <span className="t">{c.titulo}<small>{c.instituicao}{c.setor ? ' — ' + c.setor : ''} · {fmt(c.data_abertura)}</small></span>
    <Badge s={c.status} />
  </div>
);
function useChamados() {
  const [l, setL] = useState(null);
  useEffect(() => { api('/chamados').then(setL).catch(() => setL([])); }, []);
  return l;
}

export function Dashboard({ user, ir }) {
  const l = useChamados();
  if (!l) return <p>Carregando…</p>;
  const n = (s) => l.filter((c) => c.status === s).length;
  return (<>
    <h1>Painel de chamados</h1><p className="sub">Visão inicial do sistema</p>
    <div className="kpis">
      <div className="kpi a"><small>Abertos</small><b>{n('aberto')}</b><small>aguardando atendimento</small></div>
      <div className="kpi e"><small>Em atendimento</small><b>{n('em_atendimento')}</b><small>em execução</small></div>
      <div className="kpi r"><small>Resolvidos</small><b>{n('resolvido')}</b><small>finalizados</small></div>
    </div>
    <h2>Chamados recentes</h2>
    {l.slice(0, 5).map((c) => <Linha key={c.id_chamado} c={c} ir={ir} />)}
    {!l.length && <p className="sub">Nenhum chamado ainda. Use “Abrir chamado” para registrar o primeiro.</p>}
  </>);
}

export function NovoChamado({ user, ir }) {
  const [insts, setInsts] = useState([]);
  const [f, setF] = useState({ id_instituicao: user.id_instituicao || '', id_setor: '', equipamento: EQUIP[0], prioridade: 'media', titulo: '', descricao: '' });
  const [erro, setErro] = useState('');
  useEffect(() => { api('/instituicoes').then(setInsts); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const lista = user.tipo === 'solicitante' ? insts.filter((i) => i.id_instituicao === user.id_instituicao) : insts;
  const setores = (insts.find((i) => i.id_instituicao == f.id_instituicao) || { setores: [] }).setores;

  async function enviar(e) {
    e.preventDefault(); setErro('');
    try { const c = await api('/chamados', { method: 'POST', body: f }); ir('detalhe', c.id_chamado); }
    catch (x) { setErro(x.message); }
  }
  return (<>
    <h1>Abrir novo chamado</h1><p className="sub">Registre o problema encontrado</p>
    <form className="card" onSubmit={enviar}>
      <label>Instituição</label>
      <select value={f.id_instituicao} onChange={(e) => setF({ ...f, id_instituicao: e.target.value, id_setor: '' })} required>
        <option value="">Selecione</option>
        {lista.map((i) => <option key={i.id_instituicao} value={i.id_instituicao}>{i.nome}</option>)}
      </select>
      <label>Setor</label>
      <select value={f.id_setor} onChange={set('id_setor')}>
        <option value="">Não informado</option>
        {setores.map((s) => <option key={s.id_setor} value={s.id_setor}>{s.nome}</option>)}
      </select>
      <label>Equipamento</label>
      <select value={f.equipamento} onChange={set('equipamento')}>{EQUIP.map((x) => <option key={x}>{x}</option>)}</select>
      <label>Prioridade</label>
      <select value={f.prioridade} onChange={set('prioridade')}><option value="baixa">Baixa</option><option value="media">Média</option><option value="alta">Alta</option></select>
      <label>Título do problema</label><input value={f.titulo} onChange={set('titulo')} placeholder="Ex.: Impressora não imprime" required />
      <label>Descrição</label><textarea value={f.descricao} onChange={set('descricao')} placeholder="Descreva o que está acontecendo" required />
      {erro && <p className="erro">{erro}</p>}
      <button className="btn">Enviar chamado</button>
    </form>
  </>);
}

export function Lista({ ir }) {
  const l = useChamados();
  const [s, setS] = useState(''); const [t, setT] = useState('');
  if (!l) return <p>Carregando…</p>;
  const r = l.filter((c) => (!s || c.status === s) && (!t || (c.titulo + c.descricao + c.instituicao).toLowerCase().includes(t.toLowerCase())));
  return (<>
    <h1>Chamados</h1>
    <div className="filtros">
      <input placeholder="Buscar por título, descrição ou instituição" value={t} onChange={(e) => setT(e.target.value)} />
      <select value={s} onChange={(e) => setS(e.target.value)}><option value="">Todos os status</option>
        {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
    </div>
    {r.map((c) => <Linha key={c.id_chamado} c={c} ir={ir} />)}
    {!r.length && <p className="sub">Nenhum chamado encontrado.</p>}
  </>);
}

export function Detalhe({ id, user, ir }) {
  const [d, setD] = useState(null); const [erro, setErro] = useState('');
  const [nota, setNota] = useState(''); const [f, setF] = useState({ diagnostico: '', solucao: '' });
  const carregar = () => api('/chamados/' + id).then(setD).catch((e) => setErro(e.message));
  useEffect(() => { carregar(); }, [id]);
  const agir = (p, body) => api(`/chamados/${id}/${p}`, { method: 'POST', body })
    .then(() => { setNota(''); setErro(''); carregar(); }).catch((e) => setErro(e.message));
  if (!d) return <p>{erro || 'Carregando…'}</p>;
  const c = d.chamado, equipe = user.tipo !== 'solicitante';
  const meu = user.tipo === 'administrador' || c.id_tecnico === user.id_usuario;
  return (<>
    <button className="link" onClick={() => ir('lista')}>← Voltar para a lista</button>
    <div className="cab"><div><h1>Chamado {num(c.id_chamado)}</h1><p className="sub">{c.titulo}</p></div><Badge s={c.status} /></div>
    <p className="meta"><b>Instituição:</b> {c.instituicao} · <b>Setor:</b> {c.setor || '—'} · <b>Equipamento:</b> {c.equipamento || '—'} · <b>Prioridade:</b> {c.prioridade}
      {c.tecnico && <> · <b>Técnico:</b> {c.tecnico}</>}</p>
    <div className="card"><h3>Descrição</h3><p>{c.descricao}</p></div>
    {c.status === 'resolvido' && <div className="card"><h3>Diagnóstico e solução</h3><p><b>Diagnóstico:</b> {c.diagnostico}</p><p><b>Solução:</b> {c.solucao}</p></div>}
    <div className="card"><h3>Histórico do atendimento</h3>
      <ul className="hist">
        <li><b>{fmt(c.data_abertura)}</b> Chamado registrado por {c.solicitante}</li>
        {d.atendimentos.map((a) => <li key={a.id_atendimento}><b>{fmt(a.data_atendimento)}</b> {a.acao_realizada}</li>)}
      </ul>
    </div>
    {erro && <p className="erro">{erro}</p>}
    {equipe && c.status === 'aberto' && <button className="btn" onClick={() => agir('assumir')}>Assumir chamado</button>}
    {equipe && c.status === 'em_atendimento' && meu && <div className="card">
      <h3>Registrar procedimento</h3>
      <textarea value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ex.: Reiniciei o roteador e testei a conexão" />
      <button className="btn sec" onClick={() => agir('atendimentos', { acao_realizada: nota })}>Registrar</button>
      <h3>Encerrar chamado</h3>
      <label>Diagnóstico</label><input value={f.diagnostico} onChange={(e) => setF({ ...f, diagnostico: e.target.value })} />
      <label>Solução aplicada</label><input value={f.solucao} onChange={(e) => setF({ ...f, solucao: e.target.value })} />
      <button className="btn ok" onClick={() => agir('resolver', f)}>Marcar como resolvido</button>
    </div>}
  </>);
}

export function Admin() {
  const [us, setUs] = useState([]); const [insts, setInsts] = useState([]); const [erro, setErro] = useState('');
  const [n, setN] = useState({ nome: '', tipo: '', setores: '' });
  const carregar = () => { api('/usuarios').then(setUs); api('/instituicoes').then(setInsts); };
  useEffect(carregar, []);
  const mudar = (id, tipo) => api(`/usuarios/${id}/tipo`, { method: 'PATCH', body: { tipo } }).then(() => { setErro(''); carregar(); }).catch((e) => setErro(e.message));
  const criar = (e) => { e.preventDefault(); api('/instituicoes', { method: 'POST', body: { ...n, setores: n.setores.split(',').map((s) => s.trim()).filter(Boolean) } })
    .then(() => { setN({ nome: '', tipo: '', setores: '' }); setErro(''); carregar(); }).catch((x) => setErro(x.message)); };
  return (<>
    <h1>Administração</h1><p className="sub">Defina quem é técnico ou administrador. Contas novas sempre começam como solicitante.</p>
    {erro && <p className="erro">{erro}</p>}
    <h2>Usuários</h2>
    <div className="card tab">
      {us.map((u) => <div className="ur" key={u.id_usuario}>
        <span className="t">{u.nome}<small>{u.email} · {u.instituicao || 'Sem instituição'}</small></span>
        <select value={u.tipo} onChange={(e) => mudar(u.id_usuario, e.target.value)}>
          {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </div>)}
    </div>
    <h2>Instituições</h2>
    {insts.map((i) => <div className="card" key={i.id_instituicao}><b>{i.nome}</b><p className="sub">Setores: {i.setores.map((s) => s.nome).join(', ')}</p></div>)}
    <form className="card" onSubmit={criar}><h3>Nova instituição</h3>
      <label>Nome</label><input value={n.nome} onChange={(e) => setN({ ...n, nome: e.target.value })} required />
      <label>Tipo (escola, hospital…)</label><input value={n.tipo} onChange={(e) => setN({ ...n, tipo: e.target.value })} />
      <label>Setores (separados por vírgula)</label><input value={n.setores} onChange={(e) => setN({ ...n, setores: e.target.value })} required />
      <button className="btn">Cadastrar instituição</button></form>
  </>);
}
