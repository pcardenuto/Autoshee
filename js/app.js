/**
 * PRANCHA — Controlador Principal da Mesa de Montagem
 */

import {
  classifyDimensions,
  cleanArtboardTitle,
  compareNatural,
  autoDetectCarousels,
} from './formats.js';
import { computeLayout } from './layout-engine.js';
import {
  renderSceneToCanvas,
  exportSceneToImageBlob,
  getSafeCanvasScale,
} from './renderer-canvas.js';
import { exportSceneToPdfBlob } from './exporter-pdf.js';
import { generateSampleCampaignFiles } from './sample-campaign.js';

// Today's ISO date (local timezone)
const getTodayIso = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const state = {
  artboards: [],
  viewMode: 'canvas', // 'canvas' | 'iphone' | 'web'
  iphoneZoom: 1,
  viewport: {
    zoom: 0.25,
    panX: 0,
    panY: 0,
  },
  config: {
    preset: 'iphone',
    density: 'balanced',
    theme: 'linen',
    sortMode: 'strategic', // 'strategic' | 'manual' | 'name'
    showHeader: true,
    projectTitle: 'Campanha de Lançamento',
    projectSubtitle: '',
    projectVersion: 'v1',
    projectDate: getTodayIso(),
    showIndices: true,
    showTitles: false,
    showDimensions: false,
    showBorders: true,
    showShadows: false,
  },
  scene: null,
};

let idCounter = 1;
let draggedIndex = null;

// DOM Elements
const dom = {
  fileInput: document.getElementById('file-input'),
  dropOverlay: document.getElementById('drop-overlay'),
  btnAddFiles: document.getElementById('btn-add-files'),
  btnEmptyUpload: document.getElementById('btn-empty-upload'),
  btnLoadSample: document.getElementById('btn-load-sample'),
  btnClearAll: document.getElementById('btn-clear-all'),
  btnExportTrigger: document.getElementById('btn-export-trigger'),
  exportPopover: document.getElementById('export-popover'),
  exportSpecSummary: document.getElementById('export-spec-summary'),

  pieceCountBadge: document.getElementById('piece-count-badge'),
  sortBar: document.getElementById('sort-bar'),
  artboardList: document.getElementById('artboard-list'),
  trayFooterTip: document.getElementById('tray-footer-tip'),

  stageContainer: document.getElementById('stage-container'),
  emptyState: document.getElementById('empty-state'),
  viewportCanvas: document.getElementById('viewport-canvas'),
  transformLayer: document.getElementById('canvas-transform-layer'),
  boardCanvas: document.getElementById('board-canvas'),

  btnZoomOut: document.getElementById('btn-zoom-out'),
  btnZoomIn: document.getElementById('btn-zoom-in'),
  btnZoomFit: document.getElementById('btn-zoom-fit'),
  btnFitScreen: document.getElementById('btn-fit-screen'),
  hudDimensions: document.getElementById('hud-dimensions'),

  viewportIphone: document.getElementById('viewport-iphone'),
  iphoneInnerHolder: document.getElementById('iphone-inner-holder'),
  iphoneSimCanvas: document.getElementById('iphone-sim-canvas'),
  iphoneDocTitle: document.getElementById('iphone-doc-title'),

  viewportWeb: document.getElementById('viewport-web'),
  webSimCanvas: document.getElementById('web-sim-canvas'),
  webDocTitle: document.getElementById('web-doc-title'),

  toggleHeader: document.getElementById('toggle-header'),
  headerFields: document.getElementById('header-fields'),
  inputTitle: document.getElementById('input-project-title'),
  inputSubtitle: document.getElementById('input-project-subtitle'),
  inputVersion: document.getElementById('input-project-version'),
  inputDate: document.getElementById('input-project-date'),

  toggleIndices: document.getElementById('toggle-indices'),
  toggleTitles: document.getElementById('toggle-titles'),
  toggleDimensions: document.getElementById('toggle-dimensions'),
  toggleBorders: document.getElementById('toggle-borders'),
  toggleShadows: document.getElementById('toggle-shadows'),

  toastContainer: document.getElementById('toast-container'),
};

