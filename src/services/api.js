// Cliente da API REST. Todas as telas falam com o back-end só por aqui.
// Erros são sempre ApiError com uma mensagem pronta para mostrar ao usuário.
import { API_TIMEOUT_MS, API_URL, USE_MOCK } from '../config';
import { ApiError, mockRequest } from './mock';

let token = null;
let aoSessaoExpirar = null;
export const setToken = (t) => { token = t; };
export const getToken = () => token;
export const onSessaoExpirada = (fn) => { aoSessaoExpirar = fn; };

const mensagemPadrao = (s) => ({ 400: 'Confira os dados e tente de novo.', 401: 'Sua sessão expirou. Entre de novo.', 403: 'Você não tem permissão para esta ação.', 404: 'Não encontramos o que você procurou.', 409: 'Esse horário não está mais disponível.', 422: 'Há dados inválidos. Confira e tente de novo.' }[s] || 'O servidor não conseguiu responder. Tente mais tarde.');

async function request(method, path, body) {
  try {
    if (USE_MOCK) return await mockRequest(method, path, body, token);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), API_TIMEOUT_MS);
    let res;
    try {
      res = await fetch(`${API_URL}${path}`, { method, headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: ctrl.signal });
    } catch (e) {
      throw new ApiError(0, e?.name === 'AbortError' ? 'O servidor demorou para responder. Tente de novo.' : 'Sem conexão. Confira a internet e tente de novo.', 'REDE');
    } finally { clearTimeout(timer); }
    const texto = await res.text();
    let dados = null;
    try { dados = texto ? JSON.parse(texto) : null; } catch (e) { dados = null; }
    if (!res.ok) throw new ApiError(res.status, dados?.message || dados?.erro || mensagemPadrao(res.status), res.status === 401 ? 'SESSAO' : res.status === 409 ? 'HORARIO' : undefined);
    return dados;
  } catch (e) {
    const erro = e instanceof ApiError ? e : new ApiError(0, 'Algo deu errado. Tente de novo.');
    if (erro.code === 'SESSAO' && token && aoSessaoExpirar) aoSessaoExpirar();
    throw erro;
  }
}

// ---- Rotas (contrato com o back-end, ver README) ----
export const api = {
  registrar: (d) => request('POST', '/auth/register', d),
  login: (d) => request('POST', '/auth/login', d),
  esqueciSenha: (d) => request('POST', '/auth/esqueci-senha', d),
  eu: () => request('GET', '/auth/me'),
  atualizarPerfil: (d) => request('PUT', '/pacientes/me', d),
  especialidades: () => request('GET', '/especialidades'),
  clinicas: (q = '') => request('GET', `/clinicas?q=${encodeURIComponent(q)}`),
  profissionais: (f = {}) => request('GET', `/profissionais?${new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString()}`),
  horarios: (id, data, clinica) => request('GET', `/profissionais/${id}/horarios?data=${data}${clinica ? `&clinica=${clinica}` : ''}`),
  consultas: () => request('GET', '/consultas'),
  agendar: (d) => request('POST', '/consultas', d),
  cancelar: (id, motivo) => request('PATCH', `/consultas/${id}/cancelar`, { motivo }),
  reagendar: (id, d) => request('PATCH', `/consultas/${id}/reagendar`, d),
  mudarStatus: (id, status) => request('PATCH', `/consultas/${id}/status`, { status }),
  triar: (d) => request('POST', '/triagens', d),
  triagens: () => request('GET', '/triagens'),
  notificacoes: () => request('GET', '/notificacoes'),
  lerNotificacoes: () => request('PATCH', '/notificacoes/ler-todas'),
  adminProfissionais: () => request('GET', '/admin/profissionais'),
  criarProfissional: (d) => request('POST', '/admin/profissionais', d),
  adminTickets: (status = '') => request('GET', `/admin/tickets${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  resolverTicket: (id, d) => request('POST', `/admin/tickets/${id}/resolver`, d),
};
export { ApiError };
