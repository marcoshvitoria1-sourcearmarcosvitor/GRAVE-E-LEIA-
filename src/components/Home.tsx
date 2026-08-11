import type { FunctionId } from '../types';
import AppHeader from './AppHeader';
import PWAInstall from './PWAInstall';

interface Props {
  onNavigate: (screen: FunctionId) => void;
}

const CARDS: { id: FunctionId; icon: string; name: string; desc: string }[] = [
  { id: 'vertical', icon: '📱', name: 'Gravar Vertical', desc: 'Formato 9:16 com teleprompter e câmera, estilo Reels/TikTok.' },
  { id: 'horizontal', icon: '🖥️', name: 'Gravar Horizontal', desc: 'Formato 16:9 com teleprompter e câmera, estilo YouTube.' },
  { id: 'presentation', icon: '🎬', name: 'Apresentação', desc: 'Câmera em miniatura sobre um vídeo de fundo.' },
  { id: 'editor', icon: '✂️', name: 'Edição de Vídeo', desc: 'Corte início, fim ou trechos dos seus vídeos.' },
  { id: 'split', icon: '🔲', name: 'Gravar Meio a Meio', desc: 'Tela dividida entre câmera e vídeo, com divisor ajustável.' },
  { id: 'library', icon: '🎞️', name: 'Vídeos', desc: 'Sua biblioteca local de vídeos gravados e editados.' }
];

// Tela inicial — único lugar onde cabeçalho e rodapé aparecem.
export default function Home({ onNavigate }: Props) {
  return (
    <div className="app-shell">
      <AppHeader />
      <main className="home">
        <PWAInstall />
        <div className="card-grid">
          {CARDS.map((card) => (
            <button key={card.id} className="card" onClick={() => onNavigate(card.id)}>
              <span className="card__icon">{card.icon}</span>
              <span className="card__name">{card.name}</span>
              <span className="card__desc">{card.desc}</span>
            </button>
          ))}
        </div>
      </main>
      <footer className="app-footer">Todos os vídeos ficam salvos apenas neste dispositivo.</footer>
    </div>
  );
}
