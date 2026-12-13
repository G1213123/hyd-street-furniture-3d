import section2Catalog from './data/section2Catalog.json';
import { HYD_MODELS } from './models/catalogModels.js';
import { HyDSceneManager } from './viewer/sceneManager.js';

// Map drawing prefixes in the 171-item catalog to interactive 3D generators
function findLinkedModelId(drawingCode) {
  const c = drawingCode.toUpperCase();
  if (/^H2132/.test(c)) return 'h2132h';
  if (/^H213[014]/.test(c)) return 'h2130i';
  if (/^H2135/.test(c)) return 'h2135c';
  if (/^H229[789]/.test(c)) return 'h2297';
  if (/^H2103/.test(c)) return 'h2103';
  if (/^H2104\/1/.test(c) || /^H2101/.test(c)) return 'h2104_1c';
  if (/^H2104\/2/.test(c) || /^H2102/.test(c) || /^H2109|^H2110|^H2111/.test(c)) return 'h2104_2a';
  if (/^H211[2-9]|^H212[0-9]/.test(c)) return 'h2112c';
  if (/^H2179/.test(c)) return 'h2179c';
  if (/^H2247/.test(c)) return 'h2247';
  if (/^H230[789]/.test(c)) return 'h2309a';
  if (/^H231[1-4]|^H214[01]/.test(c)) return 'h2312';
  if (/^H220[5-8]|^H2211/.test(c)) return 'h2208f';
  if (/^H214[78]|^H219[89]|^H220[01]|^H2300/.test(c)) return 'h2147g';
  return null;
}

const state = {
  activeView: 'viewer',
  activeModelId: HYD_MODELS[0].id,
  paramsByModel: {},
  modelSearch: '',
  stocktakeSearch: '',
  stocktakeCategory: 'ALL',
  stocktakeModeledOnly: false,
};

for (const m of HYD_MODELS) {
  state.paramsByModel[m.id] = Object.fromEntries(m.params.map((p) => [p.key, p.default]));
}

const canvasContainer = document.getElementById('canvas-container');
const hoverTooltipEl = document.getElementById('hover-tooltip');
const htLabelEl = document.getElementById('ht-label');
const htMetaEl = document.getElementById('ht-meta');
const elemTooltipEl = document.getElementById('element-tooltip');
const etTitleEl = document.getElementById('et-title');
const etDimsEl = document.getElementById('et-dims');
const etMatEl = document.getElementById('et-mat');
const contextMenuEl = document.getElementById('context-menu');
const cmTitleEl = document.getElementById('cm-title');
const cmSubEl = document.getElementById('cm-sub');
const cmHideOneBtn = document.getElementById('cm-hide-one');
const cmHideTypeBtn = document.getElementById('cm-hide-type');
const cmShowAllBtn = document.getElementById('cm-show-all');
const showAllBtn = document.getElementById('show-all-btn');
let contextTarget = null;
let currentHiddenCount = 0;

