import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import BackButton from './BackButton';
import ResultSheet from './ResultSheet';
import { useCamera } from '../hooks/useCamera';
import { useRecorder } from '../hooks/useRecorder';
import { useIndexedDB } from '../hooks/useIndexedDB';
import { useTapToRecord } from '../hooks/useTapToRecord';
import { downloadBlob, extensionForMime, generateId, generateThumbnail } from '../lib/videoUtils';
import type { CameraFacing } from '../types';

interface Props {
  onBack: () => void;
}

type Format = '9:16' | '16:9';
type ThumbShape = 'square' | 'round';

interface ThumbBox {
  leftPct: number;
  topPct: number;
  widthPct: number; // relativo à largura do palco (stage)
}

const RESOLUTIONS: Record<Format, { w: number; h: number }> = {
  '9:16': { w: 1080, h: 1920 },
  '16:9': { w: 1920, h: 1080 }
};

// Apresentação: câmera em miniatura arrastável/redimensionável sobre um vídeo de fundo.
// A composição final (vídeo de fundo + câmera) é feita via Canvas no momento da gravação.
export default function PresentationStudio({ onBack }: Props) {
  const [format, setFormat] = useState<Format>('9:16');
  const [facing, setFacing] = useState<CameraFacing>('user');
  const camera = useCamera(facing, true);
  const recorder = useRecorder();
  const { addVideo } = useIndexedDB();

  const stageRef = useRef<HTMLDivElement>(null);
  const bgVideoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);

  const [bgUrl, setBgUrl] = useState<string | null>(null);
  const [bgPlaying, setBgPlaying] = useState(false);
  const [shape, setShape] = useState<ThumbShape>('square');
  const [thumb, setThumb] = useState<ThumbBox>({ leftPct: 60, topPct: 65, widthPct: 32 });
  const [showPicker, setShowPicker] = useState(false);

  const [result, setResult] = useState<{ blob: Blob; mimeType: string; durationSec: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const dragState = useRef<{ mode: 'move' | 'resize'; startX: number; startY: number; box: ThumbBox } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const onPickVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (bgUrl) URL.revokeObjectURL(bgUrl);
    setBgUrl(URL.createObjectURL(file));
    setShowPicker(false);
  };

  const removeBg = () => {
    if (bgUrl) URL.revokeObjectURL(bgUrl);
    setBgUrl(null);
    setBgPlaying(false);
  };

  // ---------- Arrastar / redimensionar miniatura ----------
  const onThumbPointerDown = (e: React.PointerEvent, mode: 'move' | 'resize') => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    dragState.current = { mode, startX: e.clientX, startY: e.clientY, box: thumb };
  };

  const onThumbPointerMove = (e: React.PointerEvent) => {
    const ds = dragState.current;
    const stage = stageRef.current;
    if (!ds || !stage) return;
    const rect = stage.getBoundingClientRect();
    const dxPct = ((e.clientX - ds.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - ds.startY) / rect.height) * 100;

    if (ds.mode === 'move') {
      setThumb({
        ...ds.box,
        leftPct: Math.min(100 - ds.box.widthPct, Math.max(0, ds.box.leftPct + dxPct)),
        topPct: Math.min(90, Math.max(0, ds.box.topPct + dyPct))
      });
    } else {
      const newWidth = Math.min(70, Math.max(14, ds.box.widthPct + dxPct));
      setThumb({ ...ds.box, widthPct: newWidth });
    }
  };

  const onThumbPointerUp = () => {
    dragState.current = null;
  };

  // ---------- Loop de composição no Canvas (usado apenas durante a gravação) ----------
  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { w, h } = RESOLUTIONS[format];
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);

    const bg = bgVideoRef.current;
    if (bg && bg.readyState >= 2) {
      const vw = bg.videoWidth || w;
      const vh = bg.videoHeight || h;
      const scale = Math.max(w / vw, h / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      ctx.drawImage(bg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }

    const camVideo = camera.videoRef.current;
    if (camVideo && camVideo.readyState >= 2) {
      const tw = (thumb.widthPct / 100) * w;
      const cvw = camVideo.videoWidth || 1;
      const cvh = camVideo.videoHeight || 1;
      const th = shape === 'round' ? tw : (tw * cvh) / cvw;
      const tx = (thumb.leftPct / 100) * w;
      const ty = (thumb.topPct / 100) * h;

      ctx.save();
      ctx.beginPath();
      if (shape === 'round') {
        ctx.arc(tx + tw / 2, ty + th / 2, tw / 2, 0, Math.PI * 2);
      } else {
        ctx.rect(tx, ty, tw, th);
      }
      ctx.closePath();
      ctx.clip();

      // cobre a área mantendo proporção (object-fit: cover)
      const s = Math.max(tw / cvw, th / cvh);
      const dw = cvw * s;
      const dh = cvh * s;
      ctx.drawImage(camVideo, tx + (tw - dw) / 2, ty + (th - dh) / 2, dw, dh);
      ctx.restore();
    }

    rafRef.current = requestAnimationFrame(drawFrame);
  }, [format, shape, thumb, camera.videoRef]);

  useEffect(() => {
    if (recorder.state === 'recording' || recorder.state === 'paused') {
      rafRef.current = requestAnimationFrame(drawFrame);
    }
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [recorder.state, drawFrame]);

  const buildComposedStream = (): MediaStream | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const { w, h } = RESOLUTIONS[format];
    canvas.width = w;
    canvas.height = h;
    const canvasStream = canvas.captureStream(30);
    const audioTrack = camera.stream?.getAudioTracks()[0];
    if (audioTrack) canvasStream.addTrack(audioTrack);
    return canvasStream;
  };

  const { handleTap, reset } = useTapToRecord({
    disabled: !camera.stream || !!camera.error,
    onFirstTap: () => {
      const stream = buildComposedStream();
      if (!stream) return;
      recorder.start(stream);
    },
    onSecondTap: () => recorder.pause(),
    onThirdTap: async () => {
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
        name: `Apresentação ${new Date().toLocaleString('pt-BR')}`,
        createdAt: Date.now(),
        durationSec: result.durationSec,
        sizeBytes: result.blob.size,
        mimeType: result.mimeType,
        thumbnail,
        blob: result.blob,
        source: 'presentation'
      });
      setResult(null);
      reset();
    } catch {
      setSaveError('Não foi possível salvar. O armazenamento pode estar cheio.');
    } finally {
      setSaving(false);
    }
  }, [result, addVideo, reset]);

  const handleDownload = useCallback(() => {
    if (!result) return;
    downloadBlob(result.blob, `grave-e-leia-apresentacao.${extensionForMime(result.mimeType)}`);
  }, [result]);

  const handleDiscard = useCallback(() => {
    setResult(null);
    reset();
  }, [reset]);

  return (
    <div className="full-screen">
      <BackButton onClick={onBack} />

      <div className="top-toolbar">
        <button
          className="btn btn--sm btn--ghost"
          onClick={() => setFormat((f) => (f === '9:16' ? '16:9' : '9:16'))}
        >
          {format === '9:16' ? '9:16 TikTok' : '16:9 YouTube'}
        </button>
        <button
          className="btn btn--sm btn--ghost"
          onClick={async () => {
            const next: CameraFacing = facing === 'user' ? 'environment' : 'user';
            setFacing(next);
          }}
        >
          🔄
        </button>
        <button className="btn btn--sm btn--ghost" onClick={() => setShowPicker((v) => !v)}>
          ⚙
        </button>
      </div>

      <div
        ref={stageRef}
        className="stage"
        style={{
          aspectRatio: format === '9:16' ? '9 / 16' : '16 / 9',
          margin: 'auto',
          maxHeight: '100%',
          maxWidth: '100%',
          flex: format === '9:16' ? '0 1 auto' : '1'
        }}
        onClick={handleTap}
        onPointerMove={onThumbPointerMove}
        onPointerUp={onThumbPointerUp}
      >
        {bgUrl ? (
          <video
            ref={bgVideoRef}
            className="bg-video"
            src={bgUrl}
            loop
            playsInline
            muted
            onPlay={() => setBgPlaying(true)}
            onPause={() => setBgPlaying(false)}
          />
        ) : (
          <div className="add-video-placeholder">
            <span style={{ fontSize: 34 }}>🎞️</span>
            <button className="btn btn--sm" onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}>
              + Adicionar vídeo de fundo
            </button>
          </div>
        )}

        <div
          className={`cam-thumb ${shape === 'round' ? 'cam-thumb--round' : 'cam-thumb--square'}`}
          style={{
            left: `${thumb.leftPct}%`,
            top: `${thumb.topPct}%`,
            width: `${thumb.widthPct}%`,
            aspectRatio: shape === 'round' ? '1 / 1' : '3 / 4'
          }}
          onPointerDown={(e) => onThumbPointerDown(e, 'move')}
          onPointerMove={onThumbPointerMove}
          onPointerUp={onThumbPointerUp}
          onClick={(e) => e.stopPropagation()}
        >
          <video ref={camera.videoRef} autoPlay muted playsInline style={{ transform: facing === 'user' ? 'scaleX(-1)' : undefined }} />
          <div
            onPointerDown={(e) => onThumbPointerDown(e, 'resize')}
            style={{
              position: 'absolute',
              right: 2,
              bottom: 2,
              width: 16,
              height: 16,
              background: 'rgba(255,255,255,0.9)',
              borderRadius: 4,
              touchAction: 'none'
            }}
          />
        </div>

        {(recorder.state === 'recording' || recorder.state === 'paused') && (
          <div className="rec-badge">
            <span className={`rec-dot ${recorder.state === 'paused' ? 'rec-dot--paused' : ''}`} />
            {recorder.state === 'paused' ? 'Pausado' : 'Gravando'}
          </div>
        )}

        <canvas ref={canvasRef} style={{ display: 'none' }} />
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        style={{ display: 'none' }}
        onChange={onPickVideo}
      />

      {showPicker && (
        <div className="picker-panel" onClick={(e) => e.stopPropagation()}>
          <button className="btn btn--sm" onClick={() => fileInputRef.current?.click()}>+ Trocar vídeo</button>
          {bgUrl && (
            <>
              <button
                className="btn btn--sm btn--ghost"
                onClick={() => (bgPlaying ? bgVideoRef.current?.pause() : bgVideoRef.current?.play())}
              >
                {bgPlaying ? '⏸ Pausar fundo' : '▶ Reproduzir fundo'}
              </button>
              <button
                className="btn btn--sm btn--ghost"
                onClick={() => {
                  if (bgVideoRef.current) bgVideoRef.current.currentTime = 0;
                }}
              >
                ⤒ Reiniciar fundo
              </button>
              <button className="btn btn--sm btn--danger" onClick={removeBg}>🗑 Remover fundo</button>
            </>
          )}
          <button
            className="btn btn--sm btn--ghost"
            onClick={() => setShape((s) => (s === 'square' ? 'round' : 'square'))}
          >
            {shape === 'square' ? '◻ Quadrado' : '⚪ Redondo'}
          </button>
        </div>
      )}

      {camera.error && <div className="hint-toast">{camera.error}</div>}
      {recorder.error && <div className="hint-toast">{recorder.error}</div>}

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
