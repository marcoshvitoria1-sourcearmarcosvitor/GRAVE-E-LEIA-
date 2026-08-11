import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { cameraManager } from '../lib/cameraManager';
import type { CameraFacing } from '../types';

export interface UseCameraResult {
  videoRef: React.RefObject<HTMLVideoElement>;
  stream: MediaStream | null;
  error: string | null;
  facing: CameraFacing;
  switchCamera: () => Promise<void>;
  zoomSupported: boolean;
  zoom: number;
  setZoom: (value: number) => void;
  zoomRange: { min: number; max: number; step: number } | null;
  permissionDenied: boolean;
  restart: () => Promise<void>;
}

// Hook responsável por inicializar/parar a câmera de forma segura,
// sempre liberando o stream anterior. Não solicita permissão de forma
// desnecessária e trata erros com mensagens amigáveis.
export function useCamera(initialFacing: CameraFacing = 'user', withAudio = true): UseCameraResult {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [facing, setFacing] = useState<CameraFacing>(initialFacing);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [zoomRange, setZoomRange] = useState<{ min: number; max: number; step: number } | null>(null);
  const [zoom, setZoomState] = useState(1);

  const start = useCallback(async (f: CameraFacing) => {
    setError(null);
    setPermissionDenied(false);
    try {
      const s = await cameraManager.start(f, withAudio);
      setStream(s);
      if (videoRef.current) {
        videoRef.current.srcObject = s;
        await videoRef.current.play().catch(() => {});
      }
      const caps = cameraManager.getZoomCapabilities();
      setZoomRange(caps);
      setZoomState(1);
    } catch (err) {
      const e = err as DOMException;
      if (e?.name === 'NotAllowedError') {
        setPermissionDenied(true);
        setError('Permissão de câmera/microfone negada. Ative o acesso nas configurações do navegador para gravar.');
      } else if (e?.name === 'NotFoundError') {
        setError('Nenhuma câmera foi encontrada neste dispositivo.');
      } else {
        setError('Não foi possível acessar a câmera. Verifique as permissões e tente novamente.');
      }
    }
  }, [withAudio]);

  useEffect(() => {
    start(facing);
    return () => {
      cameraManager.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchCamera = useCallback(async () => {
    const next: CameraFacing = facing === 'user' ? 'environment' : 'user';
    setFacing(next);
    await start(next);
  }, [facing, start]);

  const restart = useCallback(async () => {
    await start(facing);
  }, [facing, start]);

  const setZoom = useCallback((value: number) => {
    setZoomState(value);
    cameraManager.setZoom(value);
  }, []);

  return {
    videoRef,
    stream,
    error,
    facing,
    switchCamera,
    zoomSupported: !!zoomRange,
    zoom,
    setZoom,
    zoomRange,
    permissionDenied,
    restart
  };
}
