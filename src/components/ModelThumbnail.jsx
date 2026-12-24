'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createMaterialLibrary } from '../models/materials.js';

const THUMB_W = 320;
const THUMB_H = 200;
const MODAL_W = 800;
const MODAL_H = 600;

const thumbCache = new Map();
const modalThumbCache = new Map();
const queue = [];
let draining = false;
let sharedRenderer = null;
let sharedScene = null;
let sharedCamera = null;
let sharedMats = null;
let sharedInitFailed = false;
let activeTarget = null;

function ensureRenderer() {
  if (sharedInitFailed) return false;
  if (sharedRenderer) return true;
  try {
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(THUMB_W, THUMB_H);
    renderer.setPixelRatio(1);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.72;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xf8fbff, 0x64748b, 1.15);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(5, 8, 6);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x9bc4ff, 0.55);
    rim.position.set(-5, 4, -4);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(40, THUMB_W / THUMB_H, 0.05, 100);
    const mats = createMaterialLibrary();

    sharedRenderer = renderer;
    sharedScene = scene;
    sharedCamera = camera;
    sharedMats = mats;
    return true;
  } catch {
    sharedInitFailed = true;
    return false;
  }
}

function disposeGroup(group) {
  if (!group) return;
  const matsToKeep = new Set(Object.values(sharedMats || {}));
  group.traverse((obj) => {
    if (obj.geometry && typeof obj.geometry.dispose === 'function') {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of list) {
        if (!matsToKeep.has(m) && typeof m.dispose === 'function') {
          m.dispose();
        }
      }
    }
  });
}

function renderOneModel(model, isModal = false) {
  if (!ensureRenderer()) return null;
  const cache = isModal ? modalThumbCache : thumbCache;
  if (cache.has(model.id)) return cache.get(model.id);

  const w = isModal ? MODAL_W : THUMB_W;
  const h = isModal ? MODAL_H : THUMB_H;

  let builtGroup = null;
  try {
    sharedRenderer.setSize(w, h);
    sharedCamera.aspect = w / h;

    const defaultParams = Object.fromEntries((model.params || []).map((p) => [p.key, p.default]));
    const built = model.build(defaultParams, sharedMats);
    builtGroup = built?.group;
    if (!builtGroup) return null;

    if (activeTarget) {
      sharedScene.remove(activeTarget);
      disposeGroup(activeTarget);
      activeTarget = null;
    }

    // For h1105 joints detail, make concrete semi-transparent so dowels/cradles show in thumbnail
    if (model.id === 'h1105' && sharedMats.concreteExposed) {
      sharedMats.concreteExposed.transparent = true;
      sharedMats.concreteExposed.opacity = 0.35;
      sharedMats.concreteExposed.depthWrite = false;
      sharedMats.concreteExposed.needsUpdate = true;
    } else if (sharedMats.concreteExposed) {
      sharedMats.concreteExposed.transparent = false;
      sharedMats.concreteExposed.opacity = 1;
      sharedMats.concreteExposed.depthWrite = true;
      sharedMats.concreteExposed.needsUpdate = true;
    }

    sharedScene.add(builtGroup);
    activeTarget = builtGroup;

    const box = new THREE.Box3().setFromObject(builtGroup);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.45);
    const dist = maxDim * (isModal ? 1.38 : 1.48);
    sharedCamera.position.set(
      center.x + dist * 0.78,
      center.y + dist * 0.5,
      center.z + dist * 0.88
    );
    sharedCamera.lookAt(center);
    sharedCamera.updateProjectionMatrix();

    sharedRenderer.render(sharedScene, sharedCamera);
    const url = sharedRenderer.domElement.toDataURL('image/png');
    cache.set(model.id, url);

    sharedScene.remove(builtGroup);
    disposeGroup(builtGroup);
    activeTarget = null;
    return url;
  } catch {
    if (builtGroup) {
      sharedScene?.remove(builtGroup);
      disposeGroup(builtGroup);
      activeTarget = null;
    }
    return null;
  }
}

function drainQueue() {
  if (draining) return;
  draining = true;
  const step = () => {
    const next = queue.shift();
    if (!next) {
      draining = false;
      return;
    }
    const { model, isModal, cb } = next;
    const url = renderOneModel(model, isModal);
    cb(url);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function getCachedThumbnail(modelId) {
  return thumbCache.get(modelId) || null;
}

export function requestModelThumbnail(model, cb, isModal = false) {
  const cache = isModal ? modalThumbCache : thumbCache;
  if (cache.has(model.id)) {
    cb(cache.get(model.id));
    return () => {};
  }
  const entry = { model, isModal, cb };
  if (isModal) queue.unshift(entry);
  else queue.push(entry);
  drainQueue();
  return () => {
    const idx = queue.indexOf(entry);
    if (idx !== -1) queue.splice(idx, 1);
  };
}

export default function ModelThumbnail({ model, eager = false, highRes = false }) {
  const hostRef = useRef(null);
  const [src, setSrc] = useState(() =>
    (highRes ? modalThumbCache : thumbCache).get(model.id) || null
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const cache = highRes ? modalThumbCache : thumbCache;
    const cached = cache.get(model.id);
    if (cached) {
      setSrc(cached);
      return;
    }
    setSrc(null);
    setFailed(false);

    let cancelJob = null;
    let observer = null;

    const start = () => {
      cancelJob = requestModelThumbnail(
        model,
        (url) => {
          if (url) setSrc(url);
          else setFailed(true);
        },
        highRes
      );
    };

    if (eager || highRes || typeof IntersectionObserver === 'undefined') {
      start();
    } else if (hostRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            observer?.disconnect();
            start();
          }
        },
        { rootMargin: '180px' }
      );
      observer.observe(hostRef.current);
    }

    return () => {
      observer?.disconnect();
      cancelJob?.();
    };
  }, [model, eager, highRes]);

  return (
    <div ref={hostRef} className={highRes ? 'modal-image-fill' : 'sign-image-wrapper'}>
      {src ? (
        <img
          src={src}
          alt={`${model.drawingNo} — ${model.title}`}
          className={highRes ? 'modal-image' : 'sign-card-thumb'}
          loading={highRes ? undefined : 'lazy'}
        />
      ) : (
        <div className="thumb-placeholder">
          <span className="thumb-placeholder-code">
            {String(model.drawingNo || '')
              .replace(/\b(H\s*\d{4}(?:\/\d+)?)[A-Z]\b/g, '$1')
              .replace(/([–-]\s*\d{2})[A-Z]\b/g, '$1')}
          </span>
          <span>{failed ? '3D Preview' : 'Rendering…'}</span>
        </div>
      )}
    </div>
  );
}
