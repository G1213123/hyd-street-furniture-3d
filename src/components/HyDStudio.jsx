'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import section1Catalog from '../data/section1Catalog.json';
import section2Catalog from '../data/section2Catalog.json';
import { HYD_MODELS } from '../models/catalogModels.js';
import { HyDSceneManager } from '../viewer/sceneManager.js';

const LEGACY_CONCRETE_MAP = {
  h2104_1c: 'single',
  h2104_2a: 'double',
  h2103: 'terminal',
};

function findLinkedModelTarget(drawingCode) {
  const c = drawingCode.toUpperCase();
  if (/^H1101/.test(c)) return { modelId: 'h1101f' };
  if (/^H1102/.test(c)) return { modelId: 'h1102c' };
  if (/^H1105/.test(c)) return { modelId: 'h1105', preset: { jointType: 'expansion' } };
  if (/^H1106/.test(c)) return { modelId: 'h1105', preset: { jointType: 'contraction_a' } };
  if (/^H1107/.test(c)) return { modelId: 'h1105', preset: { jointType: 'longitudinal' } };
  if (/^H1108/.test(c)) return { modelId: 'h1105', preset: { jointType: 'construction_1' } };
  if (/^H1109/.test(c)) return { modelId: 'h1105', preset: { jointType: 'contraction_a' } };
  if (/^H1110/.test(c)) return { modelId: 'h1110b' };
  if (/^H111[12]/.test(c)) return { modelId: 'h1111' };
  if (/^H1118/.test(c)) return { modelId: 'h1118a', preset: { variant: 'k1' } };
  if (/^H1119/.test(c)) return { modelId: 'h1118a', preset: { variant: 'drop_h1119' } };
  if (/^H1134/.test(c)) return { modelId: 'h1118a', preset: { variant: 'drop_h1134' } };
  if (/^H1117/.test(c)) return { modelId: 'h1117b' };
  if (/^H111[34]/.test(c)) return { modelId: 'h1113c', preset: { variant: 'standard_h1113c' } };
  if (/^H1115/.test(c)) return { modelId: 'h1113c', preset: { variant: 'skew_h1115b' } };
  if (/^H1116/.test(c)) return { modelId: 'h1113c', preset: { variant: 'pfs_h1116b' } };
  if (/^H1136/.test(c)) return { modelId: 'h1113c', preset: { variant: 'levelled_h1136' } };
  if (/^H1121/.test(c)) return { modelId: 'h1121a', preset: { repairType: 'joint_repair' } };
  if (/^H1122/.test(c)) return { modelId: 'h1121a', preset: { repairType: 'crack_repair' } };
  if (/^H1123/.test(c)) return { modelId: 'h1123d', preset: { reinstatementType: 'temp_bit_cw' } };
  if (/^H112[456]/.test(c)) return { modelId: 'h1123d', preset: { reinstatementType: 'perm_conc_cw' } };
  if (/^H112[78]/.test(c)) return { modelId: 'h1123d', preset: { reinstatementType: 'perm_conc_fw' } };
  if (/^H1129|^H1130/.test(c)) return { modelId: 'h1123d', preset: { reinstatementType: 'perm_bit_cw' } };
  if (/^H1131/.test(c)) return { modelId: 'h1123d', preset: { reinstatementType: 'perm_paving' } };
  if (/^H1135/.test(c)) return { modelId: 'h1135' };
  if (/^H1103/.test(c)) return { modelId: 'h1103g' };
  if (/^H1104/.test(c)) return { modelId: 'h1104c_footway' };
  if (/^H2132|^H2138/.test(c)) return { modelId: 'h2132h' };
  if (/^H213[014]|^H2277/.test(c)) return { modelId: 'h2130i' };
  if (/^H2135|^H2144/.test(c)) return { modelId: 'h2135c' };
  if (/^H2136/.test(c)) return { modelId: 'h2136b' };
  if (/^H2259|^H226[012]/.test(c)) return { modelId: 'h2259' };
  if (/^H227[12]/.test(c)) return { modelId: 'h2271' };
  if (/^H228[23]/.test(c)) return { modelId: 'h2282a' };
  if (/^H2284|^H2286/.test(c)) return { modelId: 'h2284' };
  if (/^H2285/.test(c)) return { modelId: 'h2285' };
  if (/^H2287|^H2289/.test(c)) return { modelId: 'h2287' };
  if (/^H2288/.test(c)) return { modelId: 'h2288' };
  if (/^H229[01]/.test(c)) return { modelId: 'h2290' };
  if (/^H2292|^H2294/.test(c)) return { modelId: 'h2292' };
  if (/^H2293/.test(c)) return { modelId: 'h2293' };
  if (/^H2295/.test(c)) return { modelId: 'h2295', preset: { includeEndPanel: false } };
  if (/^H2296/.test(c)) return { modelId: 'h2295', preset: { includeEndPanel: true } };
  if (/^H229[789]/.test(c)) return { modelId: 'h2297' };
  if (/^H2310/.test(c)) return { modelId: 'h2310' };
  if (/^H2108/.test(c)) return { modelId: 'h2108c' };
  if (/^H2254/.test(c)) return { modelId: 'h2254', preset: { anchorConfig: 'left' } };
  if (/^H2255/.test(c)) return { modelId: 'h2254', preset: { anchorConfig: 'left' } };
  if (/^H2256/.test(c)) return { modelId: 'h2254', preset: { anchorConfig: 'units_only' } };
  if (/^H2103/.test(c)) return { modelId: 'h2104', preset: { barrierVariant: 'terminal' } };
  if (/^H2105\/2/.test(c)) return { modelId: 'h2104', preset: { barrierVariant: 'infill' } };
  if (/^H2104\/1/.test(c) || /^H2101/.test(c)) return { modelId: 'h2104', preset: { barrierVariant: 'single' } };
  if (/^H2104\/2/.test(c) || /^H2102/.test(c) || /^H2109|^H2110|^H2111/.test(c)) {
    return { modelId: 'h2104', preset: { barrierVariant: 'double' } };
  }
  if (/^H212[89]/.test(c)) return { modelId: 'h2112c', preset: { postSpacing: '2000' } };
  if (/^H211[2-9]|^H212[0-7]/.test(c)) return { modelId: 'h2112c' };
  if (/^H2179/.test(c)) return { modelId: 'h2179c' };
  if (/^H2189\/1/.test(c)) return { modelId: 'h2189_1_t1' };
  if (/^H2189\/2/.test(c)) return { modelId: 'h2189_2a' };
  if (/^H2246/.test(c)) return { modelId: 'h2246a' };
  if (/^H2247/.test(c)) return { modelId: 'h2247' };
  if (/^H2307/.test(c)) return { modelId: 'h2307a' };
  if (/^H2308/.test(c)) return { modelId: 'h2308a' };
  if (/^H2309/.test(c)) return { modelId: 'h2309a' };
  if (/^H231[1-4]|^H214[01]/.test(c)) return { modelId: 'h2312' };
  if (/^H220[5-8]|^H2211/.test(c)) return { modelId: 'h2208f' };
  if (/^H2191/.test(c)) return { modelId: 'h2190a', preset: { blockoutType: 'modified', barrierSide: 'double' } };
  if (/^H2192|^H2194/.test(c)) return { modelId: 'h2190a', preset: { blockoutType: 'standard', barrierSide: 'single' } };
  if (/^H2193/.test(c)) return { modelId: 'h2190a', preset: { blockoutType: 'modified', barrierSide: 'single' } };
  if (/^H2195/.test(c)) return { modelId: 'h2190a', preset: { steelCap: 'capped' } };
  if (/^H2196/.test(c)) return { modelId: 'h2190a', preset: { transitionMode: 'wbeam' } };
  if (/^H2238/.test(c)) return { modelId: 'h2190a', preset: { barrierSide: 'bus_containment', blockoutType: 'modified' } };
  if (/^H219[07]/.test(c)) return { modelId: 'h2190a' };
  if (/^H2146/.test(c)) return { modelId: 'h2146c' };
  if (/^H215[789]/.test(c)) return { modelId: 'h2159b' };
  if (/^H2160/.test(c)) return { modelId: 'h2160a', preset: { variant: 'typeA' } };
  if (/^H2161/.test(c)) return { modelId: 'h2160a', preset: { variant: 'typeB' } };
  if (/^H2162/.test(c)) return { modelId: 'h2162a' };
  if (/^H216[56]/.test(c)) return { modelId: 'h2165b' };
  if (/^H216[89]/.test(c)) return { modelId: 'h2168a' };
  if (/^H217[01]/.test(c)) return { modelId: 'h2170a' };
  if (/^H2180/.test(c)) return { modelId: 'h2180a' };
  if (/^H218[123]/.test(c)) return { modelId: 'h2182a' };
  if (/^H218[456]/.test(c)) return { modelId: 'h2184b' };
  if (/^H2243/.test(c)) return { modelId: 'h2243', preset: { mode: 'plug50' } };
  if (/^H2244/.test(c)) return { modelId: 'h2243', preset: { mode: 'plug100' } };
  if (/^H2245/.test(c)) return { modelId: 'h2243', preset: { mode: 'seal' } };
  if (/^H2106/.test(c)) return { modelId: 'h2104', preset: { barrierVariant: 'flanged_mount' } };
  if (/^H2139/.test(c)) return { modelId: 'h2139b' };
  if (/^H2145/.test(c)) return { modelId: 'h2145c' };
  if (/^H215[01]/.test(c)) return { modelId: 'h2150b' };
  if (/^H2163/.test(c)) return { modelId: 'h2163b', preset: { variant: 'typeC' } };
  if (/^H2164/.test(c)) return { modelId: 'h2163b', preset: { variant: 'delta4' } };
  if (/^H226[89]|^H2270/.test(c)) return { modelId: 'h2269b' };
  if (/^H2278/.test(c)) return { modelId: 'h2278a' };
  if (/^H2276/.test(c)) return { modelId: 'h2276b' };
  if (/^H2167/.test(c)) return { modelId: 'h2167a' };
  if (/^H2231/.test(c)) return { modelId: 'h2231' };
  if (/^H2232/.test(c)) return { modelId: 'h2232c' };
  if (/^H230[1234]/.test(c)) return { modelId: 'h2301' };
  if (/^H221[56]/.test(c)) return { modelId: 'h2212a', preset: { signType: 'IIIA' } };
  if (/^H22(1[2-4]|1[7-9]|2[0-5])/.test(c)) return { modelId: 'h2212a' };
  if (/^H222[89]/.test(c)) return { modelId: 'h2228e', preset: { mountStyle: 'centre' } };
  if (/^H2227|^H2230/.test(c)) return { modelId: 'h2228e', preset: { mountStyle: 'cantilever' } };
  if (/^H214[78]|^H219[89]|^H220[01]|^H2300/.test(c)) return { modelId: 'h2147g' };
  return null;
}

