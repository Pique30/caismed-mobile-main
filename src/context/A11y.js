import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const Ctx = createContext({ scale: 1, setScale: () => {} });
export function A11yProvider({ children }) {
  const [scale, setScaleState] = useState(1);
  useEffect(() => { AsyncStorage.getItem('caismed_fonte').then((v) => v && setScaleState(Number(v))); }, []);
  const setScale = (v) => { setScaleState(v); AsyncStorage.setItem('caismed_fonte', String(v)); };
  return <Ctx.Provider value={{ scale, setScale }}>{children}</Ctx.Provider>;
}
export const useA11y = () => useContext(Ctx);
