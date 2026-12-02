import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon, Loading } from '../components';
import { colors } from '../theme';
import { useAuth } from '../context/Auth';
import { useA11y } from '../context/A11y';
import { CadastroScreen, LoginScreen } from '../screens/auth';
import { BuscarScreen, ConsultasScreen, DetalheConsultaScreen, InicioScreen, NotificacoesScreen, PerfilScreen } from '../screens/paciente';
import { AgendarScreen } from '../screens/agendar';
import { TriagemScreen } from '../screens/triagem';
import { AgendaProScreen } from '../screens/profissional';
import { AdminProfissionaisScreen, AdminTicketsScreen } from '../screens/admin';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const cabecalho = { headerStyle: { backgroundColor: colors.primary }, headerTintColor: colors.white, headerTitleStyle: { fontWeight: '800' }, contentStyle: { backgroundColor: colors.bg } };

// Controle de acesso por perfil: cada perfil só recebe as telas dele.
const ITENS_PACIENTE = [
  ['Inicio', InicioScreen, 'Início', 'home'],
  ['Buscar', BuscarScreen, 'Buscar', 'search'],
  ['Consultas', ConsultasScreen, 'Consultas', 'calendar'],
  ['Triagem', TriagemScreen, 'Triagem', 'chatbubbles'],
  ['Perfil', PerfilScreen, 'Perfil', 'person'],
];
const ITENS_PROFISSIONAL = [
  ['Agenda', AgendaProScreen, 'Agenda', 'calendar'],
  ['PerfilPro', PerfilScreen, 'Perfil', 'person'],
];
const ITENS_ADMIN = [
  ['ProfissionaisAdmin', AdminProfissionaisScreen, 'Profissionais', 'people'],
  ['TicketsAdmin', AdminTicketsScreen, 'Tickets', 'mail'],
  ['PerfilAdmin', PerfilScreen, 'Perfil', 'person'],
];

function Abas({ itens }) {
  const { scale } = useA11y();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 12 * Math.min(scale, 1.2), fontWeight: '700' },
        tabBarStyle: { minHeight: 66, paddingTop: 6, paddingBottom: 8, borderTopColor: colors.line },
      }}
    >
      {itens.map(([nome, comp, rotulo, icone]) => (
        <Tab.Screen key={nome} name={nome} component={comp} options={{ title: rotulo, tabBarAccessibilityLabel: rotulo, tabBarIcon: ({ color, focused }) => <Icon name={focused ? icone : `${icone}-outline`} size={26} color={color} /> }} />
      ))}
    </Tab.Navigator>
  );
}
const AbasPaciente = () => <Abas itens={ITENS_PACIENTE} />;
const AbasProfissional = () => <Abas itens={ITENS_PROFISSIONAL} />;
const AbasAdmin = () => <Abas itens={ITENS_ADMIN} />;

export default function Navegacao() {
  const { usuario, pronto } = useAuth();
  if (!pronto) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}><Loading texto="Abrindo o CaisMed..." /></SafeAreaView>;
  return (
    <NavigationContainer>
      {!usuario ? (
        <Stack.Navigator screenOptions={{ ...cabecalho, headerShown: false }}>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Cadastro" component={CadastroScreen} />
        </Stack.Navigator>
      ) : usuario.perfil === 'paciente' ? (
        <Stack.Navigator screenOptions={cabecalho}>
          <Stack.Screen name="Abas" component={AbasPaciente} options={{ headerShown: false }} />
          <Stack.Screen name="Agendar" component={AgendarScreen} options={{ title: 'Agendar consulta' }} />
          <Stack.Screen name="DetalheConsulta" component={DetalheConsultaScreen} options={{ title: 'Consulta' }} />
          <Stack.Screen name="Notificacoes" component={NotificacoesScreen} options={{ title: 'Notificações' }} />
        </Stack.Navigator>
      ) : usuario.perfil === 'admin' ? (
        <Stack.Navigator screenOptions={cabecalho}>
          <Stack.Screen name="Abas" component={AbasAdmin} options={{ headerShown: false }} />
        </Stack.Navigator>
      ) : (
        <Stack.Navigator screenOptions={cabecalho}>
          <Stack.Screen name="Abas" component={AbasProfissional} options={{ headerShown: false }} />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
}
