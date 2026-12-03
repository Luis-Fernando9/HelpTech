import { useEffect, useState } from 'react';
import { api, tk, TIPOS } from './api.js';
import { Auth } from './Auth.jsx';
import { Dashboard, NovoChamado, Lista, Detalhe, Admin } from './pages.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [pronto, setPronto] = useState(false);
  const [tela, setTela] = useState({ n: 'inicio' });

  useEffect(() => {
    if (!tk.get()) { setPronto(true); return; }
    api('/auth/me').then(setUser).catch(() => tk.del()).finally(() => setPronto(true));
  }, []);

  if (!pronto) return null;
  if (!user) return <Auth onLogin={(d) => { tk.set(d.token); setUser(d.user); setTela({ n: 'inicio' }); }} />;

  const ir = (n, id) => setTela({ n, id });
  const itens = [['inicio', 'Início'], ['novo', 'Abrir chamado'], ['lista', user.tipo === 'solicitante' ? 'Meus chamados' : 'Chamados']];
  if (user.tipo === 'administrador') itens.push(['admin', 'Administração']);
  const ativo = tela.n === 'detalhe' ? 'lista' : tela.n;

  return (
    <div className="app">
      <header>
        <div className="logo"><span className="logo-ico">✔</span> Help<b>Tech</b></div>
        <div className="user">
          <span className="avatar">{user.nome[0].toUpperCase()}</span>
          <span>{user.nome} · {TIPOS[user.tipo]}</span>
          <button className="sair" onClick={() => { tk.del(); setUser(null); }}>Sair</button>
        </div>
      </header>
      <aside>
        {itens.map(([k, l]) => <button key={k} className={ativo === k ? 'on' : ''} onClick={() => ir(k)}>{l}</button>)}
      </aside>
      <main>
        {tela.n === 'inicio' && <Dashboard user={user} ir={ir} />}
        {tela.n === 'novo' && <NovoChamado user={user} ir={ir} />}
        {tela.n === 'lista' && <Lista ir={ir} />}
        {tela.n === 'detalhe' && <Detalhe id={tela.id} user={user} ir={ir} />}
        {tela.n === 'admin' && <Admin />}
      </main>
    </div>
  );
}
