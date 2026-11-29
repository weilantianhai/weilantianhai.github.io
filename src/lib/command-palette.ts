import { navigate } from 'astro:transitions/client';
import { toggleTheme } from '@/lib/theme';
import type { SlashCommandItem } from '@/types/index';

export interface CommandPaletteMountOptions {
  root: HTMLElement;
  items: SlashCommandItem[];
}

export function mountCommandPalette({ root, items }: CommandPaletteMountOptions): () => void {
  const input = root.querySelector<HTMLInputElement>('[data-cmd-input]');
  const list = root.querySelector<HTMLElement>('[data-cmd-list]');
  const empty = root.querySelector<HTMLElement>('[data-cmd-empty]');
  const backdrop = root.querySelector<HTMLElement>('[data-cmd-backdrop]');
  const closeBtn = root.querySelector<HTMLElement>('[data-cmd-close]');

  if (!input || !list || !empty) return () => {};

  let isOpen = false;
  let filtered = items.slice();
  let activeIdx = 0;

  const isTypingElement = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  };

  const renderList = () => {
    list.innerHTML = '';
    if (filtered.length === 0) {
      empty.classList.remove('hidden');
      return;
    }
    empty.classList.add('hidden');

    filtered.forEach((item, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const selected = index === activeIdx;
      btn.className = [
        'w-full flex items-center justify-between gap-4 px-3.5 py-2.5 rounded-lg text-left transition-colors cursor-pointer',
        selected
          ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] border border-[var(--border-strong)]'
          : 'border border-transparent text-[var(--text-secondary)] hover:bg-white/5',
      ].join(' ');

      btn.innerHTML = `
        <div class="min-w-0 flex items-center gap-3">
          <span class="font-catalog text-xs px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--accent)] shrink-0">${escapeHtml(item.command)}</span>
          <div class="min-w-0">
            <div class="text-sm font-medium text-[var(--text-primary)] truncate">${escapeHtml(item.label)}</div>
            <div class="text-xs text-[var(--text-muted)] truncate">${escapeHtml(item.description)}</div>
          </div>
        </div>
        <span class="font-catalog text-[11px] uppercase tracking-wider text-[var(--text-muted)] shrink-0">${escapeHtml(item.category)}</span>
      `;

      btn.addEventListener('mouseenter', () => {
        activeIdx = index;
        updateActiveHighlight();
      });
      btn.addEventListener('click', () => executeItem(item));
      list.appendChild(btn);
    });
  };

  const updateActiveHighlight = () => {
    const children = Array.from(list.children) as HTMLElement[];
    children.forEach((el, idx) => {
      if (idx === activeIdx) {
        el.className =
          'w-full flex items-center justify-between gap-4 px-3.5 py-2.5 rounded-lg text-left transition-colors cursor-pointer bg-[var(--accent-soft)] text-[var(--text-primary)] border border-[var(--border-strong)]';
        el.scrollIntoView({ block: 'nearest' });
      } else {
        el.className =
          'w-full flex items-center justify-between gap-4 px-3.5 py-2.5 rounded-lg text-left transition-colors cursor-pointer border border-transparent text-[var(--text-secondary)] hover:bg-white/5';
      }
    });
  };

  const filterItems = (raw: string) => {
    const q = raw.trim().toLowerCase().replace(/^\/+/, '');
    if (!q) {
      filtered = items.slice();
    } else {
      filtered = items.filter((item) => {
        const hay = [
          item.command,
          item.label,
          item.description,
          item.category,
          ...(item.keywords ?? []),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }
    activeIdx = 0;
    renderList();
  };

  const open = (prefill = '') => {
    isOpen = true;
    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');
    input.value = prefill;
    filterItems(prefill);
    requestAnimationFrame(() => input.focus());
  };

  const close = () => {
    isOpen = false;
    root.classList.add('hidden');
    root.setAttribute('aria-hidden', 'true');
  };

  const executeItem = (item: SlashCommandItem | undefined) => {
    if (!item) return;
    close();
    if (item.action === 'toggle-theme') {
      toggleTheme();
      return;
    }
    if (item.href) {
      void navigate(item.href);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === '/' && !isOpen && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (isTypingElement(e.target)) return;
      e.preventDefault();
      open('/');
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (isOpen) close();
      else open('/');
      return;
    }

    if (!isOpen) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length > 0) {
        activeIdx = (activeIdx + 1) % filtered.length;
        updateActiveHighlight();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length > 0) {
        activeIdx = (activeIdx - 1 + filtered.length) % filtered.length;
        updateActiveHighlight();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      executeItem(filtered[activeIdx]);
    }
  };

  const onInput = () => filterItems(input.value);
  const onOpenTrigger = () => open('/');
  const onDocumentClick = (e: MouseEvent) => {
    const trigger = (e.target as HTMLElement | null)?.closest('[data-open-cmd]');
    if (trigger) {
      e.preventDefault();
      open('/');
    }
  };

  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('click', onDocumentClick);
  input.addEventListener('input', onInput);
  backdrop?.addEventListener('click', close);
  closeBtn?.addEventListener('click', close);
  window.addEventListener('lightning:open-command-palette', onOpenTrigger);

  return () => {
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('click', onDocumentClick);
    input.removeEventListener('input', onInput);
    backdrop?.removeEventListener('click', close);
    closeBtn?.removeEventListener('click', close);
    window.removeEventListener('lightning:open-command-palette', onOpenTrigger);
  };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
