import { loadFont as loadJakarta } from '@remotion/google-fonts/PlusJakartaSans';
import { loadFont as loadInter } from '@remotion/google-fonts/Inter';
import { loadFont as loadMono } from '@remotion/google-fonts/JetBrainsMono';

const display = loadJakarta('normal', { weights: ['500', '600', '700', '800'], subsets: ['latin'] });
const inter = loadInter('normal', { weights: ['400', '500', '600', '700'], subsets: ['latin'] });
const mono = loadMono('normal', { weights: ['500', '700'], subsets: ['latin'] });

// NXTGEN brand: logo blue and red on a bright, airy background (matches the website).
export const C = {
  azure: '#1f75b3', // primary brand blue
  sky: '#4aa1d8',
  logoBlue: '#1a9ad6',
  red: '#c8363a',
  logoRed: '#c8202b',
  navy: '#1c2033',
  success: '#16A34A',
  warning: '#D97706',
  error: '#DC2626',
  text: '#1c2033',
  muted: '#5B6478',
  line: '#E3E8F0',
  card: '#FFFFFF',
  bg: '#F6F9FC',
  ice: '#e2eff8',
  mint: '#d6f4f4',
};

export const FONT = `${display.fontFamily}, -apple-system, "Helvetica Neue", Arial, sans-serif`;
export const SUB_FONT = `${inter.fontFamily}, -apple-system, sans-serif`;
export const MONO = `${mono.fontFamily}, "SF Mono", Menlo, monospace`;

export const gradient = `linear-gradient(120deg, ${C.azure}, ${C.sky})`;
export const redGradient = `linear-gradient(120deg, ${C.red}, #e5484d)`;
export const SHADOW = '0 24px 60px rgba(20, 45, 90, 0.10), 0 2px 8px rgba(20, 45, 90, 0.06)';