const sceneMgr = new HyDSceneManager(canvasContainer, {
  onSelect(info) {
    if (!info) {
      elemTooltipEl.classList.add('hidden');
      return;
    }
    hoverTooltipEl.classList.add('hidden');
    etTitleEl.textContent = info.label;
    etDimsEl.textContent = info.dimsMm;
    etMatEl.textContent = info.materialName;
    elemTooltipEl.classList.remove('hidden');
  },
  onTooltipPos({ x, y, visible }) {
    if (elemTooltipEl.classList.contains('hidden')) return;
    if (!visible) {
      elemTooltipEl.style.opacity = '0';
      elemTooltipEl.style.pointerEvents = 'none';
      return;
    }
    const cw = canvasContainer.clientWidth;
    const ch = canvasContainer.clientHeight;
    const clampedX = Math.max(135, Math.min(cw - 135, x));
    const clampedY = Math.max(120, Math.min(ch - 75, y));
    elemTooltipEl.style.opacity = '1';
    elemTooltipEl.style.pointerEvents = 'auto';
    elemTooltipEl.style.left = `${clampedX}px`;
    elemTooltipEl.style.top = `${clampedY}px`;
  },
  onHover(info) {
    if (!info || !contextMenuEl.classList.contains('hidden')) {
      hoverTooltipEl.classList.add('hidden');
      return;
    }
    htLabelEl.textContent = info.label;
    htMetaEl.textContent = `${info.dimsMm}`;
    const cw = canvasContainer.clientWidth;
    const ch = canvasContainer.clientHeight;
    const left = Math.min(cw - 245, info.x + 14);
    const top = Math.min(ch - 65, info.y + 14);
    hoverTooltipEl.style.left = `${Math.max(8, left)}px`;
    hoverTooltipEl.style.top = `${Math.max(8, top)}px`;
    hoverTooltipEl.classList.remove('hidden');
  },
  onContextMenu(info) {
    if (!info) {
      contextTarget = null;
      contextMenuEl.classList.add('hidden');
      return;
    }
    contextTarget = info;
    cmTitleEl.textContent = info.label;
    cmSubEl.textContent = info.dimsMm;
    if (info.sameTypeCount > 1) {
      cmHideTypeBtn.textContent = `Hide All "${info.label}" (${info.sameTypeCount})`;
      cmHideTypeBtn.classList.remove('hidden');
    } else {
      cmHideTypeBtn.classList.add('hidden');
    }
    cmShowAllBtn.classList.toggle('hidden', currentHiddenCount === 0);

    const cw = canvasContainer.clientWidth;
    const ch = canvasContainer.clientHeight;
    contextMenuEl.classList.remove('hidden');
    const mw = contextMenuEl.offsetWidth || 220;
    const mh = contextMenuEl.offsetHeight || 140;
    contextMenuEl.style.left = `${Math.max(8, Math.min(cw - mw - 8, info.x))}px`;
    contextMenuEl.style.top = `${Math.max(8, Math.min(ch - mh - 8, info.y))}px`;
  },
  onHiddenCountChange(count) {
    currentHiddenCount = count;
    showAllBtn.disabled = count === 0;
    showAllBtn.classList.toggle('has-hidden', count > 0);
    showAllBtn.textContent = count > 0 ? `Show All (${count})` : 'Show All';
  },
});

const modelListEl = document.getElementById('model-list');
const paramControlsEl = document.getElementById('param-controls');
const specListEl = document.getElementById('spec-list');
const hudCodeEl = document.getElementById('hud-code');
const hudTitleEl = document.getElementById('hud-title');
const hudSummaryEl = document.getElementById('hud-summary');
const hudDimsEl = document.getElementById('hud-dims');
const hudPdfLinkEl = document.getElementById('hud-pdf-link');
const modelDescEl = document.getElementById('model-desc');

function getActiveModel() {
  return HYD_MODELS.find((m) => m.id === state.activeModelId) || HYD_MODELS[0];
}

function renderModelList() {
  const q = state.modelSearch.trim().toLowerCase();
  const filtered = HYD_MODELS.filter(
    (m) =>
      !q ||
      m.drawingNo.toLowerCase().includes(q) ||
      m.title.toLowerCase().includes(q) ||
      m.category.toLowerCase().includes(q)
  );

  document.getElementById('model-count-pill').textContent = `${filtered.length} Models`;
  modelListEl.innerHTML = '';

  const categories = [...new Set(filtered.map((m) => m.category))];
  for (const cat of categories) {
    const label = document.createElement('div');
    label.className = 'cat-group-label';
    label.textContent = cat;
    modelListEl.appendChild(label);

    for (const m of filtered.filter((item) => item.category === cat)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `model-item${m.id === state.activeModelId ? ' active' : ''}`;
      btn.innerHTML = `<span class="model-item-code">${m.drawingNo}</span><span class="model-item-title">${m.title}</span>`;
      btn.addEventListener('click', () => selectModel(m.id, true));
      modelListEl.appendChild(btn);
    }
  }
}

