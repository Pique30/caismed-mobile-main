// Lembretes de consulta: notificação local 24 horas antes (ou 1 hora antes, se faltar menos de 24h).
// Funciona no Android e no iOS. Na web é ignorado.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

let pronto = false;
async function preparar() {
  if (Platform.OS === 'web') return false;
  if (pronto) return true;
  try {
    Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }) });
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    pronto = status === 'granted';
  } catch (e) { pronto = false; }
  return pronto;
}
export async function cancelarLembrete(id) {
  try { if (Platform.OS !== 'web') await Notifications.cancelScheduledNotificationAsync(`consulta-${id}`); } catch (e) { /* ignora */ }
}
export async function agendarLembrete(consulta) {
  try {
    if (!(await preparar())) return;
    const alvo = new Date(`${consulta.data}T${consulta.hora}:00`);
    let quando = new Date(alvo.getTime() - 24 * 36e5);
    if (quando <= new Date()) quando = new Date(alvo.getTime() - 36e5);
    if (quando <= new Date()) return;
    await cancelarLembrete(consulta.id);
    await Notifications.scheduleNotificationAsync({ identifier: `consulta-${consulta.id}`, content: { title: 'Lembrete de consulta', body: `${consulta.especialidadeNome || 'Consulta'} em ${consulta.data.split('-').reverse().join('/')} às ${consulta.hora}, ${consulta.clinica?.nome || ''}.` }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: quando } });
  } catch (e) { /* lembrete é um extra: nunca derruba o app */ }
}
