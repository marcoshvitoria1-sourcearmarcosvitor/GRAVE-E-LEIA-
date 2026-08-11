# Grave & Leia

Estúdio de gravação de vídeos 100% offline: teleprompter, apresentação com câmera sobre vídeo de fundo, gravação em tela dividida, edição básica e biblioteca local de vídeos. PWA instalável em Android, iPhone, tablets e desktop.

Não usa backend, banco de dados externo, CDN obrigatório ou nenhuma API paga. Tudo roda no navegador com `getUserMedia`, `MediaRecorder`, `Canvas` e `IndexedDB`.

## Rodando localmente

```bash
npm install
npm run dev
```

Abra `http://localhost:5173`. Para testar câmera/microfone, o navegador exige HTTPS ou `localhost` — em rede local, use `npm run dev -- --host` e acesse via `https://` ou confie na exceção do navegador para `http://IP-local`.

## Build de produção

```bash
npm install
npm run build
```

Gera a pasta `dist/` pronta para publicação estática.

## Deploy na Cloudflare Pages

1. Suba este repositório no GitHub/GitLab (ou faça upload direto do `dist/`).
2. Em **Cloudflare Pages → Create a project**:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. O arquivo `public/_redirects` (copiado para `dist/_redirects` no build) já garante que atualizar qualquer rota da SPA não gere erro 404.
4. Após o deploy, acesse pelo domínio `*.pages.dev` (ou domínio customizado) — o Service Worker só é registrado em HTTPS, então o funcionamento offline só é válido no domínio publicado (ou em `localhost`).

## Estrutura do projeto

```
src/
  components/   Telas e componentes de UI
  hooks/        useCamera, useRecorder, useTeleprompter, useOrientation,
                useIndexedDB, usePWAInstall, useTapToRecord
  lib/          storage.ts (IndexedDB), cameraManager.ts, videoUtils.ts
public/
  manifest.webmanifest, sw.js, icons/, _redirects
```

## Funções

- **Gravar Vertical (9:16):** teleprompter em cima, câmera embaixo.
- **Gravar Horizontal (16:9):** teleprompter à esquerda, câmera à direita.
- **Apresentação:** câmera em miniatura arrastável/redimensionável sobre um vídeo de fundo escolhido do dispositivo; a composição final é feita via Canvas no momento da gravação.
- **Gravar Meio a Meio:** câmera de um lado, vídeo do dispositivo do outro, com divisor arrastável (30/70 até 70/30).
- **Edição de Vídeo:** corta início/fim de um vídeo já salvo ou do dispositivo. Sempre gera uma nova versão — nunca sobrescreve o original. Depende de `HTMLVideoElement.captureStream()`, suportado no Chrome/Edge/Android e na maioria dos navegadores modernos; quando indisponível, o app avisa em vez de simular uma edição falsa.
- **Vídeos:** biblioteca local (IndexedDB) com reprodução, download, renomear, excluir (com confirmação) e compartilhar (quando o navegador suporta Web Share API com arquivos).

## Toque na área da câmera

Em todas as telas de gravação: **1 toque** inicia, **2 toques** pausa, **3 toques** retoma (e reinicia o ciclo).

## Limitações conhecidas (tratadas explicitamente na interface, nunca simuladas)

- **Zoom da câmera:** só aparece um controle quando o dispositivo/navegador expõe zoom real via `getCapabilities()`. Sem suporte nativo, nenhum controle falso é exibido.
- **Corte de vídeo:** depende de `captureStream()`. Em navegadores sem suporte, o app informa a limitação e oferece baixar o arquivo original.
- **Instalação no iPhone:** o Safari não expõe prompt automático de instalação; o app mostra o passo a passo manual (Compartilhar → Adicionar à Tela de Início).
