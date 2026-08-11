import { useCallback, useRef, useState } from 'react';
import { getSupportedMimeType } from '../lib/cameraManager';
import type { RecordingState } from '../types';

export interface UseRecorderResult {
  state: RecordingState;
  start: (source: MediaStream | HTMLCanvasElement, fps?: number) => void;
  pause: () => void;
  resume: () => void;
  stop: () => Promise<{ blob: Blob; mimeType: string; durationSec: number } | null>;
  error: string | null;
  elapsedSec: number;
}

// Hook responsável por gerenciar o ciclo de gravação com MediaRecorder,
// aceitando tanto um MediaStream (câmera) quanto um HTMLCanvasElement
// (usado em Apresentação e Gravar Meio a Meio, quando é preciso combinar fontes).
export function useRecorder(): UseRecorderResult {
  const [state, setState] = useState<RecordingState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mimeTypeRef = useRef<string>('');
  const startTimeRef = useRef<number>(0);
  const pausedAccumRef = useRef<number>(0);
  const pauseStartRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const canvasStreamRef = useRef<MediaStream | null>(null);

  const tick = useCallback(() => {
    const now = Date.now();
    const elapsed = (now - startTimeRef.current - pausedAccumRef.current) / 1000;
    setElapsedSec(Math.max(0, elapsed));
  }, []);

  const start = useCallback((source: MediaStream | HTMLCanvasElement, fps = 30) => {
    setError(null);
    chunksRef.current = [];
    pausedAccumRef.current = 0;

    let mediaStream: MediaStream;
    if (source instanceof HTMLCanvasElement) {
      mediaStream = source.captureStream(fps);
      canvasStreamRef.current = mediaStream;
    } else {
      mediaStream = source;
    }

    const mimeType = getSupportedMimeType();
    mimeTypeRef.current = mimeType;

    if (typeof MediaRecorder === 'undefined') {
      setError('Este navegador não é compatível com gravação (MediaRecorder indisponível).');
      return;
    }

    try {
      const recorder = mimeType
        ? new MediaRecorder(mediaStream, { mimeType })
        : new MediaRecorder(mediaStream);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onerror = () => {
        setError('Ocorreu um erro durante a gravação.');
      };

      recorder.start(1000);
      recorderRef.current = recorder;
      startTimeRef.current = Date.now();
      setState('recording');
      timerRef.current = window.setInterval(tick, 250);
    } catch {
      setError('Não foi possível iniciar a gravação neste navegador.');
    }
  }, [tick]);

  const pause = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state === 'recording') {
      recorder.pause();
      pauseStartRef.current = Date.now();
      setState('paused');
    }
  }, []);

  const resume = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state === 'paused') {
      pausedAccumRef.current += Date.now() - pauseStartRef.current;
      recorder.resume();
      setState('recording');
    }
  }, []);

  const stop = useCallback((): Promise<{ blob: Blob; mimeType: string; durationSec: number } | null> => {
    return new Promise((resolve) => {
      const recorder = recorderRef.current;
      if (!recorder) {
        resolve(null);
        return;
      }
      recorder.onstop = () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const mimeType = mimeTypeRef.current || 'video/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const durationSec = (Date.now() - startTimeRef.current - pausedAccumRef.current) / 1000;
        setState('stopped');
        recorderRef.current = null;
        resolve({ blob, mimeType, durationSec });
      };
      try {
        if (recorder.state !== 'inactive') recorder.stop();
        else resolve(null);
      } catch {
        resolve(null);
      }
    });
  }, []);

  return { state, start, pause, resume, stop, error, elapsedSec };
}
