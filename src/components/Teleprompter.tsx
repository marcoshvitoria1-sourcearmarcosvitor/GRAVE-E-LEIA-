import { useState } from 'react';
import type { UseTeleprompterResult } from '../hooks/useTeleprompter';

interface Props {
  tp: UseTeleprompterResult;
  compact?: boolean;
}

// Painel do teleprompter: alterna entre modo edição (textarea) e modo leitura
// (rolagem automática). Inclui controles de play/pause, velocidade e fonte.
export default function Teleprompter({ tp }: Props) {
  const [editing, setEditing] = useState(false);
  const { settings, setText, setFontSize, setSpeed, isPlaying, toggle, scrollRef, resetPosition } = tp;

  return (
    <div className="teleprompter-pane" style={{ flex: 1, minHeight: 0 }}>
      {editing ? (
        <textarea
          className="teleprompter-edit"
          style={{ fontSize: settings.fontSize }}
          value={settings.text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Digite ou cole o texto que você vai ler..."
        />
      ) : (
        <div className="teleprompter-scroll" ref={scrollRef}>
          <p className="teleprompter-text" style={{ fontSize: settings.fontSize }}>
            {settings.text || 'Toque em "Editar" para inserir o texto.'}
          </p>
        </div>
      )}

      <div className="teleprompter-toolbar">
        <button className="btn btn--sm" onClick={() => setEditing((v) => !v)}>
          {editing ? '✓ Concluir' : '✎ Editar'}
        </button>
        <button className="btn btn--sm btn--ghost" onClick={toggle} disabled={editing}>
          {isPlaying ? '⏸ Pausar' : '▶ Rolar'}
        </button>
        <button className="btn btn--sm btn--ghost" onClick={resetPosition} disabled={editing}>
          ⤒ Início
        </button>
        <label className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          Vel.
          <input
            type="range"
            min={5}
            max={150}
            value={settings.speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            style={{ width: 70 }}
          />
        </label>
        <label className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          Fonte
          <input
            type="range"
            min={14}
            max={64}
            value={settings.fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
            style={{ width: 70 }}
          />
        </label>
      </div>
    </div>
  );
}
