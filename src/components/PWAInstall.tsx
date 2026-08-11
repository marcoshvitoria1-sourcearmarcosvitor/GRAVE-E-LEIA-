import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

// Botão de instalação do PWA. Mostra estados diferentes conforme a plataforma:
// - já instalado -> mensagem informativa
// - Android/Chrome/Edge -> botão nativo de instalação
// - iPhone/Safari -> instruções manuais (não existe prompt automático no iOS)
export default function PWAInstall() {
  const { canInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSHelp, setShowIOSHelp] = useState(false);

  if (isInstalled) {
    return <div className="home__install-banner">✓ O Grave &amp; Leia já está instalado neste dispositivo.</div>;
  }

  if (canInstall) {
    return (
      <button className="btn" onClick={promptInstall}>
        ⬇ Instalar aplicativo
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button className="btn" onClick={() => setShowIOSHelp(true)}>
          ⬇ Instalar aplicativo
        </button>
        {showIOSHelp && (
          <div className="modal-backdrop" onClick={() => setShowIOSHelp(false)}>
            <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
              <strong>Instalar no iPhone</strong>
              <div className="ios-instructions">
                1. Toque no botão <strong>Compartilhar</strong> (ícone de quadrado com seta) na barra do Safari.<br />
                2. Escolha <strong>"Adicionar à Tela de Início"</strong>.<br />
                3. Toque em <strong>"Adicionar"</strong> no canto superior direito.
              </div>
              <button className="btn" onClick={() => setShowIOSHelp(false)}>Entendi</button>
            </div>
          </div>
        )}
      </>
    );
  }

  // Navegador sem suporte a instalação automática (ex.: Firefox desktop).
  return null;
}
