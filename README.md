# CaisMed Mobile — Saúde na Palma da Mão

Aplicativo mobile em **React Native + Expo** (Projeto Integrador, Parte 2). Cobre cadastro, login, busca de clínicas e profissionais, agendamento, reagendamento e cancelamento, notificações, e a **pré-triagem com chatbot e IA** ligada ao agendamento.

Perfis: **Paciente** e **Profissional** (cada um só vê as telas dele).

## Como rodar

```bash
npm install
npx expo start          # abra no Expo Go (celular) ou no emulador; "w" abre no navegador
```

Por padrão o app roda em **modo de demonstração** (`USE_MOCK = true`): os dados ficam no aparelho e a "IA" é uma regra simples. Assim dá para apresentar sem o back-end.

Contas de demonstração:

| Perfil | Login | Senha |
|---|---|---|
| Paciente | CPF 390.533.447-05 | 123456 |
| Profissional | matrícula 2001 (até 2007) | caismed123 |

Também dá para criar um paciente novo em **Criar conta**.

## Ligar na API de verdade

1. Copie `.env.example` para `.env` e preencha `EXPO_PUBLIC_API_URL` com a API publicada.
2. Deixe `EXPO_PUBLIC_USE_MOCK=false`. (Ou edite `src/config.js`.)
3. Reinicie com `npx expo start -c`.

Todas as chamadas passam por `src/services/api.js`. Erros viram mensagens prontas (sem conexão, sessão expirada, horário indisponível, dados inválidos).

### Contrato da API (o que o app espera)

Autenticação: `Authorization: Bearer <token>`. Erros: JSON `{ "message": "texto para o usuário" }` com o código HTTP certo (400, 401, 403, 404, 409, 422).

| Método e rota | Corpo | Resposta |
|---|---|---|
| `POST /auth/register` | `{ nome, cpf, nascimento (AAAA-MM-DD), telefone, email, senha, aceiteLGPD }` | `{ token, usuario: { id, nome, perfil } }` |
| `POST /auth/login` | `{ perfil: "paciente"｜"profissional", login (CPF ou matrícula), senha }` | `{ token, usuario }` |
| `GET /auth/me` | | dados do usuário logado + `perfil` |
| `PUT /pacientes/me` | `{ nome, telefone, email, nascimento, senha? }` | usuário atualizado |
| `GET /especialidades` | | `[{ id, nome, descricao, valor }]` |
| `GET /clinicas?q=` | | `[{ id, nome, bairro, cidade, endereco, telefone, horario }]` |
| `GET /profissionais?especialidade=&clinica=&q=` | | `[{ id, nome, crm, especialidades[], nota, clinicas[], proximo: { data, hora, clinicaId } }]` |
| `GET /profissionais/:id/horarios?data=AAAA-MM-DD&clinica=` | | `[{ hora: "09:00", clinicaId, disponivel }]` |
| `GET /consultas` | | `[{ id, data, hora, status, valor, triagemId, especialidade, especialidadeNome, profissional: { id, nome, crm }, clinica: {...}, paciente: { id, nome } }]` (do paciente ou do profissional logado) |
| `POST /consultas` | `{ profissionalId, clinicaId, data, hora, triagemId? }` | consulta criada. **409** se o horário já foi ocupado |
| `PATCH /consultas/:id/cancelar` | `{ motivo }` | consulta atualizada |
| `PATCH /consultas/:id/reagendar` | `{ data, hora, clinicaId }` | consulta atualizada. **409** se ocupado |
| `PATCH /consultas/:id/status` | `{ status: "concluida"｜"faltou" }` (profissional) | consulta atualizada |
| `POST /triagens` | `{ descricao, duracao, intensidade (0 a 10), detalhes }` | `{ id, ..., resultado: { recomendacoes: [{ especialidade, nome, prioridade, motivo }], nivelAtencao: "rotina"｜"breve"｜"urgente", orientacao, aviso } }` |
| `GET /triagens` | | triagens do paciente |
| `GET /notificacoes` | | `[{ id, titulo, texto, quando, lida }]` |
| `PATCH /notificacoes/ler-todas` | | `{ ok: true }` |