function init() {
  dom.inputDate.value = state.config.projectDate;

  bindUploadEvents();
  bindTopBarEvents();
  bindInspectorEvents();
  bindCanvasInteraction();
  bindKeyboardShortcuts();

  window.addEventListener('resize', () => {
    if (state.artboards.length > 0 && state.viewMode === 'canvas') {
      fitBoardToViewport();
    }
  });
}

/* ==========================================================================
   FILE INGESTION (DRAG & DROP, PICKER, CLIPBOARD PASTE, SAMPLE CAMPAIGN)
   ========================================================================== */

function bindUploadEvents() {
  const openPicker = () => dom.fileInput.click();
  dom.btnAddFiles.addEventListener('click', openPicker);
  dom.btnEmptyUpload.addEventListener('click', openPicker);

  dom.fileInput.addEventListener('change', async (e) => {
    if (e.target.files?.length) {
      await ingestFiles(Array.from(e.target.files));
      dom.fileInput.value = '';
    }
  });

  // Sample Campaign Loader
  dom.btnLoadSample.addEventListener('click', async () => {
    dom.btnLoadSample.disabled = true;
    const origText = dom.btnLoadSample.textContent;
    dom.btnLoadSample.textContent = 'Montando campanha...';
    try {
      const sampleFiles = await generateSampleCampaignFiles();
      if (state.config.projectTitle === 'Campanha de Lançamento') {
        state.config.projectTitle = 'Exposição Oficina Shaker';
        state.config.projectSubtitle = 'Desdobramentos Social, Stories & Web';
        dom.inputTitle.value = state.config.projectTitle;
        dom.inputSubtitle.value = state.config.projectSubtitle;
      }
      await ingestFiles(sampleFiles);
    } finally {
      dom.btnLoadSample.disabled = false;
      dom.btnLoadSample.textContent = origText;
    }
  });

  // Global File Drag & Drop (only triggers overlay for external files, not tray reorder)
  let dragDepth = 0;
  const hasFiles = (e) =>
    e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');

  window.addEventListener('dragenter', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth++;
    dom.dropOverlay.classList.add('is-visible');
  });

  window.addEventListener('dragover', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
  });

  window.addEventListener('dragleave', (e) => {
    if (!hasFiles(e)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      dom.dropOverlay.classList.remove('is-visible');
    }
  });

  window.addEventListener('drop', async (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    dom.dropOverlay.classList.remove('is-visible');
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) {
      await ingestFiles(files);
    }
  });

  // Clipboard Paste (Cmd+V straight from Figma / Photoshop!)
  window.addEventListener('paste', async (e) => {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

    const items = Array.from(e.clipboardData?.items || []);
    const imageFiles = [];
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) {
          const ext = item.type.split('/')[1] || 'png';
          const idx = state.artboards.length + imageFiles.length + 1;
          imageFiles.push(
            new File([blob], `Prancheta_Colada_${String(idx).padStart(2, '0')}.${ext}`, {
              type: item.type,
            })
          );
        }
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      await ingestFiles(imageFiles);
    }
  });

  // Clear All
  dom.btnClearAll.addEventListener('click', () => {
    for (const ab of state.artboards) {
      if (ab.objectUrl) URL.revokeObjectURL(ab.objectUrl);
    }
    state.artboards = [];
    state.scene = null;
    syncUiVisibility();
    renderTrayList();
    showToast('Mesa limpa.');
  });
}

