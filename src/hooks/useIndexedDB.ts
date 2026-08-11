import { useCallback, useEffect, useState } from 'react';
import { deleteVideo, getAllVideos, renameVideo, saveVideo } from '../lib/storage';
import type { VideoRecord } from '../types';

export interface UseIndexedDBResult {
  videos: VideoRecord[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addVideo: (video: VideoRecord) => Promise<void>;
  removeVideo: (id: string) => Promise<void>;
  rename: (id: string, name: string) => Promise<void>;
}

// Hook de acesso à biblioteca de vídeos armazenada no IndexedDB.
export function useIndexedDB(): UseIndexedDBResult {
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getAllVideos();
      setVideos(list);
      setError(null);
    } catch {
      setError('Não foi possível carregar os vídeos salvos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const addVideo = useCallback(
    async (video: VideoRecord) => {
      try {
        await saveVideo(video);
        await refresh();
      } catch {
        setError('Armazenamento cheio ou indisponível. Não foi possível salvar o vídeo.');
        throw new Error('storage-full');
      }
    },
    [refresh]
  );

  const removeVideo = useCallback(
    async (id: string) => {
      await deleteVideo(id);
      await refresh();
    },
    [refresh]
  );

  const rename = useCallback(
    async (id: string, name: string) => {
      await renameVideo(id, name);
      await refresh();
    },
    [refresh]
  );

  return { videos, loading, error, refresh, addVideo, removeVideo, rename };
}
