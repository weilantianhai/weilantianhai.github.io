import type { ThemeMode } from '@/types/index';
import { getTheme, onThemeChange } from './theme';

export type AccentId = 'klein' | 'cerulean' | 'prussian' | 'glacier';

export interface AccentPreset {
  id: AccentId;
  nameZh: string;
  nameEn: string;
  pigmentCode: string;
  lightHex: string;
  darkHex: string;
  lightSoft: string;
  darkSoft: string;
  lightBorderStrong: string;
  darkBorderStrong: string;
  lightHeatmap: [string, string, string, string];
  darkHeatmap: [string, string, string, string];
}

export const ACCENT_STORAGE_KEY = 'lightning-accent';
export const ACCENT_EVENT = 'lightning:accent-change';
export const DEFAULT_ACCENT: AccentId = 'klein';

export const ACCENT_PRESETS: Record<AccentId, AccentPreset> = {
  klein: {
    id: 'klein',
    nameZh: '莫兰迪雾霾蓝',
    nameEn: 'Morandi Mist Blue',
    pigmentCode: 'MB 01',
    lightHex: '#5b7a94',
    darkHex: '#91afc6',
    lightSoft: 'rgba(91, 122, 148, 0.11)',
    darkSoft: 'rgba(145, 175, 198, 0.16)',
    lightBorderStrong: 'rgba(91, 122, 148, 0.36)',
    darkBorderStrong: 'rgba(145, 175, 198, 0.42)',
    lightHeatmap: ['#ced9e2', '#9db4c6', '#6f8ea8', '#49667e'],
    darkHeatmap: ['#2c3a47', '#42596d', '#67849e', '#91afc6'],
  },
  cerulean: {
    id: 'cerulean',
    nameZh: '莫兰迪海盐灰蓝',
    nameEn: 'Morandi Sea Salt',
    pigmentCode: 'MB 02',
    lightHex: '#5d838e',
    darkHex: '#90b8c3',
    lightSoft: 'rgba(93, 131, 142, 0.11)',
    darkSoft: 'rgba(144, 184, 195, 0.16)',
    lightBorderStrong: 'rgba(93, 131, 142, 0.36)',
    darkBorderStrong: 'rgba(144, 184, 195, 0.42)',
    lightHeatmap: ['#d2e0e3', '#a0bcc4', '#6d94a0', '#486a74'],
    darkHeatmap: ['#27383e', '#3c5861', '#658b97', '#90b8c3'],
  },
  prussian: {
    id: 'prussian',
    nameZh: '莫兰迪烟熏陶褐',
    nameEn: 'Morandi Smoked Clay',
    pigmentCode: 'MT 04',
    lightHex: '#8c7668',
    darkHex: '#bda799',
    lightSoft: 'rgba(140, 118, 104, 0.11)',
    darkSoft: 'rgba(189, 167, 153, 0.16)',
    lightBorderStrong: 'rgba(140, 118, 104, 0.36)',
    darkBorderStrong: 'rgba(189, 167, 153, 0.42)',
    lightHeatmap: ['#e4ddd7', '#cbbcb1', '#a58f80', '#776356'],
    darkHeatmap: ['#38312c', '#584b43', '#8c7668', '#bda799'],
  },
  glacier: {
    id: 'glacier',
    nameZh: '莫兰迪灰豆绿',
    nameEn: 'Morandi Sage Grey',
    pigmentCode: 'MG 03',
    lightHex: '#688076',
    darkHex: '#98b3a8',
    lightSoft: 'rgba(104, 128, 118, 0.11)',
    darkSoft: 'rgba(152, 179, 168, 0.16)',
    lightBorderStrong: 'rgba(104, 128, 118, 0.36)',
    darkBorderStrong: 'rgba(152, 179, 168, 0.42)',
    lightHeatmap: ['#d4ddd9', '#a6baae', '#779185', '#51695f'],
    darkHeatmap: ['#293530', '#3f534a', '#688076', '#98b3a8'],
  },
};

export const ACCENT_LIST: AccentPreset[] = [
  ACCENT_PRESETS.klein,
  ACCENT_PRESETS.cerulean,
  ACCENT_PRESETS.glacier,
  ACCENT_PRESETS.prussian,
];

export function normalizeAccent(raw: string | null | undefined): AccentId {
  if (raw === 'klein' || raw === 'cerulean' || raw === 'prussian' || raw === 'glacier') {
    return raw;
  }
  return DEFAULT_ACCENT;
}

export function getAccentId(): AccentId {
  if (typeof window === 'undefined') return DEFAULT_ACCENT;
  try {
    const attr = document.documentElement.dataset.accent;
    if (attr) return normalizeAccent(attr);
    return normalizeAccent(localStorage.getItem(ACCENT_STORAGE_KEY));
  } catch {
    return DEFAULT_ACCENT;
  }
}

export function getAccentPreset(id: AccentId = getAccentId()): AccentPreset {
  return ACCENT_PRESETS[normalizeAccent(id)];
}

export function getAccentHex(id: AccentId = getAccentId(), theme: ThemeMode = getTheme()): string {
  const preset = getAccentPreset(id);
  return theme === 'blueprint-dark' ? preset.darkHex : preset.lightHex;
}

export function applyAccentCss(id: AccentId = getAccentId(), theme: ThemeMode = getTheme()): AccentPreset {
  const preset = getAccentPreset(id);
  if (typeof document === 'undefined') return preset;

  const isDark = theme === 'blueprint-dark';
  const root = document.documentElement;
  root.dataset.accent = preset.id;

  const style = root.style;
  style.setProperty('--accent', isDark ? preset.darkHex : preset.lightHex);
  style.setProperty('--accent-soft', isDark ? preset.darkSoft : preset.lightSoft);
  style.setProperty('--border-strong', isDark ? preset.darkBorderStrong : preset.lightBorderStrong);

  const hm = isDark ? preset.darkHeatmap : preset.lightHeatmap;
  style.setProperty('--hm-1', hm[0]);
  style.setProperty('--hm-2', hm[1]);
  style.setProperty('--hm-3', hm[2]);
  style.setProperty('--hm-4', hm[3]);

  return preset;
}

export function setAccent(id: AccentId): AccentPreset {
  const normalized = normalizeAccent(id);
  try {
    localStorage.setItem(ACCENT_STORAGE_KEY, normalized);
  } catch {
    // ignore storage errors in restricted environments
  }
  const theme = getTheme();
  const preset = applyAccentCss(normalized, theme);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(ACCENT_EVENT, {
        detail: {
          id: preset.id,
          preset,
          theme,
          hex: theme === 'blueprint-dark' ? preset.darkHex : preset.lightHex,
        },
      })
    );
  }
  return preset;
}

export function onAccentChange(
  callback: (payload: { id: AccentId; preset: AccentPreset; theme: ThemeMode; hex: string }) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const emit = (themeOverride?: ThemeMode) => {
    const id = getAccentId();
    const theme = themeOverride ?? getTheme();
    const preset = applyAccentCss(id, theme);
    callback({
      id,
      preset,
      theme,
      hex: theme === 'blueprint-dark' ? preset.darkHex : preset.lightHex,
    });
  };

  const onAccentEvt = () => emit();
  window.addEventListener(ACCENT_EVENT, onAccentEvt);
  const offTheme = onThemeChange((nextTheme) => emit(nextTheme));

  return () => {
    window.removeEventListener(ACCENT_EVENT, onAccentEvt);
    offTheme();
  };
}