async function ingestFiles(rawFiles) {
  const validFiles = rawFiles.filter(
    (f) =>
      f.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|svg|avif|gif)$/i.test(f.name)
  );

  if (validFiles.length === 0) {
    showToast('Formato não suportado. Envie imagens PNG, JPG, WebP ou SVG.');
    return;
  }

  // Natural filename sort within incoming batch
  validFiles.sort((a, b) => compareNatural(a.name, b.name));

  const wasEmpty = state.artboards.length === 0;
  const loadedBatch = [];

  for (const file of validFiles) {
    try {
      const ab = await decodeArtboardFile(file);
      loadedBatch.push(ab);
    } catch (err) {
      console.warn('Falha ao ler arquivo:', file.name, err);
    }
  }

  if (loadedBatch.length === 0) {
    showToast('Não foi possível decodificar as imagens selecionadas.');
    return;
  }

  autoDetectCarousels(loadedBatch);
  const detectedLinks = loadedBatch.filter((x) => x.linkNext).length;

  state.artboards.push(...loadedBatch);
  reindexOrder();

  syncUiVisibility();
  rebuildBoard({ fitAfter: wasEmpty });

  const carouselNote =
    detectedLinks > 0 ? ` · Carrossel unido automaticamente` : '';
  showToast(
    `${loadedBatch.length} ${
      loadedBatch.length === 1 ? 'prancheta adicionada' : 'pranchetas adicionadas'
    }${carouselNote}`
  );
}

async function decodeArtboardFile(file) {
  const objectUrl = URL.createObjectURL(file);
  const img = new Image();
  img.decoding = 'async';

  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
    img.src = objectUrl;
  });

  const width = img.naturalWidth || img.width || 1080;
  const height = img.naturalHeight || img.height || 1080;
  const thumbUrl = createThumbnailDataUrl(img, width, height);

  return {
    id: `ab_${idCounter++}`,
    originalName: file.name,
    title: cleanArtboardTitle(file.name),
    width,
    height,
    format: classifyDimensions(width, height),
    image: img,
    objectUrl,
    thumbUrl,
    linkNext: false,
    _orderIndex: 0,
    _indexLabel: '01',
  };
}

function createThumbnailDataUrl(img, w, h) {
  const maxThumb = 112;
  const ratio = Math.min(1, maxThumb / Math.max(w, h, 1));
  const tw = Math.max(1, Math.round(w * ratio));
  const th = Math.max(1, Math.round(h * ratio));
  const c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, tw, th);
  return c.toDataURL('image/webp', 0.82);
}

function reindexOrder() {
  state.artboards.forEach((ab, idx) => {
    ab._orderIndex = idx;
  });
}

/* ==========================================================================
   TOP BAR, SIMULATOR MODES & EXPORT POPOVER
   ========================================================================== */

function bindTopBarEvents() {
  // View Mode Switcher (Canvas | iPhone | Web)
  document.querySelectorAll('[data-view-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.viewMode;
      if (state.viewMode === mode) return;
      state.viewMode = mode;

      document.querySelectorAll('[data-view-mode]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.viewMode === mode);
      });

      syncUiVisibility();
      if (state.artboards.length > 0) {
        renderActiveViewport({ fitAfter: mode === 'canvas' });
      }
    });
  });

  // iPhone Simulator Pinch Toggle (1x vs 1.85x)
  document.querySelectorAll('[data-iphone-zoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const z = parseFloat(btn.dataset.iphoneZoom) || 1;
      state.iphoneZoom = z;
      document.querySelectorAll('[data-iphone-zoom]').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      dom.iphoneInnerHolder.style.width = `${Math.round(z * 100)}%`;
    });
  });

  // Export Popover Toggle
  dom.btnExportTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = dom.exportPopover.hasAttribute('hidden');
    if (isHidden) {
      updateExportSummaryText();
      dom.exportPopover.removeAttribute('hidden');
    } else {
      dom.exportPopover.setAttribute('hidden', '');
    }
  });

  document.addEventListener('click', (e) => {
    if (
      !dom.exportPopover.hasAttribute('hidden') &&
      !dom.exportPopover.contains(e.target) &&
      e.target !== dom.btnExportTrigger
    ) {
      dom.exportPopover.setAttribute('hidden', '');
    }
  });

  // Export Option Buttons
  document.querySelectorAll('[data-export-kind]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const kind = btn.dataset.exportKind;
      dom.exportPopover.setAttribute('hidden', '');
      await executeExport(kind);
    });
  });
}