`status` da consulta: `agendada`, `concluida`, `cancelada`, `faltou`.

**IA:** a rota `POST /triagens` é onde o back-end chama o serviço de IA, salva o resultado ligado ao paciente e devolve o formato acima. No modo de demonstração, `src/services/mock.js` (função `analisarTriagem`) imita essa resposta.

## Estrutura

```
App.js                      providers e navegação
src/config.js               endereço da API e modo de demonstração
src/theme.js                cores e medidas de acessibilidade
src/services/api.js         cliente REST (todas as chamadas)
src/services/mock.js        back-end de demonstração (mesmas rotas)
src/services/lembretes.js   lembretes de consulta (notificação local)
src/context/                autenticação, tamanho do texto, avisos e confirmações
src/hooks/useAsync.js       carregando, erro e dados em um lugar só
src/components/             botão, campo, cartão, estados de carregando, erro e vazio
src/navigation/index.js     Stack + Tabs, com acesso por perfil
src/screens/                auth, paciente, agendar, triagem, profissional
```

## Conformidade com a rubrica do professor

| Critério | Como o app atende |
|---|---|
| **React Native (10%)** | Expo SDK 58, componentes reutilizáveis, hooks (`useState`, `useEffect`, `useAsync` próprio), navegação **Stack + Tabs** (React Navigation), consumo de API REST, código organizado por pasta. Compila para web e Android (testado). |
| **Cadastro, autenticação e perfis (5%)** | Cadastro, login e logout no app. Perfis paciente e profissional com telas separadas. Paciente consulta e atualiza os próprios dados. Busca de clínicas, profissionais e especialidades. Sessão guardada e expira com aviso. |
| **Agendamento (10%)** | Escolha de especialidade, clínica, profissional, dia e horário; só mostra horários livres; próximas consultas e histórico; cancelar e reagendar (regra de 24 horas); grava e atualiza no banco; lembrete 24 horas antes e central de notificações. |
| **Back-end, API e BD (5%)** | Parte do time de back-end. O app já segue o contrato acima, usa token e trata os códigos HTTP. |
| **UX e acessibilidade (5%)** | Texto base de 17, botões de 56 pt, contraste alto, três tamanhos de texto (Normal, Grande, Muito grande), rótulos para leitor de tela, carregando, sucesso e erro em todas as telas, erro de conexão, dados inválidos e horário indisponível com mensagem clara. |
| **Pré-triagem com IA (15%)** | Chatbot em linguagem natural que coleta descrição, **duração** e **intensidade**, mais detalhes opcionais. Recomenda **uma ou mais especialidades** com o motivo. Alerta de urgência. Resultado salvo ligado ao paciente. Aviso de que é orientação inicial e não substitui o médico. |
| **Triagem e agendamento (5%)** | Cada especialidade sugerida tem botão "Agendar" que abre o agendamento já na especialidade, lista os profissionais disponíveis, e a consulta fica **associada à triagem**. Fluxo: Paciente, Pré-triagem, IA, Especialidade, Profissional, Agendamento. |
| **Deploy, entrega e apresentação (5%)** | Para o time: publicar a API e a IA, gerar o APK (`eas build -p android --profile preview`) e preencher o endereço em `.env`. |

## Gerar o APK

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

## Limites desta versão

- Testado em navegador (versão web do mesmo código) e compilando para Android. **Não foi testado em aparelho ou emulador**, principalmente as notificações locais.
- Em modo de demonstração a "IA" é uma regra por palavras. A IA de verdade precisa do serviço do back-end.
- Fora desta versão: recuperar senha, envio de push remoto e mapa dentro do app (o botão Como Chegar abre o aplicativo de mapas).
