import { useCallback, useRef, useState } from 'react';
import BackButton from './BackButton';
import CameraView from './CameraView';
import Teleprompter from './Teleprompter';
import RecordingControls from './RecordingControls';
import ResultSheet from './ResultSheet';
import { useCamera } from '../hooks/useCamera';
import { useRecorder } from '../hooks/useRecorder';
import { useTeleprompter } from '../hooks/useTeleprompter';
import { useTapToRecord } from '../hooks/useTapToRecord';
import { useIndexedDB } from '../hooks/useIndexedDB';
import { downloadBlob, extensionForMime, generateId, generateThumbnail } from '../lib/videoUtils';

interface Props {
  onBack: () => void;
}

// Gravar Vertical (9:16) — 50% teleprompter em cima, 50% câmera embaixo.
export default function VerticalRecorder({ onBack }: Props) {
  const camera = useCamera('user', true);
  const recorder = useRecorder();
  const tp = useTeleprompter();
  const { addVideo } = useIndexedDB();

  const [hint, setHint] = useState('Toque na câmera para iniciar');
  const [result, setResult] = useState<{ blob: Blob; mimeType: string; durationSec: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const finishedRef = useRef(false);

  const { handleTap, reset } = useTapToRecord({
    disabled: !camera.stream || !!camera.error,
    onFirstTap: () => {
      if (!camera.stream) return;
      recorder.start(camera.stream);
      tp.play();
      setHint('Toque para pausar');
    },
    onSecondTap: () => {
      recorder.pause();
      tp.pause();
      setHint('Toque para continuar');
    },
    onThirdTap: async () => {
      tp.pause();
      const res = await recorder.stop();
      if (res) setResult(res);
    }
  });

  const handleSave = useCallback(async () => {
    if (!result) return;
    setSaving(true);
    setSaveError(null);
    try {
      const thumbnail = await generateThumbnail(result.blob);
      await addVideo({
        id: generateId(),
        name: `Vertical ${new Date().toLocaleString('pt-BR')}`,
        createdAt: Date.now(),
        durationSec: result.durationSec,
        sizeBytes: result.blob.size,
        mimeType: result.mimeType,
        thumbnail,
        blob: result.blob,
        source: 'vertical'
      });
      finishedRef.current = true;
      setResult(null);
      reset();
      setHint('Vídeo salvo! Toque na câmera para gravar novamente.');
    } catch {
      setSaveError('Não foi possível salvar. O armazenamento pode estar cheio.');
    } finally {
      setSaving(false);
    }
  }, [result, addVideo, reset]);

  const handleDownload = useCallback(() => {
    if (!result) return;
    downloadBlob(result.blob, `grave-e-leia-vertical.${extensionForMime(result.mimeType)}`);
  }, [result]);

  const handleDiscard = useCallback(() => {
    setResult(null);
    reset();
    setHint('Toque na câmera para iniciar');
  }, [reset]);

  return (
    <div className="full-screen">
      <BackButton onClick={onBack} />
      <div className="split-vertical">
        <div className="split-pane teleprompter-pane" style={{ height: '50%' }}>
          <Teleprompter tp={tp} />
        </div>
        <div className="split-pane camera-pane" style={{ height: '50%' }}>
          <CameraView videoRef={camera.videoRef} mirror error={camera.error} />
          <div className="camera-tap-layer" onClick={handleTap} />
          <RecordingControls
            state={recorder.state}
            elapsedSec={recorder.elapsedSec}
            zoomSupported={camera.zoomSupported}
            zoom={camera.zoom}
            zoomRange={camera.zoomRange}
            onZoomChange={camera.setZoom}
          />
          {recorder.state === 'idle' && !camera.error && <div className="hint-toast">{hint}</div>}
          {recorder.state === 'paused' && <div className="hint-toast">{hint}</div>}
          {recorder.error && <div className="hint-toast">{recorder.error}</div>}
        </div>
      </div>
      <ResultSheet
        visible={!!result}
        saving={saving}
        error={saveError}
        onSave={handleSave}
        onDownload={handleDownload}
        onDiscard={handleDiscard}
      />
    </div>
  );
}
