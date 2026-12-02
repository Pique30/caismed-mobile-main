import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Avatar, Button, Card, EmptyView, Estado, Icon, Linha, Loading, Screen, T, Titulo } from '../components';
import { colors } from '../theme';
import { api } from '../services/api';
import { agendarLembrete, cancelarLembrete } from '../services/lembretes';
import { useAsync } from '../hooks/useAsync';
import { useFeedback } from '../context/Feedback';
import { addDias, brl, fmtData, hojeISO, parseISO, rotuloDia, DIAS, MESES } from '../utils';

const ROTULO = { esp: 'Especialidade', clinica: 'Clínica', prof: 'Profissional', horario: 'Dia e horário', revisar: 'Confirmar' };

function Opcao({ titulo, sub, extra, onPress, ativo, icone = 'chevron-forward' }) {
  return (
    <Card onPress={onPress} accessibilityLabel={`${titulo}. ${sub || ''}`} style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72 }, ativo && { borderColor: colors.primary, borderWidth: 2 }]}>
      <View style={{ flex: 1 }}>
        <T weight="800">{titulo}</T>
        {sub ? <T size={15} color={colors.muted}>{sub}</T> : null}
        {extra ? <T size={15} color={colors.primary} weight="700" style={{ marginTop: 2 }}>{extra}</T> : null}
      </View>
      <Icon name={icone} />
    </Card>
  );
}

function PassoHorario({ prof, clinicaId, valor, onPick }) {
  const dias = useMemo(() => Array.from({ length: 14 }, (_, i) => addDias(hojeISO(), i)), []);
  const [data, setData] = useState(valor.data || prof.proximo?.data || hojeISO());
  const slots = useAsync(() => api.horarios(prof.id, data, clinicaId), [prof.id, data, clinicaId]);
  return (
    <View>
      <T weight="700" style={{ marginBottom: 8 }}>Escolha o dia</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 6 }}>
        {dias.map((d) => {
          const on = d === data, dt = parseISO(d);
          return (
            <Pressable key={d} onPress={() => setData(d)} accessibilityRole="button" accessibilityLabel={`${DIAS[dt.getDay()]}, ${fmtData(d)}`} accessibilityState={{ selected: on }} style={{ width: 68, minHeight: 84, borderRadius: 14, borderWidth: 2, borderColor: on ? colors.primary : colors.line, backgroundColor: on ? colors.primary : colors.white, alignItems: 'center', justifyContent: 'center' }}>
              <T size={14} color={on ? colors.white : colors.muted} weight="700">{DIAS[dt.getDay()].slice(0, 3)}</T>
              <T size={24} weight="800" color={on ? colors.white : colors.text}>{String(dt.getDate()).padStart(2, '0')}</T>
              <T size={14} color={on ? colors.white : colors.muted}>{MESES[dt.getMonth()]}</T>
            </Pressable>
          );
        })}
      </ScrollView>
      <T weight="700" style={{ marginTop: 16, marginBottom: 8 }}>Escolha o horário ({rotuloDia(data)})</T>
      <Estado estado={slots} vazio={<EmptyView titulo="Sem horários neste dia" texto="O profissional não atende nesta data. Escolha outro dia acima." />}>
        {(l) => {
          if (!l.some((x) => x.disponivel)) return <EmptyView titulo="Todos os horários estão ocupados" texto="Escolha outro dia acima." />;
          const unidades = new Set(l.map((x) => x.clinicaId));
          return (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {l.map((x) => {
                const on = valor.hora === x.hora && valor.data === data;
                return (
                  <Pressable key={`${x.hora}-${x.clinicaId}`} disabled={!x.disponivel} onPress={() => onPick(data, x.hora, x.clinicaId)} accessibilityRole="button" accessibilityLabel={`${x.hora}${x.disponivel ? '' : ', indisponível'}`} accessibilityState={{ selected: on, disabled: !x.disponivel }} style={{ minWidth: 92, minHeight: 56, borderRadius: 12, borderWidth: 2, borderColor: on ? colors.primary : colors.line, backgroundColor: on ? colors.primary : x.disponivel ? colors.white : '#ECEEF4', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 }}>
                    <T weight="800" color={on ? colors.white : x.disponivel ? colors.text : '#7A8095'} style={!x.disponivel ? { textDecorationLine: 'line-through' } : null}>{x.hora}</T>
                    {unidades.size > 1 ? <T size={12} color={on ? colors.white : colors.muted}>{x.clinicaId.toUpperCase()}</T> : null}
                  </Pressable>
                );
              })}
            </View>
          );
        }}
      </Estado>
    </View>
  );
}

