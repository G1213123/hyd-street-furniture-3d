'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import section1Catalog from '../data/section1Catalog.json';
import section2Catalog from '../data/section2Catalog.json';
import { HYD_MODELS } from '../models/catalogModels.js';
import { HyDSceneManager } from '../viewer/sceneManager.js';
import ModelThumbnail from './ModelThumbnail.jsx';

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

function formatDrawingNo(raw) {
  if (!raw) return '';
  return String(raw)
    .replace(/\b(H\s*\d{4}(?:\/\d+)?)[A-Z]\b/g, '$1')
    .replace(/([–-]\s*\d{2})[A-Z]\b/g, '$1');
}

const STORAGE_KEY = 'hyd-street-furniture-studio-v1';

// Default concrete opacity overrides for internal-detail views (user can still drag the slider anytime)
const DEFAULT_CONCRETE_OPACITY_BY_MODEL = {
  h1105: 35, // Concrete Carriageway Joints & Sealing Grooves: show dowels, sleeves & cradles clearly
};

// Newly added / federated models highlighted in amber for review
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

const CATEGORY_ZH = {
  'Section 1 : Roads': '第 1 節：道路結構',
  'Pedestrian & Control Railings': '行人及管制欄杆',
  'Concrete Profile & Median Barriers': '混凝土護欄及中央分隔欄',
  Gates: '閘門',
  'Beam Barriers': '鋼樑護欄',
  'Bollards & Roadside Markers': '防撞柱及路邊標誌',
  'Roadside Infrastructure & Pits': '路邊設施及電纜井',
  'Traffic Signs & Street Name Plates': '交通標誌及街名牌',
  'Traffic Lights': '交通燈',
  'Multi-Item Assembly': '組合街景',
};

