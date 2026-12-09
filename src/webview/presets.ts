import type { ConfigSettings, LookSettings } from '../shared';

export interface SocialSize {
  id: string;
  label: string;
  w: number;
  h: number;
}

export const SOCIAL_SIZES: SocialSize[] = [
  { id: '', label: 'Auto (fit code)', w: 0, h: 0 },
  { id: 'x', label: 'X / Twitter 16:9 (1600\u00D7900)', w: 1600, h: 900 },
  { id: 'linkedin', label: 'LinkedIn (1200\u00D7627)', w: 1200, h: 627 },
  { id: 'ig-square', label: 'Instagram square (1080\u00D71080)', w: 1080, h: 1080 },
  { id: 'ig-portrait', label: 'Instagram portrait (1080\u00D71350)', w: 1080, h: 1350 },
  { id: 'story', label: 'Story / Reel 9:16 (1080\u00D71920)', w: 1080, h: 1920 },
  { id: 'slide', label: 'Slide 16:9 (1920\u00D71080)', w: 1920, h: 1080 },
  { id: 'og', label: 'Open Graph (1200\u00D7630)', w: 1200, h: 630 },
];

export interface Gradient {
  id: string;
  label: string;
  from: string;
  to: string;
}

export const GRADIENTS: Gradient[] = [
  { id: 'sunset', label: 'Sunset', from: '#ff7e5f', to: '#feb47b' },
  { id: 'ocean', label: 'Ocean', from: '#2e3192', to: '#1bffff' },
  { id: 'grape', label: 'Grape', from: '#654ea3', to: '#eaafc8' },
  { id: 'neon', label: 'Neon', from: '#00c6ff', to: '#0072ff' },
  { id: 'forest', label: 'Forest', from: '#134e5e', to: '#71b280' },
  { id: 'candy', label: 'Candy', from: '#f857a6', to: '#ff5858' },
  { id: 'slate', label: 'Slate', from: '#232526', to: '#414345' },
  { id: 'flamingo', label: 'Flamingo', from: '#f77062', to: '#fe5196' },
  { id: 'aurora', label: 'Aurora', from: '#00c9ff', to: '#92fe9d' },
  { id: 'wine', label: 'Wine', from: '#7b4397', to: '#dc2430' },
  { id: 'charcoal', label: 'Charcoal', from: '#1e1e1e', to: '#3c3c3c' },
  { id: 'gold', label: 'Gold', from: '#f7971e', to: '#ffd200' },
];

export const FONTS = [
  'ui-monospace',
  'JetBrains Mono',
  'Fira Code',
  'Cascadia Code',
  'SF Mono',
  'Menlo',
  'Consolas',
  'IBM Plex Mono',
  'Courier New',
];

export { DEFAULT_LOOK, DEFAULT_CONFIG } from '../shared';
export type { LookSettings, ConfigSettings } from '../shared';
