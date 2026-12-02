import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, View } from 'react-native';
import { Button, Field, Icon, Screen, Segmented, T, Titulo } from '../components';
import { colors } from '../theme';
import { useAuth } from '../context/Auth';
import { useFeedback } from '../context/Feedback';
import { api } from '../services/api';
import { USE_MOCK } from '../config';
import { cpfValido, dataBRparaISO, dataValida, emailValido, maskCPF, maskData, maskTel, soDigitos } from '../utils';

const Faixa = ({ tipo = 'erro', children }) => (
  <View
    accessibilityLiveRegion="assertive"
    style={{
      backgroundColor: tipo === 'erro' ? colors.errBg : tipo === 'ok' ? colors.okBg : colors.warnBg,
      borderRadius: 14,
      padding: 14,
      marginBottom: 14,
      flexDirection: 'row',
      gap: 10,
    }}
  >
    <Icon
      name={tipo === 'erro' ? 'alert-circle' : tipo === 'ok' ? 'checkmark-circle' : 'information-circle'}
      color={tipo === 'erro' ? colors.err : tipo === 'ok' ? colors.ok : colors.warn}
    />
    <T style={{ flex: 1 }} weight="700" color={tipo === 'erro' ? colors.err : tipo === 'ok' ? colors.ok : colors.warn}>
      {children}
    </T>
  </View>
);

