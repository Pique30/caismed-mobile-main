// "Back-end de demonstração": responde as mesmas rotas da API REST, guardando os dados no aparelho.
// Serve para o app funcionar e ser apresentado sem o back-end publicado.
// Para usar a API de verdade: USE_MOCK=false em src/config.js (ou EXPO_PUBLIC_USE_MOCK=false).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addDias, agoraMin, hojeISO, horasAte, parseISO, soDigitos } from '../utils';

const CHAVE = 'caismed_mock_db_v2';
export class ApiError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}
const pad = (n) => String(n).padStart(2, '0');
const hm = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const hmStr = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const agora = () => new Date().toISOString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const br = (iso) => iso.split('-').reverse().join('/');

const ESPECIALIDADES = [
  { id: 'clinico_geral', nome: 'Clínico Geral', descricao: 'Avaliação geral e porta de entrada para outras especialidades', valor: 180 },
  { id: 'pediatria', nome: 'Pediatria', descricao: 'Saúde de bebês, crianças e adolescentes', valor: 200 },
  { id: 'cardiologia', nome: 'Cardiologia', descricao: 'Coração, pressão arterial e circulação', valor: 260 },
  { id: 'dermatologia', nome: 'Dermatologia', descricao: 'Pele, cabelos e unhas', valor: 240 },
  { id: 'ortopedia', nome: 'Ortopedia', descricao: 'Ossos, articulações, coluna e músculos', valor: 250 },
  { id: 'ginecologia', nome: 'Ginecologia', descricao: 'Saúde da mulher e gestação', valor: 230 },
];
const CLINICAS = [
  { id: 'u1', nome: 'CaisMed Olinda', bairro: 'Casa Caiada', cidade: 'Olinda', endereco: 'Av. Presidente Kennedy, 1200', telefone: '(81) 3000-1001', horario: 'Seg a Sex, 7h às 19h. Sáb, 8h às 12h' },
  { id: 'u2', nome: 'CaisMed Recife', bairro: 'Boa Viagem', cidade: 'Recife', endereco: 'Av. Domingos Ferreira, 850', telefone: '(81) 3000-1002', horario: 'Seg a Sex, 7h às 20h. Sáb, 8h às 13h' },
  { id: 'u3', nome: 'CaisMed Paulista', bairro: 'Centro', cidade: 'Paulista', endereco: 'Av. Duque de Caxias, 430', telefone: '(81) 3000-1003', horario: 'Seg a Sex, 7h às 18h' },
];
const blk = (clinicaId, dias, inicio, fim, duracao = 30) => ({ clinicaId, dias, inicio, fim, duracao });
const ADMINS = [
  { id: 'adm-demo', nome: 'Administrador CaisMed', email: 'admin@caismed.com.br', senha: 'admin123' },
];

function semente() {
  return {
    admins: ADMINS,
    pacientes: [],
    profissionais: [],
    consultas: [],
    triagens: [],
    notificacoes: [],
    tickets: [],
    tokens: {},
  };
}
async function carregar() {
  const raw = await AsyncStorage.getItem(CHAVE);
  if (raw) { try { return JSON.parse(raw); } catch (e) { /* recria abaixo */ } }
  const db = semente(); await AsyncStorage.setItem(CHAVE, JSON.stringify(db)); return db;
}
const salvar = (db) => AsyncStorage.setItem(CHAVE, JSON.stringify(db));
export const resetarMock = () => AsyncStorage.removeItem(CHAVE);

