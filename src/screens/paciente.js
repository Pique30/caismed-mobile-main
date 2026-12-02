import React, { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Avatar, Badge, BadgeStatus, Button, Card, Chip, EmptyView, Estado, Field, Icon, Linha, Screen, Segmented, Subtitulo, T, Titulo } from '../components';
import { colors, FONT_SCALES } from '../theme';
import { api } from '../services/api';
import { agendarLembrete, cancelarLembrete } from '../services/lembretes';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../context/Auth';
import { useA11y } from '../context/A11y';
import { useFeedback } from '../context/Feedback';
import { brl, dataBRparaISO, dataValida, emailValido, fmtData, maskData, maskTel, rotuloDia, soDigitos } from '../utils';

export const futura = (c) => c.status === 'agendada' && new Date(`${c.data}T${c.hora}:00`) >= new Date();
const naoLidas = (l) => (l || []).filter((n) => !n.lida).length;
const mapa = (c) => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.endereco}, ${c.bairro}, ${c.cidade} PE`)}`);

export function CartaoConsulta({ c, onPress, perfil = 'paciente' }) {
  return (
    <Card onPress={onPress} accessibilityLabel={`${c.especialidadeNome}, ${rotuloDia(c.data)} às ${c.hora}`} style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <T weight="800" style={{ flex: 1 }}>{perfil === 'profissional' ? c.paciente?.nome : c.especialidadeNome}</T>
        <BadgeStatus status={c.status} />
      </View>
      <T color={colors.primary} weight="800">{rotuloDia(c.data)}, {fmtData(c.data)} às {c.hora}</T>
      <T size={15} color={colors.muted}>{perfil === 'profissional' ? `${c.especialidadeNome}, ${c.clinica?.nome}` : `${c.profissional?.nome}, ${c.clinica?.nome}`}</T>
    </Card>
  );
}

// ---------- Início ----------
export function InicioScreen({ navigation }) {
  const { usuario } = useAuth();
  const consultas = useAsync(() => api.consultas(), [], { recarregarAoFocar: true });
  const notifs = useAsync(() => api.notificacoes(), [], { recarregarAoFocar: true });
  const prox = (consultas.dados || []).filter(futura)[0];
  useEffect(() => { (consultas.dados || []).filter(futura).forEach((c) => agendarLembrete(c)); }, [consultas.dados]);
  const atalho = (icone, titulo, sub, destino, params, bg = colors.pale, fg = colors.text) => (
    <Pressable key={titulo} onPress={() => navigation.navigate(destino, params)} accessibilityRole="button" accessibilityLabel={`${titulo}. ${sub}`} style={{ flexBasis: '47%', flexGrow: 1, minHeight: 124, borderRadius: 18, padding: 16, backgroundColor: bg, justifyContent: 'space-between' }}>
      <Icon name={icone} size={32} color={fg === colors.text ? colors.primary : fg} />
      <View><T weight="800" color={fg}>{titulo}</T><T size={14} color={fg === colors.text ? colors.muted : fg}>{sub}</T></View>
    </Pressable>
  );
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}><Titulo style={{ marginBottom: 0 }}>Olá, {usuario.nome.split(' ')[0]}!</Titulo><T color={colors.muted}>Como podemos ajudar hoje?</T></View>
        <Pressable onPress={() => navigation.navigate('Notificacoes')} accessibilityRole="button" accessibilityLabel={`Notificações, ${naoLidas(notifs.dados)} novas`} style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="notifications" size={28} />
          {naoLidas(notifs.dados) ? <View style={{ position: 'absolute', top: 6, right: 6, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.err, alignItems: 'center', justifyContent: 'center' }}><T size={12} weight="800" color={colors.white}>{naoLidas(notifs.dados)}</T></View> : null}
        </Pressable>
      </View>

      <Subtitulo>Próxima consulta</Subtitulo>
      <Estado estado={consultas}>
        {() => prox ? (
          <View style={{ backgroundColor: colors.primary, borderRadius: 20, padding: 18, gap: 4 }}>
            <T color={colors.white} size={26} weight="800">{rotuloDia(prox.data)} às {prox.hora}</T>
            <T color={colors.white} weight="700">{prox.especialidadeNome} com {prox.profissional?.nome}</T>
            <T color={colors.white} size={15}>{prox.clinica?.nome}, {prox.clinica?.endereco}</T>
            <Button title="Ver Detalhes" variant="light" onPress={() => navigation.navigate('DetalheConsulta', { consulta: prox })} style={{ marginTop: 12 }} />
          </View>
        ) : (
          <EmptyView titulo="Nenhuma consulta marcada" texto="Agende em poucos passos ou converse com a pré-triagem.">
            <Button title="Agendar Consulta" onPress={() => navigation.navigate('Agendar')} />
          </EmptyView>
        )}
      </Estado>

      <Subtitulo>O que você quer fazer?</Subtitulo>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {atalho('calendar', 'Agendar', 'Marcar uma consulta', 'Agendar', undefined, colors.primary, colors.white)}
        {atalho('chatbubbles', 'Pré-triagem', 'Descobrir a especialidade', 'Abas', { screen: 'Triagem' }, colors.primaryDark, colors.white)}
        {atalho('search', 'Buscar', 'Clínicas e profissionais', 'Abas', { screen: 'Buscar' })}
        {atalho('time', 'Minhas consultas', 'Próximas e histórico', 'Abas', { screen: 'Consultas' })}
      </View>
    </Screen>
  );
}

