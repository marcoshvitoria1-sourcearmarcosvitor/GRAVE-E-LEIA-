// StorageManager — camada única de acesso ao IndexedDB.
// Guarda vídeos, textos de teleprompter e preferências. Tudo 100% local.

import type { VideoRecord, TeleprompterSettings } from '../types';

const DB_NAME = 'grave-e-leia-db';
const DB_VERSION = 1;
const VIDEOS_STORE = 'videos';
const SETTINGS_STORE = 'settings';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB não é suportado neste navegador.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(VIDEOS_STORE)) {
        const store = db.createObjectStore(VIDEOS_STORE, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt');
      }
      if (!db.objectStoreNames.contains(SETTINGS_STORE)) {
        db.createObjectStore(SETTINGS_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

export async function saveVideo(video: VideoRecord): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VIDEOS_STORE, 'readwrite');
    tx.objectStore(VIDEOS_STORE).put(video);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Falha ao salvar o vídeo (armazenamento pode estar cheio).'));
  });
}

export async function getAllVideos(): Promise<VideoRecord[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VIDEOS_STORE, 'readonly');
    const req = tx.objectStore(VIDEOS_STORE).getAll();
    req.onsuccess = () => {
      const results = (req.result as VideoRecord[]).sort((a, b) => b.createdAt - a.createdAt);
      resolve(results);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteVideo(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VIDEOS_STORE, 'readwrite');
    tx.objectStore(VIDEOS_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function renameVideo(id: string, name: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VIDEOS_STORE, 'readwrite');
    const store = tx.objectStore(VIDEOS_STORE);
    const req = store.get(id);
    req.onsuccess = () => {
      const record = req.result as VideoRecord | undefined;
      if (record) {
        record.name = name;
        store.put(record);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveSetting<T>(key: string, value: T): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SETTINGS_STORE, 'readwrite');
    tx.objectStore(SETTINGS_STORE).put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getSetting<T>(key: string): Promise<T | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SETTINGS_STORE, 'readonly');
    const req = tx.objectStore(SETTINGS_STORE).get(key);
    req.onsuccess = () => resolve(req.result ? (req.result.value as T) : undefined);
    req.onerror = () => reject(req.error);
  });
}

export const DEFAULT_TELEPROMPTER: TeleprompterSettings = {
  text: 'Escreva ou cole aqui o texto que você vai ler durante a gravação...',
  speed: 40,
  fontSize: 28
};
