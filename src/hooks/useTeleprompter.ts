import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_TELEPROMPTER, getSetting, saveSetting } from '../lib/storage';
import type { TeleprompterSettings } from '../types';

const SETTINGS_KEY = 'teleprompter';

export interface UseTeleprompterResult {
  settings: TeleprompterSettings;
  setText: (text: string) => void;
  setFontSize: (size: number) => void;
  setSpeed: (speed: number) => void;
  isPlaying: boolean;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  scrollRef: React.RefObject<HTMLDivElement>;
  resetPosition: () => void;
}

// Hook do teleprompter: rolagem automática por requestAnimationFrame,
// velocidade ajustável e persistência do texto/tamanho da fonte no IndexedDB.
export function useTeleprompter(): UseTeleprompterResult {
  const [settings, setSettings] = useState<TeleprompterSettings>(DEFAULT_TELEPROMPTER);
  const [isPlaying, setIsPlaying] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number>(0);

  useEffect(() => {
    getSetting<TeleprompterSettings>(SETTINGS_KEY).then((saved) => {
      if (saved) setSettings(saved);
    });
  }, []);

  const persist = useCallback((next: TeleprompterSettings) => {
    setSettings(next);
    saveSetting(SETTINGS_KEY, next).catch(() => {});
  }, []);

  const setText = useCallback((text: string) => persist({ ...settings, text }), [settings, persist]);
  const setFontSize = useCallback((fontSize: number) => persist({ ...settings, fontSize }), [settings, persist]);
  const setSpeed = useCallback((speed: number) => persist({ ...settings, speed }), [settings, persist]);

  const step = useCallback(
    (ts: number) => {
      if (!lastTsRef.current) lastTsRef.current = ts;
      const dt = (ts - lastTsRef.current) / 1000;
      lastTsRef.current = ts;
      const el = scrollRef.current;
      if (el) {
        el.scrollTop += settings.speed * dt;
      }
      rafRef.current = requestAnimationFrame(step);
    },
    [settings.speed]
  );

  const play = useCallback(() => {
    setIsPlaying(true);
  }, []);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const toggle = useCallback(() => setIsPlaying((p) => !p), []);

  useEffect(() => {
    if (isPlaying) {
      lastTsRef.current = 0;
      rafRef.current = requestAnimationFrame(step);
    } else if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, step]);

  const resetPosition = useCallback(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, []);

  return { settings, setText, setFontSize, setSpeed, isPlaying, play, pause, toggle, scrollRef, resetPosition };
}