function updateExportSummaryText() {
  if (!state.scene) return;
  const s = getSafeCanvasScale(state.scene.width, state.scene.height, 2);
  const w = Math.round(state.scene.width * s);
  const h = Math.round(state.scene.height * s);
  dom.exportSpecSummary.textContent = `${w} × ${h} px`;
}

async function executeExport(kind) {
  if (!state.scene || state.artboards.length === 0) return;

  const baseSlug = buildFilenameSlug();

  try {
    if (kind === 'pdf') {
      showToast('Gerando PDF vetorial de alta definição...');
      const { blob } = await exportSceneToPdfBlob(state.scene);
      triggerDownload(blob, `${baseSlug}.pdf`);
      showToast(`PDF exportado (${formatBytes(blob.size)})`);
    } else if (kind === 'png-2x') {
      showToast('Renderizando PNG Retina 2×...');
      const { blob, width, height } = await exportSceneToImageBlob(state.scene, {
        format: 'png',
        scale: 2,
      });
      triggerDownload(blob, `${baseSlug}_${width}x${height}.png`);
      showToast(`PNG exportado (${width}×${height}px · ${formatBytes(blob.size)})`);
    } else if (kind === 'jpg-whatsapp') {
      showToast('Gerando JPG calibrado para mobile...');
      const { blob, width, height } = await exportSceneToImageBlob(state.scene, {
        format: 'jpeg',
        scale: 2.5,
        maxLongEdge: 4096,
        quality: 0.93,
      });
      triggerDownload(blob, `${baseSlug}_Mobile.jpg`);
      showToast(`JPG exportado (${width}×${height}px · ${formatBytes(blob.size)})`);
    } else if (kind === 'dual-pack') {
      showToast('Gerando Kit Duplo (iPhone PDF + Web PNG)...');
      const iphoneScene = computeLayout(state.artboards, {
        ...state.config,
        preset: 'iphone',
      });
      const webScene = computeLayout(state.artboards, {
        ...state.config,
        preset: 'web',
      });

      const pdfRes = await exportSceneToPdfBlob(iphoneScene);
      triggerDownload(pdfRes.blob, `${baseSlug}_iPhone.pdf`);

      await new Promise((r) => setTimeout(r, 260));

      const pngRes = await exportSceneToImageBlob(webScene, {
        format: 'png',
        scale: 1.75,
      });
      triggerDownload(pngRes.blob, `${baseSlug}_Web_Panorama.png`);

      // Restore indices matching current active preset
      state.scene = computeLayout(state.artboards, state.config);
      showToast('Kit Duplo exportado com sucesso (2 arquivos).');
    }
  } catch (err) {
    console.error('Erro na exportação:', err);
    showToast('Ocorreu um erro durante a exportação da prancha.');
  }
}

function buildFilenameSlug() {
  const rawTitle = (state.config.projectTitle || 'Prancha').trim();
  const cleanTitle = rawTitle
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const ver = (state.config.projectVersion || 'v1')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '');
  return `${cleanTitle || 'Prancha'}_${ver || 'v1'}`;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* ==========================================================================
   RIGHT PANEL INSPECTOR CONTROLS & SORTING
   ========================================================================== */