function renderInspector() {
  const m = getActiveModel();
  const params = state.paramsByModel[m.id];

  modelDescEl.textContent = m.description;
  paramControlsEl.innerHTML = '';

  for (const p of m.params) {
    const field = document.createElement('div');
    field.className = 'param-field';

    if (p.type === 'range') {
      const valSpan = document.createElement('span');
      valSpan.className = 'param-val';
      valSpan.textContent = `${params[p.key]} ${p.unit || ''}`;

      const row = document.createElement('div');
      row.className = 'param-label-row';
      row.innerHTML = `<label>${p.label}</label>`;
      row.appendChild(valSpan);

      const input = document.createElement('input');
      input.type = 'range';
      input.min = p.min;
      input.max = p.max;
      input.step = p.step;
      input.value = params[p.key];
      input.addEventListener('input', () => {
        params[p.key] = Number(input.value);
        valSpan.textContent = `${params[p.key]} ${p.unit || ''}`;
        rebuildScene(false);
      });

      field.appendChild(row);
      field.appendChild(input);
    } else if (p.type === 'select') {
      const row = document.createElement('div');
      row.className = 'param-label-row';
      row.innerHTML = `<label>${p.label}</label>`;

      const sel = document.createElement('select');
      for (const opt of p.options) {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.label;
        if (String(params[p.key]) === String(opt.value)) o.selected = true;
        sel.appendChild(o);
      }
      sel.addEventListener('change', () => {
        const firstOpt = p.options[0]?.value;
        params[p.key] = typeof firstOpt === 'number' ? Number(sel.value) : sel.value;
        rebuildScene(false);
      });

      field.appendChild(row);
      field.appendChild(sel);
    } else if (p.type === 'toggle') {
      const lbl = document.createElement('label');
      lbl.className = 'toggle-row';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = Boolean(params[p.key]);
      cb.addEventListener('change', () => {
        params[p.key] = cb.checked;
        rebuildScene(false);
      });
      lbl.innerHTML = `<span>${p.label}</span>`;
      lbl.appendChild(cb);
      field.appendChild(lbl);
    } else if (p.type === 'text') {
      const row = document.createElement('div');
      row.className = 'param-label-row';
      row.innerHTML = `<label>${p.label}</label>`;
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.value = params[p.key];
      inp.addEventListener('input', () => {
        params[p.key] = inp.value;
        rebuildScene(false);
      });
      field.appendChild(row);
      field.appendChild(inp);
    }

    paramControlsEl.appendChild(field);
  }

  specListEl.innerHTML = `
    <div><dt>Steel / Structure</dt><dd>${m.specs.steel}</dd></div>
    <div><dt>Concrete / Footing</dt><dd>${m.specs.concrete}</dd></div>
    <div><dt>Surface Finish</dt><dd>${m.specs.finish}</dd></div>
    <div><dt>Design Notes</dt><dd>${m.specs.notes}</dd></div>
  `;
}

function rebuildScene(refitCamera = false) {
  const m = getActiveModel();
  const params = state.paramsByModel[m.id];
  const built = sceneMgr.setModel(m, params, refitCamera);

  hudCodeEl.textContent = m.drawingNo;
  hudTitleEl.textContent = m.title;
  hudSummaryEl.textContent = built.summary || '';
  const d = built.dimensionsMm;
  hudDimsEl.textContent = `L ${Math.round(d.length)} × W ${Math.round(d.width)} × H ${Math.round(d.height)} mm`;
  hudPdfLinkEl.href = m.pdfUrl;
}

function selectModel(modelId, refitCamera = true) {
  state.activeModelId = modelId;
  renderModelList();
  renderInspector();
  rebuildScene(refitCamera);
}

// Stocktake rendering
function renderStocktake() {
  const counts = {};
  for (const item of section2Catalog) {
    counts[item.category] = (counts[item.category] || 0) + 1;
  }

  const cardsEl = document.getElementById('category-cards');
  cardsEl.innerHTML = '';

  const allCard = document.createElement('button');
  allCard.type = 'button';
  allCard.className = `cat-card${state.stocktakeCategory === 'ALL' ? ' active' : ''}`;
  allCard.innerHTML = `<div class="cat-card-count">${section2Catalog.length}</div><div class="cat-card-name">All Section 2 Drawings</div>`;
  allCard.addEventListener('click', () => {
    state.stocktakeCategory = 'ALL';
    renderStocktake();
  });
  cardsEl.appendChild(allCard);

  for (const [cat, count] of Object.entries(counts)) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `cat-card${state.stocktakeCategory === cat ? ' active' : ''}`;
    card.innerHTML = `<div class="cat-card-count">${count}</div><div class="cat-card-name">${cat}</div>`;
    card.addEventListener('click', () => {
      state.stocktakeCategory = cat;
      renderStocktake();
    });
    cardsEl.appendChild(card);
  }

  const q = state.stocktakeSearch.trim().toLowerCase();
  const rows = section2Catalog.filter((item) => {
    if (state.stocktakeCategory !== 'ALL' && item.category !== state.stocktakeCategory) return false;
    if (state.stocktakeModeledOnly && !findLinkedModelId(item.code)) return false;
    if (q && !item.code.toLowerCase().includes(q) && !item.title.toLowerCase().includes(q)) return false;
    return true;
  });

  const tbody = document.getElementById('stocktake-tbody');
  tbody.innerHTML = '';
  for (const item of rows) {
    const tr = document.createElement('tr');
    const linkedId = findLinkedModelId(item.code);
    const modelCell = linkedId
      ? `<button class="btn-open-3d" data-model-id="${linkedId}" type="button">View 3D</button>`
      : '<span class="subtitle">—</span>';

    tr.innerHTML = `
      <td><span class="code-badge">${item.code}</span></td>
      <td>${item.category}</td>
      <td>${item.title}</td>
      <td>${modelCell}</td>
      <td><a class="pdf-link" href="${item.pdfUrl}" target="_blank" rel="noopener">PDF ↗</a></td>
    `;
    const openBtn = tr.querySelector('.btn-open-3d');
    if (openBtn) {
      openBtn.addEventListener('click', () => {
        switchView('viewer');
        selectModel(linkedId, true);
      });
    }
    tbody.appendChild(tr);
  }
}

