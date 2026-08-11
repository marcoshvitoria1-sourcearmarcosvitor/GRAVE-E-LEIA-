import { useState } from 'react';
import type { FunctionId } from './types';
import Home from './components/Home';
import VerticalRecorder from './components/VerticalRecorder';
import HorizontalRecorder from './components/HorizontalRecorder';
import PresentationStudio from './components/PresentationStudio';
import SplitRecorder from './components/SplitRecorder';
import VideoEditor from './components/VideoEditor';
import VideoLibrary from './components/VideoLibrary';

// App.tsx funciona como um roteador simples baseado em estado.
// Regra importante: cabeçalho/rodapé só existem na Home. Qualquer função
// selecionada ocupa 100% da tela, sem espaço reservado para header/footer.
export default function App() {
  const [screen, setScreen] = useState<FunctionId>('home');

  const goHome = () => setScreen('home');

  switch (screen) {
    case 'vertical':
      return <VerticalRecorder onBack={goHome} />;
    case 'horizontal':
      return <HorizontalRecorder onBack={goHome} />;
    case 'presentation':
      return <PresentationStudio onBack={goHome} />;
    case 'split':
      return <SplitRecorder onBack={goHome} />;
    case 'editor':
      return <VideoEditor onBack={goHome} />;
    case 'library':
      return <VideoLibrary onBack={goHome} />;
    case 'home':
    default:
      return <Home onNavigate={setScreen} />;
  }
}