const COPY = {
  en: {
    pageTitle: 'Street Furniture 3D',
    pageSubtitle: 'HyD standard drawings ·',
    disclaimer: 'Disclaimer',
    tabIndex: 'Street Furniture 3D',
    tabViewer: '3D Studio',
    tabStocktake: 'Stocktake',
    tabSignIndex: 'Sign Index ↗',
    searchPlaceholder: 'Search drawing no. or name...',
    sizeLabel: 'Size:',
    shuffle: 'Shuffle',
    resetOrder: 'Default Order',
    categories: 'Categories',
    allCategories: 'All Categories',
    noResults: 'No matching models found.',
    open3d: 'Open in 3D',
    officialPdf: 'PDF ↗',
    copyLink: 'Share',
    copied: 'Copied!',
    modalDescHeading: 'Description',
    modalCatHeading: 'Category',
    modalRefHeading: 'Reference No.',
    exportLabel: 'Export 3D:',
    modelsPanel: 'Parametric Models',
    specsPanel: 'Parameters & Specs',
    modelsCount: 'Models',
    reset: 'Reset',
    specHeading: 'HyD Standard Specification',
    specSteel: 'Steel / Structure',
    specConcrete: 'Concrete / Footing',
    specFinish: 'Surface Finish',
    specNotes: 'Design Notes',
    stocktakeTitle: 'HyD Sections 1 & 2 Stocktake',
    modeledOnly: '3D Only',
    allDrawings: 'All Drawings',
    colCode: 'Drawing No.',
    colCat: 'Category',
    colTitle: 'Title',
    colModel: '3D Model',
    colPdf: 'PDF',
    view3d: 'View 3D',
    selectedElement: 'SELECTED ELEMENT',
    dimensions: 'Dimensions',
    material: 'Material',
    footings: 'Footings',
    roadside: 'HK Roadside',
    wireframe: 'Wireframe',
    showAll: 'Show All',
    concrete: 'Concrete',
    newBadge: 'New',
    disclaimerTitle: 'Disclaimer',
    disclaimerBody:
      'Independently modeled from public Hong Kong Highways Department (HyD) Standard Drawings for visualization and reference. Verify final details against official drawings.',
    navHome: 'Home',
    navGettingStarted: 'Getting Started',
    navAbout: 'About',
    navChangelog: 'Changelog',
    navPosters: 'Posters',
    navIndex: 'Index',
    navMap: 'Map',
    navLaunch: 'Launch App',
  },
  zh: {
    pageTitle: '街道設施 3D',
    pageSubtitle: '路政署標準圖則 ·',
    disclaimer: '免責聲明',
    tabIndex: '街道設施 3D',
    tabViewer: '3D 檢視器',
    tabStocktake: '圖則總表',
    tabSignIndex: '交通標誌索引 ↗',
    searchPlaceholder: '搜尋編號或名稱...',
    sizeLabel: '大小：',
    shuffle: '隨機排序',
    resetOrder: '預設排序',
    categories: '分類',
    allCategories: '全部分類',
    noResults: '找不到符合條件的模型。',
    open3d: '在 3D 開啟',
    officialPdf: 'PDF ↗',
    copyLink: '分享',
    copied: '已複製',
    modalDescHeading: '說明',
    modalCatHeading: '分類',
    modalRefHeading: '參考編號',
    exportLabel: '匯出 3D：',
    modelsPanel: '參數化模型',
    specsPanel: '參數及規格',
    modelsCount: '項模型',
    reset: '重設',
    specHeading: '路政署標準規格',
    specSteel: '鋼材／結構',
    specConcrete: '混凝土／基礎',
    specFinish: '表面處理',
    specNotes: '設計備註',
    stocktakeTitle: '路政署第 1 及 2 節圖則總表',
    modeledOnly: '只看已建 3D',
    allDrawings: '全部圖則',
    colCode: '圖則編號',
    colCat: '分類',
    colTitle: '標題',
    colModel: '3D 模型',
    colPdf: 'PDF',
    view3d: '檢視 3D',
    selectedElement: '已選取構件',
    dimensions: '尺寸',
    material: '材質',
    footings: '地腳基礎',
    roadside: '香港路面環境',
    wireframe: '線框',
    showAll: '全部顯示',
    concrete: '混凝土',
    newBadge: '新增',
    disclaimerTitle: '免責聲明',
    disclaimerBody:
      '本頁面 3D 模型根據香港路政署 (HyD) 公開標準圖則獨立重建，僅供參考。實際施工請以最新官方圖則為準。',
    navHome: '主頁',
    navGettingStarted: '入門指南',
    navAbout: '關於',
    navChangelog: '更新日誌',
    navPosters: '海報',
    navIndex: '索引',
    navMap: '地圖',
    navLaunch: '啟動應用程式',
  },
};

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

