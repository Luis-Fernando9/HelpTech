export const tk = {
  get: () => localStorage.getItem('helptech_token'),
  set: (t) => localStorage.setItem('helptech_token', t),
  del: () => localStorage.removeItem('helptech_token')
};

export async function api(path, { method = 'GET', body } = {}) {
  const r = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(tk.get() ? { Authorization: 'Bearer ' + tk.get() } : {}) },
    body: body && JSON.stringify(body)
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || 'Não foi possível concluir a requisição.');
  return d;
}

export const STATUS = { aberto: 'Aberto', em_atendimento: 'Em atendimento', resolvido: 'Resolvido' };
export const TIPOS = { solicitante: 'Solicitante', tecnico: 'Técnico', administrador: 'Administrador' };
export const fmt = (d) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
export const num = (n) => '#' + String(n).padStart(5, '0');
