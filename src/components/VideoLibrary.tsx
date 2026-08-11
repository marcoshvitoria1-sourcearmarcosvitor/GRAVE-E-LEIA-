import { useState } from 'react';
import BackButton from './BackButton';
import { useIndexedDB } from '../hooks/useIndexedDB';
import { downloadBlob, extensionForMime, formatDate, formatDuration, formatSize } from '../lib/videoUtils';
import type { VideoRecord } from '../types';

interface Props {
  onBack: () => void;
}

// Biblioteca local "Meus Vídeos" — lista tudo o que foi salvo no IndexedDB.
export default function VideoLibrary({ onBack }: Props) {
  const { videos, loading, error, removeVideo, rename } = useIndexedDB();
  const [playing, setPlaying] = useState<VideoRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<VideoRecord | null>(null);
  const [renaming, setRenaming] = useState<VideoRecord | null>(null);
  const [nameDraft, setNameDraft] = useState('');

  const canShare = typeof navigator.share === 'function';

  const handleShare = async (v: VideoRecord) => {
    try {
      const file = new File([v.blob], `${v.name}.${extensionForMime(v.mimeType)}`, { type: v.mimeType });
      if (navigator.canShare && !navigator.canShare({ files: [file] })) {
        downloadBlob(v.blob, file.name);
        return;
      }
      await navigator.share({ files: [file], title: v.name });
    } catch {
      // Compartilhamento cancelado ou indisponível — sem ação adicional necessária.
    }
  };

  return (
    <div className="full-screen">
      <BackButton onClick={onBack} />
      <div className="library">
        <h2 style={{ fontSize: 18, paddingTop: 4, marginBottom: 12 }}>Meus Vídeos</h2>

        {loading && <div className="empty-state">Carregando...</div>}
        {error && <div className="banner-error">{error}</div>}

        {!loading && videos.length === 0 && (
          <div className="empty-state">
            <p>Nenhum vídeo por aqui ainda.</p>
            <p>Grave algo em uma das funções da tela inicial.</p>
          </div>
        )}

        <div className="library__grid">
          {videos.map((v) => (
            <div key={v.id} className="video-card">
              <button style={{ all: 'unset', display: 'block', width: '100%', cursor: 'pointer' }} onClick={() => setPlaying(v)}>
                {v.thumbnail ? (
                  <img className="video-card__thumb" src={v.thumbnail} alt={v.name} />
                ) : (
                  <div className="video-card__thumb" />
                )}
              </button>
              <div className="video-card__body">
                <div className="video-card__name">{v.name}</div>
                <div className="video-card__meta">
                  {formatDuration(v.durationSec)} · {formatDate(v.createdAt)} · {formatSize(v.sizeBytes)}
                </div>
                <div className="row" style={{ marginTop: 6, gap: 6 }}>
                  <button className="btn btn--sm btn--ghost" onClick={() => downloadBlob(v.blob, `${v.name}.${extensionForMime(v.mimeType)}`)}>⬇</button>
                  <button
                    className="btn btn--sm btn--ghost"
                    onClick={() => {
                      setRenaming(v);
                      setNameDraft(v.name);
                    }}
                  >
                    ✎
                  </button>
                  {canShare && (
                    <button className="btn btn--sm btn--ghost" onClick={() => handleShare(v)}>↗</button>
                  )}
                  <button className="btn btn--sm btn--danger" onClick={() => setConfirmDelete(v)}>🗑</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {playing && (
        <div className="player-modal">
          <BackButton onClick={() => setPlaying(null)} />
          <video src={URL.createObjectURL(playing.blob)} controls autoPlay playsInline />
        </div>
      )}

      {confirmDelete && (
        <div className="modal-backdrop" onClick={() => setConfirmDelete(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <strong>Excluir vídeo?</strong>
            <p style={{ fontSize: 13, color: '#9aa3c7' }}>
              "{confirmDelete.name}" será removido permanentemente deste dispositivo.
            </p>
            <div className="row">
              <button className="btn btn--ghost" onClick={() => setConfirmDelete(null)}>Cancelar</button>
              <button
                className="btn btn--danger"
                onClick={async () => {
                  await removeVideo(confirmDelete.id);
                  setConfirmDelete(null);
                }}
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {renaming && (
        <div className="modal-backdrop" onClick={() => setRenaming(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <strong>Renomear vídeo</strong>
            <input type="text" value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} />
            <div className="row">
              <button className="btn btn--ghost" onClick={() => setRenaming(null)}>Cancelar</button>
              <button
                className="btn"
                onClick={async () => {
                  if (nameDraft.trim()) await rename(renaming.id, nameDraft.trim());
                  setRenaming(null);
                }}
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