function bindInspectorEvents() {
  // Strategic Presets
  document.querySelectorAll('[data-preset]').forEach((card) => {
    card.addEventListener('click', () => {
      const preset = card.dataset.preset;
      if (state.config.preset === preset) return;
      state.config.preset = preset;
      document.querySelectorAll('[data-preset]').forEach((c) => {
        c.classList.toggle('is-active', c.dataset.preset === preset);
      });
      rebuildBoard({ fitAfter: true });
    });
  });

  // Density
  document.querySelectorAll('[data-density]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const density = btn.dataset.density;
      state.config.density = density;
      document.querySelectorAll('[data-density]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.density === density);
      });
      rebuildBoard({ fitAfter: true });
    });
  });

  // Surface Swatches
  document.querySelectorAll('[data-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const theme = btn.dataset.theme;
      state.config.theme = theme;
      document.querySelectorAll('[data-theme]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.theme === theme);
      });
      rebuildBoard({ fitAfter: false });
    });
  });

  // Left Tray Sort Mode
  document.querySelectorAll('[data-sort]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSortMode(btn.dataset.sort);
      rebuildBoard({ fitAfter: false });
    });
  });

  // Technical Header Toggle & Fields
  dom.toggleHeader.addEventListener('change', () => {
    state.config.showHeader = dom.toggleHeader.checked;
    dom.headerFields.classList.toggle('is-disabled', !state.config.showHeader);
    rebuildBoard({ fitAfter: false });
  });

  dom.inputTitle.addEventListener('input', () => {
    state.config.projectTitle = dom.inputTitle.value;
    rebuildBoard({ fitAfter: false, skipTrayRebuild: true });
  });

  dom.inputSubtitle.addEventListener('input', () => {
    state.config.projectSubtitle = dom.inputSubtitle.value;
    rebuildBoard({ fitAfter: false, skipTrayRebuild: true });
  });

  dom.inputDate.addEventListener('change', () => {
    state.config.projectDate = dom.inputDate.value;
    rebuildBoard({ fitAfter: false, skipTrayRebuild: true });
  });

  document.querySelectorAll('[data-ver]').forEach((pill) => {
    pill.addEventListener('click', () => {
      const ver = pill.dataset.ver;
      state.config.projectVersion = ver;
      dom.inputVersion.value = ver;
      document.querySelectorAll('[data-ver]').forEach((p) => {
        p.classList.toggle('is-active', p === pill);
      });
      rebuildBoard({ fitAfter: false, skipTrayRebuild: true });
    });
  });

  // Indexing & Finish Switches
  const bindSwitch = (el, key) => {
    el.addEventListener('change', () => {
      state.config[key] = el.checked;
      rebuildBoard({ fitAfter: false });
    });
  };
  bindSwitch(dom.toggleIndices, 'showIndices');
  bindSwitch(dom.toggleTitles, 'showTitles');
  bindSwitch(dom.toggleDimensions, 'showDimensions');
  bindSwitch(dom.toggleBorders, 'showBorders');
  bindSwitch(dom.toggleShadows, 'showShadows');
}

function setSortMode(mode) {
  state.config.sortMode = mode;
  document.querySelectorAll('[data-sort]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.sort === mode);
  });
}

/* ==========================================================================
   BOARD COMPUTATION, TRAY LIST & VIEWPORT RENDERING
   ========================================================================== */

function syncUiVisibility() {
  const hasItems = state.artboards.length > 0;

  dom.btnExportTrigger.disabled = !hasItems;
  dom.btnClearAll.hidden = !hasItems;
  dom.sortBar.hidden = !hasItems;
  dom.trayFooterTip.hidden = !hasItems;
  dom.pieceCountBadge.textContent = String(state.artboards.length).padStart(2, '0');

  dom.emptyState.hidden = hasItems;
  dom.viewportCanvas.hidden = !hasItems || state.viewMode !== 'canvas';
  dom.viewportIphone.hidden = !hasItems || state.viewMode !== 'iphone';
  dom.viewportWeb.hidden = !hasItems || state.viewMode !== 'web';
}

function rebuildBoard({ fitAfter = false, skipTrayRebuild = false } = {}) {
  if (state.artboards.length === 0) return;

  state.scene = computeLayout(state.artboards, state.config);

  if (!skipTrayRebuild) {
    renderTrayList();
  }

  dom.hudDimensions.textContent = `${state.scene.width} × ${state.scene.height} px`;
  const docName = `${buildFilenameSlug()}.pdf`;
  dom.iphoneDocTitle.textContent = docName;
  dom.webDocTitle.textContent = `prancha.local/aprovacao/${docName}`;

  renderActiveViewport({ fitAfter });
}