function switchView(view) {
  state.activeView = view;
  const isViewer = view === 'viewer';
  document.getElementById('view-viewer').classList.toggle('hidden', !isViewer);
  document.getElementById('view-stocktake').classList.toggle('hidden', isViewer);
  document.getElementById('export-bar').classList.toggle('hidden', !isViewer);
  document.getElementById('tab-viewer').classList.toggle('active', isViewer);
  document.getElementById('tab-stocktake').classList.toggle('active', !isViewer);
}

// Event bindings
document.getElementById('tab-viewer').addEventListener('click', () => switchView('viewer'));
document.getElementById('tab-stocktake').addEventListener('click', () => {
  switchView('stocktake');
  renderStocktake();
});

document.getElementById('model-search').addEventListener('input', (e) => {
  state.modelSearch = e.target.value;
  renderModelList();
});

document.getElementById('stocktake-search').addEventListener('input', (e) => {
  state.stocktakeSearch = e.target.value;
  renderStocktake();
});

document.getElementById('stocktake-modeled-only').addEventListener('change', (e) => {
  state.stocktakeModeledOnly = e.target.checked;
  renderStocktake();
});

document.getElementById('reset-params-btn').addEventListener('click', () => {
  const m = getActiveModel();
  state.paramsByModel[m.id] = Object.fromEntries(m.params.map((p) => [p.key, p.default]));
  renderInspector();
  rebuildScene(false);
});

document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => sceneMgr.setCameraPreset(btn.dataset.cam));
});

const toggleBtn = (id, setter, initial) => {
  let active = initial;
  const el = document.getElementById(id);
  el.addEventListener('click', () => {
    active = !active;
    el.classList.toggle('active', active);
    setter(active);
  });
};

toggleBtn('toggle-footings', (v) => sceneMgr.setFootingsVisible(v), true);
toggleBtn('toggle-roadside', (v) => sceneMgr.setRoadsideVisible(v), false);
toggleBtn('toggle-bbox', (v) => sceneMgr.setBoundingBoxVisible(v), false);
toggleBtn('toggle-wireframe', (v) => sceneMgr.setWireframe(v), false);

const concreteOpacitySlider = document.getElementById('concrete-opacity');
const concreteOpacityVal = document.getElementById('concrete-opacity-val');
concreteOpacitySlider.addEventListener('input', () => {
  const val = Number(concreteOpacitySlider.value);
  concreteOpacityVal.textContent = `${val}%`;
  sceneMgr.setConcreteOpacity(val);
});

document.querySelectorAll('.btn-export').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const m = getActiveModel();
    await sceneMgr.exportModel(btn.dataset.format, `HyD_${m.id}`);
  });
});

document.getElementById('et-close').addEventListener('click', () => sceneMgr.clearSelection());

cmHideOneBtn.addEventListener('click', () => {
  if (contextTarget?.mesh) sceneMgr.hideMesh(contextTarget.mesh);
  contextMenuEl.classList.add('hidden');
  contextTarget = null;
});

cmHideTypeBtn.addEventListener('click', () => {
  if (contextTarget?.label) sceneMgr.hideMeshesByLabel(contextTarget.label);
  contextMenuEl.classList.add('hidden');
  contextTarget = null;
});

cmShowAllBtn.addEventListener('click', () => {
  sceneMgr.showAllElements();
  contextMenuEl.classList.add('hidden');
  contextTarget = null;
});

showAllBtn.addEventListener('click', () => {
  sceneMgr.showAllElements();
  contextMenuEl.classList.add('hidden');
});

window.addEventListener('pointerdown', (e) => {
  if (!contextMenuEl.classList.contains('hidden') && !contextMenuEl.contains(e.target) && e.button !== 2) {
    contextMenuEl.classList.add('hidden');
    contextTarget = null;
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    sceneMgr.clearSelection();
    contextMenuEl.classList.add('hidden');
    contextTarget = null;
  }
});

// Boot
selectModel(HYD_MODELS[0].id, true);
renderStocktake();
