import React, { useState } from 'react';
import { View } from 'react-native';
import { Avatar, Badge, Button, Card, Chip, EmptyView, Estado, Field, Screen, Segmented, Subtitulo, T, Titulo } from '../components';
import { colors } from '../theme';
import { api } from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { useFeedback } from '../context/Feedback';
import { emailValido, rotuloDia } from '../utils';

const FORM_INICIAL = {
  nome: '',
  email: '',
  senha: '',
  matricula: '',
  crm: '',
  especialidade: '',
  clinicaId: '',
  bio: '',
};

export function AdminProfissionaisScreen() {
  const { aviso } = useFeedback();
  const base = useAsync(
    () => Promise.all([api.adminProfissionais(), api.especialidades(), api.clinicas()]),
    [],
    { recarregarAoFocar: true }
  );
  const [mostrarForm, setMostrarForm] = useState(false);
  const [f, setF] = useState(FORM_INICIAL);
  const [erros, setErros] = useState({});
  const [salvando, setSalvando] = useState(false);

  const [profissionais, especialidades, clinicas] = base.dados || [[], [], []];
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  const nomeEspecialidade = (id) => especialidades.find((e) => e.id === id)?.nome || id.replace(/_/g, ' ');
  const nomeClinica = (id) => clinicas.find((c) => c.id === id)?.nome || id;

  const abrirFormulario = () => {
    setF({
      ...FORM_INICIAL,
      especialidade: especialidades[0]?.id || '',
      clinicaId: clinicas[0]?.id || '',
    });
    setErros({});
    setMostrarForm(true);
  };

  const salvar = async () => {
    const e = {};
    if (f.nome.trim().length < 3) e.nome = 'Informe o nome completo do profissional.';
    if (!emailValido(f.email)) e.email = 'Informe um e-mail válido.';
    if (f.senha.length < 6) e.senha = 'A senha deve ter pelo menos 6 caracteres.';
    if (f.matricula.trim().length < 2) e.matricula = 'Informe a matrícula (ex.: 2001).';
    if (f.crm.trim().length < 3) e.crm = 'Informe o CRM/registro (ex.: CRM-PE 12345).';
    if (!f.especialidade) e.especialidade = 'Escolha uma especialidade.';
    if (!f.clinicaId) e.clinicaId = 'Escolha uma clínica.';
    setErros(e);
    if (Object.keys(e).length) return;

    setSalvando(true);
    try {
      await api.criarProfissional({
        nome: f.nome.trim(),
        email: f.email.trim().toLowerCase(),
        senha: f.senha,
        matricula: f.matricula.trim(),
        crm: f.crm.trim(),
        especialidade: f.especialidade,
        clinicaId: f.clinicaId,
        bio: f.bio.trim(),
      });
      aviso('Profissional cadastrado! Já pode fazer login e receber agendamentos.', 'ok');
      setF(FORM_INICIAL);
      setMostrarForm(false);
      base.recarregar();
    } catch (err) {
      aviso(err.message, 'erro');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Screen>
      <Titulo>Gestão de profissionais</Titulo>
      <T color={colors.muted} style={{ marginBottom: 14 }}>
        Cadastre médicos da rede com especialidade, clínica e agenda padrão automática.
      </T>

      <Button
        title={mostrarForm ? 'Fechar Formulário' : 'Cadastrar Novo Profissional'}
        icon={mostrarForm ? 'close' : 'person-add'}
        variant={mostrarForm ? 'outline' : 'primary'}
        onPress={() => (mostrarForm ? setMostrarForm(false) : abrirFormulario())}
      />

      {mostrarForm ? (
        <Card style={{ marginTop: 14 }}>
          <T size={19} weight="800" style={{ marginBottom: 12 }}>Novo profissional</T>

          <Field
            label="Nome completo"
            value={f.nome}
            onChangeText={set('nome')}
            autoCapitalize="words"
            placeholder="Ex.: Dra. Helena Cavalcanti"
            error={erros.nome}
          />
          <Field
            label="E-mail"
            value={f.email}
            onChangeText={set('email')}
            keyboardType="email-address"
            placeholder="medico@caismed.com.br"
            error={erros.email}
          />
          <Field
            label="Senha de acesso"
            value={f.senha}
            onChangeText={set('senha')}
            secure
            hint="Mínimo de 6 caracteres."
            error={erros.senha}
          />
          <Field
            label="Matrícula (usada no login do profissional)"
            value={f.matricula}
            onChangeText={set('matricula')}
            keyboardType="number-pad"
            placeholder="Ex.: 2001"
            error={erros.matricula}
          />
          <Field
            label="CRM / Registro profissional"
            value={f.crm}
            onChangeText={set('crm')}
            autoCapitalize="characters"
            placeholder="Ex.: CRM-PE 12345"
            error={erros.crm}
          />

          <View style={{ marginBottom: 14 }}>
            <T weight="700" style={{ marginBottom: 8 }}>Especialidade</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {especialidades.map((esp) => (
                <Chip
                  key={esp.id}
                  texto={esp.nome}
                  ativo={f.especialidade === esp.id}
                  onPress={() => setF((x) => ({ ...x, especialidade: esp.id }))}
                />
              ))}
            </View>
            {erros.especialidade ? <T size={15} color={colors.err} weight="700" style={{ marginTop: 4 }}>{erros.especialidade}</T> : null}
          </View>

          <View style={{ marginBottom: 14 }}>
            <T weight="700" style={{ marginBottom: 8 }}>Clínica de atendimento</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {clinicas.map((cl) => (
                <Chip
                  key={cl.id}
                  texto={cl.nome}
                  ativo={f.clinicaId === cl.id}
                  onPress={() => setF((x) => ({ ...x, clinicaId: cl.id }))}
                />
              ))}
            </View>
            {erros.clinicaId ? <T size={15} color={colors.err} weight="700" style={{ marginTop: 4 }}>{erros.clinicaId}</T> : null}
          </View>

          <Field
            label="Descrição breve (opcional)"
            value={f.bio}
            onChangeText={set('bio')}
            placeholder="Ex.: Clínica geral com foco em rotina e urgências leves"
            multiline
          />

          <T size={14} color={colors.muted} style={{ marginBottom: 12 }}>
            Agenda padrão criada automaticamente: segunda a sexta, 08:00–12:00 e 13:00–17:00 (consultas de 30 min).
          </T>

          <Button title="Salvar Profissional" icon="checkmark" onPress={salvar} loading={salvando} />
        </Card>
      ) : null}

      <Subtitulo>Profissionais cadastrados ({profissionais.length})</Subtitulo>

      <Estado estado={base}>
        {() =>
          profissionais.length ? (
            <View style={{ gap: 10 }}>
              {profissionais.map((p) => (
                <Card key={p.id} style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                    <Avatar nome={p.nome} size={52} />
                    <View style={{ flex: 1 }}>
                      <T weight="800">{p.nome}</T>
                      <T size={15} color={colors.muted}>{p.crm}  •  Matrícula {p.matricula}</T>
                    </View>
                    <Badge texto={p.ativo === false ? 'Inativo' : 'Ativo'} tipo={p.ativo === false ? 'mute' : 'ok'} />
                  </View>
                  {p.email ? <T size={14} color={colors.muted}>E-mail: {p.email}</T> : null}
                  <T size={15} weight="700">
                    Especialidade: {(p.especialidades || []).map(nomeEspecialidade).join(', ')}
                  </T>
                  <T size={15} color={colors.muted}>
                    Clínica: {(p.clinicas || []).length ? p.clinicas.map(nomeClinica).join(', ') : 'Sem clínica vinculada'}
                  </T>
                  <T size={14} color={colors.primary} weight="700">
                    {p.proximo
                      ? `Próximo horário disponível: ${rotuloDia(p.proximo.data)} às ${p.proximo.hora}`
                      : 'Sem horários configurados nos próximos dias'}
                  </T>
                </Card>
              ))}
            </View>
          ) : (
            <EmptyView
              titulo="Nenhum profissional cadastrado ainda"
              texto="Toque em Cadastrar Novo Profissional acima para adicionar o primeiro médico da rede."
            />
          )
        }
      </Estado>
    </Screen>
  );
}

const STATUS_TICKET = {
  pendente: ['Pendente', 'warn'],
  resolvido: ['Resolvido', 'ok'],
  rejeitado: ['Rejeitado', 'err'],
};

const MODO_EMAIL_LABEL = {
  smtp: 'Enviado via SMTP',
  fallback: 'Modo fallback (SMTP não configurado)',
  sem_email: 'Usuário sem e-mail cadastrado',
  nao_aplicavel: 'Não aplicável',
};

export function AdminTicketsScreen() {
  const { aviso, confirmar } = useFeedback();
  const [filtro, setFiltro] = useState('pendente');
  const [senhasTemp, setSenhasTemp] = useState({});
  const [ocupadoId, setOcupadoId] = useState(null);

  const tickets = useAsync(() => api.adminTickets(filtro), [filtro], { recarregarAoFocar: true });

  const aprovar = async (t) => {
    const senhaInformada = (senhasTemp[t.id] || '').trim();
    if (senhaInformada && senhaInformada.length < 6) {
      aviso('A senha temporária deve ter pelo menos 6 caracteres.', 'erro');
      return;
    }
    setOcupadoId(t.id);
    try {
      const res = await api.resolverTicket(t.id, {
        acao: 'aprovar',
        ...(senhaInformada ? { senhaTemporaria: senhaInformada } : {}),
      });
      setSenhasTemp((prev) => ({ ...prev, [t.id]: '' }));
      const senhaGerada = res?.ticket?.novaSenhaTemporaria;
      const detalhe = res?.email?.enviado
        ? `Senha enviada para ${res.ticket.emailDestino}.`
        : `Senha temporária: ${senhaGerada || '—'} (${res?.email?.modo || 'fallback'}).`;
      aviso(`${res.message} ${detalhe}`, 'ok');
      tickets.recarregar();
    } catch (err) {
      aviso(err.message, 'erro');
    } finally {
      setOcupadoId(null);
    }
  };

  const rejeitar = async (t) => {
    const ok = await confirmar(
      'Rejeitar ticket?',
      `Solicitação de ${t.usuarioNome || t.identificadorInformado} (${t.perfil}). A senha atual não será alterada.`,
      { ok: 'Rejeitar', perigo: true }
    );
    if (!ok) return;
    setOcupadoId(t.id);
    try {
      await api.resolverTicket(t.id, { acao: 'rejeitar' });
      aviso('Ticket rejeitado.', 'ok');
      tickets.recarregar();
    } catch (err) {
      aviso(err.message, 'erro');
    } finally {
      setOcupadoId(null);
    }
  };

  return (
    <Screen>
      <Titulo>Tickets de recuperação</Titulo>
      <T color={colors.muted} style={{ marginBottom: 14 }}>
        Valide pedidos de redefinição de senha de pacientes e profissionais.
      </T>

      <Segmented
        opcoes={[
          { id: 'pendente', label: 'Pendentes' },
          { id: 'resolvido', label: 'Resolvidos' },
          { id: '', label: 'Todos' },
        ]}
        valor={filtro}
        onChange={setFiltro}
      />

      <View style={{ gap: 12, marginTop: 14 }}>
        <Estado
          estado={tickets}
          vazio={
            <EmptyView
              titulo="Nenhum ticket nesta lista"
              texto={filtro === 'pendente' ? 'Não há pedidos de recuperação aguardando análise.' : 'As solicitações aparecerão aqui.'}
            />
          }
        >
          {(lista) =>
            lista.map((t) => {
              const [rotuloSt, tipoSt] = STATUS_TICKET[t.status] || [t.status, 'mute'];
              const pendente = t.status === 'pendente';
              const carregandoItem = ocupadoId === t.id;
              return (
                <Card key={t.id} style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <T weight="800" style={{ flex: 1 }}>
                      {t.usuarioNome || 'Usuário não encontrado'}
                    </T>
                    <Badge texto={rotuloSt} tipo={tipoSt} />
                  </View>

                  <T size={15} color={colors.muted}>
                    Perfil: {t.perfil === 'profissional' ? 'Profissional' : 'Paciente'}  •  {t.perfil === 'profissional' ? 'Matrícula' : 'CPF'}: {t.identificadorInformado}
                  </T>
                  <T size={15} weight="700">
                    E-mail cadastrado: {t.emailDestino || 'Não encontrado'}
                  </T>
                  {t.observacao ? <T size={15} color={colors.muted}>Observação: {t.observacao}</T> : null}
                  <T size={13} color={colors.muted}>
                    Solicitado em {new Date(t.criadoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                  </T>

                  {t.status === 'resolvido' ? (
                    <View style={{ backgroundColor: colors.okBg, borderRadius: 12, padding: 12, gap: 4 }}>
                      <T size={15} weight="800" color={colors.ok}>
                        Senha temporária: {t.novaSenhaTemporaria || '—'}
                      </T>
                      <T size={14} color={colors.text}>
                        E-mail: {MODO_EMAIL_LABEL[t.emailStatus] || t.emailStatus || '—'}
                      </T>
                    </View>
                  ) : null}

                  {pendente ? (
                    <View style={{ gap: 8, marginTop: 4 }}>
                      {t.usuarioId ? (
                        <>
                          <Field
                            label="Senha temporária (opcional)"
                            value={senhasTemp[t.id] || ''}
                            onChangeText={(v) => setSenhasTemp((prev) => ({ ...prev, [t.id]: v }))}
                            placeholder="Deixe vazio para gerar automaticamente"
                          />
                          <Button
                            small
                            icon="mail"
                            title="Aprovar e Enviar E-mail"
                            onPress={() => aprovar(t)}
                            loading={carregandoItem}
                            disabled={!!ocupadoId && !carregandoItem}
                          />
                        </>
                      ) : (
                        <View style={{ backgroundColor: colors.warnBg, borderRadius: 10, padding: 10 }}>
                          <T size={14} weight="700" color={colors.warn}>
                            Identificador não corresponde a nenhuma conta cadastrada. Rejeite este ticket.
                          </T>
                        </View>
                      )}
                      <Button
                        small
                        variant="dangerOutline"
                        icon="close"
                        title="Rejeitar Ticket"
                        onPress={() => rejeitar(t)}
                        disabled={!!ocupadoId}
                      />
                    </View>
                  ) : null}
                </Card>
              );
            })
          }
        </Estado>
      </View>
    </Screen>
  );
}