function renderActiveViewport({ fitAfter = false } = {}) {
  if (!state.scene) return;

  if (state.viewMode === 'canvas') {
    const previewScale = getSafeCanvasScale(
      state.scene.width,
      state.scene.height,
      Math.min(2, Math.max(1.25, window.devicePixelRatio || 1.5))
    );
    renderSceneToCanvas(dom.boardCanvas, state.scene, previewScale);
    dom.boardCanvas.style.width = `${state.scene.width}px`;
    dom.boardCanvas.style.height = `${state.scene.height}px`;

    if (fitAfter) {
      fitBoardToViewport();
    } else {
      applyCanvasTransform();
    }
  } else if (state.viewMode === 'iphone') {
    const simScale = getSafeCanvasScale(state.scene.width, state.scene.height, 1.5);
    renderSceneToCanvas(dom.iphoneSimCanvas, state.scene, simScale);
  } else if (state.viewMode === 'web') {
    const webScale = getSafeCanvasScale(state.scene.width, state.scene.height, 1.35);
    renderSceneToCanvas(dom.webSimCanvas, state.scene, webScale);
  }
}

/* ==========================================================================
   LEFT TRAY LIST + INLINE TITLE EDIT + CAROUSEL PINS + DRAG REORDER
   ========================================================================== */

