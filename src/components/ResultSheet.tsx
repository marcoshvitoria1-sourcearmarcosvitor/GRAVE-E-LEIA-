interface Props {
  visible: boolean;
  saving: boolean;
  error: string | null;
  onSave: () => void;
  onDownload: () => void;
  onDiscard: () => void;
}

// Painel apresentado ao finalizar uma gravação: Salvar, Baixar ou Excluir.
export default function ResultSheet({ visible, saving, error, onSave, onDownload, onDiscard }: Props) {
  if (!visible) return null;
  return (
    <div className="result-sheet">
      <div className="result-sheet__panel">
        <div className="result-sheet__title">Gravação concluída</div>
        {error && <div className="banner-error">{error}</div>}
        <button className="btn" onClick={onSave} disabled={saving}>
          {saving ? 'Salvando...' : '💾 Salvar em Vídeos'}
        </button>
        <button className="btn btn--ghost" onClick={onDownload}>
          ⬇ Baixar vídeo
        </button>
        <button className="btn btn--danger" onClick={onDiscard}>
          🗑 Excluir
        </button>
      </div>
    </div>
  );
}
