import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Button, Card, Chip, ErrorView, Icon, T } from '../components';
import { colors, sizes } from '../theme';
import { api } from '../services/api';
import { useA11y } from '../context/A11y';
import { useFeedback } from '../context/Feedback';
import { rotuloDia } from '../utils';

const DURACOES = [
  ['hoje', 'Hoje'],
  ['dias', '2–3 dias'],
  ['semana', '~1 semana'],
  ['mais_semana', '+1 semana'],
];
const INTENSIDADES = [
  [2, 'Leve'],
  [5, 'Moderada'],
  [7, 'Forte'],
  [9, 'Muito forte'],
];
const NIVEL = {
  urgente: { cor: colors.err, bg: colors.errBg, icone: 'warning', titulo: 'Procure atendimento agora' },
  breve: { cor: colors.warn, bg: colors.warnBg, icone: 'time', titulo: 'Marque nos próximos dias' },
  rotina: { cor: colors.ok, bg: colors.okBg, icone: 'checkmark-circle', titulo: 'Orientação inicial' },
};

const MENSAGEM_INICIAL = {
  tipo: 'texto',
  de: 'bot',
  texto:
    'Olá! Conte com suas palavras o que você está sentindo ou tire uma dúvida de saúde. Já te respondo de forma direta e mostro a especialidade e os médicos disponíveis para agendar.',
};

function Balao({ de, children }) {
  const eu = de === 'eu';
  return (
    <View
      style={{
        alignSelf: eu ? 'flex-end' : 'flex-start',
        maxWidth: '88%',
        backgroundColor: eu ? colors.primary : colors.white,
        borderWidth: eu ? 0 : 1,
        borderColor: colors.line,
        borderRadius: 18,
        borderBottomRightRadius: eu ? 4 : 18,
        borderBottomLeftRadius: eu ? 18 : 4,
        padding: 14,
      }}
    >
      {typeof children === 'string' ? <T color={eu ? colors.white : colors.text}>{children}</T> : children}
    </View>
  );
}

function BlocoResultado({ triagem, navigation }) {
  const r = triagem?.resultado;
  if (!r) return null;
  const nv = NIVEL[r.nivelAtencao] || NIVEL.rotina;

  return (
    <View style={{ gap: 10 }}>
      {r.resposta ? <Balao de="bot">{r.resposta}</Balao> : null}

      <View
        style={{ backgroundColor: nv.bg, borderRadius: 16, padding: 14, flexDirection: 'row', gap: 12 }}
        accessibilityLiveRegion="polite"
      >
        <Icon name={nv.icone} color={nv.cor} size={28} />
        <View style={{ flex: 1 }}>
          <T weight="800" color={nv.cor}>{nv.titulo}</T>
          <T color={colors.text}>{r.orientacao}</T>
        </View>
      </View>

      <T weight="800" size={18}>Especialidade e médicos recomendados</T>
      {(r.recomendacoes || []).map((x, i) => {
        const medicos = x.medicos || [];
        return (
          <Card key={`${triagem.id}-${x.especialidade}`} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <T weight="800" style={{ flex: 1 }}>{x.nome}</T>
              {i === 0 ? <T size={14} weight="800" color={colors.primary}>Mais indicada</T> : null}
            </View>
            <T size={15} color={colors.muted}>{x.motivo}</T>

            {medicos.length > 0 ? (
              <View style={{ gap: 8, marginTop: 2 }}>
                {medicos.slice(0, 2).map((m) => (
                  <View
                    key={m.id}
                    style={{
                      backgroundColor: colors.bg,
                      borderRadius: 12,
                      padding: 12,
                      gap: 8,
                      borderWidth: 1,
                      borderColor: colors.line,
                    }}
                  >
                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                      <Avatar nome={m.nome} size={46} />
                      <View style={{ flex: 1 }}>
                        <T weight="800" size={16}>{m.nome}</T>
                        <T size={14} color={colors.muted}>
                          {m.crm}  •  nota {Number(m.nota || 5).toFixed(1)}
                        </T>
                        <T size={14} color={colors.primary} weight="700">
                          {m.proximo
                            ? `Próximo horário: ${rotuloDia(m.proximo.data)} às ${m.proximo.hora}`
                            : 'Consultar horários na agenda'}
                        </T>
                      </View>
                    </View>
                    <Button
                      small
                      title={`Agendar com ${m.nome.split(' ').slice(0, 2).join(' ')}`}
                      icon="calendar"
                      onPress={() =>
                        navigation.navigate('Agendar', {
                          profissionalId: m.id,
                          especialidade: x.especialidade,
                          triagemId: triagem.id,
                        })
                      }
                    />
                  </View>
                ))}
              </View>
            ) : (
              <View style={{ backgroundColor: colors.warnBg, borderRadius: 12, padding: 12 }}>
                <T size={14} weight="700" color={colors.warn}>
                  {r.avisoProfissionais || 'Ainda não há profissionais cadastrados para esta especialidade no momento.'}
                </T>
              </View>
            )}

            {medicos.length > 0 ? (
              <Button
                small
                variant="outline"
                title={`Ver opções em ${x.nome}`}
                icon="calendar"
                onPress={() =>
                  navigation.navigate('Agendar', {
                    especialidade: x.especialidade,
                    triagemId: triagem.id,
                  })
                }
              />
            ) : null}
          </Card>
        );
      })}

      <T size={14} color={colors.muted}>
        {r.aviso} O resultado foi salvo no seu cadastro.
      </T>
    </View>
  );
}