function findLinkedModelId(drawingCode) {
  return findLinkedModelTarget(drawingCode)?.modelId || null;
}

const STORAGE_KEY = 'hyd-street-furniture-studio-v1';

// Default concrete opacity overrides for internal-detail views (user can still drag the slider anytime)
const DEFAULT_CONCRETE_OPACITY_BY_MODEL = {
  h1105: 35, // Concrete Carriageway Joints & Sealing Grooves: show dowels, sleeves & cradles clearly
};

// Newly added / federated Section 1 models highlighted in amber for review (old tags cleared)
const REVIEW_MODEL_IDS = new Set([
  'h1113c', // federated with H 1115B Skew & H 1116B Petrol Filling Station Run-Ins
  'h1105',
  'h1110b',
  'h1111',
  'h1121a',
  'h1123d',
  'h1135',
  'ftl_tlp_veh',
  'ftl_tlp_veh_ped',
]);

const ALL_CATALOG_DRAWINGS = [...section1Catalog, ...section2Catalog];

function buildInitialParamsMap() {
  const map = {};
  for (const m of HYD_MODELS) {
    map[m.id] = Object.fromEntries(m.params.map((p) => [p.key, p.default]));
  }
  return map;
}

function normalizeModelParams(model, candidateParams) {
  const next = { ...candidateParams };
  for (const p of model.params || []) {
    if (p.type !== 'select' || !Array.isArray(p.options)) continue;
    const visibleOptions = p.options.filter((opt) => !opt.showWhen || opt.showWhen(next));
    if (visibleOptions.length === 0) continue;
    const current = next[p.key] ?? p.default;
    const isValid = visibleOptions.some((opt) => String(opt.value) === String(current));
    if (!isValid) {
      next[p.key] = visibleOptions[0].value;
    }
  }
  return next;
}