// ---------- Buscar clínicas, profissionais e especialidades ----------
export function BuscarScreen({ navigation }) {
  const [aba, setAba] = useState('prof');
  const [q, setQ] = useState('');
  const [debounce, setDebounce] = useState('');
  useEffect(() => { const t = setTimeout(() => setDebounce(q), 300); return () => clearTimeout(t); }, [q]);
  const esps = useAsync(() => api.especialidades(), []);
  const profs = useAsync(() => api.profissionais({ q: debounce }), [debounce]);
  const clin = useAsync(() => api.clinicas(debounce), [debounce]);
  return (
    <Screen>
      <Titulo>Buscar</Titulo>
      <Field label="Buscar por nome, bairro ou especialidade" value={q} onChangeText={setQ} placeholder="Digite aqui" />
      <Segmented opcoes={[{ id: 'prof', label: 'Profissionais' }, { id: 'esp', label: 'Especialidades' }, { id: 'clin', label: 'Clínicas' }]} valor={aba} onChange={setAba} />
      <View style={{ gap: 10, marginTop: 14 }}>
        {aba === 'prof' && (
          <Estado estado={profs} vazio={<EmptyView titulo="Ainda não há profissionais cadastrados" texto={debounce ? 'Tente outro nome ou especialidade.' : 'Assim que o administrador cadastrar médicos na rede, eles aparecerão aqui.'} />}>
            {(l) => l.map((x) => (
              <Card key={x.id} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <Avatar nome={x.nome} size={56} />
                  <View style={{ flex: 1 }}><T weight="800">{x.nome}</T><T size={15} color={colors.muted}>{x.crm}  •  nota {x.nota.toFixed(1)}</T></View>
                </View>
                <T size={15} color={colors.primary} weight="700">{x.proximo ? `Próximo horário: ${rotuloDia(x.proximo.data)} às ${x.proximo.hora}` : 'Sem horários nos próximos dias'}</T>
                <Button small title="Agendar com Este Profissional" onPress={() => navigation.navigate('Agendar', { profissionalId: x.id })} />
              </Card>
            ))}
          </Estado>
        )}
        {aba === 'esp' && (
          <Estado estado={esps}>
            {(l) => l.filter((e) => !debounce || e.nome.toLowerCase().includes(debounce.toLowerCase())).map((e) => (
              <Card key={e.id} onPress={() => navigation.navigate('Agendar', { especialidade: e.id })} accessibilityLabel={`${e.nome}. ${e.descricao}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}><T weight="800">{e.nome}</T><T size={15} color={colors.muted}>{e.descricao}</T><T size={15} color={colors.primary} weight="700">{brl(e.valor)}</T></View>
                <Icon name="chevron-forward" />
              </Card>
            ))}
          </Estado>
        )}
        {aba === 'clin' && (
          <Estado estado={clin} vazio={<EmptyView titulo="Nenhuma clínica encontrada" texto="Tente outro bairro ou cidade." />}>
            {(l) => l.map((c) => (
              <Card key={c.id} style={{ gap: 4 }}>
                <T weight="800">{c.nome}</T>
                <T>{c.endereco}, {c.bairro}, {c.cidade}</T>
                <T size={15} color={colors.muted}>{c.horario}</T>
                <T size={15} color={colors.muted}>{c.telefone}</T>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <Button small variant="outline" icon="location" title="Como Chegar" onPress={() => mapa(c)} />
                  <Button small icon="calendar" title="Agendar Aqui" onPress={() => navigation.navigate('Agendar', { clinicaId: c.id })} />
                </View>
              </Card>
            ))}
          </Estado>
        )}
      </View>
    </Screen>
  );
}

// ---------- Minhas consultas ----------
export function ConsultasScreen({ navigation }) {
  const [aba, setAba] = useState('prox');
  const consultas = useAsync(() => api.consultas(), [], { recarregarAoFocar: true });
  return (
    <Screen>
      <Titulo>Minhas consultas</Titulo>
      <Segmented opcoes={[{ id: 'prox', label: 'Próximas' }, { id: 'hist', label: 'Histórico' }]} valor={aba} onChange={setAba} />
      <View style={{ gap: 10, marginTop: 14 }}>
        <Estado estado={consultas}>
          {(l) => {
            const prox = l.filter(futura), hist = l.filter((c) => !futura(c)).reverse();
            const lista = aba === 'prox' ? prox : hist;
            return lista.length ? lista.map((c) => <CartaoConsulta key={c.id} c={c} onPress={() => navigation.navigate('DetalheConsulta', { consulta: c })} />) : (
              <EmptyView titulo={aba === 'prox' ? 'Nenhuma consulta marcada' : 'Nada no histórico ainda'} texto={aba === 'prox' ? 'Que tal agendar agora?' : 'As consultas passadas e canceladas ficam aqui.'}>
                {aba === 'prox' ? <Button title="Agendar Consulta" onPress={() => navigation.navigate('Agendar')} /> : null}
              </EmptyView>
            );
          }}
        </Estado>
      </View>
      <Button title="Marcar Nova Consulta" icon="add" variant="outline" onPress={() => navigation.navigate('Agendar')} style={{ marginTop: 18 }} />
    </Screen>
  );
}

// ---------- Detalhe: cancelar e reagendar ----------
export function DetalheConsultaScreen({ route, navigation }) {
  const { aviso, confirmar } = useFeedback();
  const [c, setC] = useState(route.params.consulta);
  const [ocupado, setOcupado] = useState(false);
  const ativa = c.status === 'agendada';
  const cancelar = async () => {
    if (!(await confirmar('Cancelar consulta?', `${c.especialidadeNome}, ${fmtData(c.data)} às ${c.hora}. Você pode marcar de novo depois.`, { ok: 'Cancelar Consulta', perigo: true }))) return;
    setOcupado(true);
    try { const r = await api.cancelar(c.id, 'Cancelada pelo paciente'); await cancelarLembrete(c.id); setC(r); aviso('Consulta cancelada.', 'ok'); }
    catch (e) { aviso(e.message, 'erro'); }
    finally { setOcupado(false); }
  };
  return (
    <Screen edges={[]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}><T size={22} weight="800" style={{ flex: 1 }}>{c.especialidadeNome}</T><BadgeStatus status={c.status} /></View>
      <Card>
        <Linha rotulo="Data" valor={`${rotuloDia(c.data)}, ${fmtData(c.data)}`} />
        <Linha rotulo="Horário" valor={c.hora} />
        <Linha rotulo="Profissional" valor={`${c.profissional?.nome}\n${c.profissional?.crm}`} />
        <Linha rotulo="Clínica" valor={`${c.clinica?.nome}\n${c.clinica?.endereco}`} />
        <Linha rotulo="Valor" valor={brl(c.valor)} />
        {c.triagemId ? <Linha rotulo="Pré-triagem" valor="Associada a esta consulta" /> : null}
      </Card>
      {c.clinica ? <Button variant="outline" icon="location" title="Como Chegar" onPress={() => mapa(c.clinica)} style={{ marginTop: 14 }} /> : null}
      {ativa ? (
        <View style={{ gap: 10, marginTop: 10 }}>
          <Button title="Reagendar" icon="calendar" onPress={() => navigation.navigate('Agendar', { reagendar: c })} />
          <Button title="Cancelar Consulta" variant="dangerOutline" icon="close-circle" onPress={cancelar} loading={ocupado} />
          <T size={14} color={colors.muted}>Cancelar ou reagendar pelo app só é possível até 24 horas antes.</T>
        </View>
      ) : null}
    </Screen>
  );
}

// ---------- Notificações ----------
export function NotificacoesScreen() {
  const estado = useAsync(() => api.notificacoes(), [], { recarregarAoFocar: true });
  useEffect(() => { if (estado.dados?.some((n) => !n.lida)) api.lerNotificacoes().catch(() => {}); }, [estado.dados]);
  return (
    <Screen edges={[]}>
      <Estado estado={estado} vazio={<EmptyView titulo="Sem notificações" texto="Lembretes e avisos aparecem aqui." />}>
        {(l) => <View style={{ gap: 10 }}>{l.map((n) => (
          <Card key={n.id} style={[{ gap: 2 }, !n.lida && { borderColor: colors.primary, borderWidth: 2 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T weight="800" style={{ flex: 1 }}>{n.titulo}</T>{!n.lida ? <Badge texto="Nova" /> : null}</View>
            <T>{n.texto}</T>
            <T size={13} color={colors.muted}>{new Date(n.quando).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</T>
          </Card>
        ))}</View>}
      </Estado>
    </Screen>
  );
}

// ---------- Perfil (paciente e profissional) ----------
export function PerfilScreen() {
  const { usuario, sair, atualizar } = useAuth();
  const { scale, setScale } = useA11y();
  const { aviso, confirmar } = useFeedback();
  const eh = usuario.perfil === 'paciente';
  const ehAdmin = usuario.perfil === 'admin';
  const eu = useAsync(() => api.eu(), [], { recarregarAoFocar: true });
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({});
  const [erros, setErros] = useState({});
  const [salvando, setSalvando] = useState(false);
  const d = eu.dados || usuario;
  const abrirEdicao = () => { setF({ nome: d.nome || '', telefone: d.telefone || '', email: d.email || '', nascimento: (d.nascimento || '').split('-').reverse().join('/'), senha: '' }); setErros({}); setEdit(true); };
  const salvar = async () => {
    const e = {};
    if ((f.nome || '').trim().split(' ').filter(Boolean).length < 2) e.nome = 'Digite nome e sobrenome.';
    if (soDigitos(f.telefone).length < 10) e.telefone = 'Telefone incompleto. Inclua o DDD.';
    if (!emailValido(f.email)) e.email = 'E-mail inválido.';
    if (!dataValida(dataBRparaISO(f.nascimento))) e.nascimento = 'Data inválida. Use dia/mês/ano.';
    if (f.senha && f.senha.length < 6) e.senha = 'Use pelo menos 6 caracteres.';
    setErros(e); if (Object.keys(e).length) return;
    setSalvando(true);
    try { const r = await api.atualizarPerfil({ nome: f.nome.trim(), telefone: f.telefone, email: f.email.trim(), nascimento: dataBRparaISO(f.nascimento), ...(f.senha ? { senha: f.senha } : {}) }); atualizar({ nome: r.nome }); setEdit(false); eu.recarregar(); aviso('Dados atualizados!', 'ok'); }
    catch (err) { aviso(err.message, 'erro'); }
    finally { setSalvando(false); }
  };
  const logout = async () => { if (await confirmar('Sair da conta?', 'Você precisará entrar de novo para ver suas consultas.', { ok: 'Sair' })) sair(); };
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Screen>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 16 }}>
        <Avatar nome={d.nome} size={68} />
        <View style={{ flex: 1 }}><T size={22} weight="800">{d.nome}</T><T color={colors.muted}>{eh ? 'Paciente' : ehAdmin ? 'Administrador' : 'Profissional de saúde'}</T></View>
      </View>
      <Estado estado={eu}>
        {() => edit ? (
          <View>
            <Field label="Nome completo" value={f.nome} onChangeText={set('nome')} autoCapitalize="words" error={erros.nome} />
            <Field label="Data de nascimento" value={f.nascimento} onChangeText={set('nascimento')} mask={maskData} keyboardType="number-pad" error={erros.nascimento} />
            <Field label="Telefone" value={f.telefone} onChangeText={set('telefone')} mask={maskTel} keyboardType="phone-pad" error={erros.telefone} />
            <Field label="E-mail" value={f.email} onChangeText={set('email')} keyboardType="email-address" error={erros.email} />
            <Field label="Nova senha (opcional)" value={f.senha} onChangeText={set('senha')} secure error={erros.senha} />
            <Button title="Salvar Alterações" onPress={salvar} loading={salvando} />
            <Button title="Cancelar" variant="outline" onPress={() => setEdit(false)} style={{ marginTop: 10 }} />
          </View>
        ) : (
          <View>
            <Card>
              {eh ? (<>
                <Linha rotulo="CPF" valor={(d.cpf || '').replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')} />
                <Linha rotulo="Nascimento" valor={fmtData(d.nascimento)} />
                <Linha rotulo="Telefone" valor={d.telefone} />
                <Linha rotulo="E-mail" valor={d.email} />
              </>) : ehAdmin ? (<>
                <Linha rotulo="Perfil" valor="Administrador" />
                <Linha rotulo="E-mail" valor={d.email || '—'} />
              </>) : (<>
                <Linha rotulo="Matrícula" valor={d.matricula} />
                <Linha rotulo="Registro" valor={d.crm} />
                <Linha rotulo="Especialidade" valor={(d.especialidades || []).join(', ').replace(/_/g, ' ')} />
              </>)}
            </Card>
            {eh ? <Button title="Editar Meus Dados" icon="create" variant="outline" onPress={abrirEdicao} style={{ marginTop: 12 }} /> : null}
          </View>
        )}
      </Estado>

      <Subtitulo>Tamanho do texto</Subtitulo>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{FONT_SCALES.map((o) => <Chip key={o.id} texto={o.label} ativo={scale === o.id} onPress={() => setScale(o.id)} />)}</View>
      <Button title="Sair da Conta" variant="dangerOutline" icon="log-out" onPress={logout} style={{ marginTop: 26 }} />
    </Screen>
  );
}
