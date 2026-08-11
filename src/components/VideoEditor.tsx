import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import BackButton from './BackButton';
import { useIndexedDB } from '../hooks/useIndexedDB';
import { getSupportedMimeType } from '../lib/cameraManager';
import { downloadBlob, formatDuration, generateId, generateThumbnail } from '../lib/videoUtils';
import type { VideoRecord } from '../types';

interface Props {
  onBack: () => void;
}

interface CaptureableVideo extends HTMLVideoElement {
  captureStream?: () => MediaStream;
  mozCaptureStream?: () => MediaStream;
}

// Edição de Vídeo — corta início/fim, sempre gerando uma nova versão (nunca
// sobrescreve o vídeo original). Usa a reprodução do trecho selecionado
// capturada via captureStream()+MediaRecorder quando disponível; caso o
// navegador não suporte, avisa o usuário em vez de simular uma edição falsa.
export default function VideoEditor({ onBack }: Props) {
  const { videos, addVideo } = useIndexedDB();
  const [source, setSource] = useState<{ url: string; name: string; file?: File } | null>(null);
  const [showPicker, setShowPicker] = useState(true);
  const [duration, setDuration] = useState(0);
  const [startPct, setStartPct] = useState(0);
  const [endPct, setEndPct] = useState(100);
  const [previewing, setPreviewing] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const dragHandleRef = useRef<'start' | 'end' | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const captureSupported = typeof HTMLVideoElement !== 'undefined' &&
    ('captureStream' in HTMLVideoElement.prototype || 'mozCaptureStream' in HTMLVideoElement.prototype);

  const openFromDevice = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSource({ url: URL.createObjectURL(file), name: file.name, file });
    setShowPicker(false);
    setStartPct(0);
    setEndPct(100);
  };

  const openFromLibrary = (v: VideoRecord) => {
    setSource({ url: URL.createObjectURL(v.blob), name: v.name });
    setShowPicker(false);
    setStartPct(0);
    setEndPct(100);
  };

  useEffect(() => {
    return () => {
      if (source?.url) URL.revokeObjectURL(source.url);
    };
  }, [source]);

  const onLoadedMetadata = () => {
    if (videoRef.current) setDuration(videoRef.current.duration || 0);
  };

  // ---------- Arrastar alças da linha do tempo ----------
  const pctFromClientX = (clientX: number) => {
    const el = timelineRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
  };

  const onHandleDown = (which: 'start' | 'end') => (e: React.PointerEvent) => {
    dragHandleRef.current = which;
    (e.target as Element).setPointerCapture(e.pointerId);
  };

  const onTimelineMove = (e: React.PointerEvent) => {
    const which = dragHandleRef.current;
    if (!which) return;
    const pct = pctFromClientX(e.clientX);
    if (which === 'start') setStartPct(Math.min(pct, endPct - 2));
    else setEndPct(Math.max(pct, startPct + 2));
  };

  const onTimelineUp = () => {
    dragHandleRef.current = null;
  };

  const startTime = (startPct / 100) * duration;
  const endTime = (endPct / 100) * duration;

  const previewTrim = () => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = startTime;
    v.play().catch(() => {});
    setPreviewing(true);
  };

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !previewing) return;
    const onTime = () => {
      if (v.currentTime >= endTime) {
        v.pause();
        setPreviewing(false);
      }
    };
    v.addEventListener('timeupdate', onTime);
    return () => v.removeEventListener('timeupdate', onTime);
  }, [previewing, endTime]);

  const confirmEdit = useCallback(async () => {
    const v = videoRef.current as CaptureableVideo | null;
    if (!v) return;
    setNotice(null);
    setSavedName(null);

    const stream = v.captureStream ? v.captureStream() : v.mozCaptureStream?.();
    if (!stream) {
      setNotice(
        'Este navegador não é compatível com corte real de vídeo (captureStream indisponível). Não é possível gerar uma edição confiável aqui — tente em outro navegador, como o Chrome.'
      );
      return;
    }

    setProcessing(true);
    try {
      const mimeType = getSupportedMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const finished = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
      });

      v.currentTime = startTime;
      await new Promise<void>((res) => {
        const onSeeked = () => {
          v.removeEventListener('seeked', onSeeked);
          res();
        };
        v.addEventListener('seeked', onSeeked);
      });

      recorder.start(500);
      await v.play();

      await new Promise<void>((res) => {
        const check = () => {
          if (v.currentTime >= endTime || v.paused) {
            res();
          } else {
            requestAnimationFrame(check);
          }
        };
        check();
      });

      v.pause();
      recorder.stop();
      const blob = await finished;

      const thumbnail = await generateThumbnail(blob);
      const newName = `${source?.name.replace(/\.[^.]+$/, '') || 'video'} (editado)`;
      await addVideo({
        id: generateId(),
        name: newName,
        createdAt: Date.now(),
        durationSec: endTime - startTime,
        sizeBytes: blob.size,
        mimeType: blob.type,
        thumbnail,
        blob,
        source: 'editor'
      });
      setSavedName(newName);
    } catch {
      setNotice('Não foi possível concluir a edição neste navegador.');
    } finally {
      setProcessing(false);
    }
  }, [addVideo, endTime, source, startTime]);

  const downloadOriginalRange = () => {
    // Fallback informativo: quando não é possível cortar, oferecemos baixar o arquivo original.
    if (!source?.file) return;
    downloadBlob(source.file, source.name);
  };

  if (showPicker) {
    return (
      <div className="full-screen">
        <BackButton onClick={onBack} />
        <div className="library" style={{ paddingTop: 70 }}>
          <h2 style={{ fontSize: 16, marginBottom: 12 }}>Escolha um vídeo para editar</h2>
          <button className="btn" style={{ marginBottom: 16 }} onClick={() => fileInputRef.current?.click()}>
            📂 Escolher vídeo do dispositivo
          </button>
          <input ref={fileInputRef} type="file" accept="video/*" style={{ display: 'none' }} onChange={openFromDevice} />
          {videos.length > 0 && (
            <>
              <div className="field-label" style={{ marginBottom: 8 }}>Ou selecione da sua biblioteca:</div>
              <div className="library__grid">
                {videos.map((v) => (
                  <button key={v.id} className="video-card" style={{ textAlign: 'left' }} onClick={() => openFromLibrary(v)}>
                    {v.thumbnail ? <img className="video-card__thumb" src={v.thumbnail} alt="" /> : <div className="video-card__thumb" />}
                    <div className="video-card__body">
                      <div className="video-card__name">{v.name}</div>
                      <div className="video-card__meta">{formatDuration(v.durationSec)}</div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="full-screen">
      <BackButton onClick={onBack} />
      <div className="editor">
        <div className="editor__preview">
          <video ref={videoRef} src={source?.url} onLoadedMetadata={onLoadedMetadata} playsInline controls={false} />
        </div>

        <div className="editor__timeline">
          <div className="row row--between">
            <span className="field-label">Início: {formatDuration(startTime)}</span>
            <span className="field-label">Fim: {formatDuration(endTime)}</span>
          </div>
          <div
            className="timeline-track"
            ref={timelineRef}
            onPointerMove={onTimelineMove}
            onPointerUp={onTimelineUp}
          >
            <div className="timeline-fill" style={{ left: `${startPct}%`, width: `${endPct - startPct}%` }} />
            <div className="timeline-handle" style={{ left: `calc(${startPct}% - 7px)` }} onPointerDown={onHandleDown('start')} />
            <div className="timeline-handle" style={{ left: `calc(${endPct}% - 7px)` }} onPointerDown={onHandleDown('end')} />
          </div>
          <div className="field-label">Duração selecionada: {formatDuration(endTime - startTime)}</div>
        </div>

        <div className="editor__controls">
          <div className="row">
            <button className="btn btn--sm" onClick={previewTrim} disabled={previewing}>
              ▶ Pré-visualizar corte
            </button>
            <button className="btn btn--sm btn--ghost" onClick={() => setShowPicker(true)}>
              📂 Trocar vídeo
            </button>
          </div>

          {!captureSupported && (
            <div className="banner-error">
              Este navegador não suporta corte real de vídeo. Você ainda pode baixar o arquivo original.
              <div style={{ marginTop: 8 }}>
                <button className="btn btn--sm" onClick={downloadOriginalRange}>⬇ Baixar original</button>
              </div>
            </div>
          )}

          {notice && <div className="banner-error">{notice}</div>}

          {savedName && (
            <div className="banner-error" style={{ background: 'rgba(61,220,132,0.12)', borderColor: 'rgba(61,220,132,0.4)', color: '#8ff0bd' }}>
              ✓ Nova versão salva em Vídeos: "{savedName}". O vídeo original não foi alterado.
            </div>
          )}

          <button className="btn" onClick={confirmEdit} disabled={processing || !captureSupported}>
            {processing ? 'Processando corte...' : '✓ Confirmar edição (salvar nova versão)'}
          </button>
        </div>
      </div>
    </div>
  );
}
