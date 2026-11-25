import React, { useState } from 'react';
import { View } from 'react-native';
import { Button, EmptyView, Estado, Screen, Segmented, Titulo, T } from '../components';
import { colors } from '../theme';
import { api } from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../context/Auth';
import { useFeedback } from '../context/Feedback';
import { fmtData, hojeISO } from '../utils';
import { CartaoConsulta } from './paciente';

// Perfil "profissional": vê a própria agenda e marca o resultado de cada consulta.
export function AgendaProScreen() {
  const { usuario } = useAuth();
  const { aviso, confirmar } = useFeedback();
  const [aba, setAba] = useState('hoje');
  const consultas = useAsync(() => api.consultas(), [], { recarregarAoFocar: true });
  const mudar = async (c, status, titulo) => {
    if (!(await confirmar(titulo, `${c.paciente?.nome}, ${fmtData(c.data)} às ${c.hora}.`, { ok: 'Confirmar' }))) return;
    try { await api.mudarStatus(c.id, status); aviso('Consulta atualizada.', 'ok'); consultas.recarregar(); }
    catch (e) { aviso(e.message, 'erro'); }
  };
  return (
    <Screen>
      <Titulo>Minha agenda</Titulo>
      <T color={colors.muted} style={{ marginBottom: 12 }}>{usuario.nome}</T>
      <Segmented opcoes={[{ id: 'hoje', label: 'Hoje' }, { id: 'prox', label: 'Próximas' }, { id: 'hist', label: 'Histórico' }]} valor={aba} onChange={setAba} />
      <View style={{ gap: 10, marginTop: 14 }}>
        <Estado estado={consultas}>
          {(l) => {
            const hoje = hojeISO();
            const lista = aba === 'hoje' ? l.filter((c) => c.data === hoje && c.status !== 'cancelada') : aba === 'prox' ? l.filter((c) => c.data > hoje && c.status === 'agendada') : l.filter((c) => c.data < hoje || ['concluida', 'cancelada', 'faltou'].includes(c.status)).reverse();
            return lista.length ? lista.map((c) => (
              <View key={c.id} style={{ gap: 8 }}>
                <CartaoConsulta c={c} perfil="profissional" />
                {c.status === 'agendada' && c.data <= hoje ? (
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    <Button small icon="checkmark" title="Concluir Atendimento" onPress={() => mudar(c, 'concluida', 'Concluir atendimento?')} />
                    <Button small variant="dangerOutline" icon="close" title="Paciente Faltou" onPress={() => mudar(c, 'faltou', 'Registrar falta?')} />
                  </View>
                ) : null}
              </View>
            )) : <EmptyView titulo={aba === 'hoje' ? 'Nenhum paciente hoje' : 'Nada por aqui'} texto="As consultas aparecem aqui quando houver." />;
          }}
        </Estado>
      </View>
    </Screen>
  );
}
