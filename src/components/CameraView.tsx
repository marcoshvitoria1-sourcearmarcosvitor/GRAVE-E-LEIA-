import type { RefObject } from 'react';

interface Props {
  videoRef: RefObject<HTMLVideoElement>;
  mirror?: boolean;
  error?: string | null;
}

// Exibe o preview da câmera. Em caso de erro (permissão negada, câmera
// indisponível), mostra uma mensagem amigável em vez de travar a interface.
export default function CameraView({ videoRef, mirror, error }: Props) {
  if (error) {
    return (
      <div className="centered-message" style={{ height: '100%' }}>
        <span style={{ fontSize: 32 }}>🚫</span>
        <p>{error}</p>
      </div>
    );
  }
  return (
    <video
      ref={videoRef}
      autoPlay
      muted
      playsInline
      style={mirror ? { transform: 'scaleX(-1)' } : undefined}
    />
  );
}
