/**
 * Remark plugin that transforms fenced ```html-live (or ```html live) code blocks
 * into sandboxed interactive iframe previews. Supports both inline HTML source
 * (srcdoc) and external / in-repo pages via `src="..."` or single-line body URL.
 */
import fs from 'node:fs';
import path from 'node:path';

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeSrc(raw) {
  let val = String(raw || '').trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) return val;
  if (val.startsWith('//') || /^[a-z][a-z0-9+.-]*:/i.test(val)) return '';

  val = val.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '').replace(/^\/?(?:public\/)+/i, '');
  if (!val || /(^|\/)\.\.(\/|$)/.test(val)) return '';
  return val.startsWith('/') ? val : `/${val}`;
}

function applyBasePath(src) {
  const base = (process.env.BASE_PATH || '/').trim() || '/';
  if (src.startsWith('/') && base !== '/') {
    const cleanBase = base.replace(/\/+$/, '');
    if (!src.startsWith(`${cleanBase}/`) && src !== cleanBase) {
      return `${cleanBase}${src}`;
    }
  }
  return src;
}

function readLocalDemoSource(src) {
  if (!src.startsWith('/')) return null;
  try {
    const cleanPath = decodeURIComponent(src.split(/[?#]/)[0]).replace(/^\/+/, '');
    if (!cleanPath) return null;
    const publicDir = path.resolve(process.cwd(), 'public');
    let target = path.resolve(publicDir, cleanPath);
    if (target !== publicDir && !target.startsWith(`${publicDir}${path.sep}`)) {
      return null;
    }
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
      target = path.join(target, 'index.html');
    }
    if (!fs.existsSync(target)) return null;
    const stat = fs.statSync(target);
    if (!stat.isFile()) return null;
    const ext = path.extname(target).toLowerCase();
    if (ext !== '.html' && ext !== '.htm') return null;
    if (stat.size > 512 * 1024) return null;
    return fs.readFileSync(target, 'utf8');
  } catch {
    return null;
  }
}

function parseMeta(meta = '') {
  let title = '交互式网页预览';
  let height = 480;
  let src = '';
  const showSource = !/\b(?:source\s*=\s*false|nosource|hide-source)\b/i.test(meta);

  const titleMatch = meta.match(/title\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  if (titleMatch) {
    title = (titleMatch[1] ?? titleMatch[2] ?? '').trim() || title;
  }

  const heightMatch = meta.match(/height\s*=\s*(\d{2,4})/i);
  if (heightMatch) {
    const parsed = Number.parseInt(heightMatch[1], 10);
    if (Number.isFinite(parsed)) {
      height = Math.max(220, Math.min(1200, parsed));
    }
  }

  const srcMatch = meta.match(/(?:src|url)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))/i);
  if (srcMatch) {
    src = sanitizeSrc(srcMatch[1] ?? srcMatch[2] ?? srcMatch[3] ?? '');
  }

  return { title, height, src, showSource };
}

function isLiveHtmlNode(node) {
  if (!node || node.type !== 'code') return false;
  const lang = (node.lang || '').toLowerCase();
  if (lang === 'html-live' || lang === 'live-html') return true;
  if (lang === 'html' && /\b(live|preview)\b/i.test(node.meta || '')) return true;
  return false;
}

function renderCard({ title, height, src, showSource, rawCode }) {
  if (src) {
    const frameSrc = applyBasePath(src);
    const localSource = showSource ? readLocalDemoSource(src) : null;
    const hasSource = typeof localSource === 'string' && localSource.length > 0;

    const tabsHtml = hasSource
      ? `<div class="live-html-tabs" role="tablist" aria-label="视图切换">
        <button type="button" class="live-html-tab is-active" data-live-tab="preview" aria-selected="true">预览</button>
        <button type="button" class="live-html-tab" data-live-tab="source" aria-selected="false">源码</button>
      </div>`
      : '';
    const copyHtml = hasSource
      ? `\n      <button type="button" class="live-html-btn" data-live-copy title="复制完整 HTML">复制</button>`
      : '';
    const sourcePreHtml = hasSource
      ? `\n  <pre class="live-html-source hidden" data-live-source><code>${escapeHtml(localSource)}</code></pre>`
      : '';

    return `<div class="live-html-card not-prose" data-live-html data-live-mode="url" data-live-src="${escapeAttr(frameSrc)}">
  <div class="live-html-toolbar">
    <div class="live-html-title-wrap">
      <span class="live-html-dot" aria-hidden="true"></span>
      <span class="live-html-badge">LIVE PAGE</span>
      <span class="live-html-title">${escapeHtml(title)}</span>
    </div>
    <div class="live-html-actions">
      ${tabsHtml}
      <button type="button" class="live-html-btn" data-live-reload title="重新加载页面">重载</button>${copyHtml}
      <a class="live-html-btn" href="${escapeAttr(frameSrc)}" target="_blank" rel="noopener noreferrer" data-live-open title="在新标签页全屏打开">新窗口 ↗</a>
    </div>
  </div>
  <div class="live-html-preview-wrap" data-live-preview style="height: ${height}px;">
    <div class="live-html-skeleton skeleton-shimmer" data-live-skeleton aria-hidden="true">
      <span class="font-catalog text-[11px] tracking-[0.14em] text-[var(--text-muted)]">LOADING INTERACTIVE PREVIEW...</span>
    </div>
    <iframe
      class="live-html-frame"
      title="${escapeAttr(title)}"
      sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-downloads"
      referrerpolicy="no-referrer-when-downgrade"
      loading="lazy"
      src="${escapeAttr(frameSrc)}"
    ></iframe>
  </div>${sourcePreHtml}
</div>`;
  }

  return `<div class="live-html-card not-prose" data-live-html data-live-mode="inline">
  <div class="live-html-toolbar">
    <div class="live-html-title-wrap">
      <span class="live-html-dot" aria-hidden="true"></span>
      <span class="live-html-badge">LIVE HTML</span>
      <span class="live-html-title">${escapeHtml(title)}</span>
    </div>
    <div class="live-html-actions">
      <div class="live-html-tabs" role="tablist" aria-label="视图切换">
        <button type="button" class="live-html-tab is-active" data-live-tab="preview" aria-selected="true">预览</button>
        <button type="button" class="live-html-tab" data-live-tab="source" aria-selected="false">源码</button>
      </div>
      <button type="button" class="live-html-btn" data-live-reload title="重新运行">重载</button>
      <button type="button" class="live-html-btn" data-live-copy title="复制完整 HTML">复制</button>
      <button type="button" class="live-html-btn" data-live-open title="在新标签页全屏打开">新窗口 ↗</button>
    </div>
  </div>
  <div class="live-html-preview-wrap" data-live-preview style="height: ${height}px;">
    <div class="live-html-skeleton skeleton-shimmer" data-live-skeleton aria-hidden="true">
      <span class="font-catalog text-[11px] tracking-[0.14em] text-[var(--text-muted)]">LOADING INTERACTIVE PREVIEW...</span>
    </div>
    <iframe
      class="live-html-frame"
      title="${escapeAttr(title)}"
      sandbox="allow-scripts allow-forms allow-modals allow-popups allow-downloads"
      loading="lazy"
      srcdoc="${escapeAttr(rawCode)}"
    ></iframe>
  </div>
  <pre class="live-html-source hidden" data-live-source><code>${escapeHtml(rawCode)}</code></pre>
</div>`;
}

function walkTree(node) {
  if (!node || !Array.isArray(node.children)) return;

  for (let i = 0; i < node.children.length; i++) {
    const child = node.children[i];
    if (isLiveHtmlNode(child)) {
      const rawCode = child.value || '';
      const metaParsed = parseMeta(child.meta || '');
      let src = metaParsed.src;
      if (!src) {
        const trimmed = rawCode.trim();
        if (
          /^(?:\/(?!\/)|https?:\/\/|(?:public\/|\.?\/)?demos\/)\S+$/i.test(trimmed) &&
          !trimmed.includes('<')
        ) {
          src = sanitizeSrc(trimmed);
        }
      }

      const html = renderCard({
        title: metaParsed.title,
        height: metaParsed.height,
        src,
        showSource: metaParsed.showSource,
        rawCode,
      });

      node.children[i] = { type: 'html', value: html };
    } else {
      walkTree(child);
    }
  }
}

export default function remarkHtmlLive() {
  return (tree) => {
    walkTree(tree);
  };
}
