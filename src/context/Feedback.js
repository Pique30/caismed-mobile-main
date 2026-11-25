// Avisos rápidos (toast) e janela de confirmação, iguais em Android, iOS e web.
import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { colors } from '../theme';
import { Button, T } from '../components';

const Ctx = createContext(null);
export function FeedbackProvider({ children }) {
  const [toast, setToast] = useState(null);
  const [dialogo, setDialogo] = useState(null);
  const timer = useRef(null);
  const aviso = useCallback((texto, tipo = 'ok') => {
    clearTimeout(timer.current); setToast({ texto, tipo }); timer.current = setTimeout(() => setToast(null), 4200);
  }, []);
  const confirmar = useCallback((titulo, texto, { ok = 'Confirmar', perigo = false } = {}) => new Promise((res) => setDialogo({ titulo, texto, ok, perigo, res })), []);
  const fechar = (v) => { dialogo.res(v); setDialogo(null); };
  return (
    <Ctx.Provider value={{ aviso, confirmar }}>
      {children}
      {toast && (
        <View style={s.toastBox} pointerEvents="none" accessibilityLiveRegion="polite">
          <View style={[s.toast, toast.tipo === 'erro' ? { backgroundColor: colors.err } : toast.tipo === 'ok' ? { backgroundColor: colors.ok } : null]}>
            <T color={colors.white} weight="700">{toast.texto}</T>
          </View>
        </View>
      )}
      <Modal visible={!!dialogo} transparent animationType="fade" onRequestClose={() => fechar(false)}>
        <Pressable style={s.fundo} onPress={() => fechar(false)}>
          <Pressable style={s.caixa} onPress={() => {}} accessibilityViewIsModal>
            <T size={20} weight="800">{dialogo?.titulo}</T>
            <T color={colors.muted} style={{ marginTop: 6 }}>{dialogo?.texto}</T>
            <View style={{ gap: 10, marginTop: 18 }}>
              <Button title={dialogo?.ok} variant={dialogo?.perigo ? 'danger' : 'primary'} onPress={() => fechar(true)} />
              <Button title="Voltar" variant="outline" onPress={() => fechar(false)} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </Ctx.Provider>
  );
}
export const useFeedback = () => useContext(Ctx);
const s = StyleSheet.create({
  toastBox: { position: 'absolute', left: 16, right: 16, bottom: 96, alignItems: 'center', zIndex: 99 },
  toast: { backgroundColor: colors.primaryDark, paddingHorizontal: 18, paddingVertical: 14, borderRadius: 14, maxWidth: 520, elevation: 6 },
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,.55)', justifyContent: 'center', padding: 22 },
  caixa: { backgroundColor: colors.surface, borderRadius: 20, padding: 22, maxWidth: 480, width: '100%', alignSelf: 'center' },
});
