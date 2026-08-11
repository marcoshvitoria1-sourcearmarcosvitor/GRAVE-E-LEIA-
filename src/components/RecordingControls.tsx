import type { RecordingState } from '../types';
import { formatDuration } from '../lib/videoUtils';

interface Props {
  state: RecordingState;
  elapsedSec: number;
  zoomSupported: boolean;
  zoom: number;
  zoomRange: { min: number; max: number; step: number } | null;
  onZoomChange: (v: number) => void;
  onSwitchCamera?: () => void;
  showSwitchCamera?: boolean;
}

// Badge de gravação + controles discretos (zoom, trocar câmera).
// Não cobre a imagem da câmera com botões grandes, conforme especificado.
export default function RecordingControls({
  state,
  elapsedSec,
  zoomSupported,
  zoom,
  zoomRange,
  onZoomChange,
  onSwitchCamera,
  showSwitchCamera
}: Props) {
  return (
    <>
      {(state === 'recording' || state === 'paused') && (
        <div className="rec-badge">
          <span className={`rec-dot ${state === 'paused' ? 'rec-dot--paused' : ''}`} />
          {state === 'paused' ? 'Pausado' : 'Gravando'} · {formatDuration(elapsedSec)}
        </div>
      )}

      {zoomSupported && zoomRange && (
        <input
          className="zoom-slider"
          type="range"
          min={zoomRange.min}
          max={zoomRange.max}
          step={zoomRange.step || 0.1}
          value={zoom}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onZoomChange(Number(e.target.value))}
        />
      )}

      <div className="discreet-controls">
        {showSwitchCamera && onSwitchCamera && (
          <button
            className="discreet-btn"
            onClick={(e) => {
              e.stopPropagation();
              onSwitchCamera();
            }}
            aria-label="Trocar câmera"
          >
            🔄
          </button>
        )}
      </div>
    </>
  );
}
