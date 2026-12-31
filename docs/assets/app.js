/* 黑白卡圖庫 — 純前端，無框架、無外部依賴 */
import {
  escapeHtml,
  filterCards,
  parseSelected,
  buildZip,
} from './card-utils.js';

(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const state = {
    age: 'all',
    theme: 'all',
    q: '',
    selected: new Set(parseSelected(localStorage.getItem('bcc.selected'))),
  };

  let DATA = null;
  let filtered = [];
  let viewerIndex = -1;
  let lastFocus = null;

  /* ------------------------------------------------------------------ 資料 */
  async function load() {
    const res = await fetch('data/cards.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('cards.json 載入失敗：' + res.status);
    DATA = await res.json();
    const known = new Set(DATA.cards.map((c) => c.id));
    state.selected = new Set([...state.selected].filter((id) => known.has(id)));
    persistSelected();
    buildChips();
    buildDownloads();
    bindEvents();
    applyFilters();
    updateSelBar();
  }

  /* ------------------------------------------------------------------ 篩選 */
  function applyFilters() {
    filtered = filterCards(DATA.cards, state);
    $('#resultCount').textContent = filtered.length;
    $('#emptyState').hidden = filtered.length > 0;
    renderGrid(filtered);
  }

  /* ------------------------------------------------------------------ 篩選列 */
  function buildChips() {
    const ages = [['all', '全部'], ['0-2', '0-2 個月'], ['2-4', '2-4 個月'], ['3-6', '3-6 個月']];
    $('#ageChips').innerHTML = ages.map(([v, l]) => {
      const n = v === 'all' ? DATA.total : DATA.cards.filter((c) => c.age === v).length;
      return `<button class="chip" data-age="${escapeHtml(v)}" aria-pressed="${v === state.age}">${escapeHtml(l)}<span class="n">${n}</span></button>`;
    }).join('');

    $('#themeChips').innerHTML =
      `<button class="chip" data-theme="all" aria-pressed="${state.theme === 'all'}">全部主題<span class="n">${DATA.total}</span></button>` +
      DATA.themes.map((t) =>
        `<button class="chip" data-theme="${escapeHtml(t.slug)}" aria-pressed="${state.theme === t.slug}">${escapeHtml(t.label)}<span class="n">${Number(t.count) || 0}</span></button>`
      ).join('');
  }

  /* ------------------------------------------------------------------ 卡片網格 */
  function cardHtml(c) {
    const sel = state.selected.has(c.id);
    const id = escapeHtml(c.id);
    const title = escapeHtml(c.title);
    const themeLabel = escapeHtml(c.themeLabel);
    return `<article class="card" data-id="${id}">
      <div class="card-img" data-act="view" role="button" tabindex="0" aria-label="放大檢視 ${title}">
        <img src="${escapeHtml(c.thumb)}" alt="${title}（${themeLabel}）" loading="lazy" width="320" height="320">
        <div class="card-badges">
          <span class="pill pill-age">${escapeHtml(c.ageLabel)}</span>
          ${sel ? '<span class="pill pill-sel">已選</span>' : ''}
        </div>
      </div>
      <div class="card-body">
        <p class="card-theme">${themeLabel}</p>
        <h3 class="card-title">${title}</h3>
        <div class="card-actions">
          <a class="icon-btn" href="${escapeHtml(c.png)}" download="${id}.png">⬇ PNG</a>
          <a class="icon-btn" href="${escapeHtml(c.svg)}" download="${id}.svg">⬇ SVG</a>
          <button class="icon-btn ${sel ? 'on' : ''}" data-act="select">${sel ? '✓ 已選' : '+ 列印'}</button>
        </div>
      </div>
    </article>`;
  }

  function renderGrid(list) {
    const grid = $('#grid');
    grid.innerHTML = list.map(cardHtml).join('');
  }

  /* ------------------------------------------------------------------ 下載中心 */
  function buildDownloads() {
    $('#dlGrid').innerHTML = DATA.themes.map((t) => `
      <div class="dl-item">
        <b>${escapeHtml(t.label)}</b>
        <span>${escapeHtml(t.desc)}</span>
        <div class="dl-links">
          <a href="downloads/${escapeHtml(t.slug)}.zip" download>⬇ PNG + SVG</a>
          <a href="downloads/${escapeHtml(t.slug)}-A4.pdf" download>⬇ A4 PDF</a>
        </div>
      </div>`).join('');
  }

  /* ------------------------------------------------------------------ 選取 */
  function persistSelected() {
    if (state.selected.size) localStorage.setItem('bcc.selected', JSON.stringify([...state.selected]));
    else localStorage.removeItem('bcc.selected');
  }

  function toggleSelect(id) {
    if (state.selected.has(id)) state.selected.delete(id);
    else state.selected.add(id);
    persistSelected();
    updateSelBar();
    const el = $(`.card[data-id="${CSS.escape(id)}"]`);
    if (el) {
      const btn = $('[data-act="select"]', el);
      const on = state.selected.has(id);
      btn.classList.toggle('on', on);
      btn.textContent = on ? '✓ 已選' : '+ 列印';
      const badge = $('.pill-sel', el);
      if (on && !badge) $('.card-badges', el).insertAdjacentHTML('beforeend', '<span class="pill pill-sel">已選</span>');
      if (!on && badge) badge.remove();
    }
    if (viewerIndex >= 0 && filtered[viewerIndex] && filtered[viewerIndex].id === id) syncViewerSel();
  }

  function updateSelBar() {
    const n = state.selected.size;
    $('#printBar').hidden = n === 0;
    $('#selCount').textContent = n;
  }

  /* ------------------------------------------------------------------ 對話框焦點 */
  function openDialog(modal) {
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    const closeBtn = $('.modal-close', modal);
    if (closeBtn) closeBtn.focus();
  }

  function closeDialog(modal) {
    if (modal.hidden) return;
    modal.hidden = true;
    if ($('#viewer').hidden && $('#printModal').hidden) {
      document.body.style.overflow = '';
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    }
  }

  function trapFocus(e) {
    if (e.key !== 'Tab') return;
    const modal = !$('#viewer').hidden ? $('#viewer') : !$('#printModal').hidden ? $('#printModal') : null;
    if (!modal) return;
    const focusable = $$('a[href], button:not([disabled]), select, input, textarea, [tabindex]:not([tabindex="-1"])', modal)
      .filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  /* ------------------------------------------------------------------ 放大檢視 */
  function openViewer(index) {
    viewerIndex = index;
    syncViewerSel();
    openDialog($('#viewer'));
  }
  function closeViewer() {
    closeDialog($('#viewer'));
    viewerIndex = -1;
  }
  function syncViewerSel() {
    const c = filtered[viewerIndex];
    if (!c) return;
    $('#viewerImg').src = c.png;
    $('#viewerImg').alt = c.title;
    $('#viewerTheme').textContent = `${c.themeLabel}・${c.id}`;
    $('#viewerTitle').textContent = c.title;
    $('#viewerDesc').textContent = c.desc;
    $('#viewerAge').textContent = `建議月齡 ${c.ageLabel}・${c.themeLabel}`;
    $('#viewerPng').href = c.png;
    $('#viewerPng').setAttribute('download', `${c.id}.png`);
    $('#viewerSvg').href = c.svg;
    $('#viewerSvg').setAttribute('download', `${c.id}.svg`);
    $('#viewerAdd').textContent = state.selected.has(c.id) ? '✓ 已加入列印清單' : '加入列印清單';
    $('#viewerAdd').classList.toggle('on', state.selected.has(c.id));
  }
  function stepViewer(delta) {
    if (!filtered.length) return;
    viewerIndex = (viewerIndex + delta + filtered.length) % filtered.length;
    syncViewerSel();
  }

  /* ------------------------------------------------------------------ 列印版面 */
  function scopeCards() {
    const scope = $('#printScope').value;
    if (scope === 'selected') return DATA.cards.filter((c) => state.selected.has(c.id));
    if (scope === 'filtered') return filtered;
    return DATA.cards;
  }

  function renderPrintPreview() {
    const n = parseInt($('#printLayout').value, 10);
    const cards = scopeCards();
    const pages = Math.ceil(cards.length / n) || 0;
    const shown = Math.min(pages, 3);
    const cols = n === 9 ? 3 : 2;
    const rows = n === 9 ? 3 : n === 6 ? 3 : 2;

    $('#printPreview').innerHTML = Array.from({ length: shown }, (_, p) => {
      const chunk = cards.slice(p * n, p * n + n);
      const cells = Array.from({ length: n }, (_, i) =>
        chunk[i]
          ? `<div class="pp-cell"><img src="${escapeHtml(chunk[i].thumb)}" alt=""></div>`
          : `<div class="pp-cell"></div>`
      ).join('');
      return `<div class="print-page-preview" style="grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rows},1fr)">${cells}</div>`;
    }).join('');

    $('#printSummary').textContent =
      `共 ${cards.length} 張卡片，排成 ${pages} 頁（每頁 ${n} 張）。` +
      (pages > shown ? `預覽顯示前 ${shown} 頁。` : '') +
      ` 列印時縮放請選「實際大小 / 100%」。`;
    $('#doPrint').disabled = cards.length === 0;
  }

  function buildPrintDoc() {
    const n = parseInt($('#printLayout').value, 10);
    const paper = $('#printPaper').value;
    const cut = $('#printCut').checked;
    const cards = scopeCards();
    const root = $('#printRoot');
    document.documentElement.classList.toggle('paper-letter', paper === 'letter');

    root.innerHTML = '';
    for (let i = 0; i < cards.length; i += n) {
      const chunk = cards.slice(i, i + n);
      const page = document.createElement('div');
      page.className = `print-page l${n}`;
      chunk.forEach((c) => {
        const cell = document.createElement('div');
        cell.className = 'print-cell' + (cut ? ' cut' : '');
        const img = document.createElement('img');
        img.src = c.png;
        img.alt = c.title;
        cell.appendChild(img);
        page.appendChild(cell);
      });
      root.appendChild(page);
    }
  }

  function openPrintModal() {
    renderPrintPreview();
    openDialog($('#printModal'));
  }
  function closePrintModal() {
    closeDialog($('#printModal'));
  }

  function waitForImages(root) {
    const imgs = Array.from(root.querySelectorAll('img'));
    return Promise.all(imgs.map((img) => {
      if (img.complete && img.naturalWidth) return Promise.resolve();
      return new Promise((resolve) => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
      });
    }));
  }

  async function doPrint() {
    buildPrintDoc();
    closePrintModal();
    await waitForImages($('#printRoot'));
    window.print();
  }

  /* ------------------------------------------------------------------ 動態 ZIP */
  async function zipFiltered() {
    if (!filtered.length) return;
    const btn = $('#zipFiltered');
    const label = btn.textContent;
    btn.textContent = '⏳ 打包中…';
    btn.disabled = true;
    try {
      const files = [];
      for (const c of filtered) {
        const res = await fetch(c.png);
        if (!res.ok) throw new Error('下載失敗：' + c.png);
        const buf = new Uint8Array(await res.arrayBuffer());
        files.push({ name: `${c.theme}/png/${c.id}.png`, data: buf });
      }
      const blob = new Blob([buildZip(files)], { type: 'application/zip' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'baby-cards-filtered.zip';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (err) {
      alert('打包下載需要透過網站伺服器開啟（本機直接開檔時請用單張下載或下載中心的壓縮包）。');
    } finally {
      btn.textContent = label;
      btn.disabled = false;
    }
  }

  /* ------------------------------------------------------------------ 事件 */
  function bindEvents() {
    $('#ageChips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-age]');
      if (!btn) return;
      state.age = btn.dataset.age;
      $$('#ageChips .chip').forEach((c) => c.setAttribute('aria-pressed', String(c === btn)));
      applyFilters();
    });

    $('#themeChips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-theme]');
      if (!btn) return;
      state.theme = btn.dataset.theme;
      $$('#themeChips .chip').forEach((c) => c.setAttribute('aria-pressed', String(c === btn)));
      applyFilters();
    });

    let timer;
    $('#search').addEventListener('input', (e) => {
      clearTimeout(timer);
      const v = e.target.value.trim();
      timer = setTimeout(() => {
        state.q = v;
        applyFilters();
      }, 160);
    });

    $('#grid').addEventListener('click', (e) => {
      const card = e.target.closest('.card');
      if (!card) return;
      const id = card.dataset.id;
      const act = e.target.closest('[data-act]');
      if (act && act.dataset.act === 'select') {
        toggleSelect(id);
        return;
      }
      if (e.target.closest('a')) return;
      const index = filtered.findIndex((c) => c.id === id);
      if (index >= 0) openViewer(index);
    });

    $('#grid').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const img = e.target.closest('[data-act="view"]');
      if (!img) return;
      e.preventDefault();
      const card = img.closest('.card');
      const index = filtered.findIndex((c) => c.id === card.dataset.id);
      if (index >= 0) openViewer(index);
    });

    $('#viewToggle').addEventListener('click', () => {
      if (!filtered.length) return;
      openViewer(0);
    });

    $('#zipFiltered').addEventListener('click', zipFiltered);
    $('#openPrint').addEventListener('click', openPrintModal);
    $('#printSelected').addEventListener('click', () => {
      $('#printScope').value = 'selected';
      openPrintModal();
    });
    $('#clearSel').addEventListener('click', () => {
      state.selected.clear();
      persistSelected();
      updateSelBar();
      applyFilters();
    });

    ['printScope', 'printLayout', 'printPaper'].forEach((id) =>
      $('#' + id).addEventListener('change', renderPrintPreview)
    );
    $('#printCut').addEventListener('change', renderPrintPreview);
    $('#doPrint').addEventListener('click', doPrint);

    $('#viewerPrev').addEventListener('click', () => stepViewer(-1));
    $('#viewerNext').addEventListener('click', () => stepViewer(1));
    $('#viewerAdd').addEventListener('click', () => {
      const c = filtered[viewerIndex];
      if (c) toggleSelect(c.id);
    });

    $$('[data-close]').forEach((el) =>
      el.addEventListener('click', () => {
        closeViewer();
        closePrintModal();
      })
    );

    document.addEventListener('keydown', (e) => {
      trapFocus(e);
      if (e.key === 'Escape') {
        closeViewer();
        closePrintModal();
      }
      if (!$('#viewer').hidden && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        stepViewer(e.key === 'ArrowRight' ? 1 : -1);
      }
      const tag = document.activeElement && document.activeElement.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        $('#search').focus();
      }
    });

    window.addEventListener('afterprint', () => {
      $('#printRoot').innerHTML = '';
    });
  }

  /* ------------------------------------------------------------------ 啟動 */
  load().catch((err) => {
    console.error(err);
    $('#grid').innerHTML =
      '<p class="empty">卡片資料載入失敗。請確認網站是透過 http(s) 伺服器開啟，而不是直接雙擊 index.html。</p>';
  });
})();
