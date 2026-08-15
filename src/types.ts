export interface SubtitleBlock {
  id: number;
  start: number; // in milliseconds
  end: number;   // in milliseconds
  text: string;
}

export type AppView = 'edit' | 'sync' | 'ai' | 'raw';