export default function HyDStudio({
  embedded = false,
  defaultView = 'index',
  initialLang = 'en',
  signIndexHref = 'https://roadsignfactory.hk/sign-index',
}) {
  const [storageReady, setStorageReady] = useState(false);
  const [activeView, setActiveView] = useState(defaultView);
  const [lang, setLang] = useState(initialLang);
  const [themeMode, setThemeMode] = useState('system'); // 'system' | 'light' | 'dark'
  const [resolvedTheme, setResolvedTheme] = useState('light');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [activeModelId, setActiveModelId] = useState(HYD_MODELS[0].id);
  const [paramsByModel, setParamsByModel] = useState(buildInitialParamsMap);
  const [modelSearch, setModelSearch] = useState('');
  const [indexSearch, setIndexSearch] = useState('');
  const [indexCategory, setIndexCategory] = useState('ALL');
  const [indexCardSize, setIndexCardSize] = useState(220);
  const [shuffleSeed, setShuffleSeed] = useState(null);
  const [previewModelId, setPreviewModelId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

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
  const contextOpenRef = useRef(false);

  const t = COPY[lang] || COPY.en;

  const activeModel = useMemo(
    () => HYD_MODELS.find((m) => m.id === activeModelId) || HYD_MODELS[0],
    [activeModelId]
  );
  const activeParams = paramsByModel[activeModel.id] || {};
  const previewModel = useMemo(
    () => (previewModelId ? HYD_MODELS.find((m) => m.id === previewModelId) || null : null),
    [previewModelId]
  );

  const catLabel = (cat) => (lang === 'zh' ? CATEGORY_ZH[cat] || cat : cat);

  // Sync light/dark theme attribute with system prefers-color-scheme or user toggle
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const compute = () => {
      const effective =
        themeMode === 'system' ? (mq?.matches ? 'dark' : 'light') : themeMode;
      setResolvedTheme(effective);
      const root = document.documentElement;
      if (themeMode === 'system') {
        root.removeAttribute('data-theme');
      } else {
        root.setAttribute('data-theme', themeMode);
      }
      sceneMgrRef.current?.setTheme(effective);
    };
    compute();
    mq?.addEventListener?.('change', compute);
    return () => mq?.removeEventListener?.('change', compute);
  }, [themeMode]);

  // Restore saved state + URL query params once on mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const saved = raw ? JSON.parse(raw) : {};
      const search = new URLSearchParams(window.location.search);
      const urlModelId = search.get('model');
      const urlView = search.get('view');
      const urlLang = search.get('lang');

      const rawModelId = urlModelId || saved.activeModelId;
      const legacyVariant = LEGACY_CONCRETE_MAP[rawModelId];
      const candidateModelId = legacyVariant
        ? 'h2104'
        : rawModelId === 'h2189_1'
          ? 'h2189_1_t1'
          : rawModelId;
      if (candidateModelId && HYD_MODELS.some((m) => m.id === candidateModelId)) {
        setActiveModelId(candidateModelId);
        if (urlModelId && !urlView) {
          setActiveView('viewer');
        }
      }

      if (urlView === 'index' || urlView === 'viewer' || urlView === 'stocktake') {
        setActiveView(urlView);
      }

      if (urlLang === 'en' || urlLang === 'zh') {
        setLang(urlLang);
      } else if (saved.lang === 'en' || saved.lang === 'zh') {
        setLang(saved.lang);
      }

      if (saved.themeMode === 'light' || saved.themeMode === 'dark' || saved.themeMode === 'system') {
        setThemeMode(saved.themeMode);
      }

      if (saved.paramsByModel || legacyVariant) {
        const merged = mergeSavedParams(saved.paramsByModel);
        if (legacyVariant && merged.h2104) {
          merged.h2104.barrierVariant = legacyVariant;
        }
        setParamsByModel(merged);
      }

      if (typeof saved.footingsVisible === 'boolean') setFootingsVisible(saved.footingsVisible);
      if (typeof saved.roadsideVisible === 'boolean') setRoadsideVisible(saved.roadsideVisible);
      if (typeof saved.bboxVisible === 'boolean') setBboxVisible(saved.bboxVisible);
      if (typeof saved.wireframe === 'boolean') setWireframe(saved.wireframe);
      if (typeof saved.concreteOpacity === 'number') setConcreteOpacity(saved.concreteOpacity);
      if (typeof saved.stocktakeCategory === 'string') setStocktakeCategory(saved.stocktakeCategory);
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
  }, []);

  // Mount Three.js viewer only while 3D Studio tab is active (keeps Index fast with 1 WebGL context)
  useEffect(() => {
    if (!storageReady || activeView !== 'viewer') return undefined;
    const container = canvasContainerRef.current;
    if (!container) return undefined;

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
        setHiddenCount(count);
      },
    });

    sceneMgrRef.current = mgr;
    mgr.setTheme(resolvedTheme);
    mgr.setFootingsVisible(footingsVisible);
    mgr.setRoadsideVisible(roadsideVisible);
    mgr.setBoundingBoxVisible(bboxVisible);
    mgr.setWireframe(wireframe);
    mgr.setConcreteOpacity(concreteOpacity);
    shouldRefitRef.current = true;

    const built = mgr.setModel(activeModel, activeParams, true);
    const d = built.dimensionsMm;
    setHudState({
      summary: built.summary || '',
      dims: `L ${Math.round(d.length)} × W ${Math.round(d.width)} × H ${Math.round(d.height)} mm`,
    });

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
      setHoverInfo(null);
      setSelectedInfo(null);
      setContextMenu(null);
      contextOpenRef.current = false;
      mgr._ro?.disconnect?.();
      if (mgr._raf) cancelAnimationFrame(mgr._raf);
      mgr.renderer?.dispose?.();
      container.innerHTML = '';
      sceneMgrRef.current = null;
    };
    // Intentionally re-create scene manager only when toggling into/out of viewer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageReady, activeView]);

  // Rebuild active 3D model whenever selection or parameters change
  useEffect(() => {
    const mgr = sceneMgrRef.current;
    if (!mgr || !storageReady || activeView !== 'viewer') return;
    const refit = shouldRefitRef.current;
    shouldRefitRef.current = false;
    const built = mgr.setModel(activeModel, activeParams, refit);
    const d = built.dimensionsMm;
    setHudState({
      summary: built.summary || '',
      dims: `L ${Math.round(d.length)} × W ${Math.round(d.width)} × H ${Math.round(d.height)} mm`,
    });
  }, [activeModel, activeParams, storageReady, activeView]);

  // Close preview modal on Escape
  useEffect(() => {
    if (!previewModelId) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setPreviewModelId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewModelId]);

  // Persist current viewing state and options across browser reloads
  useEffect(() => {
    if (!storageReady) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          activeView,
          activeModelId,
          lang,
          themeMode,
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
      url.searchParams.set('view', activeView);
      url.searchParams.set('model', activeModelId);
      url.searchParams.set('lang', lang);
      window.history.replaceState(null, '', url.toString());
    } catch {
      // Ignore storage quota or history errors
    }
  }, [
    storageReady,
    activeView,
    activeModelId,
    lang,
    themeMode,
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

  const allCategoryCounts = useMemo(() => {
    const map = {};
    for (const m of HYD_MODELS) {
      map[m.category] = (map[m.category] || 0) + 1;
    }
    return map;
  }, []);

  const indexFilteredModels = useMemo(() => {
    const q = indexSearch.trim().toLowerCase();
    const list = HYD_MODELS.filter((m) => {
      if (indexCategory !== 'ALL' && m.category !== indexCategory) return false;
      if (
        q &&
        !m.drawingNo.toLowerCase().includes(q) &&
        !m.title.toLowerCase().includes(q) &&
        !m.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    if (shuffleSeed === null) return list;
    // Deterministic Fisher-Yates shuffle keyed by shuffleSeed
    const copy = [...list];
    let seed = shuffleSeed;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [indexSearch, indexCategory, shuffleSeed]);

  const indexCategories = useMemo(
    () => [...new Set(indexFilteredModels.map((m) => m.category))],
    [indexFilteredModels]
  );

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

  function openIn3dStudio(modelId, preset = null) {
    if (preset) {
      const linkedModel = HYD_MODELS.find((m) => m.id === modelId);
      setParamsByModel((prev) => {
        const merged = { ...prev[modelId], ...preset };
        return {
          ...prev,
          [modelId]: linkedModel ? normalizeModelParams(linkedModel, merged) : merged,
        };
      });
    }
    setPreviewModelId(null);
    handleSelectModel(modelId, true);
    setActiveView('viewer');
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

  function copyModelLink(modelId) {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'viewer');
      url.searchParams.set('model', modelId);
      navigator.clipboard?.writeText(url.toString());
      setCopiedId(modelId);
      setTimeout(() => setCopiedId((prev) => (prev === modelId ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  function toggleTheme() {
    setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
  }

  const renderViewTabs = () => (
    <div className="view-tabs" role="tablist" aria-label="Asset Views">
      <button
        id="tab-index"
        type="button"
        role="tab"
        aria-selected={activeView === 'index'}
        className={`view-tab${activeView === 'index' ? ' active' : ''}`}
        onClick={() => setActiveView('index')}
      >
        <span>{t.tabIndex}</span>
        <span className="tab-count">{HYD_MODELS.length}</span>
      </button>
      <button
        id="tab-viewer"
        type="button"
        role="tab"
        aria-selected={activeView === 'viewer'}
        className={`view-tab${activeView === 'viewer' ? ' active' : ''}`}
        onClick={() => setActiveView('viewer')}
      >
        <span>{t.tabViewer}</span>
      </button>
      <button
        id="tab-stocktake"
        type="button"
        role="tab"
        aria-selected={activeView === 'stocktake'}
        className={`view-tab${activeView === 'stocktake' ? ' active' : ''}`}
        onClick={() => setActiveView('stocktake')}
      >
        <span>{t.tabStocktake}</span>
        <span className="tab-count">{ALL_CATALOG_DRAWINGS.length}</span>
      </button>
      <a
        className="view-tab"
        href={signIndexHref}
        target={embedded ? undefined : '_blank'}
        rel={embedded ? undefined : 'noopener noreferrer'}
      >
        {t.tabSignIndex}
      </a>
    </div>
  );

  return (
    <div
      id="app"
      className={`${embedded ? 'embedded-app ' : ''}mode-${activeView}`}
    >
      {!embedded && (
        <nav className="navbar">
          <div className="nav-container">
            <a
              className="nav-logo"
              href="https://roadsignfactory.hk/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="nav-logo-badge" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3v18" />
                  <path d="M5 7h10l3 3-3 3H5z" />
                </svg>
              </span>
              <span>Road Sign Factory</span>
            </a>

            <div className={`nav-menu${mobileNavOpen ? ' open' : ''}`}>
              <a className="nav-link" href="https://roadsignfactory.hk/" target="_blank" rel="noopener noreferrer">{t.navHome}</a>
              <a className="nav-link" href="https://roadsignfactory.hk/getting-started" target="_blank" rel="noopener noreferrer">{t.navGettingStarted}</a>
              <a className="nav-link" href="https://roadsignfactory.hk/about" target="_blank" rel="noopener noreferrer">{t.navAbout}</a>
              <a className="nav-link" href="https://roadsignfactory.hk/changelog" target="_blank" rel="noopener noreferrer">{t.navChangelog}</a>
              <a className="nav-link" href="https://roadsignfactory.hk/posters" target="_blank" rel="noopener noreferrer">{t.navPosters}</a>
              <a className="nav-link active" href={signIndexHref} target="_blank" rel="noopener noreferrer">{t.navIndex}</a>
              <a className="nav-link" href="https://roadsignfactory.hk/map" target="_blank" rel="noopener noreferrer">{t.navMap}</a>
              <a className="nav-link" href="https://github.com/G1213123/TrafficSign" target="_blank" rel="noopener noreferrer">GitHub</a>
              <a className="nav-button" href="https://roadsignfactory.hk/design" target="_blank" rel="noopener noreferrer">{t.navLaunch}</a>

              <div className="nav-controls-right">
                <div className="nav-lang" aria-label="Language">
                  <button
                    id="lang-en"
                    type="button"
                    className={`lang-btn${lang === 'en' ? ' active' : ''}`}
                    aria-label="English"
                    onClick={() => setLang('en')}
                  >
                    EN
                  </button>
                  <button
                    id="lang-zh"
                    type="button"
                    className={`lang-btn${lang === 'zh' ? ' active' : ''}`}
                    aria-label="中文"
                    onClick={() => setLang('zh')}
                  >
                    中
                  </button>
                </div>
                <button
                  id="theme-toggle"
                  type="button"
                  className="theme-toggle-btn"
                  title={resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  aria-label={resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  onClick={toggleTheme}
                >
                  {resolvedTheme === 'dark' ? (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                    </svg>
                  ) : (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <button
              type="button"
              className="nav-toggle"
              aria-label="Toggle Navigation"
              onClick={() => setMobileNavOpen((prev) => !prev)}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </nav>
      )}

      {/* Compact subbar for 3D Studio & Stocktake views */}
      {activeView !== 'index' && (
        <div className="studio-subbar">
          <div className="subbar-left">
            <div className="subbar-title-group">
              <span className="brand-badge">HyD</span>
              <span className="subbar-title">
                {activeView === 'viewer' ? t.tabViewer : t.tabStocktake}
              </span>
            </div>
            {renderViewTabs()}
          </div>

          <div className={`export-bar${activeView !== 'viewer' ? ' hidden' : ''}`} id="export-bar">
            <span className="export-label">{t.exportLabel}</span>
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
        </div>
      )}

      {/* =========================================================
          VIEW 1: Browse Index (matches roadsignfactory.hk/sign-index)
          ========================================================= */}
      {activeView === 'index' && (
        <section id="view-index" className="gallery-page">
          <div className="container">
            <div className="page-header">
              <h1>{t.pageTitle}</h1>
              <p className="page-meta">
                {t.pageSubtitle}{' '}
                <a href="#data-disclaimer">{t.disclaimer}</a>
              </p>
            </div>

            <div className="gallery-header">
              {renderViewTabs()}
              <div className="gallery-controls">
                <input
                  id="index-search"
                  className="gallery-search-input"
                  type="search"
                  placeholder={t.searchPlaceholder}
                  value={indexSearch}
                  onChange={(e) => setIndexSearch(e.target.value)}
                />
                <label className="gallery-controls-group">
                  <span>{t.sizeLabel}</span>
                  <input
                    id="index-size-slider"
                    type="range"
                    min="160"
                    max="340"
                    step="10"
                    value={indexCardSize}
                    onChange={(e) => setIndexCardSize(Number(e.target.value))}
                  />
                </label>
                <button
                  id="index-shuffle-btn"
                  type="button"
                  className="rsf-btn rsf-btn-primary"
                  onClick={() =>
                    setShuffleSeed((prev) => (prev === null ? Date.now() & 0xfffffff : null))
                  }
                >
                  {shuffleSeed === null ? t.shuffle : t.resetOrder}
                </button>
              </div>
            </div>

            <div className="gallery-container">
              <nav className="gallery-sidebar" aria-label={t.categories}>
                <h3>{t.categories}</h3>
                <ul>
                  <li>
                    <button
                      type="button"
                      className={`gallery-cat-link${indexCategory === 'ALL' ? ' active' : ''}`}
                      onClick={() => setIndexCategory('ALL')}
                    >
                      <span>{t.allCategories}</span>
                      <span className="gallery-cat-count">{HYD_MODELS.length}</span>
                    </button>
                  </li>
                  {Object.entries(allCategoryCounts).map(([cat, count]) => (
                    <li key={cat}>
                      <button
                        type="button"
                        className={`gallery-cat-link${indexCategory === cat ? ' active' : ''}`}
                        onClick={() => setIndexCategory(cat)}
                      >
                        <span>{catLabel(cat)}</span>
                        <span className="gallery-cat-count">{count}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="gallery-main" style={{ '--card-min': `${indexCardSize}px` }}>
                {indexFilteredModels.length === 0 ? (
                  <p className="muted" style={{ padding: '2rem 0' }}>{t.noResults}</p>
                ) : shuffleSeed !== null ? (
                  <div className="catalogue-grid">
                    {indexFilteredModels.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className="sign-card"
                        onClick={() => setPreviewModelId(m.id)}
                      >
                        <ModelThumbnail model={m} />
                        <div className="sign-info">
                          <span className="sign-number">{formatDrawingNo(m.drawingNo)}</span>
                          <span className="sign-name">{m.title}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  indexCategories.map((cat) => {
                    const items = indexFilteredModels.filter((m) => m.category === cat);
                    return (
                      <div key={cat} className="category-section">
                        <h2 className="category-title">
                          <span>{catLabel(cat)}</span>
                          <span className="category-title-count">({items.length})</span>
                        </h2>
                        <div className="catalogue-grid">
                          {items.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              className="sign-card"
                              onClick={() => setPreviewModelId(m.id)}
                            >
                              <ModelThumbnail model={m} />
                              <div className="sign-info">
                                <span className="sign-number">{formatDrawingNo(m.drawingNo)}</span>
                                <span className="sign-name">{m.title}</span>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}

                <div id="data-disclaimer" className="csdi-disclaimer">
                  <h3>{t.disclaimerTitle}</h3>
                  <p>{t.disclaimerBody}</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Preview Modal (matches roadsignfactory.hk modal) */}
      {previewModel && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={previewModel.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewModelId(null);
          }}
        >
          <div className="modal-content">
            <button
              type="button"
              className="modal-close"
              aria-label="Close"
              onClick={() => setPreviewModelId(null)}
            >
              ×
            </button>
            <div className="modal-body">
              <div className="modal-image-container">
                <ModelThumbnail model={previewModel} eager highRes />
              </div>
              <div className="modal-details">
                <h2 className="modal-title">{formatDrawingNo(previewModel.drawingNo)}</h2>
                <div className="modal-info-section">
                  <h3>{t.modalDescHeading}</h3>
                  <p>{previewModel.title}</p>
                  <h3>{t.modalCatHeading}</h3>
                  <p>{catLabel(previewModel.category)}</p>
                  <h3>{t.modalRefHeading}</h3>
                  <p>
                    <a
                      className="modal-link"
                      href={previewModel.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {previewModel.drawingNo} ↗
                    </a>
                  </p>
                </div>
                <div className="modal-actions">
                  <button
                    id="modal-open-3d"
                    type="button"
                    className="rsf-modal-btn rsf-modal-btn-primary"
                    onClick={() => openIn3dStudio(previewModel.id)}
                  >
                    {t.open3d}
                  </button>
                  <button
                    type="button"
                    className="rsf-modal-btn rsf-modal-btn-secondary"
                    onClick={() => copyModelLink(previewModel.id)}
                  >
                    {copiedId === previewModel.id ? t.copied : t.copyLink}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          VIEW 2: 3D Parametric Viewer Studio
          ========================================================= */}
      {activeView === 'viewer' && (
        <main
          id="view-viewer"
          className={`workspace${leftSidebarOpen ? '' : ' left-collapsed'}${
            rightSidebarOpen ? '' : ' right-collapsed'
          }`}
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
              <h2>{t.modelsPanel}</h2>
              <div className="panel-header-actions">
                <span className="pill" id="model-count-pill">
                  {filteredModels.length} {t.modelsCount}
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
                placeholder={t.searchPlaceholder}
                value={modelSearch}
                onChange={(e) => setModelSearch(e.target.value)}
              />
            </div>
            <div id="model-list" className="model-list">
              {modelCategories.map((cat) => (
                <div key={cat}>
                  <div className="cat-group-label">{catLabel(cat)}</div>
                  {filteredModels
                    .filter((item) => item.category === cat)
                    .map((m) => {
                      const isNew = REVIEW_MODEL_IDS.has(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          className={`model-item${m.id === activeModel.id ? ' active' : ''}${
                            isNew ? ' needs-review' : ''
                          }`}
                          onClick={() => handleSelectModel(m.id, true)}
                        >
                          <span className="model-code">
                            {formatDrawingNo(m.drawingNo)}
                            {isNew && <span className="model-new-badge">{t.newBadge}</span>}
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
                <span className="et-badge">{t.selectedElement}</span>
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
                <span className="et-k">{t.dimensions}</span>
                <span className="et-v et-mono" id="et-dims">
                  {selectedInfo?.dimsMm || ''}
                </span>
                <span className="et-k">{t.material}</span>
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
                  {t.footings}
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
                    {t.roadside}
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
                  {t.wireframe}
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
                  {hiddenCount > 0 ? `${t.showAll} (${hiddenCount})` : t.showAll}
                </button>
                <label
                  className="toolbar-slider-wrap"
                  title="Adjust concrete opacity (0–100%) to inspect internal reinforcement"
                >
                  <span>{t.concrete}</span>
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
                  {formatDrawingNo(activeModel.drawingNo)}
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
                  {t.officialPdf}
                </a>
              </div>
            </div>
          </section>

          <aside className="sidebar-right" aria-hidden={!rightSidebarOpen}>
            <div className="panel-header">
              <h2>{t.specsPanel}</h2>
              <div className="panel-header-actions">
                <button id="reset-params-btn" className="btn-text" type="button" onClick={resetParams}>
                  {t.reset}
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
                <h3>{t.specHeading}</h3>
                <dl id="spec-list" className="spec-list">
                  <div>
                    <dt>{t.specSteel}</dt>
                    <dd>{activeModel.specs.steel}</dd>
                  </div>
                  <div>
                    <dt>{t.specConcrete}</dt>
                    <dd>{activeModel.specs.concrete}</dd>
                  </div>
                  <div>
                    <dt>{t.specFinish}</dt>
                    <dd>{activeModel.specs.finish}</dd>
                  </div>
                  <div>
                    <dt>{t.specNotes}</dt>
                    <dd>{activeModel.specs.notes}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </aside>
        </main>
      )}

      {/* =========================================================
          VIEW 3: Sections 1 & 2 Complete Drawing Stocktake
          ========================================================= */}
      {activeView === 'stocktake' && (
        <main id="view-stocktake" className="stocktake-view">
          <div className="stocktake-inner">
            <div className="stocktake-header">
              <div>
                <h2>{t.stocktakeTitle}</h2>
                <p className="subtitle">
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
                  — {ALL_CATALOG_DRAWINGS.length} CAD/PDF drawings.
                </p>
              </div>
              <div className="stocktake-filters">
                <input
                  id="stocktake-search"
                  type="search"
                  placeholder={t.searchPlaceholder}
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
                  <span>{t.modeledOnly}</span>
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
                <div className="cat-card-name">{t.allDrawings}</div>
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
                    <th>{t.colCode}</th>
                    <th>{t.colCat}</th>
                    <th>{t.colTitle}</th>
                    <th>{t.colModel}</th>
                    <th>{t.colPdf}</th>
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
                              onClick={() => openIn3dStudio(linkedTarget.modelId, linkedTarget.preset)}
                            >
                              {t.view3d}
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
          </div>
        </main>
      )}

      {!embedded && activeView !== 'viewer' && (
        <footer className="footer">
          <div className="container">
            <div className="footer-content">
              <div className="footer-section">
                <h3>Road Sign Factory</h3>
                <p>
                  Hong Kong traffic sign, road marking &amp; HyD 3D street furniture reference
                  tools built for modern web browsers.
                </p>
              </div>
              <div className="footer-section">
                <h4>Quick Links</h4>
                <ul>
                  <li><a href="https://roadsignfactory.hk/" target="_blank" rel="noopener noreferrer">Home</a></li>
                  <li><a href={signIndexHref} target="_blank" rel="noopener noreferrer">Sign Index</a></li>
                  <li><a href="https://roadsignfactory.hk/design" target="_blank" rel="noopener noreferrer">Launch App</a></li>
                </ul>
              </div>
              <div className="footer-section">
                <h4>Resources</h4>
                <ul>
                  <li><a href="https://github.com/G1213123/TrafficSign" target="_blank" rel="noopener noreferrer">GitHub</a></li>
                  <li><a href="mailto:enquiry@roadsignfactory.hk">enquiry@roadsignfactory.hk</a></li>
                  <li>
                    <a
                      href="https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/section2.html"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      HyD Standard Drawings
                    </a>
                  </li>
                </ul>
              </div>
            </div>
            <div className="footer-bottom">
              <span>© Road Sign Factory · HyD Street Furniture 3D Module</span>
              <span>Next.js App Router + Three.js</span>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