function renderTrayList() {
  dom.artboardList.innerHTML = '';

  if (state.artboards.length === 0) {
    dom.artboardList.innerHTML = `
      <div class="tray-empty">
        <p class="tray-empty__text">Nenhuma peça na mesa.</p>
        <p class="tray-empty__hint">Suba os arquivos exportados do Figma, Illustrator ou Photoshop para iniciar a montagem.</p>
      </div>
    `;
    return;
  }

  const frag = document.createDocumentFragment();

  state.artboards.forEach((ab, idx) => {
    const card = document.createElement('div');
    card.className = 'artboard-card';
    card.draggable = true;
    card.dataset.index = String(idx);

    card.innerHTML = `
      <span class="artboard-card__drag" title="Arrastar para reordenar" aria-hidden="true">
        <svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor">
          <circle cx="3" cy="3" r="1.2"/><circle cx="7" cy="3" r="1.2"/>
          <circle cx="3" cy="7" r="1.2"/><circle cx="7" cy="7" r="1.2"/>
          <circle cx="3" cy="11" r="1.2"/><circle cx="7" cy="11" r="1.2"/>
        </svg>
      </span>
      <div class="artboard-card__thumb-well">
        <img class="artboard-card__thumb" src="${ab.thumbUrl}" alt="" />
      </div>
      <div class="artboard-card__meta">
        <div class="artboard-card__top">
          <span class="artboard-card__idx">${ab._indexLabel || String(idx + 1).padStart(2, '0')}</span>
          <input
            type="text"
            class="artboard-card__title-input"
            value="${escapeAttr(ab.title)}"
            aria-label="Nome da prancheta"
            title="Clique para editar o rótulo desta peça"
          />
        </div>
        <div class="artboard-card__spec">${ab.format.shortBadge} · ${ab.width}×${ab.height}</div>
      </div>
      <button type="button" class="artboard-card__remove" title="Remover peça" aria-label="Remover peça">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M2.5 2.5L9.5 9.5M9.5 2.5L2.5 9.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
        </svg>
      </button>
    `;

    // Prevent drag start when editing input
    const titleInput = card.querySelector('.artboard-card__title-input');
    titleInput.addEventListener('mousedown', (e) => e.stopPropagation());
    titleInput.addEventListener('input', () => {
      ab.title = titleInput.value;
      if (!state.config.showTitles && ab.title.trim()) {
        // Re-render quietly if titles are visible
      }
      rebuildBoard({ fitAfter: false, skipTrayRebuild: true });
    });

    // Remove piece
    card.querySelector('.artboard-card__remove').addEventListener('click', () => {
      if (idx > 0 && state.artboards[idx - 1].linkNext && idx === state.artboards.length - 1) {
        state.artboards[idx - 1].linkNext = false;
      }
      if (ab.objectUrl) URL.revokeObjectURL(ab.objectUrl);
      state.artboards.splice(idx, 1);
      reindexOrder();
      syncUiVisibility();
      if (state.artboards.length > 0) {
        rebuildBoard({ fitAfter: false });
      } else {
        renderTrayList();
      }
    });

    // Drag & Drop Reorder Events
    card.addEventListener('dragstart', (e) => {
      draggedIndex = idx;
      card.classList.add('is-dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(idx));
    });

    card.addEventListener('dragend', () => {
      draggedIndex = null;
      card.classList.remove('is-dragging');
      dom.artboardList
        .querySelectorAll('.is-drop-target')
        .forEach((el) => el.classList.remove('is-drop-target'));
    });

    card.addEventListener('dragover', (e) => {
      if (draggedIndex === null || draggedIndex === idx) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      card.classList.add('is-drop-target');
    });

    card.addEventListener('dragleave', () => {
      card.classList.remove('is-drop-target');
    });

    card.addEventListener('drop', (e) => {
      if (draggedIndex === null || draggedIndex === idx) return;
      e.preventDefault();
      e.stopPropagation();
      card.classList.remove('is-drop-target');

      const [moved] = state.artboards.splice(draggedIndex, 1);
      state.artboards.splice(idx, 0, moved);
      // Ensure last item never has dangling linkNext
      if (state.artboards.length > 0) {
        state.artboards[state.artboards.length - 1].linkNext = false;
      }
      reindexOrder();

      if (state.config.sortMode !== 'manual') {
        setSortMode('manual');
        showToast('Ordem alterada para Manual.');
      }
      rebuildBoard({ fitAfter: false });
    });

    frag.appendChild(card);

    // Carousel Joiner Connector between adjacent items
    if (idx < state.artboards.length - 1) {
      const join = document.createElement('div');
      const isLinked = Boolean(ab.linkNext);
      join.className = `carousel-join${isLinked ? ' is-linked' : ''}`;
      join.innerHTML = `
        <button type="button" class="carousel-join__btn" title="Mantém estas pranchetas conectadas lado a lado como carrossel">
          ${isLinked ? '● Carrossel unido' : '+ Unir carrossel'}
        </button>
      `;
      join.querySelector('button').addEventListener('click', () => {
        ab.linkNext = !ab.linkNext;
        rebuildBoard({ fitAfter: false });
      });
      frag.appendChild(join);
    }
  });

  dom.artboardList.appendChild(frag);
}

/* ==========================================================================
   FIGMA-STYLE CANVAS PAN & ZOOM INTERACTION
   ========================================================================== */

function bindCanvasInteraction() {
  let isPanning = false;
  let startClientX = 0;
  let startClientY = 0;
  let originPanX = 0;
  let originPanY = 0;

  dom.viewportCanvas.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.canvas-hud')) return;
    isPanning = true;
    startClientX = e.clientX;
    startClientY = e.clientY;
    originPanX = state.viewport.panX;
    originPanY = state.viewport.panY;
    dom.viewportCanvas.classList.add('is-panning');
    dom.viewportCanvas.setPointerCapture(e.pointerId);
  });

  dom.viewportCanvas.addEventListener('pointermove', (e) => {
    if (!isPanning) return;
    state.viewport.panX = originPanX + (e.clientX - startClientX);
    state.viewport.panY = originPanY + (e.clientY - startClientY);
    applyCanvasTransform();
  });

  const stopPan = (e) => {
    if (!isPanning) return;
    isPanning = false;
    dom.viewportCanvas.classList.remove('is-panning');
    try {
      dom.viewportCanvas.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if not captured
    }
  };
  dom.viewportCanvas.addEventListener('pointerup', stopPan);
  dom.viewportCanvas.addEventListener('pointercancel', stopPan);

  // Trackpad Pinch-Zoom (Ctrl/Meta + Wheel) & Two-Finger Pan
  dom.viewportCanvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const rect = dom.viewportCanvas.getBoundingClientRect();
        const cursorX = e.clientX - rect.left;
        const cursorY = e.clientY - rect.top;
        const factor = Math.exp(-e.deltaY * 0.0045);
        zoomAroundPoint(state.viewport.zoom * factor, cursorX, cursorY);
      } else {
        state.viewport.panX -= e.deltaX;
        state.viewport.panY -= e.deltaY;
        applyCanvasTransform();
      }
    },
    { passive: false }
  );

  dom.btnZoomIn.addEventListener('click', () => stepZoom(1.25));
  dom.btnZoomOut.addEventListener('click', () => stepZoom(1 / 1.25));
  dom.btnZoomFit.addEventListener('click', fitBoardToViewport);
  dom.btnFitScreen.addEventListener('click', fitBoardToViewport);
}

