// CameraManager — módulo central de câmera/microfone.
// Garante que exista apenas um stream ativo por vez, evitando conflitos
// e sempre liberando as tracks (MediaStreamTrack.stop()) quando não usadas.

import type { CameraFacing } from '../types';

class CameraManager {
  private stream: MediaStreamTrack[] = [];
  private currentStream: MediaStream | null = null;

  isSupported(): boolean {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  getCurrentStream(): MediaStream | null {
    return this.currentStream;
  }

  async start(facing: CameraFacing = 'user', withAudio = true): Promise<MediaStream> {
    if (!this.isSupported()) {
      throw new Error('Este navegador não oferece suporte a câmera (getUserMedia indisponível).');
    }

    // Sempre parar qualquer stream anterior antes de abrir um novo,
    // evitando múltiplas streams simultâneas.
    this.stop();

    const constraints: MediaStreamConstraints = {
      video: {
        facingMode: facing,
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      },
      audio: withAudio
        ? {
            echoCancellation: true,
            noiseSuppression: true
          }
        : false
    };

    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    this.currentStream = stream;
    this.stream = stream.getTracks();
    return stream;
  }

  stop(): void {
    this.stream.forEach((track) => {
      try {
        track.stop();
      } catch {
        // ignora
      }
    });
    this.stream = [];
    this.currentStream = null;
  }

  getVideoTrack(): MediaStreamTrack | undefined {
    return this.currentStream?.getVideoTracks()[0];
  }

  // Zoom nativo via constraints, quando suportado pelo dispositivo.
  // Retorna null quando o dispositivo não suporta zoom real — nunca simula.
  getZoomCapabilities(): { min: number; max: number; step: number } | null {
    const track = this.getVideoTrack();
    if (!track) return null;
    const caps = track.getCapabilities?.();
    // "zoom" não faz parte do lib.dom.d.ts padrão do TypeScript — acesso via cast controlado.
    const zoomCaps = (caps as unknown as { zoom?: { min: number; max: number; step: number } })?.zoom;
    if (!zoomCaps) return null;
    return zoomCaps;
  }

  async setZoom(value: number): Promise<boolean> {
    const track = this.getVideoTrack();
    if (!track) return false;
    const caps = this.getZoomCapabilities();
    if (!caps) return false;
    try {
      await track.applyConstraints({ advanced: [{ zoom: value } as unknown as MediaTrackConstraintSet] });
      return true;
    } catch {
      return false;
    }
  }
}

export const cameraManager = new CameraManager();

// Detecta o melhor mimeType suportado pelo MediaRecorder no navegador atual.
export function getSupportedMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4;codecs=h264,aac',
    'video/mp4'
  ];
  for (const type of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}
