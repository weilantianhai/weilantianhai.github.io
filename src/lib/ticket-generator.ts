import type { ThemeMode } from '@/types/index';
import { getAccentHex, getAccentId, getAccentPreset, type AccentId } from './accent';
import { getTheme } from './theme';
import { getBeijingDateKey } from '../utils/date';

export interface TicketState {
  serial: string;
  issuedDate: string;
  stamped: boolean;
  stampedAt: string | null;
  themeMode: ThemeMode;
  accentId: AccentId;
}

const TICKET_STORAGE_KEY = 'lightning-museum-ticket-v1';

interface StoredTicketRecord {
  serial: string;
  issuedDate: string;
  stamped: boolean;
  stampedAt: string | null;
}

function generateSerial(dateKey: string): string {
  const ym = dateKey.slice(2, 7).replace('-', '');
  const rnd = String(Math.floor(100 + Math.random() * 899));
  return `NO. ${ym}-${rnd}`;
}

function readStoredTicket(): StoredTicketRecord {
  const today = getBeijingDateKey();
  if (typeof window === 'undefined') {
    return {
      serial: `NO. ${today.slice(2, 7).replace('-', '')}-042`,
      issuedDate: today,
      stamped: false,
      stampedAt: null,
    };
  }
  try {
    const raw = localStorage.getItem(TICKET_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredTicketRecord>;
      if (parsed.serial && parsed.issuedDate) {
        return {
          serial: parsed.serial,
          issuedDate: parsed.issuedDate,
          stamped: Boolean(parsed.stamped),
          stampedAt: parsed.stampedAt ?? null,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  const fresh: StoredTicketRecord = {
    serial: generateSerial(today),
    issuedDate: today,
    stamped: false,
    stampedAt: null,
  };
  writeStoredTicket(fresh);
  return fresh;
}

function writeStoredTicket(record: StoredTicketRecord): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(TICKET_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // ignore storage errors
  }
}

export function getTicketState(): TicketState {
  const stored = readStoredTicket();
  return {
    ...stored,
    themeMode: getTheme(),
    accentId: getAccentId(),
  };
}

export function stampTicket(): TicketState {
  const current = readStoredTicket();
  const next: StoredTicketRecord = {
    ...current,
    stamped: true,
    stampedAt: getBeijingDateKey(),
  };
  writeStoredTicket(next);
  return {
    ...next,
    themeMode: getTheme(),
    accentId: getAccentId(),
  };
}

export function downloadMuseumTicketPng(): void {
  if (typeof document === 'undefined') return;

  const state = getTicketState();
  const theme = getTheme();
  const isDark = theme === 'blueprint-dark';
  const accentHex = getAccentHex(state.accentId, theme);
  const accentPreset = getAccentPreset(state.accentId);

  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 520;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Card background (Morandi warm linen & dusk slate)
  const paper = isDark ? '#1d242c' : '#faf8f4';
  const subPaper = isDark ? '#232b34' : '#f2efe9';
  const ink = isDark ? '#ece9e2' : '#2c333a';
  const muted = isDark ? '#8a949d' : '#6c747c';
  const rule = isDark ? 'rgba(226, 222, 214, 0.16)' : 'rgba(68, 74, 80, 0.14)';

  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 1200, 520);

  // Subtle architectural grid on main ticket body
  ctx.strokeStyle = isDark ? 'rgba(145, 175, 198, 0.08)' : 'rgba(91, 122, 148, 0.06)';
  ctx.lineWidth = 1;
  for (let x = 40; x < 840; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 520);
    ctx.stroke();
  }
  for (let y = 40; y < 520; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(840, y);
    ctx.stroke();
  }

  // Right tear-off stub background
  ctx.fillStyle = subPaper;
  ctx.fillRect(850, 0, 350, 520);

  // Top color pigment band
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 1200, 14);

  // Outer architectural border
  ctx.strokeStyle = rule;
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 28, 1164, 474);

  // Perforated tear line at x = 850
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = rule;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(850, 34);
  ctx.lineTo(850, 496);
  ctx.stroke();
  ctx.restore();

  // Semicircle notches at top and bottom of tear line
  ctx.fillStyle = isDark ? '#181e24' : '#e6e2da';
  ctx.beginPath();
  ctx.arc(850, 28, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(850, 502, 13, 0, Math.PI * 2);
  ctx.fill();

  // Left main body typography
  ctx.fillStyle = accentHex;
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText('MORANDI FINE ART MUSEUM  ·  PASS ADMISSION', 58, 88);

  ctx.fillStyle = ink;
  ctx.font = '700 52px "Space Grotesk", "Noto Sans SC", sans-serif';
  ctx.fillText('LIGHTNING 美术陈列馆', 56, 158);

  ctx.fillStyle = muted;
  ctx.font = '500 22px "Space Grotesk", "Noto Sans SC", sans-serif';
  ctx.fillText('常设展区：01 作品馆  /  02 笔记馆  /  03 光影馆  /  04 关于', 58, 206);

  // Divider line
  ctx.fillStyle = rule;
  ctx.fillRect(58, 240, 740, 2);

  // Metadata grid row
  const cols = [
    { label: 'TICKET SERIAL', value: state.serial },
    { label: 'BEIJING DATE', value: state.issuedDate },
    { label: 'PIGMENT EDITION', value: `${accentPreset.pigmentCode} · ${accentPreset.nameZh}` },
  ];
  cols.forEach((col, i) => {
    const cx = 58 + i * 250;
    ctx.fillStyle = muted;
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(col.label, cx, 290);

    ctx.fillStyle = ink;
    ctx.font = '700 22px "JetBrains Mono", "Noto Sans SC", sans-serif';
    ctx.fillText(col.value, cx, 326);
  });

  // Curatorial quote + barcode bars at bottom-left
  ctx.fillStyle = muted;
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText('CURATED BY WEILANTIANHAI · ZÜRICH / SHANGHAI · BAY 01—04', 58, 412);

  // Crisp Swiss barcode aesthetic
  let bx = 58;
  const barWidths = [6, 3, 9, 3, 4, 8, 2, 6, 3, 10, 4, 3, 7, 3, 5, 9, 3, 4, 6, 2, 8];
  ctx.fillStyle = ink;
  barWidths.forEach((w, idx) => {
    if (idx % 2 === 0) {
      ctx.fillRect(bx, 434, w, 34);
    }
    bx += w + 4;
  });

  // Right tear-off stub details
  ctx.fillStyle = accentHex;
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText('STUB / 存根', 886, 88);

  ctx.fillStyle = ink;
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.fillText(state.serial, 886, 134);

  ctx.fillStyle = muted;
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText('DATE  ' + state.issuedDate, 886, 174);
  ctx.fillText('ZONE  BAY 01 — 04', 886, 200);
  ctx.fillText('THEME ' + (isDark ? 'BLUEPRINT' : 'SWISS LIGHT'), 886, 226);

  // Exhibition Stamp (either stamped cobalt/vermilion seal or waiting outline)
  ctx.save();
  ctx.translate(1025, 355);
  ctx.rotate(-0.14);
  if (state.stamped) {
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = accentHex;
    ctx.textAlign = 'center';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText('SWISS GALLERY · CERTIFIED', 0, -24);
    ctx.font = '700 22px "Space Grotesk", "Noto Sans SC", sans-serif';
    ctx.fillText('观展已鉴印', 0, 6);
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(state.stampedAt ?? state.issuedDate, 0, 32);
  } else {
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = muted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = muted;
    ctx.textAlign = 'center';
    ctx.font = '600 14px "Space Grotesk", "Noto Sans SC", sans-serif';
    ctx.fillText('待盖纪念章', 0, 5);
  }
  ctx.restore();

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lightning-museum-ticket-${state.serial.replace(/[^a-zA-Z0-9-]+/g, '')}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