// ---------- Regras de agenda ----------
function slotsDoDia(prof, db, data, clinicaId) {
  const dow = parseISO(data).getDay(), base = new Map();
  prof.disp.filter((b) => b.dias.includes(dow) && (!clinicaId || b.clinicaId === clinicaId)).forEach((b) => {
    for (let t = hm(b.inicio); t + b.duracao <= hm(b.fim); t += b.duracao) base.set(hmStr(t), b.clinicaId);
  });
  const ocupados = new Set(db.consultas.filter((c) => c.profissionalId === prof.id && c.data === data && c.status !== 'cancelada').map((c) => c.hora));
  const passado = data < hojeISO() ? 1e6 : data === hojeISO() ? agoraMin() : -1;
  return [...base.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([hora, cid]) => ({ hora, clinicaId: cid, disponivel: !ocupados.has(hora) && hm(hora) > passado }));
}
const comNomes = (db, c) => {
  const p = db.profissionais.find((x) => x.id === c.profissionalId), cl = CLINICAS.find((x) => x.id === c.clinicaId), pa = db.pacientes.find((x) => x.id === c.pacienteId);
  return { ...c, profissional: p && { id: p.id, nome: p.nome, crm: p.crm }, clinica: cl, paciente: pa && { id: pa.id, nome: pa.nome }, especialidadeNome: ESPECIALIDADES.find((e) => e.id === c.especialidade)?.nome };
};
const notificar = (db, para, titulo, texto) => db.notificacoes.push({ id: uid(), para, titulo, texto, quando: agora(), lida: false });
const semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// ---------- "IA" de pré-triagem (simulada) ----------
// Em produção, a rota POST /triagens da API chama o serviço de IA (Google Gemini + fallback contextual).
const REGRAS = [
  { esp: 'cardiologia', palavras: ['peito', 'coracao', 'palpita', 'pressao', 'taquicardia', 'falta de ar', 'inchaco nas pernas'], motivo: 'Avalia sintomas ligados ao coração, pressão arterial e circulação.', resposta: 'Alterações ligadas ao coração, palpitações ou pressão arterial merecem avaliação focada com um cardiologista. Veja o atendimento disponível abaixo.' },
  { esp: 'dermatologia', palavras: ['pele', 'mancha', 'coceira', 'alergia', 'espinha', 'acne', 'ferida', 'vermelhidao', 'cabelo', 'unha', 'caroco'], motivo: 'Especialidade dedicada a manchas, coceiras, alergias na pele, cabelos e unhas.', resposta: 'Alterações na pele, coceiras ou sinais em cabelos e unhas são melhor avaliados por um dermatologista.' },
  { esp: 'ortopedia', palavras: ['joelho', 'coluna', 'costas', 'osso', 'fratura', 'ombro', 'tornozelo', 'muscul', 'articula', 'perna', 'braco', 'quadril', 'lombar', 'torci'], motivo: 'Indicada para dores ou lesões em ossos, coluna, articulações e músculos.', resposta: 'Dores musculares, articulares ou na coluna costumam ser investigadas pelo ortopedista.' },
  { esp: 'pediatria', palavras: ['crianca', 'filho', 'filha', 'bebe', 'neto', 'neta', 'recem', 'infantil'], motivo: 'Acompanha bebês, crianças e adolescentes com avaliação adequada à idade.', resposta: 'Quando os sintomas envolvem crianças ou bebês, o mais indicado é passar por um pediatra.' },
  { esp: 'ginecologia', palavras: ['gravidez', 'gestante', 'gravida', 'menstrua', 'colica', 'utero', 'corrimento', 'mama', 'preventivo'], motivo: 'Cuida da saúde da mulher, ciclo menstrual, exames preventivos e gestação.', resposta: 'Para questões ligadas ao ciclo menstrual, saúde íntima, preventivos ou gestação, a ginecologia é a especialidade indicada.' },
];
const CENARIOS = [
  { nome: 'odontologia', foco: 'agudo', palavras: ['dente', 'dentes', 'gengiva', 'siso', 'carie', 'odont', 'molar'], resposta: 'Para dor de dente ou gengiva, o ideal é procurar um dentista. Como a CaisMed ainda não tem odontologia na rede, se houver dor forte, inchaço ou febre, um Clínico Geral pode fazer uma avaliação inicial até o atendimento odontológico.', motivo: 'Avalia sinais de inflamação, inchaço ou febre e orienta cuidados iniciais até o dentista.', orientacao: 'Procure um dentista assim que possível; se houver dor forte, inchaço ou febre, agende uma avaliação inicial abaixo.' },
  { nome: 'gripe', foco: 'agudo', palavras: ['gripe', 'gripad', 'resfriado', 'tosse', 'garganta', 'febre', 'coriza', 'sinusite'], resposta: 'Esses sinais são comuns em quadros virais como gripe ou resfriado, mas também podem ter outras causas. Vale passar por um Clínico Geral para avaliar seu quadro e orientar o tratamento seguro.', motivo: 'Avalia sintomas gripais, febre e mal-estar para orientar o cuidado ideal.', orientacao: 'Mantenha hidratação e repouso; se os sintomas persistirem ou piorarem, agende abaixo.' },
  { nome: 'cefaleia', foco: 'agudo', palavras: ['dor de cabeca', 'cabeca', 'enxaqueca', 'tontura'], resposta: 'Dor de cabeça pode vir de tensão, sinusite, desidratação ou até de um início de gripe. Um Clínico Geral pode avaliar a causa e orientar o tratamento adequado.', motivo: 'Investiga a origem da dor de cabeça ou tontura e define a conduta segura.', orientacao: 'Observe se há febre ou piora progressiva e agende uma avaliação com o Clínico Geral abaixo.' },
  { nome: 'gastro', foco: 'agudo', palavras: ['estomago', 'azia', 'gastrite', 'barriga', 'diarreia', 'enjoo', 'nausea', 'vomito'], resposta: 'Desconfortos no estômago, enjoo ou diarreia podem estar ligados a alimentação, virose ou gastrite. Um Clínico Geral pode avaliar e orientar o cuidado ideal.', motivo: 'Avalia sintomas digestivos e orienta hidratação ou exames se necessário.', orientacao: 'Priorize hidratação e alimentação leve, e agende com o Clínico Geral abaixo se continuar.' },
  { nome: 'checkup', foco: 'prevencao', palavras: ['check-up', 'checkup', 'exame', 'exames', 'rotina', 'qual medico'], resposta: 'Para check-up, exames de rotina ou avaliação geral da saúde, o Clínico Geral é o melhor ponto de partida.', motivo: 'Conduz check-ups completos, saúde preventiva e exames de rotina.', orientacao: 'Escolha abaixo um horário para o seu acompanhamento preventivo.' },
];
const SINAIS_ALERTA = ['falta de ar', 'dor no peito', 'aperto no peito', 'desmaio', 'desmaiei', 'sangramento', 'convulsao', 'nao consigo respirar', 'dor forte no peito', 'perda de forca', 'fala enrolada'];
function medicosDaEspecialidade(db, espId, foco = 'especialidade') {
  const lista = db.profissionais
    .filter((p) => p.especialidades.includes(espId))
    .map(({ senha, matricula, disp, ...p }) => ({
      ...p,
      clinicas: [...new Set(disp.map((b) => b.clinicaId))],
      proximo: (() => {
        for (let i = 0; i < 30; i++) {
          const d = addDias(hojeISO(), i);
          const s = slotsDoDia({ ...p, disp }, db, d).find((z) => z.disponivel);
          if (s) return { data: d, hora: s.hora, clinicaId: s.clinicaId };
        }
        return null;
      })(),
    }));
  if (espId === 'clinico_geral' && foco === 'agudo') {
    lista.sort((a, b) => (semAcento(b.bio).includes('urgencia') ? 1 : 0) - (semAcento(a.bio).includes('urgencia') ? 1 : 0));
  }
  return lista;
}
function analisarTriagem({ descricao, duracao, intensidade, detalhes, historico = [] }, db) {
  const txtAtual = semAcento(`${descricao} ${detalhes || ''}`);
  const ctxAnterior = semAcento((historico || []).filter((m) => m.de === 'eu').slice(-2).map((m) => m.texto).join(' '));
  const ehPergunta = String(descricao || '').includes('?') || ['pode ser', 'sera que', 'e so ', 'e somente'].some((g) => txtAtual.includes(g));
  const pontos = REGRAS.map((r) => ({ ...r, score: r.palavras.filter((p) => txtAtual.includes(p)).length * 2 + (ehPergunta ? r.palavras.filter((p) => ctxAnterior.includes(p)).length : 0) })).filter((x) => x.score > 0);
  pontos.sort((a, b) => b.score - a.score);
  const cenario = CENARIOS.map((c) => ({ ...c, score: c.palavras.filter((p) => txtAtual.includes(p)).length * 2 + (ehPergunta ? c.palavras.filter((p) => ctxAnterior.includes(p)).length : 0) })).filter((c) => c.score > 0).sort((a, b) => b.score - a.score)[0];

  const alerta = SINAIS_ALERTA.some((s) => txtAtual.includes(s));
  const inten = Number(intensidade) || 0;
  const nivel = alerta || inten >= 9 ? 'urgente' : inten >= 6 || duracao === 'mais_semana' ? 'breve' : 'rotina';

  let recs = [];
  let foco = 'especialidade';
  let resposta = '';
  let orientacao = nivel === 'urgente' ? 'Os sinais descritos exigem atenção imediata. Procure um pronto-socorro agora ou ligue 192 (SAMU).' : nivel === 'breve' ? 'Recomendo agendar uma consulta nos próximos dias. Se piorar, procure atendimento antes.' : 'Escolha abaixo um médico disponível para agendar sua consulta.';

  if (pontos.length && (!cenario || pontos[0].score >= cenario.score)) {
    recs = pontos.slice(0, 2).filter((p, i) => i === 0 || p.score >= 2);
    const principalNome = ESPECIALIDADES.find((e) => e.id === recs[0].esp).nome;
    resposta = nivel === 'urgente'
      ? `Atenção: há sinais que merecem avaliação imediata em pronto-socorro (ou SAMU 192). Para acompanhamento ambulatorial depois, a especialidade indicada é ${principalNome}.`
      : recs[0].resposta;
  } else if (cenario) {
    foco = cenario.foco;
    recs = [{ esp: 'clinico_geral', motivo: cenario.motivo }];
    if (ehPergunta && ['gripe', 'resfriado', 'virose'].some((w) => txtAtual.includes(w))) {
      resposta = 'Pode sim ser somente uma gripe ou um quadro viral leve, mas como sintomas parecidos também podem ter outras causas, vale consultar um Clínico Geral para avaliar com segurança.';
    } else {
      resposta = cenario.resposta;
    }
    if (nivel !== 'urgente') orientacao = cenario.orientacao;
  } else {
    foco = 'prevencao';
    recs = [{ esp: 'clinico_geral', motivo: 'Avalia o seu relato de forma ampla e encaminha para outro especialista se precisar.' }];
    resposta = ehPergunta
      ? 'Pode ter relação com causas comuns e leves, mas sem examinar não dá para ter certeza. O mais seguro é agendar com um Clínico Geral para avaliar direitinho.'
      : 'Para avaliar melhor o que você descreveu sem arriscar um palpite impreciso, o melhor caminho é começar com um Clínico Geral.';
  }

  const recomendacoes = recs.map((r, i) => ({
    especialidade: r.esp,
    nome: ESPECIALIDADES.find((e) => e.id === r.esp).nome,
    prioridade: i + 1,
    motivo: r.motivo,
    medicos: db ? medicosDaEspecialidade(db, r.esp, foco) : [],
  }));
  const semRede = !db || !db.profissionais.length;
  const semEsp = !recomendacoes.some((r) => r.medicos.length > 0);
  const avisoProfissionais = semRede
    ? 'Ainda não há profissionais cadastrados no sistema. Assim que o administrador cadastrar médicos, eles aparecerão aqui para agendamento.'
    : semEsp
      ? 'Ainda não há profissionais cadastrados para esta especialidade no momento.'
      : null;

  return {
    resposta,
    recomendacoes,
    nivelAtencao: nivel,
    orientacao: avisoProfissionais && nivel !== 'urgente' ? avisoProfissionais : orientacao,
    aviso: 'Esta é uma orientação inicial gerada por inteligência artificial. Ela não substitui a avaliação de um médico.',
    avisoProfissionais,
  };
}

