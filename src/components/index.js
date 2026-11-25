import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, sizes } from '../theme';
import { useA11y } from '../context/A11y';
import { iniciais } from '../utils';

// Texto que respeita o tamanho de fonte escolhido pelo usuário (Normal, Grande, Muito grande).
export function T({ size = sizes.text, weight = '400', color = colors.text, style, children, ...rest }) {
  const { scale } = useA11y();
  return <Text {...rest} style={[{ fontSize: size * scale, fontWeight: weight, color, lineHeight: size * scale * 1.35 }, style]}>{children}</Text>;
}

export function Icon({ name, size = 24, color = colors.primary }) {
  return <Ionicons name={name} size={size} color={color} accessibilityElementsHidden importantForAccessibility="no" />;
}

const VARIANTES = {
  primary: { bg: colors.primary, fg: colors.white, borda: colors.primary },
  outline: { bg: 'transparent', fg: colors.primary, borda: colors.line },
  danger: { bg: colors.err, fg: colors.white, borda: colors.err },
  dangerOutline: { bg: 'transparent', fg: colors.err, borda: colors.err },
  light: { bg: colors.white, fg: colors.primary, borda: colors.white },
};
export function Button({ title, onPress, variant = 'primary', loading = false, disabled = false, icon, style, small = false }) {
  const v = VARIANTES[variant];
  const off = disabled || loading;
  return (
    <Pressable
      onPress={off ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: off, busy: loading }}
      style={({ pressed }) => [s.btn, small && { minHeight: 48, paddingHorizontal: 14 }, { backgroundColor: v.bg, borderColor: v.borda, opacity: off ? 0.55 : pressed ? 0.85 : 1 }, style]}
    >
      {loading ? <ActivityIndicator color={v.fg} /> : (
        <View style={s.rowC}>
          {icon ? <Icon name={icon} size={22} color={v.fg} /> : null}
          <T color={v.fg} weight="800" style={{ textAlign: 'center' }}>{title}</T>
        </View>
      )}
    </Pressable>
  );
}

export function Field({ label, value, onChangeText, error, hint, secure, mask, keyboardType, placeholder, autoCapitalize = 'none', multiline, editable = true, maxLength, onSubmitEditing, returnKeyType }) {
  const { scale } = useA11y();
  const [ver, setVer] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      <T weight="700" style={{ marginBottom: 6 }}>{label}</T>
      <View>
        <TextInput
          value={value}
          onChangeText={(t) => onChangeText(mask ? mask(t) : t)}
          secureTextEntry={secure && !ver}
          keyboardType={keyboardType}
          placeholder={placeholder}
          placeholderTextColor="#6B7280"
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          multiline={multiline}
          editable={editable}
          maxLength={maxLength}
          onSubmitEditing={onSubmitEditing}
          returnKeyType={returnKeyType}
          accessibilityLabel={label}
          accessibilityHint={hint}
          style={[s.input, { fontSize: sizes.text * scale, minHeight: sizes.touch, paddingRight: secure ? 92 : 14 }, multiline && { minHeight: 110, textAlignVertical: 'top' }, error && { borderColor: colors.err }, !editable && { backgroundColor: colors.pale }]}
        />
        {secure ? (
          <Pressable onPress={() => setVer(!ver)} accessibilityRole="button" accessibilityLabel={ver ? 'Ocultar senha' : 'Mostrar senha'} style={s.ver} hitSlop={8}>
            <T color={colors.primary} weight="800" size={15}>{ver ? 'Ocultar' : 'Mostrar'}</T>
          </Pressable>
        ) : null}
      </View>
      {hint && !error ? <T size={14} color={colors.muted} style={{ marginTop: 4 }}>{hint}</T> : null}
      {error ? <T size={15} color={colors.err} weight="700" style={{ marginTop: 4 }} accessibilityLiveRegion="polite">{error}</T> : null}
    </View>
  );
}

export function Card({ children, style, onPress, accessibilityLabel }) {
  const corpo = [s.card, style];
  if (onPress) return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={({ pressed }) => [...corpo, pressed && { backgroundColor: colors.pale }]}>{children}</Pressable>;
  return <View style={corpo}>{children}</View>;
}

const BADGES = { ok: [colors.okBg, colors.ok], warn: [colors.warnBg, colors.warn], err: [colors.errBg, colors.err], info: [colors.pale, colors.primary], mute: ['#EEF0F6', colors.muted] };
export function Badge({ texto, tipo = 'info' }) {
  const [bg, fg] = BADGES[tipo];
  return <View style={[s.badge, { backgroundColor: bg }]}><T size={14} weight="800" color={fg}>{texto}</T></View>;
}
export const STATUS_CONSULTA = { agendada: ['Agendada', 'info'], concluida: ['Concluída', 'ok'], cancelada: ['Cancelada', 'err'], faltou: ['Faltou', 'err'] };
export const BadgeStatus = ({ status }) => <Badge texto={(STATUS_CONSULTA[status] || [status])[0]} tipo={(STATUS_CONSULTA[status] || [0, 'mute'])[1]} />;

