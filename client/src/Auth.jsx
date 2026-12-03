import { useEffect, useState } from 'react';
import { api } from './api.js';

export function Auth({ onLogin }) {
  const [novo, setNovo] = useState(false);
  const [f, setF] = useState({ nome: '', email: '', senha: '', id_instituicao: '' });
  const [insts, setInsts] = useState([]);
  const [erro, setErro] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => { api('/instituicoes').then(setInsts).catch(() => {}); }, []);

  async function enviar(e) {
    e.preventDefault(); setErro('');
    try {
      onLogin(await api(novo ? '/auth/register' : '/auth/login', { method: 'POST', body: f }));
    } catch (x) { setErro(x.message); }
  }

  return (
    <div className="auth">
      <form className="card" onSubmit={enviar}>
        <div className="logo big"><span className="logo-ico">✔</span> Help<b>Tech</b></div>
        <p className="sub">{novo ? 'Crie sua conta para abrir chamados de suporte.' : 'Entre para acompanhar seus chamados.'}</p>
        {novo && <><label>Nome</label><input value={f.nome} onChange={set('nome')} required /></>}
        <label>E-mail</label><input type="email" value={f.email} onChange={set('email')} required />
        <label>Senha</label><input type="password" value={f.senha} onChange={set('senha')} required minLength={6} />
        {novo && <>
          <label>Instituição</label>
          <select value={f.id_instituicao} onChange={set('id_instituicao')} required>
            <option value="">Selecione</option>
            {insts.map((i) => <option key={i.id_instituicao} value={i.id_instituicao}>{i.nome}</option>)}
          </select>
        </>}
        {erro && <p className="erro">{erro}</p>}
        <button className="btn">{novo ? 'Criar conta' : 'Entrar'}</button>
        <button type="button" className="link" onClick={() => { setNovo(!novo); setErro(''); }}>
          {novo ? 'Já tenho conta' : 'Criar uma conta'}
        </button>
      </form>
    </div>
  );
}
