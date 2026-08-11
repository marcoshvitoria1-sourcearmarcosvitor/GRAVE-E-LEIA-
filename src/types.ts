// Tipos centrais do aplicativo Grave & Leia

export type FunctionId =
  | 'home'
  | 'vertical'
  | 'horizontal'
  | 'presentation'
  | 'editor'
  | 'split'
  | 'library';

export type CameraFacing = 'user' | 'environment';

export type RecordingState = 'idle' | 'recording' | 'paused' | 'stopped';

export interface VideoRecord {
  id: string;
  name: string;
  createdAt: number;
  durationSec: number;
  sizeBytes: number;
  mimeType: string;
  thumbnail: string; // dataURL
  blob: Blob;
  source: FunctionId;
}

export interface TeleprompterSettings {
  text: string;
  speed: number; // px por tick
  fontSize: number; // px
}

export interface AppSettings {
  teleprompter: TeleprompterSettings;
}