export function Chip({ texto, ativo, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!ativo }} accessibilityLabel={texto} style={[s.chip, ativo && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
      <T weight="700" color={ativo ? colors.white : colors.text}>{texto}</T>
    </Pressable>
  );
}

export function Segmented({ opcoes, valor, onChange }) {
  return (
    <View style={s.seg} accessibilityRole="tablist">
      {opcoes.map((o) => (
        <Pressable key={o.id} onPress={() => onChange(o.id)} accessibilityRole="tab" accessibilityState={{ selected: valor === o.id }} style={[s.segBtn, valor === o.id && { backgroundColor: colors.primary }]}>
          <T weight="800" size={15} color={valor === o.id ? colors.white : colors.text} style={{ textAlign: 'center' }}>{o.label}</T>
        </Pressable>
      ))}
    </View>
  );
}

export function Avatar({ nome, size = 48 }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.pale, alignItems: 'center', justifyContent: 'center' }}><T weight="800" color={colors.primary} size={size * 0.36}>{iniciais(nome)}</T></View>;
}

export function Linha({ rotulo, valor }) {
  return <View style={s.linha}><T weight="700" style={{ flex: 1 }}>{rotulo}</T><T style={{ flex: 1.4, textAlign: 'right' }}>{valor}</T></View>;
}

export function Titulo({ children, style }) { return <T size={24} weight="800" color={colors.text} style={[{ marginBottom: 6 }, style]} accessibilityRole="header">{children}</T>; }
export function Subtitulo({ children, style }) { return <T size={19} weight="800" style={[{ marginTop: 22, marginBottom: 10 }, style]} accessibilityRole="header">{children}</T>; }

// ---- Estados de tela: carregando, erro, vazio ----
export function Loading({ texto = 'Carregando...' }) {
  return <View style={s.centro} accessibilityLiveRegion="polite"><ActivityIndicator size="large" color={colors.primary} /><T color={colors.muted} style={{ marginTop: 12 }}>{texto}</T></View>;
}
export function ErrorView({ erro, onRetry }) {
  const semRede = erro?.code === 'REDE';
  return (
    <View style={s.centro} accessibilityLiveRegion="assertive">
      <Icon name={semRede ? 'cloud-offline-outline' : 'alert-circle-outline'} size={44} color={colors.err} />
      <T weight="800" size={19} style={{ marginTop: 10, textAlign: 'center' }}>{semRede ? 'Sem conexão' : 'Algo deu errado'}</T>
      <T color={colors.muted} style={{ textAlign: 'center', marginTop: 4, marginBottom: 16 }}>{erro?.message || 'Tente de novo em instantes.'}</T>
      {onRetry ? <Button title="Tentar de Novo" onPress={onRetry} icon="refresh" /> : null}
    </View>
  );
}
export function EmptyView({ titulo, texto, children }) {
  return (
    <View style={s.vazio}>
      <T weight="800" size={18} style={{ textAlign: 'center' }}>{titulo}</T>
      {texto ? <T color={colors.muted} style={{ textAlign: 'center', marginTop: 4 }}>{texto}</T> : null}
      {children ? <View style={{ marginTop: 14 }}>{children}</View> : null}
    </View>
  );
}
// Mostra carregando, erro ou o conteúdo, conforme o estado do useAsync
export function Estado({ estado, vazio, children }) {
  if (estado.carregando && !estado.dados) return <Loading />;
  if (estado.erro) return <ErrorView erro={estado.erro} onRetry={estado.recarregar} />;
  if (vazio && estado.dados && !estado.dados.length) return vazio;
  return children(estado.dados);
}

export function Screen({ children, scroll = true, style, contentStyle, edges = ['top'] }) {
  return (
    <SafeAreaView style={[{ flex: 1, backgroundColor: colors.bg }, style]} edges={edges}>
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[{ padding: sizes.pad, paddingBottom: 40, width: '100%', maxWidth: 720, alignSelf: 'center' }, contentStyle]}>{children}</ScrollView> : <View style={[{ flex: 1, padding: sizes.pad, width: '100%', maxWidth: 720, alignSelf: 'center' }, contentStyle]}>{children}</View>}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  btn: { minHeight: sizes.touch, borderRadius: 14, borderWidth: 2, paddingHorizontal: 18, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
  rowC: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { backgroundColor: colors.white, borderWidth: 2, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, color: colors.text },
  ver: { position: 'absolute', right: 8, top: 0, bottom: 0, justifyContent: 'center', paddingHorizontal: 8, minWidth: 64, alignItems: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: sizes.radius, borderWidth: 1, borderColor: colors.line, padding: 16 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 99 },
  chip: { minHeight: 48, paddingHorizontal: 16, borderRadius: 99, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  seg: { flexDirection: 'row', backgroundColor: colors.white, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 4, gap: 4 },
  segBtn: { flex: 1, minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  linha: { flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.pale },
  centro: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  vazio: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.line, borderRadius: sizes.radius, padding: 24, alignItems: 'center' },
});
