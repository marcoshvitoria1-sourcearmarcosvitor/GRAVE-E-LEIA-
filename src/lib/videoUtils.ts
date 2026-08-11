// Funções utilitárias para vídeos: id, download, miniatura, formatação.

export function generateId(): string {
  if ('randomUUID' in crypto) return crypto.randomUUID();
  return `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function extensionForMime(mime: string): string {
  if (mime.includes('mp4')) return 'mp4';
  return 'webm';
}

// Gera uma miniatura (dataURL JPEG) a partir do primeiro segundo do vídeo, via Canvas.
export function generateThumbnail(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    try {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.src = URL.createObjectURL(blob);
      video.currentTime = 0;

      const cleanup = () => URL.revokeObjectURL(video.src);

      video.onloadeddata = () => {
        video.currentTime = Math.min(0.3, (video.duration || 1) / 2);
      };
      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = video.videoWidth || 320;
          canvas.height = video.videoHeight || 480;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.6);
            cleanup();
            resolve(dataUrl);
            return;
          }
          cleanup();
          resolve('');
        } catch {
          cleanup();
          resolve('');
        }
      };
      video.onerror = () => {
        cleanup();
        resolve('');
      };
    } catch {
      resolve('');
    }
  });
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
