import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, onSessaoExpirada, setToken } from '../services/api';

const Ctx = createContext(null);
const CHAVE = 'caismed_sessao';

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [pronto, setPronto] = useState(false);
  const [aviso, setAviso] = useState('');

  const sair = useCallback(async (mensagem = '') => {
    setToken(null); setUsuario(null); setAviso(typeof mensagem === 'string' ? mensagem : '');
    await AsyncStorage.removeItem(CHAVE);
  }, []);

  useEffect(() => {
    onSessaoExpirada(() => sair('Sua sessão expirou. Entre de novo.'));
    (async () => {
      try {
        const salvo = JSON.parse((await AsyncStorage.getItem(CHAVE)) || 'null');
        if (salvo?.token) { setToken(salvo.token); const eu = await api.eu(); setUsuario({ ...salvo.usuario, ...eu, perfil: salvo.usuario.perfil }); }
      } catch (e) { setToken(null); await AsyncStorage.removeItem(CHAVE); }
      setPronto(true);
    })();
  }, [sair]);

  const guardar = async ({ token, usuario: u }) => {
    setToken(token); setAviso('');
    await AsyncStorage.setItem(CHAVE, JSON.stringify({ token, usuario: u }));
    setUsuario(u);
  };
  const entrar = async (perfil, login, senha) => guardar(await api.login({ perfil, login, senha }));
  const cadastrar = async (dados) => guardar(await api.registrar(dados));
  const atualizar = (parcial) => setUsuario((u) => ({ ...u, ...parcial }));

  const valor = useMemo(() => ({ usuario, pronto, aviso, entrar, cadastrar, sair, atualizar }), [usuario, pronto, aviso, sair]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
