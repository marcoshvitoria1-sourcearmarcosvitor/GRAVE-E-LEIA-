import { useEffect, useState } from 'react';

export type Orientation = 'portrait' | 'landscape';

function getOrientation(): Orientation {
  if (typeof window === 'undefined') return 'portrait';
  if (window.screen?.orientation?.type) {
    return window.screen.orientation.type.startsWith('landscape') ? 'landscape' : 'portrait';
  }
  return window.innerWidth > window.innerHeight ? 'landscape' : 'portrait';
}

// Hook que informa a orientação atual do dispositivo e reage a mudanças,
// permitindo que as telas de gravação adaptem o layout automaticamente.
export function useOrientation(): Orientation {
  const [orientation, setOrientation] = useState<Orientation>(getOrientation());

  useEffect(() => {
    const update = () => setOrientation(getOrientation());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    const so = window.screen?.orientation;
    so?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      so?.removeEventListener?.('change', update);
    };
  }, []);

  return orientation;
}