function Marca({ onTapLogo }) {
  return (
    <Pressable onPress={onTapLogo} style={{ alignItems: 'center', marginTop: 8, marginBottom: 22 }}>
      <View style={{ width: 72, height: 72, borderRadius: 20, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="medkit" size={40} color={colors.white} />
      </View>
      <T size={28} weight="800" color={colors.primary} style={{ marginTop: 10 }}>CaisMed</T>
      <T color={colors.muted}>Saúde na Palma da Mão</T>
    </Pressable>
  );
}

function EsqueciSenhaModal({ visivel, perfil, identificadorInicial, onFechar }) {
  const [identificador, setIdentificador] = useState(identificadorInicial || '');
  const [observacao, setObservacao] = useState('');
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [enviando, setEnviando] = useState(false);

  React.useEffect(() => {
    if (visivel) {
      setIdentificador(identificadorInicial || '');
      setObservacao('');
      setErro('');
      setSucesso('');
    }
  }, [visivel, identificadorInicial, perfil]);

  const ehPaciente = perfil === 'paciente';

  const enviar = async () => {
    const limpo = identificador.trim();
    if (ehPaciente ? !cpfValido(limpo) : soDigitos(limpo).length < 2) {
      setErro(ehPaciente ? 'Informe um CPF válido (11 números).' : 'Informe sua matrícula.');
      return;
    }
    setErro('');
    setEnviando(true);
    try {
      const res = await api.esqueciSenha({
        perfil,
        identificador: ehPaciente ? soDigitos(limpo) : limpo,
        observacao: observacao.trim(),
      });
      setSucesso(res?.message || 'Solicitação enviada ao administrador.');
    } catch (e) {
      setErro(e.message || 'Não foi possível enviar a solicitação.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={onFechar}>
      <Pressable
        style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 }}
        onPress={onFechar}
      >
        <Pressable
          onPress={() => {}}
          accessibilityViewIsModal
          style={{
            backgroundColor: colors.surface,
            borderRadius: 20,
            padding: 20,
            maxWidth: 480,
            width: '100%',
            alignSelf: 'center',
          }}
        >
          <T size={21} weight="800" style={{ marginBottom: 4 }}>Recuperar senha</T>
          <T size={15} color={colors.muted} style={{ marginBottom: 14 }}>
            Envie um pedido de recuperação ({ehPaciente ? 'Paciente' : 'Profissional'}). O administrador validará e enviará uma senha temporária para o seu e-mail cadastrado.
          </T>

          {sucesso ? (
            <View>
              <Faixa tipo="ok">{sucesso}</Faixa>
              <Button title="Entendi" onPress={onFechar} />
            </View>
          ) : (
            <View>
              {erro ? <Faixa tipo="erro">{erro}</Faixa> : null}
              {ehPaciente ? (
                <Field
                  label="Seu CPF"
                  value={identificador}
                  onChangeText={setIdentificador}
                  mask={maskCPF}
                  keyboardType="number-pad"
                  placeholder="000.000.000-00"
                />
              ) : (
                <Field
                  label="Sua matrícula"
                  value={identificador}
                  onChangeText={setIdentificador}
                  keyboardType="number-pad"
                  placeholder="Ex.: 2001"
                />
              )}
              <Field
                label="Observação (opcional)"
                value={observacao}
                onChangeText={setObservacao}
                placeholder="Ex.: Esqueci minha senha de acesso"
                multiline
              />
              <Button title="Enviar Solicitação" onPress={enviar} loading={enviando} />
              <Button title="Cancelar" variant="outline" onPress={onFechar} disabled={enviando} style={{ marginTop: 10 }} />
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function LoginScreen({ navigation }) {
  const { entrar, aviso: avisoSessao } = useAuth();
  const { aviso: mostrarToast } = useFeedback();
  const [perfil, setPerfil] = useState('paciente');
  const [mostrarAdmin, setMostrarAdmin] = useState(false);
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [modalEsqueci, setModalEsqueci] = useState(false);
  const toquesLogo = useRef({ count: 0, last: 0 });

  // Gesto discreto: 5 toques rápidos no logo revelam/ocultam a aba Admin
  const aoTocarLogo = () => {
    const agora = Date.now();
    const dentroJanela = agora - toquesLogo.current.last < 1500;
    const prox = dentroJanela ? toquesLogo.current.count + 1 : 1;
    toquesLogo.current = { count: prox, last: agora };
    if (prox >= 5) {
      toquesLogo.current = { count: 0, last: 0 };
      const proximoEstado = !mostrarAdmin;
      setMostrarAdmin(proximoEstado);
      setPerfil(proximoEstado ? 'admin' : 'paciente');
      setLogin('');
      setSenha('');
      setErros({});
      setErroGeral('');
      mostrarToast(proximoEstado ? 'Acesso administrativo liberado.' : 'Acesso administrativo ocultado.', 'ok');
    }
  };

  const opcoesPerfil = mostrarAdmin
    ? [
        { id: 'paciente', label: 'Paciente' },
        { id: 'profissional', label: 'Profissional' },
        { id: 'admin', label: 'Admin' },
      ]
    : [
        { id: 'paciente', label: 'Paciente' },
        { id: 'profissional', label: 'Profissional' },
      ];

  const enviar = async (l = login, s = senha, p = perfil) => {
    const loginLimpo = String(l || '').trim();
    const e = {};
    if (p === 'paciente') {
      if (!cpfValido(loginLimpo)) e.login = 'CPF inválido. Confira os 11 números.';
    } else if (p === 'admin') {
      if (!emailValido(loginLimpo)) e.login = 'Informe um e-mail de administrador válido.';
    } else if (!soDigitos(loginLimpo)) {
      e.login = 'Informe a matrícula.';
    }
    if (!s) e.senha = 'Informe a senha.';
    setErros(e);
    setErroGeral('');
    if (Object.keys(e).length) return;
    setCarregando(true);
    try {
      await entrar(p, loginLimpo, s);
    } catch (err) {
      setErroGeral(err.message);
    } finally {
      setCarregando(false);
    }
  };

  const demo = () => {
    const d =
      perfil === 'admin'
        ? ['admin@caismed.com.br', 'admin123']
        : perfil === 'profissional'
          ? ['2001', 'caismed123']
          : ['390.533.447-05', '123456'];
    setLogin(d[0]);
    setSenha(d[1]);
    enviar(d[0], d[1], perfil);
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior="padding">
        <Marca onTapLogo={aoTocarLogo} />
        <Titulo>Acesse sua conta</Titulo>
        {avisoSessao ? <Faixa tipo="aviso">{avisoSessao}</Faixa> : null}
        <View style={{ marginVertical: 12 }}>
          <Segmented
            opcoes={opcoesPerfil}
            valor={perfil}
            onChange={(p) => {
              setPerfil(p);
              setLogin('');
              setSenha('');
              setErros({});
              setErroGeral('');
            }}
          />
        </View>
        {erroGeral ? <Faixa>{erroGeral}</Faixa> : null}
        {perfil === 'paciente' ? (
          <Field label="CPF" value={login} onChangeText={setLogin} mask={maskCPF} keyboardType="number-pad" placeholder="000.000.000-00" error={erros.login} />
        ) : perfil === 'admin' ? (
          <Field label="E-mail do administrador" value={login} onChangeText={setLogin} keyboardType="email-address" placeholder="admin@caismed.com.br" error={erros.login} />
        ) : (
          <Field label="Matrícula" value={login} onChangeText={setLogin} keyboardType="number-pad" placeholder="Ex.: 2001" error={erros.login} />
        )}
        <Field label="Senha" value={senha} onChangeText={setSenha} secure error={erros.senha} onSubmitEditing={() => enviar()} returnKeyType="go" />
        <Button title="Entrar" onPress={() => enviar()} loading={carregando} />

        {perfil !== 'admin' ? (
          <Pressable
            onPress={() => setModalEsqueci(true)}
            accessibilityRole="button"
            style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 8 }}
          >
            <T color={colors.muted} weight="700" size={15}>Esqueci minha senha</T>
          </Pressable>
        ) : null}

        {USE_MOCK ? <Button title="Entrar com a Conta de Demonstração" variant="outline" onPress={demo} disabled={carregando} style={{ marginTop: 8 }} /> : null}
        {perfil === 'paciente' ? (
          <Pressable onPress={() => navigation.navigate('Cadastro')} accessibilityRole="link" style={{ minHeight: 56, alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
            <T color={colors.primary} weight="800">Não tem conta? Criar conta</T>
          </Pressable>
        ) : null}
        {USE_MOCK ? <T size={14} color={colors.muted} style={{ textAlign: 'center', marginTop: 8 }}>Modo de demonstração: os dados ficam só neste aparelho.</T> : null}
      </KeyboardAvoidingView>

      <EsqueciSenhaModal
        visivel={modalEsqueci}
        perfil={perfil === 'profissional' ? 'profissional' : 'paciente'}
        identificadorInicial={login}
        onFechar={() => setModalEsqueci(false)}
      />
    </Screen>
  );
}

export function CadastroScreen({ navigation }) {
  const { cadastrar } = useAuth();
  const [f, setF] = useState({ nome: '', cpf: '', nascimento: '', telefone: '', email: '', senha: '', senha2: '' });
  const [aceite, setAceite] = useState(false);
  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState('');
  const [carregando, setCarregando] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  const enviar = async () => {
    const e = {};
    if (f.nome.trim().split(' ').filter(Boolean).length < 2) e.nome = 'Digite nome e sobrenome.';
    if (!cpfValido(f.cpf)) e.cpf = 'CPF inválido. Confira os 11 números.';
    if (!dataValida(dataBRparaISO(f.nascimento))) e.nascimento = 'Data inválida. Use dia/mês/ano, por exemplo 12/04/1958.';
    if (soDigitos(f.telefone).length < 10) e.telefone = 'Telefone incompleto. Inclua o DDD.';
    if (!emailValido(f.email)) e.email = 'E-mail inválido. Exemplo: nome@email.com';
    if (f.senha.length < 6) e.senha = 'Use pelo menos 6 caracteres.';
    if (f.senha2 !== f.senha) e.senha2 = 'As senhas não são iguais.';
    if (!aceite) e.aceite = 'Aceite os termos para continuar.';
    setErros(e); setErroGeral('');
    if (Object.keys(e).length) return;
    setCarregando(true);
    try { await cadastrar({ nome: f.nome.trim(), cpf: soDigitos(f.cpf), nascimento: dataBRparaISO(f.nascimento), telefone: f.telefone, email: f.email.trim(), senha: f.senha, aceiteLGPD: true }); }
    catch (err) { setErroGeral(err.message); }
    finally { setCarregando(false); }
  };

  return (
    <Screen>
      <Titulo>Criar conta</Titulo>
      <T color={colors.muted} style={{ marginBottom: 16 }}>Preencha seus dados. Leva menos de 2 minutos.</T>
      {erroGeral ? <Faixa>{erroGeral}</Faixa> : null}
      <Field label="Nome completo" value={f.nome} onChangeText={set('nome')} autoCapitalize="words" error={erros.nome} />
      <Field label="CPF" value={f.cpf} onChangeText={set('cpf')} mask={maskCPF} keyboardType="number-pad" placeholder="000.000.000-00" error={erros.cpf} />
      <Field label="Data de nascimento" value={f.nascimento} onChangeText={set('nascimento')} mask={maskData} keyboardType="number-pad" placeholder="dd/mm/aaaa" error={erros.nascimento} />
      <Field label="Telefone com DDD" value={f.telefone} onChangeText={set('telefone')} mask={maskTel} keyboardType="phone-pad" placeholder="(81) 99999-9999" error={erros.telefone} />
      <Field label="E-mail" value={f.email} onChangeText={set('email')} keyboardType="email-address" error={erros.email} />
      <Field label="Senha" value={f.senha} onChangeText={set('senha')} secure hint="Pelo menos 6 caracteres." error={erros.senha} />
      <Field label="Repetir a senha" value={f.senha2} onChangeText={set('senha2')} secure error={erros.senha2} />
      <Pressable onPress={() => setAceite(!aceite)} accessibilityRole="checkbox" accessibilityState={{ checked: aceite }} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: 56, paddingVertical: 6 }}>
        <View style={{ width: 32, height: 32, borderRadius: 8, borderWidth: 2, borderColor: colors.primary, backgroundColor: aceite ? colors.primary : colors.white, alignItems: 'center', justifyContent: 'center' }}>{aceite ? <Icon name="checkmark" color={colors.white} size={22} /> : null}</View>
        <T style={{ flex: 1 }}>Li e aceito os termos de uso e o tratamento dos meus dados de saúde, conforme a LGPD.</T>
      </Pressable>
      {erros.aceite ? <T color={colors.err} weight="700" size={15}>{erros.aceite}</T> : null}
      <Button title="Criar Conta" onPress={enviar} loading={carregando} style={{ marginTop: 14 }} />
      <Button title="Já tenho conta" variant="outline" onPress={() => navigation.goBack()} style={{ marginTop: 12 }} />
    </Screen>
  );
}
