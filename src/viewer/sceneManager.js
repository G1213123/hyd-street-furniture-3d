import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { createMaterialLibrary } from '../models/materials.js';

export class HyDSceneManager {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.mats = createMaterialLibrary();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f141c);
    this.scene.fog = new THREE.Fog(0x0f141c, 18, 45);

    const w = container.clientWidth || 800;
    const h = container.clientHeight || 600;
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.05, 100);
    this.camera.position.set(2.8, 1.9, 3.2);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.65;
    pmrem.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 0.55, 0);

    this.modelRoot = new THREE.Group();
    this.scene.add(this.modelRoot);

    this.activeModelGroup = null;
    this.bboxHelper = null;
    this.selectedMesh = null;
    this.selectedOutline = null;
    this.selectedAnchorWorld = new THREE.Vector3();
    this.hiddenMeshes = new Set();
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.showFootings = true;
    this.showWireframe = false;
    this.showBBox = false;
    this.showRoadside = false;
    this.concreteOpacityPct = 100;

    this._setupLights();
    this._setupEnvironment();
    this._setupResize();
    this._setupPicking();
    this._animate();
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight(0xeef4ff, 0x2a313c, 0.9);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xffffff, 1.65);
    dir.position.set(5, 8, 6);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.near = 0.5;
    dir.shadow.camera.far = 25;
    const d = 5;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    dir.shadow.bias = -0.0005;
    dir.shadow.normalBias = 0.02;
    this.scene.add(dir);

    const rim = new THREE.DirectionalLight(0x9bc4ff, 0.55);
    rim.position.set(-5, 4, -4);
    this.scene.add(rim);
  }

  _setupEnvironment() {
    this.grid = new THREE.GridHelper(16, 32, 0x3b485c, 0x1e2633);
    this.grid.position.y = 0.0015;
    this.scene.add(this.grid);

    const shadowMat = new THREE.ShadowMaterial({ opacity: 0.35 });
    shadowMat.depthWrite = false;
    this.shadowFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      shadowMat
    );
    this.shadowFloor.rotation.x = -Math.PI / 2;
    this.shadowFloor.position.y = 0.0005;
    this.shadowFloor.receiveShadow = true;
    this.shadowFloor.renderOrder = 1;
    this.scene.add(this.shadowFloor);

    // Optional Hong Kong Roadside Context (footpath + granite kerb + carriageway)
    this.roadsideGroup = new THREE.Group();
    const footpath = new THREE.Mesh(new THREE.BoxGeometry(10, 0.14, 3.2), this.mats.blockPaving);
    footpath.position.set(0, -0.07, -1.352);
    footpath.receiveShadow = true;
    this.roadsideGroup.add(footpath);

    const kerb = new THREE.Mesh(new THREE.BoxGeometry(10, 0.16, 0.16), this.mats.concreteExposed);
    kerb.position.set(0, -0.075, 0.33);
    kerb.receiveShadow = true;
    kerb.castShadow = true;
    this.roadsideGroup.add(kerb);

    const road = new THREE.Mesh(new THREE.BoxGeometry(10, 0.1, 4.5), this.mats.asphalt);
    road.position.set(0, -0.175, 2.55);
    road.receiveShadow = true;
    this.roadsideGroup.add(road);

    // Double yellow road marking edge line (clear of roadside barrier toe)
    const roadLineMat = new THREE.MeshStandardMaterial({
      color: 0xe8b923,
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.roadLine = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.1), roadLineMat);
    this.roadLine.rotation.x = -Math.PI / 2;
    this.roadLine.position.set(0, -0.121, 0.92);
    this.roadLine.receiveShadow = true;
    this.roadsideGroup.add(this.roadLine);

    this.roadsideGroup.visible = false;
    this.scene.add(this.roadsideGroup);
  }

  _setupResize() {
    this._ro = new ResizeObserver(() => {
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      if (!w || !h) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
    this._ro.observe(this.container);
  }

  _isObjectVisible(obj) {
    let cur = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  _raycastModel(clientX, clientY) {
    if (!this.activeModelGroup) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.activeModelGroup.children, true);
    for (const h of hits) {
      if (h.object && h.object.isMesh && this._isObjectVisible(h.object)) {
        if (h.object.material?.transparent && h.object.material?.opacity <= 0.01) continue;
        return { hit: h, x: clientX - rect.left, y: clientY - rect.top };
      }
    }
    return null;
  }

  _setupPicking() {
    const dom = this.renderer.domElement;
    let downX = 0;
    let downY = 0;
    let downButton = -1;
    let isDown = false;

    dom.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      isDown = true;
      downButton = e.button;
      downX = e.clientX;
      downY = e.clientY;
      if (e.button === 0) {
        this.callbacks.onContextMenu?.(null);
      }
    });

    dom.addEventListener('pointermove', (e) => {
      if (isDown) {
        dom.style.cursor = 'grabbing';
        this.callbacks.onHover?.(null);
        return;
      }
      const res = this._raycastModel(e.clientX, e.clientY);
      if (res && res.hit.object !== this.selectedMesh) {
        dom.style.cursor = 'pointer';
        const ud = res.hit.object.userData;
        this.callbacks.onHover?.({
          label: ud.label || 'Element',
          dimsMm: ud.dimsMm || '',
          materialName: ud.materialName || '',
          x: res.x,
          y: res.y,
        });
      } else {
        dom.style.cursor = res ? 'pointer' : 'grab';
        this.callbacks.onHover?.(null);
      }
    });

    dom.addEventListener('pointerleave', () => {
      isDown = false;
      downButton = -1;
      dom.style.cursor = 'grab';
      this.callbacks.onHover?.(null);
    });

    dom.addEventListener('pointerup', (e) => {
      if (!isDown) return;
      const btn = downButton;
      isDown = false;
      downButton = -1;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (btn !== 0 || dist > 5) return; // Only left-click without drag

      const res = this._raycastModel(e.clientX, e.clientY);
      if (res) {
        this.selectMesh(res.hit.object);
      } else {
        this.clearSelection();
      }
    });

    dom.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 5) {
        this.callbacks.onContextMenu?.(null);
        return;
      }
      const res = this._raycastModel(e.clientX, e.clientY);
      if (!res) {
        this.callbacks.onContextMenu?.(null);
        return;
      }
      const mesh = res.hit.object;
      const label = mesh.userData?.label || 'Element';
      let sameTypeCount = 0;
      this.activeModelGroup?.traverse((obj) => {
        if (obj.isMesh && obj.visible && (obj.userData?.label || 'Element') === label) {
          sameTypeCount++;
        }
      });
      this.callbacks.onHover?.(null);
      this.callbacks.onContextMenu?.({
        mesh,
        label,
        dimsMm: mesh.userData?.dimsMm || '',
        sameTypeCount,
        x: res.x,
        y: res.y,
      });
    });
  }

  hideMesh(mesh) {
    if (!mesh || !mesh.isMesh) return;
    if (this.selectedMesh === mesh) {
      this.clearSelection();
    }
    mesh.userData.userHidden = true;
    mesh.visible = false;
    this.hiddenMeshes.add(mesh);
    this.callbacks.onHiddenCountChange?.(this.hiddenMeshes.size);
    this.callbacks.onHover?.(null);
  }

  hideMeshesByLabel(label) {
    if (!this.activeModelGroup || !label) return;
    this.activeModelGroup.traverse((obj) => {
      if (obj.isMesh && (obj.userData?.label || 'Element') === label) {
        if (this.selectedMesh === obj) this.clearSelection();
        obj.userData.userHidden = true;
        obj.visible = false;
        this.hiddenMeshes.add(obj);
      }
    });
    this.callbacks.onHiddenCountChange?.(this.hiddenMeshes.size);
    this.callbacks.onHover?.(null);
  }

  showAllElements() {
    if (this.hiddenMeshes.size === 0) return;
    for (const mesh of this.hiddenMeshes) {
      delete mesh.userData.userHidden;
    }
    this.hiddenMeshes.clear();
    this.applyVisibilityFlags();
    this.setConcreteOpacity(this.concreteOpacityPct);
    this.callbacks.onHiddenCountChange?.(0);
  }

  selectMesh(mesh) {
    if (this.selectedMesh === mesh) return;
    this.clearSelection();
    if (!mesh || !mesh.isMesh) return;

    this.selectedMesh = mesh;
    if (mesh.material && !Array.isArray(mesh.material)) {
      mesh.userData._origMaterial = mesh.material;
      const cloned = mesh.material.clone();
      if (cloned.emissive) {
        cloned.emissive.setHex(0x0284c7);
        cloned.emissiveIntensity = 0.55;
      }
      if (cloned.transparent) {
        cloned.opacity = Math.max(cloned.opacity, 0.78);
      }
      mesh.material = cloned;
    }

    this.selectedOutline = new THREE.BoxHelper(mesh, 0x38bdf8);
    this.scene.add(this.selectedOutline);

    const box = new THREE.Box3().setFromObject(mesh);
    this.selectedAnchorWorld.set(
      (box.min.x + box.max.x) / 2,
      box.max.y,
      (box.min.z + box.max.z) / 2
    );

    const ud = mesh.userData;
    this.callbacks.onSelect?.({
      label: ud.label || 'Street Furniture Element',
      dimsMm: ud.dimsMm || '',
      materialName: ud.materialName || '',
    });
    this._updateTooltipProjection();
  }

  clearSelection() {
    if (this.selectedMesh) {
      const m = this.selectedMesh;
      if (m.userData._origMaterial) {
        const cloned = m.material;
        m.material = m.userData._origMaterial;
        delete m.userData._origMaterial;
        cloned?.dispose?.();
      }
      this.selectedMesh = null;
    }
    if (this.selectedOutline) {
      this.scene.remove(this.selectedOutline);
      this.selectedOutline.dispose?.();
      this.selectedOutline = null;
    }
    this.callbacks.onSelect?.(null);
  }

  _updateTooltipProjection() {
    if (!this.selectedMesh) return;
    const v = this.selectedAnchorWorld.clone().project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const visible = v.z >= -1 && v.z <= 1;
    const x = (v.x * 0.5 + 0.5) * w;
    const y = (-v.y * 0.5 + 0.5) * h;
    this.callbacks.onTooltipPos?.({ x, y, visible });
  }

  _animate() {
    this._raf = requestAnimationFrame(() => this._animate());
    this.controls.update();
    this._updateTooltipProjection();
    this.renderer.render(this.scene, this.camera);
  }

  setModel(modelDef, params, refitCamera = false) {
    this.clearSelection();
    this.hiddenMeshes.clear();
    this.callbacks.onHiddenCountChange?.(0);
    this.callbacks.onContextMenu?.(null);
    while (this.modelRoot.children.length > 0) {
      const child = this.modelRoot.children[0];
      this.modelRoot.remove(child);
    }
    if (this.bboxHelper) {
      this.scene.remove(this.bboxHelper);
      this.bboxHelper = null;
    }

    const built = modelDef.build(params, this.mats);
    this.activeModelGroup = built.group;
    this.modelRoot.add(this.activeModelGroup);

    // Align optional HK Roadside context to the active furniture type:
    // - H 2104/1C sits on the carriageway (road top y=0) with its rear face (-0.1925m) touching the kerb (+0.41m)
    // - H 2104/2A sits on the carriageway (road top y=0) with its rear toe (-0.310m) touching the kerb (+0.41m)
    if (modelDef.id === 'h2104_1c') {
      this.roadsideGroup.position.set(0, 0.125, -0.6025);
      this.roadLine.position.z = 0.92;
    } else if (modelDef.id === 'h2104_2a') {
      this.roadsideGroup.position.set(0, 0.125, -0.72);
      this.roadLine.position.z = 1.15;
    } else if (modelDef.id === 'h2103') {
      this.roadsideGroup.position.set(0, 0.125, -0.7475);
      this.roadLine.position.z = 1.18;
    } else {
      this.roadsideGroup.position.set(0, 0, 0);
      this.roadLine.position.z = 0.92;
    }

    this.applyVisibilityFlags();
    this.setConcreteOpacity(this.concreteOpacityPct);

    this.bboxHelper = new THREE.BoxHelper(this.activeModelGroup, 0x38bdf8);
    this.bboxHelper.visible = this.showBBox;
    this.scene.add(this.bboxHelper);

    if (refitCamera) {
      this.setCameraPreset('iso');
    }
    return built;
  }

  applyVisibilityFlags() {
    if (!this.activeModelGroup) return;
    this.activeModelGroup.traverse((obj) => {
      if (obj.isMesh) {
        const footingHidden = obj.userData?.isFooting && !this.showFootings;
        obj.visible = !footingHidden && !obj.userData?.userHidden;
      } else if (obj.userData && obj.userData.isFooting) {
        obj.visible = this.showFootings;
      }
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          m.wireframe = this.showWireframe;
        });
      }
    });
    if (this.bboxHelper) {
      this.bboxHelper.update();
      this.bboxHelper.visible = this.showBBox;
    }
  }

  setFootingsVisible(visible) {
    this.showFootings = visible;
    this.applyVisibilityFlags();
    this.setConcreteOpacity(this.concreteOpacityPct);
    if (!visible && this.selectedMesh && !this._isObjectVisible(this.selectedMesh)) {
      this.clearSelection();
    }
  }

  setWireframe(enabled) {
    this.showWireframe = enabled;
    this.applyVisibilityFlags();
    this.setConcreteOpacity(this.concreteOpacityPct);
  }

  setBoundingBoxVisible(visible) {
    this.showBBox = visible;
    if (this.bboxHelper) this.bboxHelper.visible = visible;
  }

  setRoadsideVisible(visible) {
    this.showRoadside = visible;
    this.roadsideGroup.visible = visible;
    this.grid.visible = !visible;
    this.shadowFloor.visible = !visible;
  }

  setConcreteOpacity(pct) {
    this.concreteOpacityPct = Math.max(0, Math.min(100, Number(pct)));
    const alpha = this.concreteOpacityPct / 100;
    const isTransparent = alpha < 1;
    const mat = this.mats.concreteExposed;

    if (mat.transparent !== isTransparent) {
      mat.transparent = isTransparent;
      mat.needsUpdate = true;
    }
    mat.opacity = alpha;
    mat.depthWrite = !isTransparent;

    if (this.selectedMesh && this.selectedMesh.userData._origMaterial === mat) {
      const selMat = this.selectedMesh.material;
      if (selMat.transparent !== isTransparent) {
        selMat.transparent = isTransparent;
        selMat.needsUpdate = true;
      }
      selMat.opacity = alpha;
      selMat.depthWrite = !isTransparent;
    }

    if (this.activeModelGroup) {
      this.activeModelGroup.traverse((obj) => {
        if (obj.isMesh && (obj.material === mat || obj.userData._origMaterial === mat)) {
          obj.renderOrder = isTransparent ? 2 : 0;
          obj.castShadow = !isTransparent;
        }
      });
    }
  }

  setCameraPreset(preset) {
    if (!this.activeModelGroup) return;
    const box = new THREE.Box3().setFromObject(this.activeModelGroup);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 1.2);
    const dist = maxDim * 1.45;
    this.controls.target.copy(center);

    if (preset === 'front') {
      this.camera.position.set(center.x, center.y + maxDim * 0.08, center.z + dist);
    } else if (preset === 'side') {
      this.camera.position.set(center.x + dist, center.y + maxDim * 0.08, center.z);
    } else if (preset === 'top') {
      this.camera.position.set(center.x, center.y + dist * 1.1, center.z + 0.01);
    } else {
      this.camera.position.set(center.x + dist * 0.72, center.y + dist * 0.48, center.z + dist * 0.85);
    }
    this.controls.update();
  }

  async exportModel(format, filenameBase) {
    if (!this.activeModelGroup) return;
    this.clearSelection();
    const target = this.activeModelGroup;
    const safeName = filenameBase.replace(/[^a-zA-Z0-9_-]+/g, '_');

    if (format === 'glb' || format === 'gltf') {
      const exporter = new GLTFExporter();
      const binary = format === 'glb';
      return new Promise((resolve, reject) => {
        exporter.parse(
          target,
          (result) => {
            if (result instanceof ArrayBuffer) {
              this._triggerDownload(new Blob([result], { type: 'model/gltf-binary' }), `${safeName}.glb`);
            } else {
              const json = JSON.stringify(result, null, 2);
              this._triggerDownload(new Blob([json], { type: 'model/gltf+json' }), `${safeName}.gltf`);
            }
            resolve();
          },
          (err) => reject(err),
          { binary }
        );
      });
    }

    if (format === 'obj') {
      const exporter = new OBJExporter();
      const text = exporter.parse(target);
      this._triggerDownload(new Blob([text], { type: 'text/plain' }), `${safeName}.obj`);
      return;
    }

    if (format === 'stl') {
      const exporter = new STLExporter();
      const buf = exporter.parse(target, { binary: true });
      this._triggerDownload(new Blob([buf], { type: 'application/octet-stream' }), `${safeName}.stl`);
    }
  }

  _triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
