import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

// Executa uma chamada e entrega { carregando, erro, dados, recarregar }.
// recarregarAoFocar: atualiza silenciosamente quando a tela volta ao foco, sem piscar loading.
export function useAsync(fn, deps = [], { recarregarAoFocar = false } = {}) {
  const [estado, setEstado] = useState({ carregando: true, erro: null, dados: null });
  const vivo = useRef(true);
  const temDados = useRef(false);
  const emAndamento = useRef(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    vivo.current = true;
    return () => { vivo.current = false; };
  }, []);

  const rodar = useCallback(async (silencioso = false) => {
    if (emAndamento.current) return;
    emAndamento.current = true;
    if (!silencioso && !temDados.current) {
      setEstado((e) => ({ ...e, carregando: true, erro: null }));
    }
    try {
      const dados = await fnRef.current();
      if (vivo.current) {
        temDados.current = true;
        setEstado({ carregando: false, erro: null, dados });
      }
    } catch (erro) {
      if (vivo.current) {
        setEstado((e) => ({ carregando: false, erro, dados: silencioso && temDados.current ? e.dados : null }));
      }
    } finally {
      emAndamento.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    if (!recarregarAoFocar) rodar(false);
  }, [rodar, recarregarAoFocar]);

  useFocusEffect(
    useCallback(() => {
      if (recarregarAoFocar) rodar(temDados.current);
    }, [rodar, recarregarAoFocar])
  );

  return { ...estado, recarregar: () => rodar(false) };
}