export function AgendarScreen({ route, navigation }) {
  const p = route.params || {};
  const reag = p.reagendar;
  const { aviso } = useFeedback();
  const base = useAsync(() => Promise.all([api.especialidades(), api.clinicas(), api.profissionais()]), []);
  const [S, setS] = useState({ especialidade: p.especialidade || '', clinicaId: p.clinicaId || '', qualquer: false, profissionalId: p.profissionalId || '', data: '', hora: '', triagemId: p.triagemId || '' });
  const [passo, setPasso] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [feito, setFeito] = useState(null);

  const passos = reag ? ['horario', 'revisar'] : ['esp', 'clinica', 'prof', 'horario', 'revisar'];
  const [esps, clinicas, profs] = base.dados || [[], [], []];

  // define a etapa inicial quando os dados chegam
  useEffect(() => {
    if (!base.dados || passo !== null) return;
    const prof = S.profissionalId && profs.find((x) => x.id === S.profissionalId);
    let n = { ...S };
    if (reag) { n = { ...n, profissionalId: reag.profissional.id, especialidade: reag.especialidade, clinicaId: reag.clinica.id }; setS(n); setPasso('horario'); return; }
    if (prof && !n.especialidade) n.especialidade = prof.especialidades[0];
    if (prof && !n.clinicaId) n.qualquer = true;
    setS(n);
    setPasso(!n.especialidade ? 'esp' : !(n.clinicaId || n.qualquer) ? 'clinica' : !n.profissionalId ? 'prof' : 'horario');
  }, [base.dados]); // eslint-disable-line react-hooks/exhaustive-deps

  const prof = profs.find((x) => x.id === S.profissionalId);
  const esp = esps.find((x) => x.id === S.especialidade);
  const clinica = clinicas.find((x) => x.id === S.clinicaId);
  const proximo = () => setPasso(passos[passos.indexOf(passo) + 1]);
  const voltar = () => (passos.indexOf(passo) > 0 ? setPasso(passos[passos.indexOf(passo) - 1]) : navigation.goBack());

  const confirmar = async () => {
    setEnviando(true);
    try {
      const r = reag
        ? await api.reagendar(reag.id, { data: S.data, hora: S.hora, clinicaId: S.clinicaId })
        : await api.agendar({ profissionalId: S.profissionalId, clinicaId: S.clinicaId, data: S.data, hora: S.hora, triagemId: S.triagemId || undefined });
      if (reag) await cancelarLembrete(reag.id);
      agendarLembrete(r);
      setFeito(r);
    } catch (e) {
      aviso(e.message, 'erro');
      if (e.code === 'HORARIO') { setS((x) => ({ ...x, hora: '' })); setPasso('horario'); }
    } finally { setEnviando(false); }
  };

  if (base.carregando && !base.dados) return <Screen><Loading /></Screen>;
  if (base.erro) return <Screen><Estado estado={base}>{() => null}</Estado></Screen>;
  if (feito) {
    return (
      <Screen>
        <View style={{ alignItems: 'center', padding: 12 }}>
          <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.okBg, alignItems: 'center', justifyContent: 'center' }}><Icon name="checkmark" size={48} color={colors.ok} /></View>
          <Titulo style={{ marginTop: 14 }}>{reag ? 'Consulta reagendada' : 'Consulta agendada'}</Titulo>
          <T color={colors.muted} style={{ textAlign: 'center' }}>Você vai receber um lembrete antes do horário.</T>
        </View>
        <Card style={{ marginVertical: 16 }}>
          <Linha rotulo="Especialidade" valor={feito.especialidadeNome} />
          <Linha rotulo="Profissional" valor={feito.profissional?.nome} />
          <Linha rotulo="Clínica" valor={feito.clinica?.nome} />
          <Linha rotulo="Data" valor={`${rotuloDia(feito.data)}, ${fmtData(feito.data)}`} />
          <Linha rotulo="Horário" valor={feito.hora} />
        </Card>
        <Button title="Ver Minhas Consultas" onPress={() => navigation.navigate('Abas', { screen: 'Consultas' })} />
        <Button title="Voltar ao Início" variant="outline" onPress={() => navigation.navigate('Abas', { screen: 'Inicio' })} style={{ marginTop: 12 }} />
      </Screen>
    );
  }
  if (!passo) return <Screen><Loading /></Screen>;

  const idx = passos.indexOf(passo);
  return (
    <Screen>
      <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }} accessibilityElementsHidden>
        {passos.map((x, i) => <View key={x} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < idx ? colors.primary : i === idx ? colors.accent : colors.line }} />)}
      </View>
      <T weight="800" color={colors.muted} style={{ marginBottom: 12 }} accessibilityLiveRegion="polite">Etapa {idx + 1} de {passos.length}: {ROTULO[passo]}</T>
      {S.triagemId ? <Card style={{ backgroundColor: colors.pale, borderColor: colors.pale, marginBottom: 12, flexDirection: 'row', gap: 10, alignItems: 'center' }}><Icon name="chatbubbles" /><T style={{ flex: 1 }} size={15}>Esta consulta será ligada à sua pré-triagem.</T></Card> : null}

      {passo === 'esp' && (
        <View style={{ gap: 10 }}>
          {esps.map((e) => <Opcao key={e.id} titulo={e.nome} sub={e.descricao} extra={brl(e.valor)} ativo={e.id === S.especialidade} onPress={() => { setS((x) => ({ ...x, especialidade: e.id, profissionalId: '', data: '', hora: '' })); proximo(); }} />)}
        </View>
      )}
      {passo === 'clinica' && (() => {
        const disponiveis = clinicas.filter((c) => profs.some((x) => x.especialidades.includes(S.especialidade) && x.clinicas.includes(c.id)));
        if (!profs.length) {
          return <EmptyView titulo="Ainda não há profissionais cadastrados" texto="Assim que o administrador cadastrar médicos na rede, as clínicas e horários aparecerão aqui." />;
        }
        if (!disponiveis.length) {
          return <EmptyView titulo="Sem profissionais para esta especialidade" texto="Volte uma etapa e escolha outra especialidade ou tente mais tarde." />;
        }
        return (
          <View style={{ gap: 10 }}>
            <Opcao titulo="Qualquer clínica" sub="Mostra os profissionais de toda a rede" icone="location" ativo={S.qualquer} onPress={() => { setS((x) => ({ ...x, qualquer: true, clinicaId: '', profissionalId: '', data: '', hora: '' })); proximo(); }} />
            {disponiveis.map((c) => <Opcao key={c.id} titulo={c.nome} sub={`${c.endereco}, ${c.bairro}`} extra={c.horario} ativo={!S.qualquer && c.id === S.clinicaId} icone="business" onPress={() => { setS((x) => ({ ...x, qualquer: false, clinicaId: c.id, profissionalId: '', data: '', hora: '' })); proximo(); }} />)}
          </View>
        );
      })()}
      {passo === 'prof' && (() => {
        const l = profs.filter((x) => x.especialidades.includes(S.especialidade) && (S.qualquer || x.clinicas.includes(S.clinicaId)));
        return l.length ? (
          <View style={{ gap: 10 }}>
            {l.map((x) => (
              <Card key={x.id} onPress={() => { setS((s) => ({ ...s, profissionalId: x.id, data: '', hora: '' })); proximo(); }} accessibilityLabel={`${x.nome}, nota ${x.nota}`} style={[{ flexDirection: 'row', gap: 12, alignItems: 'center' }, x.id === S.profissionalId && { borderColor: colors.primary, borderWidth: 2 }]}>
                <Avatar nome={x.nome} size={56} />
                <View style={{ flex: 1 }}>
                  <T weight="800">{x.nome}</T>
                  <T size={15} color={colors.muted}>{x.crm}  •  nota {x.nota.toFixed(1)}</T>
                  <T size={15} color={colors.primary} weight="700">{x.proximo ? `Próximo horário: ${rotuloDia(x.proximo.data)} às ${x.proximo.hora}` : 'Sem horários nos próximos dias'}</T>
                </View>
                <Icon name="chevron-forward" />
              </Card>
            ))}
          </View>
        ) : <EmptyView titulo={!profs.length ? 'Ainda não há profissionais cadastrados' : 'Nenhum profissional encontrado'} texto={!profs.length ? 'Assim que o administrador cadastrar médicos, eles aparecerão aqui.' : 'Volte uma etapa e escolha outra clínica ou especialidade.'} />;
      })()}
      {passo === 'horario' && prof && <PassoHorario prof={prof} clinicaId={S.qualquer ? '' : S.clinicaId} valor={S} onPick={(data, hora, cid) => setS((x) => ({ ...x, data, hora, clinicaId: cid, qualquer: false }))} />}
      {passo === 'revisar' && (
        <View>
          <Card>
            <Linha rotulo="Especialidade" valor={esp?.nome} />
            <Linha rotulo="Profissional" valor={prof?.nome} />
            <Linha rotulo="Clínica" valor={clinica ? `${clinica.nome}\n${clinica.endereco}` : '—'} />
            <Linha rotulo="Data" valor={`${rotuloDia(S.data)}, ${fmtData(S.data)}`} />
            <Linha rotulo="Horário" valor={S.hora} />
            <Linha rotulo="Valor" valor={brl(esp?.valor)} />
          </Card>
          <T size={15} color={colors.muted} style={{ marginTop: 12 }}>Você pode cancelar ou reagendar pelo app até 24 horas antes da consulta.</T>
          <Button title={reag ? 'Confirmar Reagendamento' : 'Confirmar Agendamento'} onPress={confirmar} loading={enviando} style={{ marginTop: 16 }} />
          <Button title="Alterar Horário" variant="outline" onPress={() => setPasso('horario')} style={{ marginTop: 10 }} />
        </View>
      )}

      {passo === 'horario' ? <Button title="Continuar" onPress={proximo} disabled={!S.hora} style={{ marginTop: 20 }} /> : null}
      <Button title={idx === 0 ? 'Cancelar' : 'Voltar Uma Etapa'} variant="outline" onPress={voltar} style={{ marginTop: 12 }} />
    </Screen>
  );
}