// ---------- Roteador ----------
export async function mockRequest(method, path, body, token) {
  await sleep(200 + Math.random() * 200); // simula a rede, para as telas mostrarem o carregando
  const db = await carregar();
  const [rota, qs = ''] = path.split('?');
  const q = Object.fromEntries(new URLSearchParams(qs));
  const R = (m, re) => (method !== m ? null : rota.match(new RegExp(`^${re}$`)));
  let x;

  // públicas
  if (R('POST', '/auth/register')) {
    const { nome, cpf, nascimento, telefone, email, senha } = body || {};
    if (!nome || !cpf || !senha) throw new ApiError(422, 'Preencha nome, CPF e senha.');
    if (db.pacientes.some((p) => p.cpf === soDigitos(cpf))) throw new ApiError(409, 'Já existe uma conta com este CPF. Entre com a sua senha.');
    const p = { id: uid(), nome, cpf: soDigitos(cpf), nascimento, telefone, email, senha, criadoEm: agora() };
    db.pacientes.push(p); const t = uid(); db.tokens[t] = { perfil: 'paciente', id: p.id };
    notificar(db, `paciente:${p.id}`, 'Bem-vindo à CaisMed', 'Conta criada. Já pode agendar consultas e fazer a pré-triagem.');
    await salvar(db); return { token: t, usuario: { id: p.id, nome: p.nome, perfil: 'paciente' } };
  }
  if (R('POST', '/auth/login')) {
    const { perfil = 'paciente', login, senha } = body || {};
    const u =
      perfil === 'paciente'
        ? db.pacientes.find((p) => p.cpf === soDigitos(login))
        : perfil === 'admin'
          ? (db.admins || ADMINS).find((a) => a.email === String(login || '').trim().toLowerCase())
          : db.profissionais.find((p) => p.matricula === String(login).trim());
    if (!u || u.senha !== senha) {
      throw new ApiError(401, perfil === 'paciente' ? 'CPF ou senha incorretos.' : perfil === 'admin' ? 'E-mail ou senha de administrador incorretos.' : 'Matrícula ou senha incorretas.');
    }
    const t = uid(); db.tokens[t] = { perfil, id: u.id }; await salvar(db);
    return { token: t, usuario: { id: u.id, nome: u.nome, perfil } };
  }
  if (R('POST', '/auth/esqueci-senha')) {
    const { perfil = 'paciente', identificador = '', observacao = '' } = body || {};
    const ident = String(identificador).trim();
    if (ident.length < 2) throw new ApiError(422, 'Informe seu CPF ou matrícula.');
    const u = perfil === 'paciente'
      ? db.pacientes.find((p) => p.cpf === soDigitos(ident))
      : db.profissionais.find((p) => p.matricula === ident);
    db.tickets = db.tickets || [];
    db.tickets.unshift({
      id: uid(),
      usuarioId: u ? u.id : null,
      usuarioNome: u ? u.nome : null,
      perfil,
      identificadorInformado: ident,
      emailDestino: u ? u.email : null,
      observacao: String(observacao || '').trim(),
      status: 'pendente',
      novaSenhaTemporaria: null,
      emailStatus: null,
      criadoEm: agora(),
      resolvidoEm: null,
    });
    await salvar(db);
    return { ok: true, message: 'Se os dados informados estiverem corretos, sua solicitação foi encaminhada ao administrador.' };
  }
  if (R('GET', '/especialidades')) return ESPECIALIDADES;
  if (R('GET', '/clinicas')) { const t = semAcento(q.q); return CLINICAS.filter((c) => !t || semAcento(`${c.nome} ${c.bairro} ${c.cidade}`).includes(t)); }

  // protegidas (precisam de token)
  const sessao = token && db.tokens[token];
  if (!sessao) throw new ApiError(401, 'Sua sessão expirou. Entre de novo.', 'SESSAO');
  const eh = (perfil) => { if (sessao.perfil !== perfil) throw new ApiError(403, 'Você não tem permissão para esta ação.'); };
  const chave = `${sessao.perfil}:${sessao.id}`;

  if (R('GET', '/auth/me')) {
    const u =
      sessao.perfil === 'paciente'
        ? db.pacientes.find((p) => p.id === sessao.id)
        : sessao.perfil === 'admin'
          ? (db.admins || ADMINS).find((a) => a.id === sessao.id)
          : db.profissionais.find((p) => p.id === sessao.id);
    if (!u) throw new ApiError(401, 'Sessão inválida.', 'SESSAO');
    const { senha, ...resto } = u;
    return { ...resto, perfil: sessao.perfil };
  }
  if (R('GET', '/admin/profissionais')) {
    eh('admin');
    return db.profissionais.map(({ senha, disp, ...p }) => ({
      ...p,
      ativo: true,
      clinicas: [...new Set((disp || []).map((b) => b.clinicaId))],
      proximo: (() => {
        for (let i = 0; i < 30; i++) {
          const d = addDias(hojeISO(), i);
          const s = slotsDoDia({ ...p, disp: disp || [] }, db, d).find((z) => z.disponivel);
          if (s) return { data: d, hora: s.hora, clinicaId: s.clinicaId };
        }
        return null;
      })(),
    }));
  }
  if (R('POST', '/admin/profissionais')) {
    eh('admin');
    const { nome, email, senha, matricula, crm, especialidade, especialidades, clinicaId, bio = '' } = body || {};
    const esps = especialidades?.length ? especialidades : especialidade ? [especialidade] : [];
    if (!nome || !senha || !matricula || !crm || !esps.length) throw new ApiError(422, 'Preencha os dados obrigatórios do profissional.');
    if (db.profissionais.some((p) => p.matricula === String(matricula).trim())) throw new ApiError(409, 'Já existe um profissional com esta matrícula.');
    const disp = clinicaId ? [blk(clinicaId, [1, 2, 3, 4, 5], '08:00', '12:00'), blk(clinicaId, [1, 2, 3, 4, 5], '13:00', '17:00')] : [];
    const novo = { id: `m-${uid()}`, nome: nome.trim(), email: (email || '').trim().toLowerCase(), senha, matricula: String(matricula).trim(), crm: crm.trim(), especialidades: esps, nota: 5.0, bio, disp };
    db.profissionais.push(novo);
    await salvar(db);
    const { senha: _s, disp: _d, ...out } = novo;
    return { ...out, ativo: true, clinicas: clinicaId ? [clinicaId] : [], proximo: null };
  }
  if (R('GET', '/admin/tickets')) {
    eh('admin');
    const lista = db.tickets || [];
    return q.status ? lista.filter((t) => t.status === q.status) : lista;
  }
  if ((x = R('POST', '/admin/tickets/([^/]+)/resolver'))) {
    eh('admin');
    const t = (db.tickets || []).find((item) => item.id === x[1]);
    if (!t) throw new ApiError(404, 'Ticket não encontrado.');
    if (t.status !== 'pendente') throw new ApiError(400, 'Este ticket já foi processado.');
    const { acao, senhaTemporaria } = body || {};
    if (acao === 'rejeitar') {
      t.status = 'rejeitado'; t.resolvidoEm = agora(); t.emailStatus = 'nao_aplicavel';
      await salvar(db);
      return { ticket: t, email: { enviado: false, modo: 'nao_aplicavel', detalhe: 'Ticket rejeitado.' }, message: 'Ticket rejeitado com sucesso.' };
    }
    const lista = t.perfil === 'paciente' ? db.pacientes : db.profissionais;
    const u = lista.find((item) => item.id === t.usuarioId);
    if (!u) throw new ApiError(400, 'Não há usuário vinculado a este identificador.');
    const novaSenha = (senhaTemporaria || '').trim() || `Cais@${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    u.senha = novaSenha;
    t.status = 'resolvido'; t.novaSenhaTemporaria = novaSenha; t.emailStatus = 'fallback'; t.resolvidoEm = agora();
    await salvar(db);
    return { ticket: t, email: { enviado: false, modo: 'fallback', detalhe: 'Modo demonstração (fallback).' }, message: 'Ticket aprovado! Senha atualizada (modo fallback).' };
  }
  if (R('PUT', '/pacientes/me')) { eh('paciente'); const p = db.pacientes.find((y) => y.id === sessao.id); ['nome', 'telefone', 'email', 'nascimento'].forEach((k) => body[k] !== undefined && (p[k] = body[k])); if (body.senha) p.senha = body.senha; await salvar(db); const { senha, ...r } = p; return { ...r, perfil: 'paciente' }; }
  if (R('GET', '/profissionais')) {
    const t = semAcento(q.q);
    return db.profissionais.filter((p) => (!q.especialidade || p.especialidades.includes(q.especialidade)) && (!q.clinica || p.disp.some((b) => b.clinicaId === q.clinica)) && (!t || semAcento(`${p.nome} ${p.especialidades.map((e) => ESPECIALIDADES.find((s) => s.id === e)?.nome).join(' ')}`).includes(t)))
      .map(({ senha, matricula, ...p }) => ({ ...p, clinicas: [...new Set(p.disp.map((b) => b.clinicaId))], proximo: (() => { for (let i = 0; i < 30; i++) { const d = addDias(hojeISO(), i); const s = slotsDoDia(p, db, d, q.clinica).find((z) => z.disponivel); if (s) return { data: d, hora: s.hora, clinicaId: s.clinicaId }; } return null; })() }));
  }
  if ((x = R('GET', '/profissionais/([^/]+)/horarios'))) {
    const p = db.profissionais.find((y) => y.id === x[1]); if (!p) throw new ApiError(404, 'Profissional não encontrado.');
    return slotsDoDia(p, db, q.data || hojeISO(), q.clinica);
  }
  if (R('GET', '/consultas')) {
    const l = db.consultas.filter((c) => (sessao.perfil === 'paciente' ? c.pacienteId === sessao.id : c.profissionalId === sessao.id));
    return l.sort((a, b) => `${a.data}${a.hora}`.localeCompare(`${b.data}${b.hora}`)).map((c) => comNomes(db, c));
  }
  if (R('POST', '/consultas')) {
    eh('paciente'); const { profissionalId, clinicaId, data, hora, triagemId } = body || {};
    const p = db.profissionais.find((y) => y.id === profissionalId);
    if (!p || !data || !hora) throw new ApiError(422, 'Escolha o profissional, o dia e o horário.');
    const s = slotsDoDia(p, db, data, clinicaId).find((z) => z.hora === hora);
    if (!s || !s.disponivel) throw new ApiError(409, 'Esse horário não está mais disponível. Escolha outro.', 'HORARIO');
    const esp = ESPECIALIDADES.find((e) => e.id === p.especialidades[0]);
    const c = { id: uid(), pacienteId: sessao.id, profissionalId, clinicaId: s.clinicaId, especialidade: esp.id, data, hora, status: 'agendada', valor: esp.valor, triagemId: triagemId || null, criadoEm: agora() };
    db.consultas.push(c);
    if (triagemId) { const t = db.triagens.find((y) => y.id === triagemId); if (t) t.consultaId = c.id; }
    notificar(db, chave, 'Consulta agendada', `${esp.nome} com ${p.nome} em ${br(data)} às ${hora}.`);
    notificar(db, `profissional:${p.id}`, 'Novo paciente na agenda', `${db.pacientes.find((y) => y.id === sessao.id).nome}, ${br(data)} às ${hora}.`);
    await salvar(db); return comNomes(db, c);
  }
  if ((x = R('PATCH', '/consultas/([^/]+)/cancelar'))) {
    const c = db.consultas.find((y) => y.id === x[1]); if (!c) throw new ApiError(404, 'Consulta não encontrada.');
    if (sessao.perfil === 'paciente' && c.pacienteId !== sessao.id) throw new ApiError(403, 'Esta consulta não é sua.');
    if (c.status !== 'agendada') throw new ApiError(400, 'Só dá para cancelar consultas agendadas.');
    if (sessao.perfil === 'paciente' && horasAte(c.data, c.hora) < 24) throw new ApiError(400, 'O cancelamento pelo app só é possível com 24 horas de antecedência. Ligue para a clínica.');
    c.status = 'cancelada'; c.motivo = body?.motivo || ''; c.canceladaEm = agora();
    notificar(db, `paciente:${c.pacienteId}`, 'Consulta cancelada', `A consulta de ${br(c.data)} às ${c.hora} foi cancelada.`);
    await salvar(db); return comNomes(db, c);
  }
  if ((x = R('PATCH', '/consultas/([^/]+)/reagendar'))) {
    eh('paciente'); const c = db.consultas.find((y) => y.id === x[1] && y.pacienteId === sessao.id); if (!c) throw new ApiError(404, 'Consulta não encontrada.');
    if (c.status !== 'agendada') throw new ApiError(400, 'Só dá para reagendar consultas agendadas.');
    if (horasAte(c.data, c.hora) < 24) throw new ApiError(400, 'O reagendamento pelo app só é possível com 24 horas de antecedência. Ligue para a clínica.');
    const p = db.profissionais.find((y) => y.id === c.profissionalId);
    const s = slotsDoDia(p, db, body.data, body.clinicaId || c.clinicaId).find((z) => z.hora === body.hora);
    if (!s || !s.disponivel) throw new ApiError(409, 'Esse horário não está mais disponível. Escolha outro.', 'HORARIO');
    Object.assign(c, { data: body.data, hora: body.hora, clinicaId: s.clinicaId });
    notificar(db, chave, 'Consulta reagendada', `Nova data: ${br(c.data)} às ${c.hora}.`);
    await salvar(db); return comNomes(db, c);
  }
  if ((x = R('PATCH', '/consultas/([^/]+)/status'))) {
    eh('profissional'); const c = db.consultas.find((y) => y.id === x[1] && y.profissionalId === sessao.id); if (!c) throw new ApiError(404, 'Consulta não encontrada.');
    if (!['concluida', 'faltou', 'agendada'].includes(body.status)) throw new ApiError(422, 'Status inválido.');
    c.status = body.status; await salvar(db); return comNomes(db, c);
  }
  if (R('POST', '/triagens')) {
    eh('paciente');
    if (!body?.descricao || String(body.descricao).trim().length < 3) throw new ApiError(422, 'Descreva o que você está sentindo.');
    const resultado = analisarTriagem(body, db);
    const t = { id: uid(), pacienteId: sessao.id, ...body, resultado, consultaId: null, criadoEm: agora() };
    db.triagens.push(t); notificar(db, chave, 'Pré-triagem concluída', `Especialidade sugerida: ${resultado.recomendacoes[0].nome}.`);
    await salvar(db); return t;
  }
  if (R('GET', '/triagens')) { eh('paciente'); return db.triagens.filter((t) => t.pacienteId === sessao.id).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)); }
  if (R('GET', '/notificacoes')) return db.notificacoes.filter((n) => n.para === chave).sort((a, b) => b.quando.localeCompare(a.quando));
  if (R('PATCH', '/notificacoes/ler-todas')) { db.notificacoes.filter((n) => n.para === chave).forEach((n) => (n.lida = true)); await salvar(db); return { ok: true }; }
  throw new ApiError(404, 'Rota não encontrada.');
}
