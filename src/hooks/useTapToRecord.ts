import { useCallback, useRef } from 'react';

interface Options {
  onFirstTap: () => void; // iniciar
  onSecondTap: () => void; // pausar
  onThirdTap: () => void; // continuar (e volta a contar do zero)
  disabled?: boolean;
}

// Implementa a regra de toque da área da câmera:
// 1 toque = iniciar · 2 toques = pausar · 3 toques = continuar (reinicia o ciclo)
export function useTapToRecord({ onFirstTap, onSecondTap, onThirdTap, disabled }: Options) {
  const countRef = useRef(0);

  const handleTap = useCallback(() => {
    if (disabled) return;
    countRef.current += 1;
    const n = countRef.current;
    if (n === 1) onFirstTap();
    else if (n === 2) onSecondTap();
    else {
      onThirdTap();
      countRef.current = 0;
    }
  }, [disabled, onFirstTap, onSecondTap, onThirdTap]);

  const reset = useCallback(() => {
    countRef.current = 0;
  }, []);

  return { handleTap, reset };
}