function mergeSavedParams(savedParamsByModel) {
  const base = buildInitialParamsMap();
  if (!savedParamsByModel || typeof savedParamsByModel !== 'object') return base;
  for (const m of HYD_MODELS) {
    const savedForModel = savedParamsByModel[m.id];
    if (!savedForModel || typeof savedForModel !== 'object') continue;
    for (const p of m.params) {
      if (Object.prototype.hasOwnProperty.call(savedForModel, p.key)) {
        base[m.id][p.key] = savedForModel[p.key];
      }
    }
    base[m.id] = normalizeModelParams(m, base[m.id]);
  }
  return base;
}

export default function HyDStudio() {
  const [storageReady, setStorageReady] = useState(false);
  const [activeView, setActiveView] = useState('viewer');
  const [activeModelId, setActiveModelId] = useState(HYD_MODELS[0].id);
  const [paramsByModel, setParamsByModel] = useState(buildInitialParamsMap);
  const [modelSearch, setModelSearch] = useState('');
  const [stocktakeSearch, setStocktakeSearch] = useState('');
  const [stocktakeCategory, setStocktakeCategory] = useState('ALL');
  const [stocktakeModeledOnly, setStocktakeModeledOnly] = useState(false);

  const [footingsVisible, setFootingsVisible] = useState(true);
  const [roadsideVisible, setRoadsideVisible] = useState(false);
  const [bboxVisible, setBboxVisible] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [concreteOpacity, setConcreteOpacity] = useState(100);
  const [hiddenCount, setHiddenCount] = useState(0);
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(true);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(true);

  const [hudState, setHudState] = useState({
    summary: '',
    dims: 'L 3040 × W 40 × H 1000 mm',
  });
  const [hoverInfo, setHoverInfo] = useState(null);
  const [selectedInfo, setSelectedInfo] = useState(null);
  const [selectedPos, setSelectedPos] = useState({ x: 0, y: 0, visible: false });
  const [contextMenu, setContextMenu] = useState(null);

  const canvasContainerRef = useRef(null);
  const sceneMgrRef = useRef(null);
  const contextMenuElRef = useRef(null);
  const shouldRefitRef = useRef(true);
  const hiddenCountRef = useRef(0);
  const contextOpenRef = useRef(false);

  const activeModel = useMemo(
    () => HYD_MODELS.find((m) => m.id === activeModelId) || HYD_MODELS[0],
    [activeModelId]
  );
  const activeParams = paramsByModel[activeModel.id] || {};

  // Mount Three.js scene manager once on client
  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    const mgr = new HyDSceneManager(container, {
      onSelect(info) {
        if (!info) {
          setSelectedInfo(null);
          return;
        }
        setHoverInfo(null);
        setSelectedInfo(info);
      },
      onTooltipPos({ x, y, visible }) {
        const cw = container.clientWidth;
        const ch = container.clientHeight;
        setSelectedPos({
          x: Math.max(135, Math.min(cw - 135, x)),
          y: Math.max(120, Math.min(ch - 75, y)),
          visible,
        });
      },
      onHover(info) {
        if (!info || contextOpenRef.current) {
          setHoverInfo(null);
          return;
        }
        const cw = container.clientWidth;
        const ch = container.clientHeight;
        setHoverInfo({
          ...info,
          left: Math.max(8, Math.min(cw - 245, info.x + 14)),
          top: Math.max(8, Math.min(ch - 65, info.y + 14)),
        });
      },
      onContextMenu(info) {
        if (!info) {
          contextOpenRef.current = false;
          setContextMenu(null);
          return;
        }
        const cw = container.clientWidth;
        const ch = container.clientHeight;
        contextOpenRef.current = true;
        setHoverInfo(null);
        setContextMenu({
          ...info,
          left: Math.max(8, Math.min(cw - 228, info.x)),
          top: Math.max(8, Math.min(ch - 148, info.y)),
        });
      },
      onHiddenCountChange(count) {
        hiddenCountRef.current = count;
        setHiddenCount(count);
      },
    });

    sceneMgrRef.current = mgr;

    // Restore persisted viewing state & model parameters after hydration
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const saved = raw ? JSON.parse(raw) : {};
      const search = new URLSearchParams(window.location.search);
      const urlModelId = search.get('model');
      const urlView = search.get('view');

      const rawModelId = urlModelId || saved.activeModelId;
      const legacyVariant = LEGACY_CONCRETE_MAP[rawModelId];
      const candidateModelId = legacyVariant ? 'h2104' : rawModelId === 'h2189_1' ? 'h2189_1_t1' : rawModelId;
      if (candidateModelId && HYD_MODELS.some((m) => m.id === candidateModelId)) {
        setActiveModelId(candidateModelId);
      }

      const candidateView = urlView || saved.activeView;
      if (candidateView === 'viewer' || candidateView === 'stocktake') {
        setActiveView(candidateView);
      }

      if (saved.paramsByModel || legacyVariant) {
        const merged = mergeSavedParams(saved.paramsByModel);
        if (legacyVariant && merged.h2104) {
          merged.h2104.barrierVariant = legacyVariant;
        }
        setParamsByModel(merged);
      }

      if (typeof saved.footingsVisible === 'boolean') {
        setFootingsVisible(saved.footingsVisible);
        mgr.setFootingsVisible(saved.footingsVisible);
      }
      if (typeof saved.roadsideVisible === 'boolean') {
        setRoadsideVisible(saved.roadsideVisible);
        mgr.setRoadsideVisible(saved.roadsideVisible);
      }
      if (typeof saved.bboxVisible === 'boolean') {
        setBboxVisible(saved.bboxVisible);
        mgr.setBoundingBoxVisible(saved.bboxVisible);
      }
      if (typeof saved.wireframe === 'boolean') {
        setWireframe(saved.wireframe);
        mgr.setWireframe(saved.wireframe);
      }
      if (typeof saved.concreteOpacity === 'number') {
        setConcreteOpacity(saved.concreteOpacity);
        mgr.setConcreteOpacity(saved.concreteOpacity);
      }
      if (typeof saved.stocktakeCategory === 'string') {
        setStocktakeCategory(saved.stocktakeCategory);
      }
      if (typeof saved.stocktakeModeledOnly === 'boolean') {
        setStocktakeModeledOnly(saved.stocktakeModeledOnly);
      }
      if (window.innerWidth <= 900) {
        setLeftSidebarOpen(false);
        setRightSidebarOpen(false);
      } else {
        if (typeof saved.leftSidebarOpen === 'boolean') setLeftSidebarOpen(saved.leftSidebarOpen);
        if (typeof saved.rightSidebarOpen === 'boolean') setRightSidebarOpen(saved.rightSidebarOpen);
      }
    } catch {
      // Ignore storage/URL parsing errors in restricted environments
    }

    shouldRefitRef.current = true;
    setStorageReady(true);

    const onPointerDown = (e) => {
      if (
        contextMenuElRef.current &&
        !contextMenuElRef.current.contains(e.target) &&
        e.button !== 2
      ) {
        contextOpenRef.current = false;
        setContextMenu(null);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        mgr.clearSelection();
        contextOpenRef.current = false;
        setContextMenu(null);
      }
    };

    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      mgr.renderer?.dispose?.();
      container.innerHTML = '';
      sceneMgrRef.current = null;
    };
  }, []);

  // Rebuild active 3D model whenever selection or parameters change
  useEffect(() => {
    const mgr = sceneMgrRef.current;
    if (!mgr || !storageReady) return;
    const refit = shouldRefitRef.current;
    shouldRefitRef.current = false;
    const built = mgr.setModel(activeModel, activeParams, refit);
    const d = built.dimensionsMm;
    setHudState({
      summary: built.summary || '',
      dims: `L ${Math.round(d.length)} × W ${Math.round(d.width)} × H ${Math.round(d.height)} mm`,
    });
  }, [activeModel, activeParams, storageReady]);

  // Persist current viewing state and options across browser reloads
  useEffect(() => {
    if (!storageReady) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          activeView,
          activeModelId,
          paramsByModel,
          footingsVisible,
          roadsideVisible,
          bboxVisible,
          wireframe,
          concreteOpacity,
          stocktakeCategory,
          stocktakeModeledOnly,
          leftSidebarOpen: window.innerWidth > 900 ? leftSidebarOpen : undefined,
          rightSidebarOpen: window.innerWidth > 900 ? rightSidebarOpen : undefined,
        })
      );
      const url = new URL(window.location.href);
      url.searchParams.set('model', activeModelId);
      url.searchParams.set('view', activeView);
      window.history.replaceState(null, '', url.toString());
    } catch {
      // Ignore storage quota or history errors
    }
  }, [
    storageReady,
    activeView,
    activeModelId,
    paramsByModel,
    footingsVisible,
    roadsideVisible,
    bboxVisible,
    wireframe,
    concreteOpacity,
    stocktakeCategory,
    stocktakeModeledOnly,
    leftSidebarOpen,
    rightSidebarOpen,
  ]);

  const filteredModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    return HYD_MODELS.filter(
      (m) =>
        !q ||
        m.drawingNo.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
    );
  }, [modelSearch]);

  const modelCategories = useMemo(
    () => [...new Set(filteredModels.map((m) => m.category))],
    [filteredModels]
  );

  const stocktakeCounts = useMemo(() => {
    const counts = {};
    for (const item of ALL_CATALOG_DRAWINGS) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, []);

  const stocktakeRows = useMemo(() => {
    const q = stocktakeSearch.trim().toLowerCase();
    return ALL_CATALOG_DRAWINGS.filter((item) => {
      if (stocktakeCategory !== 'ALL' && item.category !== stocktakeCategory) return false;
      if (stocktakeModeledOnly && !findLinkedModelId(item.code)) return false;
      if (q && !item.code.toLowerCase().includes(q) && !item.title.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [stocktakeCategory, stocktakeModeledOnly, stocktakeSearch]);

  function toggleLeftSidebar() {
    setLeftSidebarOpen((prev) => {
      const next = !prev;
      if (next && typeof window !== 'undefined' && window.innerWidth <= 900) {
        setRightSidebarOpen(false);
      }
      return next;
    });
  }

  function toggleRightSidebar() {
    setRightSidebarOpen((prev) => {
      const next = !prev;
      if (next && typeof window !== 'undefined' && window.innerWidth <= 900) {
        setLeftSidebarOpen(false);
      }
      return next;
    });
  }

  function handleSelectModel(modelId, refit = true) {
    shouldRefitRef.current = refit;
    setActiveModelId(modelId);
    const targetOpacity = DEFAULT_CONCRETE_OPACITY_BY_MODEL[modelId] ?? 100;
    setConcreteOpacity(targetOpacity);
    sceneMgrRef.current?.setConcreteOpacity(targetOpacity);
    if (typeof window !== 'undefined' && window.innerWidth <= 900) {
      setLeftSidebarOpen(false);
    }
  }

  function updateParam(key, value) {
    shouldRefitRef.current = false;
    setParamsByModel((prev) => ({
      ...prev,
      [activeModel.id]: normalizeModelParams(activeModel, {
        ...prev[activeModel.id],
        [key]: value,
      }),
    }));
  }

  function resetParams() {
    shouldRefitRef.current = false;
    setParamsByModel((prev) => ({
      ...prev,
      [activeModel.id]: Object.fromEntries(activeModel.params.map((p) => [p.key, p.default])),
    }));
  }

  return (
    <div id="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-badge">HyD</div>
          <div>
            <h1>Street Furniture 3D Studio</h1>
            <p className="subtitle">Hong Kong Highways Department · Section 2 Standard Drawings</p>
          </div>
        </div>

        <nav className="view-tabs" aria-label="Primary View">
          <button
            id="tab-viewer"
            className={`tab-btn${activeView === 'viewer' ? ' active' : ''}`}
            type="button"
            onClick={() => setActiveView('viewer')}
          >
            3D Parametric Viewer
          </button>
          <button
            id="tab-stocktake"
            className={`tab-btn${activeView === 'stocktake' ? ' active' : ''}`}
            type="button"
            onClick={() => setActiveView('stocktake')}
          >
            Section 1 & 2 Stocktake ({ALL_CATALOG_DRAWINGS.length} Drawings)
          </button>
        </nav>

        <div className={`export-bar${activeView !== 'viewer' ? ' hidden' : ''}`} id="export-bar">
          <span className="export-label">Export 3D:</span>
          {['glb', 'gltf', 'obj', 'stl'].map((fmt) => (
            <button
              key={fmt}
              className="btn-export"
              data-format={fmt}
              type="button"
              onClick={() => sceneMgrRef.current?.exportModel(fmt, `HyD_${activeModel.id}`)}
            >
              .{fmt.toUpperCase()}
            </button>
          ))}
        </div>
      </header>

      <main
        id="view-viewer"
        className={`workspace${activeView !== 'viewer' ? ' hidden' : ''}${
          leftSidebarOpen ? '' : ' left-collapsed'
        }${rightSidebarOpen ? '' : ' right-collapsed'}`}
      >
        {(leftSidebarOpen || rightSidebarOpen) && (
          <div
            className="drawer-backdrop"
            onClick={() => {
              setLeftSidebarOpen(false);
              setRightSidebarOpen(false);
            }}
            aria-hidden="true"
          />
        )}
        <aside className="sidebar-left" aria-hidden={!leftSidebarOpen}>
          <div className="panel-header">
            <h2>Parametric Models</h2>
            <div className="panel-header-actions">
              <span className="pill" id="model-count-pill">
                {filteredModels.length} Models
              </span>
              <button
                id="collapse-left-btn"
                className="panel-collapse-btn"
                type="button"
                title="Collapse Models Sidebar"
                aria-label="Collapse Models Sidebar"
                onClick={() => setLeftSidebarOpen(false)}
              >
                ‹
              </button>
            </div>
          </div>
          <div className="search-wrap">
            <input
              id="model-search"
              type="search"
              placeholder="Filter drawing no. or name..."
              value={modelSearch}
              onChange={(e) => setModelSearch(e.target.value)}
            />
          </div>
          <div id="model-list" className="model-list">
            {modelCategories.map((cat) => (
              <div key={cat}>
                <div className="cat-group-label">{cat}</div>
                {filteredModels
                  .filter((item) => item.category === cat)
                  .map((m) => {
                    const isNew = REVIEW_MODEL_IDS.has(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        className={`model-item${m.id === activeModel.id ? ' active' : ''}${isNew ? ' needs-review' : ''}`}
                        onClick={() => handleSelectModel(m.id, true)}
                      >
                        <span className="model-code">
                          {m.drawingNo}
                          {isNew && <span className="model-new-badge">New</span>}
                        </span>
                        <span className="model-title">{m.title}</span>
                      </button>
                    );
                  })}
              </div>
            ))}
          </div>
        </aside>

        <section className="viewport-wrap">
          <div id="canvas-container" ref={canvasContainerRef} className="canvas-container" />

          <div
            id="hover-tooltip"
            className={`hover-tooltip${hoverInfo ? '' : ' hidden'}`}
            style={hoverInfo ? { left: `${hoverInfo.left}px`, top: `${hoverInfo.top}px` } : undefined}
            role="status"
            aria-live="polite"
          >
            <div className="ht-label" id="ht-label">
              {hoverInfo?.label || ''}
            </div>
            <div className="ht-meta" id="ht-meta">
              {hoverInfo?.dimsMm || ''}
            </div>
          </div>

          <div
            id="element-tooltip"
            className={`element-tooltip${selectedInfo ? '' : ' hidden'}`}
            style={
              selectedInfo
                ? {
                    opacity: selectedPos.visible ? 1 : 0,
                    pointerEvents: selectedPos.visible ? 'auto' : 'none',
                    left: `${selectedPos.x}px`,
                    top: `${selectedPos.y}px`,
                  }
                : undefined
            }
            role="dialog"
            aria-label="Selected Element Details"
          >
            <div className="et-head">
              <span className="et-badge">SELECTED ELEMENT</span>
              <button
                id="et-close"
                className="et-close"
                type="button"
                title="Deselect (Esc)"
                onClick={() => sceneMgrRef.current?.clearSelection()}
              >
                ×
              </button>
            </div>
            <div className="et-title" id="et-title">
              {selectedInfo?.label || ''}
            </div>
            <div className="et-grid">
              <span className="et-k">Dimensions</span>
              <span className="et-v et-mono" id="et-dims">
                {selectedInfo?.dimsMm || ''}
              </span>
              <span className="et-k">Material</span>
              <span className="et-v" id="et-mat">
                {selectedInfo?.materialName || ''}
              </span>
            </div>
          </div>

          <div
            id="context-menu"
            ref={contextMenuElRef}
            className={`context-menu${contextMenu ? '' : ' hidden'}`}
            style={contextMenu ? { left: `${contextMenu.left}px`, top: `${contextMenu.top}px` } : undefined}
            role="menu"
            aria-label="Element Actions"
          >
            <div className="cm-header">
              <div className="cm-title" id="cm-title">
                {contextMenu?.label || ''}
              </div>
              <div className="cm-sub" id="cm-sub">
                {contextMenu?.dimsMm || ''}
              </div>
            </div>
            <button
              id="cm-hide-one"
              className="cm-item"
              type="button"
              role="menuitem"
              onClick={() => {
                if (contextMenu?.mesh) sceneMgrRef.current?.hideMesh(contextMenu.mesh);
                contextOpenRef.current = false;
                setContextMenu(null);
              }}
            >
              Hide This Element
            </button>
            {contextMenu?.sameTypeCount > 1 && (
              <button
                id="cm-hide-type"
                className="cm-item"
                type="button"
                role="menuitem"
                onClick={() => {
                  if (contextMenu?.label) sceneMgrRef.current?.hideMeshesByLabel(contextMenu.label);
                  contextOpenRef.current = false;
                  setContextMenu(null);
                }}
              >
                {`Hide All "${contextMenu.label}" (${contextMenu.sameTypeCount})`}
              </button>
            )}
            <button
              id="cm-show-all"
              className={`cm-item cm-divider${hiddenCount === 0 ? ' hidden' : ''}`}
              type="button"
              role="menuitem"
              onClick={() => {
                sceneMgrRef.current?.showAllElements();
                contextOpenRef.current = false;
                setContextMenu(null);
              }}
            >
              Show All Hidden
            </button>
          </div>

          <div className="viewport-toolbar">
            <div className="toolbar-top-row">
              <div className="btn-group toolbar-left-group">
                <button
                  id="toggle-left-sidebar"
                  className={`vp-btn vp-panel-btn${leftSidebarOpen ? ' active' : ''}`}
                  type="button"
                  title={leftSidebarOpen ? 'Hide Models Panel' : 'Show Models Panel'}
                  onClick={toggleLeftSidebar}
                >
                  ☰ Models
                </button>
                <span className="toolbar-divider" aria-hidden="true" />
                {['iso', 'front', 'side', 'top'].map((cam) => (
                  <button
                    key={cam}
                    className="vp-btn"
                    data-cam={cam}
                    type="button"
                    onClick={() => sceneMgrRef.current?.setCameraPreset(cam)}
                  >
                    {cam.charAt(0).toUpperCase() + cam.slice(1)}
                  </button>
                ))}
              </div>
              <div className="btn-group toolbar-specs-group">
                <button
                  id="toggle-right-sidebar"
                  className={`vp-btn vp-panel-btn${rightSidebarOpen ? ' active' : ''}`}
                  type="button"
                  title={rightSidebarOpen ? 'Hide Parameters & Specs Panel' : 'Show Parameters & Specs Panel'}
                  onClick={toggleRightSidebar}
                >
                  ⚙ Specs
                </button>
              </div>
            </div>
            <div className="btn-group toolbar-right-group">
              <button
                id="toggle-footings"
                className={`vp-btn${footingsVisible ? ' active' : ''}`}
                type="button"
                onClick={() => {
                  const next = !footingsVisible;
                  setFootingsVisible(next);
                  sceneMgrRef.current?.setFootingsVisible(next);
                }}
              >
                Footings
              </button>
              {!activeModel.hasOwnPavement && (
                <button
                  id="toggle-roadside"
                  className={`vp-btn${roadsideVisible ? ' active' : ''}`}
                  type="button"
                  onClick={() => {
                    const next = !roadsideVisible;
                    setRoadsideVisible(next);
                    sceneMgrRef.current?.setRoadsideVisible(next);
                  }}
                >
                  HK Roadside
                </button>
              )}
              <button
                id="toggle-bbox"
                className={`vp-btn${bboxVisible ? ' active' : ''}`}
                type="button"
                onClick={() => {
                  const next = !bboxVisible;
                  setBboxVisible(next);
                  sceneMgrRef.current?.setBoundingBoxVisible(next);
                }}
              >
                BBox
              </button>
              <button
                id="toggle-wireframe"
                className={`vp-btn${wireframe ? ' active' : ''}`}
                type="button"
                onClick={() => {
                  const next = !wireframe;
                  setWireframe(next);
                  sceneMgrRef.current?.setWireframe(next);
                }}
              >
                Wireframe
              </button>
              <button
                id="show-all-btn"
                className={`vp-btn${hiddenCount > 0 ? ' has-hidden' : ''}`}
                type="button"
                disabled={hiddenCount === 0}
                title="Show all hidden elements"
                onClick={() => {
                  sceneMgrRef.current?.showAllElements();
                  contextOpenRef.current = false;
                  setContextMenu(null);
                }}
              >
                {hiddenCount > 0 ? `Show All (${hiddenCount})` : 'Show All'}
              </button>
              <label
                className="toolbar-slider-wrap"
                title="Adjust concrete opacity (0–100%) to inspect internal A393 reinforcement"
              >
                <span>Concrete</span>
                <input
                  id="concrete-opacity"
                  className="toolbar-slider"
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={concreteOpacity}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setConcreteOpacity(val);
                    sceneMgrRef.current?.setConcreteOpacity(val);
                  }}
                />
                <span id="concrete-opacity-val" className="toolbar-slider-val">
                  {concreteOpacity}%
                </span>
              </label>
            </div>
          </div>

          <div className="viewport-hud">
            <div className="hud-left">
              <span className="hud-code" id="hud-code">
                {activeModel.drawingNo}
              </span>
              <strong className="hud-title" id="hud-title">
                {activeModel.title}
              </strong>
              <span className="hud-summary" id="hud-summary">
                {hudState.summary}
              </span>
            </div>
            <div className="hud-right">
              <div className="dim-chip" id="hud-dims">
                {hudState.dims}
              </div>
              <a
                id="hud-pdf-link"
                className="pdf-link"
                href={activeModel.pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Official HyD PDF ↗
              </a>
            </div>
          </div>
        </section>

        <aside className="sidebar-right" aria-hidden={!rightSidebarOpen}>
          <div className="panel-header">
            <h2>Parameters &amp; Specs</h2>
            <div className="panel-header-actions">
              <button id="reset-params-btn" className="btn-text" type="button" onClick={resetParams}>
                Reset
              </button>
              <button
                id="collapse-right-btn"
                className="panel-collapse-btn"
                type="button"
                title="Collapse Parameters Sidebar"
                aria-label="Collapse Parameters Sidebar"
                onClick={() => setRightSidebarOpen(false)}
              >
                ›
              </button>
            </div>
          </div>
          <div className="inspector-scroll">
            <p id="model-desc" className="model-desc">
              {activeModel.description}
            </p>
            <div id="param-controls" className="param-controls">
              {activeModel.params.map((p) => {
                if (p.showWhen && !p.showWhen(activeParams)) return null;
                const val = activeParams[p.key] ?? p.default;
                if (p.type === 'range') {
                  return (
                    <div key={p.key} className="param-field">
                      <div className="param-label-row">
                        <label>{p.label}</label>
                        <span className="param-value">{`${val}${p.unit ? ` ${p.unit}` : ''}`}</span>
                      </div>
                      <input
                        type="range"
                        min={p.min}
                        max={p.max}
                        step={p.step}
                        value={val}
                        onChange={(e) => updateParam(p.key, Number(e.target.value))}
                      />
                    </div>
                  );
                }
                if (p.type === 'select') {
                  const visibleOptions = p.options.filter(
                    (opt) => !opt.showWhen || opt.showWhen(activeParams)
                  );
                  const effectiveVal = visibleOptions.some(
                    (opt) => String(opt.value) === String(val)
                  )
                    ? val
                    : visibleOptions[0]?.value ?? val;
                  return (
                    <div key={p.key} className="param-field">
                      <div className="param-label-row">
                        <label>{p.label}</label>
                      </div>
                      <select
                        value={String(effectiveVal)}
                        onChange={(e) => updateParam(p.key, e.target.value)}
                      >
                        {visibleOptions.map((opt) => (
                          <option key={String(opt.value)} value={String(opt.value)}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                }
                if (p.type === 'toggle') {
                  return (
                    <div key={p.key} className="param-field">
                      <label className="toggle-row">
                        <span>{p.label}</span>
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          onChange={(e) => updateParam(p.key, e.target.checked)}
                        />
                      </label>
                    </div>
                  );
                }
                return (
                  <div key={p.key} className="param-field">
                    <div className="param-label-row">
                      <label>{p.label}</label>
                    </div>
                    <input
                      type="text"
                      value={String(val)}
                      onChange={(e) => updateParam(p.key, e.target.value)}
                    />
                  </div>
                );
              })}
            </div>

            <div className="spec-card">
              <h3>HyD Standard Specification</h3>
              <dl id="spec-list" className="spec-list">
                <div>
                  <dt>Steel / Structure</dt>
                  <dd>{activeModel.specs.steel}</dd>
                </div>
                <div>
                  <dt>Concrete / Footing</dt>
                  <dd>{activeModel.specs.concrete}</dd>
                </div>
                <div>
                  <dt>Surface Finish</dt>
                  <dd>{activeModel.specs.finish}</dd>
                </div>
                <div>
                  <dt>Design Notes</dt>
                  <dd>{activeModel.specs.notes}</dd>
                </div>
              </dl>
            </div>
          </div>
        </aside>
      </main>

      <main
        id="view-stocktake"
        className={`stocktake-view${activeView !== 'stocktake' ? ' hidden' : ''}`}
      >
        <div className="stocktake-header">
          <div>
            <h2>HyD Sections 1 &amp; 2 — Complete Website Stocktake</h2>
            <p className="subtitle">
              Cataloged directly from{' '}
              <a
                href="https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/section1.html"
                target="_blank"
                rel="noopener noreferrer"
              >
                Section 1: Roads (36)
              </a>{' '}
              &amp;{' '}
              <a
                href="https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/section2.html"
                target="_blank"
                rel="noopener noreferrer"
              >
                Section 2: Street Furniture (171)
              </a>{' '}
              — {ALL_CATALOG_DRAWINGS.length} official CAD/PDF drawings.
            </p>
          </div>
          <div className="stocktake-filters">
            <input
              id="stocktake-search"
              type="search"
              placeholder="Search drawing no. or title..."
              value={stocktakeSearch}
              onChange={(e) => setStocktakeSearch(e.target.value)}
            />
            <label className="checkbox-pill">
              <input
                id="stocktake-modeled-only"
                type="checkbox"
                checked={stocktakeModeledOnly}
                onChange={(e) => setStocktakeModeledOnly(e.target.checked)}
              />
              <span>3D-Modeled Only</span>
            </label>
          </div>
        </div>

        <div id="category-cards" className="category-cards">
          <button
            type="button"
            className={`cat-card${stocktakeCategory === 'ALL' ? ' active' : ''}`}
            onClick={() => setStocktakeCategory('ALL')}
          >
            <div className="cat-card-count">{ALL_CATALOG_DRAWINGS.length}</div>
            <div className="cat-card-name">All Sections 1 &amp; 2</div>
          </button>
          {Object.entries(stocktakeCounts).map(([cat, count]) => (
            <button
              key={cat}
              type="button"
              className={`cat-card${stocktakeCategory === cat ? ' active' : ''}`}
              onClick={() => setStocktakeCategory(cat)}
            >
              <div className="cat-card-count">{count}</div>
              <div className="cat-card-name">{cat}</div>
            </button>
          ))}
        </div>

        <div className="table-wrap">
          <table className="stocktake-table">
            <thead>
              <tr>
                <th>Drawing No.</th>
                <th>Category</th>
                <th>Title</th>
                <th>3D Model</th>
                <th>Official PDF</th>
              </tr>
            </thead>
            <tbody id="stocktake-tbody">
              {stocktakeRows.map((item) => {
                const linkedTarget = findLinkedModelTarget(item.code);
                return (
                  <tr key={item.code}>
                    <td>
                      <span className="code-badge">{item.code}</span>
                    </td>
                    <td>{item.category}</td>
                    <td>{item.title}</td>
                    <td>
                      {linkedTarget ? (
                        <button
                          className="btn-open-3d"
                          type="button"
                          onClick={() => {
                            if (linkedTarget.preset) {
                              const linkedModel = HYD_MODELS.find((m) => m.id === linkedTarget.modelId);
                              setParamsByModel((prev) => {
                                const merged = {
                                  ...prev[linkedTarget.modelId],
                                  ...linkedTarget.preset,
                                };
                                return {
                                  ...prev,
                                  [linkedTarget.modelId]: linkedModel
                                    ? normalizeModelParams(linkedModel, merged)
                                    : merged,
                                };
                              });
                            }
                            setActiveView('viewer');
                            handleSelectModel(linkedTarget.modelId, true);
                          }}
                        >
                          View 3D
                        </button>
                      ) : (
                        <span className="subtitle">—</span>
                      )}
                    </td>
                    <td>
                      <a
                        className="pdf-link"
                        href={item.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        PDF ↗
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