export function TriagemScreen({ navigation }) {
  const { scale } = useA11y();
  const { aviso } = useFeedback();
  const [itens, setItens] = useState([MENSAGEM_INICIAL]);
  const [texto, setTexto] = useState('');
  const [duracao, setDuracao] = useState(null);
  const [intensidade, setIntensidade] = useState(null);
  const [mostrarOpcoes, setMostrarOpcoes] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(null);
  const [ultimoEnvio, setUltimoEnvio] = useState(null);
  const rolagem = useRef(null);

  const rolarParaFim = () => {
    setTimeout(() => rolagem.current?.scrollToEnd?.({ animated: true }), 100);
  };

  useEffect(() => {
    rolarParaFim();
  }, [itens, carregando, erro]);

  // Ao abrir o teclado (Android e iOS), rola a conversa para o fim mantendo a entrada visível
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const subShow = Keyboard.addListener(showEvt, rolarParaFim);
    return () => subShow.remove();
  }, []);

  const montarHistorico = (lista) =>
    lista
      .slice(-6)
      .map((item) => {
        if (item.tipo === 'texto') return { de: item.de, texto: item.texto };
        if (item.tipo === 'resultado') {
          const resp = item.triagem?.resultado?.resposta || item.triagem?.resultado?.orientacao;
          return resp ? { de: 'bot', texto: resp } : null;
        }
        return null;
      })
      .filter(Boolean);

  const executarTriagem = async (payload) => {
    setCarregando(true);
    setErro(null);
    setUltimoEnvio(payload);
    try {
      const triagem = await api.triar(payload);
      setItens((prev) => [...prev, { tipo: 'resultado', triagem }]);
    } catch (e) {
      setErro(e);
    } finally {
      setCarregando(false);
    }
  };

  const enviar = () => {
    const v = texto.trim();
    if (carregando) return;
    if (v.length < 3) return aviso('Escreva o que você está sentindo ou qual é a sua dúvida.', 'erro');

    const tags = [];
    if (duracao) tags.push(DURACOES.find((d) => d[0] === duracao)?.[1]);
    if (intensidade !== null) tags.push(INTENSIDADES.find((i) => i[0] === intensidade)?.[1]);
    const resumoUsuario = tags.length ? `${v}\n(${tags.join(' • ')})` : v;

    const historico = montarHistorico(itens);
    setItens((prev) => [...prev, { tipo: 'texto', de: 'eu', texto: resumoUsuario }]);
    const payload = {
      descricao: v,
      ...(duracao ? { duracao } : {}),
      ...(intensidade !== null ? { intensidade } : {}),
      detalhes: '',
      historico,
    };
    setTexto('');
    setDuracao(null);
    setIntensidade(null);
    setMostrarOpcoes(false);
    Keyboard.dismiss();
    executarTriagem(payload);
  };

  const recomecar = () => {
    setItens([MENSAGEM_INICIAL]);
    setTexto('');
    setDuracao(null);
    setIntensidade(null);
    setMostrarOpcoes(false);
    setErro(null);
    setUltimoEnvio(null);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <View
        style={{
          padding: sizes.pad,
          paddingBottom: 6,
          width: '100%',
          maxWidth: 720,
          alignSelf: 'center',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <View style={{ flex: 1 }}>
          <T size={24} weight="800" accessibilityRole="header">Pré-triagem IA</T>
          <T size={14} color={colors.muted}>Orientação inicial. Não substitui consulta médica.</T>
        </View>
        {itens.length > 1 ? (
          <Pressable
            onPress={recomecar}
            accessibilityRole="button"
            accessibilityLabel="Limpar conversa"
            style={{
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.line,
              backgroundColor: colors.white,
            }}
          >
            <T size={14} weight="700" color={colors.primary}>Nova conversa</T>
          </Pressable>
        ) : null}
      </View>

      <KeyboardAvoidingView
        style={{
          flex: 1,
          width: '100%',
          maxWidth: 720,
          alignSelf: 'center',
        }}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <ScrollView
          ref={rolagem}
          contentContainerStyle={{ padding: sizes.pad, gap: 12 }}
          keyboardShouldPersistTaps="handled"
        >
          {itens.map((item, idx) =>
            item.tipo === 'resultado' ? (
              <BlocoResultado key={`res-${item.triagem.id}-${idx}`} triagem={item.triagem} navigation={navigation} />
            ) : (
              <Balao key={`msg-${idx}`} de={item.de}>{item.texto}</Balao>
            )
          )}
          {carregando ? (
            <Balao de="bot">
              <T color={colors.muted}>Analisando seu relato e buscando médicos disponíveis...</T>
            </Balao>
          ) : null}
          {erro ? (
            <ErrorView erro={erro} onRetry={() => ultimoEnvio && executarTriagem(ultimoEnvio)} />
          ) : null}
        </ScrollView>

        <View
          style={{
            padding: sizes.pad,
            paddingTop: 8,
            borderTopWidth: 1,
            borderTopColor: colors.line,
            backgroundColor: colors.white,
            gap: 8,
          }}
        >
          <Pressable
            onPress={() => setMostrarOpcoes((v) => !v)}
            accessibilityRole="button"
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2 }}
          >
            <T size={14} weight="700" color={colors.primary}>
              {mostrarOpcoes ? 'Ocultar detalhes opcionais' : '+ Informar duração ou intensidade (opcional)'}
            </T>
            <Icon name={mostrarOpcoes ? 'chevron-down' : 'chevron-up'} size={18} color={colors.primary} />
          </Pressable>

          {mostrarOpcoes ? (
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {DURACOES.map(([id, label]) => (
                  <Chip key={id} texto={label} ativo={duracao === id} onPress={() => setDuracao(duracao === id ? null : id)} />
                ))}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {INTENSIDADES.map(([n, label]) => (
                  <Chip key={n} texto={label} ativo={intensidade === n} onPress={() => setIntensidade(intensidade === n ? null : n)} />
                ))}
              </View>
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
            <TextInput
              value={texto}
              onChangeText={setTexto}
              onFocus={rolarParaFim}
              multiline
              editable={!carregando}
              placeholder="Ex.: dor de cabeça, pode ser gripe? Ou conte o que sente"
              placeholderTextColor="#6B7280"
              accessibilityLabel="Descreva o que sente ou faça uma pergunta de saúde"
              style={{
                flex: 1,
                minHeight: sizes.touch,
                maxHeight: 120,
                borderWidth: 2,
                borderColor: colors.line,
                borderRadius: 14,
                paddingHorizontal: 14,
                paddingVertical: 10,
                fontSize: sizes.text * scale,
                color: colors.text,
                backgroundColor: colors.white,
              }}
            />
            <Pressable
              onPress={enviar}
              disabled={carregando}
              accessibilityRole="button"
              accessibilityLabel="Enviar mensagem"
              style={{
                width: sizes.touch,
                height: sizes.touch,
                borderRadius: 14,
                backgroundColor: colors.primary,
                opacity: carregando ? 0.55 : 1,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="send" color={colors.white} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