function stepZoom(multiplier) {
  const rect = dom.viewportCanvas.getBoundingClientRect();
  zoomAroundPoint(
    state.viewport.zoom * multiplier,
    rect.width / 2,
    rect.height / 2
  );
}

function zoomAroundPoint(nextZoomRaw, anchorX, anchorY) {
  const prevZoom = state.viewport.zoom;
  const nextZoom = Math.min(2.5, Math.max(0.06, nextZoomRaw));

  const worldX = (anchorX - state.viewport.panX) / prevZoom;
  const worldY = (anchorY - state.viewport.panY) / prevZoom;

  state.viewport.zoom = nextZoom;
  state.viewport.panX = anchorX - worldX * nextZoom;
  state.viewport.panY = anchorY - worldY * nextZoom;
  applyCanvasTransform();
}

function fitBoardToViewport() {
  if (!state.scene) return;
  const rect = dom.viewportCanvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const padX = 72;
  const padY = 84;
  const availW = Math.max(120, rect.width - padX * 2);
  const availH = Math.max(120, rect.height - padY * 2);

  const scaleX = availW / state.scene.width;
  const scaleY = availH / state.scene.height;
  const fitZoom = Math.min(1, Math.max(0.06, Math.min(scaleX, scaleY)));

  state.viewport.zoom = fitZoom;
  state.viewport.panX = Math.round((rect.width - state.scene.width * fitZoom) / 2);
  state.viewport.panY = Math.round((rect.height - state.scene.height * fitZoom) / 2 - 12);
  applyCanvasTransform();
}

function applyCanvasTransform() {
  const { panX, panY, zoom } = state.viewport;
  dom.transformLayer.style.transform = `translate3d(${panX.toFixed(1)}px, ${panY.toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`;
  dom.btnZoomFit.textContent = `${Math.round(zoom * 100)}%`;
}

/* ==========================================================================
   KEYBOARD SHORTCUTS & UTILITIES
   ========================================================================== */

function bindKeyboardShortcuts() {
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA';

    // Cmd/Ctrl + E -> Quick PDF Export
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
      if (state.artboards.length > 0) {
        e.preventDefault();
        executeExport('pdf');
      }
      return;
    }

    if (isTyping || state.artboards.length === 0) return;

    if (e.key === '0') {
      e.preventDefault();
      fitBoardToViewport();
    } else if (e.key === '=' || e.key === '+') {
      e.preventDefault();
      stepZoom(1.2);
    } else if (e.key === '-') {
      e.preventDefault();
      stepZoom(1 / 1.2);
    }
  });
}

function showToast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span class="toast__dot"></span><span>${escapeHtml(message)}</span>`;
  dom.toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 3200);
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/"/g, '&quot;');
}

// Responsive Mobile/Tablet Drawer Switcher (<= 960px)
const workbenchEl = document.querySelector('.workbench');
document.querySelectorAll('[data-mobile-pane]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const pane = btn.dataset.mobilePane;
    if (workbenchEl) workbenchEl.dataset.mobileActive = pane;
    document.querySelectorAll('[data-mobile-pane]').forEach((b) => {
      b.classList.toggle('is-active', b === btn);
    });
    if (pane === 'stage' && state.artboards.length > 0 && state.viewMode === 'canvas') {
      requestAnimationFrame(() => fitBoardToViewport());
    }
  });
});

init();
