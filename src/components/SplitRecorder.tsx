import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import BackButton from './BackButton';
import ResultSheet from './ResultSheet';
import { useCamera } from '../hooks/useCamera';
import { useRecorder } from '../hooks/useRecorder';
import { useIndexedDB } from '../hooks/useIndexedDB';
import { useTapToRecord } from '../hooks/useTapToRecord';
import { useOrientation } from '../hooks/useOrientation';
import { downloadBlob, extensionForMime, generateId, generateThumbnail } from '../lib/videoUtils';

interface Props {
  onBack: () => void;
}

type Mode = 'tiktok' | 'youtube';

const RESOLUTIONS: Record<Mode, { w: number; h: number }> = {
  tiktok: { w: 1080, h: 1920 },
  youtube: { w: 1920, h: 1080 }
};

// Gravar Meio a Meio — divide a tela entre a câmera e um vídeo escolhido pelo usuário,
// com divisor arrastável. Modo TikTok divide na vertical (cima/baixo);
// modo YouTube divide na horizontal (esquerda/direita) e se adapta à rotação.
export default function SplitRecorder({ onBack }: Props) {
  const [mode, setMode] = useState<Mode>('tiktok');
  const camera = useCamera('user', true);
  const recorder = useRecorder();
  const { addVideo } = useIndexedDB();
  const orientation = useOrientation();

  const [cameraSharePct, setCameraSharePct] = useState(50);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoPlaying, setVideoPlaying] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const clipVideoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const draggingRef = useRef(false);

  const [result, setResult] = useState<{ blob: Blob; mimeType: string; durationSec: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const isColumn = mode === 'tiktok'; // TikTok = divisão vertical (cima/baixo)

  const onPickVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(URL.createObjectURL(file));
  };

  // ---------- Divisor arrastável ----------
  const onDividerDown = (e: React.PointerEvent) => {
    draggingRef.current = true;
    (e.target as Element).setPointerCapture(e.pointerId);
  };
  const onDividerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    let pct: number;
    if (isColumn) {
      pct = ((e.clientY - rect.top) / rect.height) * 100;
    } else {
      pct = ((e.clientX - rect.left) / rect.width) * 100;
    }
    pct = Math.min(70, Math.max(30, Math.round(pct / 10) * 10));
    setCameraSharePct(pct);
  };
  const onDividerUp = () => {
    draggingRef.current = false;
  };

  // ---------- Composição via Canvas durante a gravação ----------
  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h } = RESOLUTIONS[mode];
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);

    const camVideo = camera.videoRef.current;
    const clipVideo = clipVideoRef.current;

    if (isColumn) {
      const camH = (cameraSharePct / 100) * h;
      if (camVideo && camVideo.readyState >= 2) drawCover(ctx, camVideo, 0, 0, w, camH);
      if (clipVideo && clipVideo.readyState >= 2) drawCover(ctx, clipVideo, 0, camH, w, h - camH);
    } else {
      const camW = (cameraSharePct / 100) * w;
      if (camVideo && camVideo.readyState >= 2) drawCover(ctx, camVideo, 0, 0, camW, h);
      if (clipVideo && clipVideo.readyState >= 2) drawCover(ctx, clipVideo, camW, 0, w - camW, h);
    }

    rafRef.current = requestAnimationFrame(drawFrame);
  }, [mode, isColumn, cameraSharePct, camera.videoRef]);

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
    const { w, h } = RESOLUTIONS[mode];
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
      clipVideoRef.current?.play().catch(() => {});
      setVideoPlaying(true);
      const stream = buildComposedStream();
      if (stream) recorder.start(stream);
    },
    onSecondTap: () => {
      recorder.pause();
      clipVideoRef.current?.pause();
    },
    onThirdTap: async () => {
      clipVideoRef.current?.play().catch(() => {});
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
        name: `Meio a Meio ${new Date().toLocaleString('pt-BR')}`,
        createdAt: Date.now(),
        durationSec: result.durationSec,
        sizeBytes: result.blob.size,
        mimeType: result.mimeType,
        thumbnail,
        blob: result.blob,
        source: 'split'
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
    downloadBlob(result.blob, `grave-e-leia-meio-a-meio.${extensionForMime(result.mimeType)}`);
  }, [result]);

  const handleDiscard = useCallback(() => {
    setResult(null);
    reset();
  }, [reset]);

  return (
    <div className="full-screen">
      <BackButton onClick={onBack} />
      <div className="top-toolbar">
        <button className="btn btn--sm btn--ghost" onClick={() => setMode((m) => (m === 'tiktok' ? 'youtube' : 'tiktok'))}>
          {mode === 'tiktok' ? '9:16 TikTok' : '16:9 YouTube'}
        </button>
      </div>

      <div
        ref={containerRef}
        style={{ display: 'flex', flexDirection: isColumn ? 'column' : 'row', width: '100%', height: '100%', position: 'relative' }}
        onPointerMove={onDividerMove}
        onPointerUp={onDividerUp}
      >
        <div
          className="camera-pane"
          style={isColumn ? { height: `${cameraSharePct}%`, width: '100%' } : { width: `${cameraSharePct}%`, height: '100%' }}
          onClick={handleTap}
        >
          <video ref={camera.videoRef} autoPlay muted playsInline style={{ transform: 'scaleX(-1)' }} />
          {(recorder.state === 'recording' || recorder.state === 'paused') && (
            <div className="rec-badge">
              <span className={`rec-dot ${recorder.state === 'paused' ? 'rec-dot--paused' : ''}`} />
              {recorder.state === 'paused' ? 'Pausado' : 'Gravando'}
            </div>
          )}
          {camera.error && <div className="hint-toast">{camera.error}</div>}
        </div>

        <div
          className="split-divider"
          style={
            isColumn
              ? { top: `calc(${cameraSharePct}% - 3px)` }
              : { left: `calc(${cameraSharePct}% - 3px)` }
          }
        >
          <div
            className={isColumn ? 'split-divider--vertical' : 'split-divider--horizontal'}
            style={{ position: 'absolute', inset: 0, transform: 'scale(1.6)' }}
            onPointerDown={onDividerDown}
          />
        </div>

        <div
          className="add-video-placeholder"
          style={isColumn ? { height: `${100 - cameraSharePct}%`, width: '100%', position: 'relative' } : { width: `${100 - cameraSharePct}%`, height: '100%', position: 'relative' }}
        >
          {videoUrl ? (
            <video ref={clipVideoRef} src={videoUrl} loop muted playsInline />
          ) : (
            <>
              <span style={{ fontSize: 30 }}>🎞️</span>
              <button className="btn btn--sm" onClick={() => fileInputRef.current?.click()}>
                + Adicionar vídeo
              </button>
            </>
          )}
        </div>

        <canvas ref={canvasRef} style={{ display: 'none' }} />
      </div>

      <input ref={fileInputRef} type="file" accept="video/*" style={{ display: 'none' }} onChange={onPickVideo} />

      {videoUrl && (
        <div className="discreet-controls" style={{ bottom: 20 }}>
          <button
            className="discreet-btn"
            onClick={() => {
              const v = clipVideoRef.current;
              if (!v) return;
              if (videoPlaying) v.pause();
              else v.play().catch(() => {});
              setVideoPlaying(!videoPlaying);
            }}
          >
            {videoPlaying ? '⏸' : '▶'}
          </button>
          <button className="discreet-btn" onClick={() => fileInputRef.current?.click()}>🔁</button>
        </div>
      )}

      {mode === 'youtube' && orientation === 'portrait' && (
        <div className="hint-toast" style={{ position: 'fixed', top: 60, left: '50%', transform: 'translateX(-50%)' }}>
          Gire o aparelho na horizontal para melhor enquadramento (opcional)
        </div>
      )}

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

// Desenha um vídeo em um retângulo do canvas mantendo proporção (object-fit: cover).
function drawCover(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, x: number, y: number, w: number, h: number) {
  const vw = video.videoWidth || w;
  const vh = video.videoHeight || h;
  const scale = Math.max(w / vw, h / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(video, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}
