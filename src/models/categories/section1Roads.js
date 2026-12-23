import * as THREE from 'three';
import {
  mm,
  addMesh,
  createBoxMm,
  createCylMm,
} from '../geometryHelpers.js';

// --- Shared procedural textures (SSR-safe) for tactile paving & timber ---
function createTactileWarningTexture(colorHex = '#d4a72c', dotHex = '#b38818') {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 256, 256);
  // Tile joint grid (2x2 tiles of 300x300 represented)
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 253, 253);
  ctx.beginPath();
  ctx.moveTo(128, 0); ctx.lineTo(128, 256);
  ctx.moveTo(0, 128); ctx.lineTo(256, 128);
  ctx.stroke();
  // Blister domes (6×6 per tile)
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 6; c++) {
          const cx = tx * 128 + 14 + c * 20;
          const cy = ty * 128 + 14 + r * 20;
          ctx.fillStyle = dotHex;
          ctx.beginPath();
          ctx.arc(cx + 1.2, cy + 1.5, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = colorHex;
          ctx.beginPath();
          ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.beginPath();
          ctx.arc(cx - 1.5, cy - 1.5, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTimberTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#a87d4b';
  ctx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 2) {
    const shade = 145 + Math.floor(Math.sin(y * 0.25) * 18 + Math.random() * 14);
    ctx.fillStyle = `rgba(${shade}, ${Math.floor(shade * 0.72)}, ${Math.floor(shade * 0.43)}, 0.45)`;
    ctx.fillRect(0, y, 256, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPaverPatternTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#6f7378';
  ctx.fillRect(0, 0, 256, 256);
  const bw = 64;
  const bh = 32;
  for (let r = 0; r < 8; r++) {
    const off = (r % 2) * (bw / 2);
    for (let c = -1; c < 5; c++) {
      const x = c * bw + off;
      const y = r * bh;
      const shade = 152 + ((r * 13 + c * 29) % 24) - 12;
      ctx.fillStyle = `rgb(${shade}, ${shade - 2}, ${shade - 5})`;
      ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- Exact Kerb 2D Profile Helper (H 1118A) ---
// Profile coordinates in mm: x = 0 (back vertical face) → x = w (front road face), y = 0 (bottom) → y = h (top)
export function sampleKerbProfilePts(h, w, batterX, batterY, rTop = 15, rBot = 15, curveSegs = 6) {
  const pts = [];
  // Fixed topology so battered ↔ flush dropper lofts always share exact vertex count:
  // [0,0], [w,0], (curveSegs+1) lower-bend pts, (curveSegs+1) top-front pts, [0,h]
  pts.push([0, 0]);
  pts.push([w, 0]);
  const kneeY = Math.max(0, h - batterY);
  if (batterX > 0 && batterY > 0 && kneeY > 0) {
    const dirX = -batterX;
    const dirY = batterY;
    const segLen = Math.hypot(dirX, dirY);
    const ux = dirX / segLen;
    const uy = dirY / segLen;
    const kR = Math.min(rBot, segLen * 0.35, kneeY * 0.4);
    if (kR > 1) {
      const p1 = [w, kneeY - kR];
      const p2 = [w + ux * kR, kneeY + uy * kR];
      for (let i = 0; i <= curveSegs; i++) {
        const t = i / curveSegs;
        const it = 1 - t;
        pts.push([
          it * it * p1[0] + 2 * it * t * w + t * t * p2[0],
          it * it * p1[1] + 2 * it * t * kneeY + t * t * p2[1],
        ]);
      }
    } else {
      for (let i = 0; i <= curveSegs; i++) pts.push([w, kneeY]);
    }
    const tx = w - batterX;
    const ty = h;
    const tR = Math.min(rTop, segLen * 0.35, tx * 0.45);
    if (tR > 1) {
      const q1 = [tx - ux * tR, ty - uy * tR];
      const q2 = [tx - tR, ty];
      for (let i = 0; i <= curveSegs; i++) {
        const t = i / curveSegs;
        const it = 1 - t;
        pts.push([
          it * it * q1[0] + 2 * it * t * tx + t * t * q2[0],
          it * it * q1[1] + 2 * it * t * ty + t * t * q2[1],
        ]);
      }
    } else {
      for (let i = 0; i <= curveSegs; i++) pts.push([tx, ty]);
    }
  } else {
    // Flush / bullnose top (K7, K12, E2, E3): pad lower-bend slot at (w, h - r)
    const r = Math.min(rTop, w * 0.48, h * 0.48);
    if (r > 1) {
      for (let i = 0; i <= curveSegs; i++) pts.push([w, h - r]);
      for (let i = 0; i <= curveSegs; i++) {
        const ang = (i / curveSegs) * (Math.PI / 2);
        pts.push([w - r + Math.cos(ang) * r, h - r + Math.sin(ang) * r]);
      }
    } else {
      for (let i = 0; i <= curveSegs; i++) pts.push([w, h]);
      for (let i = 0; i <= curveSegs; i++) pts.push([w, h]);
    }
  }
  pts.push([0, h]);
  return pts;
}

function makeShapeFromPtsMm(pts) {
  const s = new THREE.Shape();
  s.moveTo(mm(pts[0][0]), mm(pts[0][1]));
  for (let i = 1; i < pts.length; i++) {
    s.lineTo(mm(pts[i][0]), mm(pts[i][1]));
  }
  s.closePath();
  return s;
}

// Loft smoothly along X from startPts at xStart to endPts at xEnd (both in Z-Y cross-section plane)
export function createLoftedKerbGeo(startPts, endPts, xStartMm, xEndMm) {
  const n = startPts.length;
  const positions = [];
  const indices = [];
  const x0 = mm(xStartMm);
  const x1 = mm(xEndMm);

  // Side surface (between startPts and endPts)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const base = positions.length / 3;
    positions.push(
      x0, mm(startPts[i][1]), mm(startPts[i][0]),
      x0, mm(startPts[j][1]), mm(startPts[j][0]),
      x1, mm(endPts[j][1]), mm(endPts[j][0]),
      x1, mm(endPts[i][1]), mm(endPts[i][0])
    );
    indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }

  // End caps via ear clipping from 2D polygon
  const capShape0 = new THREE.Shape(startPts.map((p) => new THREE.Vector2(mm(p[0]), mm(p[1]))));
  const capGeo0 = new THREE.ShapeGeometry(capShape0);
  const capPos0 = capGeo0.attributes.position;
  const capIdx0 = capGeo0.index ? capGeo0.index.array : null;
  const base0 = positions.length / 3;
  for (let i = 0; i < capPos0.count; i++) {
    positions.push(x0, capPos0.getY(i), capPos0.getX(i));
  }
  if (capIdx0) {
    for (let i = 0; i < capIdx0.length; i += 3) {
      indices.push(base0 + capIdx0[i], base0 + capIdx0[i + 1], base0 + capIdx0[i + 2]);
    }
  }
  capGeo0.dispose();

  const capShape1 = new THREE.Shape(endPts.map((p) => new THREE.Vector2(mm(p[0]), mm(p[1]))));
  const capGeo1 = new THREE.ShapeGeometry(capShape1);
  const capPos1 = capGeo1.attributes.position;
  const capIdx1 = capGeo1.index ? capGeo1.index.array : null;
  const base1 = positions.length / 3;
  for (let i = 0; i < capPos1.count; i++) {
    positions.push(x1, capPos1.getY(i), capPos1.getX(i));
  }
  if (capIdx1) {
    for (let i = 0; i < capIdx1.length; i += 3) {
      indices.push(base1 + capIdx1[i], base1 + capIdx1[i + 2], base1 + capIdx1[i + 1]);
    }
  }
  capGeo1.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addLoftedKerbMm(group, xStart, len, hStart, hEnd, bStartX, bStartY, bEndX, bEndY, w, mat, label, rTop = 15, rBot = 15) {
  const sPts = sampleKerbProfilePts(hStart, w, bStartX, bStartY, rTop, rBot, 5);
  const ePts = sampleKerbProfilePts(hEnd, w, bEndX, bEndY, rTop, rBot, 5);
  const geo = createLoftedKerbGeo(sPts, ePts, xStart, xStart + len);
  addMesh(group, geo, mat, {
    name: 'precast_kerb',
    label,
    dimsMm: `${len} × ${w} × ${hStart}${hStart !== hEnd ? `→${hEnd}` : ''} mm`,
    materialName: 'Grade 30/20 Precast Concrete (BS EN 1340)',
  });
}

function addRadiusKerbMm(group, radiusMm, arcLenMm, mat) {
  // H 1118A Radius kerb: K1 profile swept around center at z = -radiusMm
  const profPts = sampleKerbProfilePts(250, 125, 25, 100, 15, 15, 5);
  const theta = arcLenMm / radiusMm;
  const segs = Math.max(12, Math.round((theta * 180) / Math.PI / 2));
  const halfT = theta / 2;
  const n = profPts.length;
  const positions = [];
  const indices = [];

  for (let s = 0; s < segs; s++) {
    const a0 = -halfT + (theta * s) / segs;
    const a1 = -halfT + (theta * (s + 1)) / segs;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const rI = radiusMm + profPts[i][0];
      const rJ = radiusMm + profPts[j][0];
      const yI = profPts[i][1];
      const yJ = profPts[j][1];
      const base = positions.length / 3;
      positions.push(
        mm(rI * Math.sin(a0)), mm(yI), mm(rI * Math.cos(a0) - radiusMm),
        mm(rJ * Math.sin(a0)), mm(yJ), mm(rJ * Math.cos(a0) - radiusMm),
        mm(rJ * Math.sin(a1)), mm(yJ), mm(rJ * Math.cos(a1) - radiusMm),
        mm(rI * Math.sin(a1)), mm(yI), mm(rI * Math.cos(a1) - radiusMm)
      );
      indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }
  const shape = makeShapeFromPtsMm(profPts);
  for (const [ang, flip] of [[-halfT, true], [halfT, false]]) {
    const cg = new THREE.ShapeGeometry(shape);
    const pos = cg.attributes.position;
    const idx = cg.index ? cg.index.array : null;
    const base = positions.length / 3;
    for (let i = 0; i < pos.count; i++) {
      const r = radiusMm + pos.getX(i) * 1000;
      const y = pos.getY(i);
      positions.push(mm(r * Math.sin(ang)), y, mm(r * Math.cos(ang) - radiusMm));
    }
    if (idx) {
      for (let i = 0; i < idx.length; i += 3) {
        if (flip) indices.push(base + idx[i], base + idx[i + 1], base + idx[i + 2]);
        else indices.push(base + idx[i], base + idx[i + 2], base + idx[i + 1]);
      }
    }
    cg.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  addMesh(group, geo, mat, {
    name: 'radius_kerb_k1',
    label: `Radius Kerb Type K1 (R = ${radiusMm / 1000} m, H 1118A)`,
    dimsMm: `${arcLenMm} arc × 125 × 250 mm (R${radiusMm})`,
    materialName: 'Grade 30/20 Precast Concrete (BS EN 1340)',
  });
}

function addQuadrantMm(group, mat) {
  // H 1118A Quadrant: 300×300 plan quarter-circle radius 300, height 250, K1 batter (25×100)
  const profPts = sampleKerbProfilePts(250, 300, 25, 100, 15, 15, 5);
  const segs = 20;
  const n = profPts.length;
  const positions = [];
  const indices = [];
  for (let s = 0; s < segs; s++) {
    const a0 = (Math.PI / 2) * (s / segs);
    const a1 = (Math.PI / 2) * ((s + 1) / segs);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const rI = profPts[i][0];
      const rJ = profPts[j][0];
      const base = positions.length / 3;
      positions.push(
        mm(rI * Math.cos(a0)), mm(profPts[i][1]), mm(rI * Math.sin(a0)),
        mm(rJ * Math.cos(a0)), mm(profPts[j][1]), mm(rJ * Math.sin(a0)),
        mm(rJ * Math.cos(a1)), mm(profPts[j][1]), mm(rJ * Math.sin(a1)),
        mm(rI * Math.cos(a1)), mm(profPts[i][1]), mm(rI * Math.sin(a1))
      );
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const shape = makeShapeFromPtsMm(profPts);
  for (const [ang, flip] of [[0, false], [Math.PI / 2, true]]) {
    const cg = new THREE.ShapeGeometry(shape);
    const pos = cg.attributes.position;
    const idx = cg.index ? cg.index.array : null;
    const base = positions.length / 3;
    for (let i = 0; i < pos.count; i++) {
      const r = pos.getX(i) * 1000;
      const y = pos.getY(i);
      positions.push(mm(r * Math.cos(ang)), y, mm(r * Math.sin(ang)));
    }
    if (idx) {
      for (let i = 0; i < idx.length; i += 3) {
        if (flip) indices.push(base + idx[i], base + idx[i + 1], base + idx[i + 2]);
        else indices.push(base + idx[i], base + idx[i + 2], base + idx[i + 1]);
      }
    }
    cg.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  addMesh(group, geo, mat, {
    x: mm(-150),
    z: mm(-150),
    name: 'kerb_quadrant',
    label: 'Precast Concrete Quadrant (300R × 250, H 1118A)',
    dimsMm: '300 × 300 × 250 mm (R300)',
    materialName: 'Grade 30/20 Precast Concrete (BS EN 1340)',
  });
}

function addTaperedSlabMm(group, x0, x1, zBack, zFront, yBL0, yBR0, yFL0, yFR0, thkMm, mat, name, label, materialName = '', topDiag = 'BL_FR') {
  // Quad prism with top corner heights (back-left, back-right, front-left, front-right) and uniform thickness thkMm
  const t = mm(thkMm);
  const v = [
    [mm(x0), mm(yBL0), mm(zBack)],   // 0 top BL
    [mm(x1), mm(yBR0), mm(zBack)],   // 1 top BR
    [mm(x1), mm(yFR0), mm(zFront)],  // 2 top FR
    [mm(x0), mm(yFL0), mm(zFront)],  // 3 top FL
    [mm(x0), mm(yBL0) - t, mm(zBack)],  // 4 bot BL
    [mm(x1), mm(yBR0) - t, mm(zBack)],  // 5 bot BR
    [mm(x1), mm(yFR0) - t, mm(zFront)], // 6 bot FR
    [mm(x0), mm(yFL0) - t, mm(zFront)], // 7 bot FL
  ];
  const topTris = topDiag === 'BR_FL' ? [[0, 3, 1], [1, 3, 2]] : [[0, 3, 2], [0, 2, 1]];
  const botTris = [[4, 5, 6], [4, 6, 7]];
  const quads = [
    [3, 7, 6, 2], // front
    [0, 1, 5, 4], // back
    [0, 4, 7, 3], // left
    [1, 2, 6, 5], // right
  ];
  const pos = [];
  const idx = [];
  for (const [a, b, c] of [...topTris, ...botTris]) {
    const base = pos.length / 3;
    pos.push(...v[a], ...v[b], ...v[c]);
    idx.push(base, base + 1, base + 2);
  }
  for (const [a, b, c, d] of quads) {
    const base = pos.length / 3;
    pos.push(...v[a], ...v[b], ...v[c], ...v[d]);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const uvs = new Float32Array((pos.length / 3) * 2);
  for (let i = 0; i < pos.length / 3; i++) {
    uvs[i * 2] = pos[i * 3] / 1.2;
    uvs[i * 2 + 1] = pos[i * 3 + 2] / 1.2;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return addMesh(group, geo, mat, { name, label, materialName });
}

// 8-vertex quad prism with independent top & bottom corner Y heights and explicit diagonal ridge
function addTaperedBandMm(group, x0, x1, zBack, zFront, yBL, yBR, yFL, yFR, bBL, bBR, bFL, bFR, mat, name, label, ridgeDiag = 'BL_FR', materialName = '') {
  const v = [
    [mm(x0), mm(yBL), mm(zBack)],  // 0 top BL
    [mm(x1), mm(yBR), mm(zBack)],  // 1 top BR
    [mm(x1), mm(yFR), mm(zFront)], // 2 top FR
    [mm(x0), mm(yFL), mm(zFront)], // 3 top FL
    [mm(x0), mm(bBL), mm(zBack)],  // 4 bot BL
    [mm(x1), mm(bBR), mm(zBack)],  // 5 bot BR
    [mm(x1), mm(bFR), mm(zFront)], // 6 bot FR
    [mm(x0), mm(bFL), mm(zFront)], // 7 bot FL
  ];
  const pos = [];
  const idx = [];
  const pushTri = (a, b, c) => {
    const base = pos.length / 3;
    pos.push(...v[a], ...v[b], ...v[c]);
    idx.push(base, base + 1, base + 2);
  };
  const pushQuad = (a, b, c, d) => { pushTri(a, b, c); pushTri(a, c, d); };
  if (ridgeDiag === 'BR_FL') {
    pushTri(0, 3, 1);
    pushTri(1, 3, 2);
    pushTri(4, 5, 7);
    pushTri(5, 6, 7);
  } else {
    pushTri(0, 3, 2);
    pushTri(0, 2, 1);
    pushTri(4, 5, 6);
    pushTri(4, 6, 7);
  }
  pushQuad(3, 7, 6, 2); // front
  pushQuad(0, 1, 5, 4); // back
  pushQuad(0, 4, 7, 3); // left
  pushQuad(1, 2, 6, 5); // right
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const uvs = new Float32Array((pos.length / 3) * 2);
  for (let i = 0; i < pos.length / 3; i++) {
    uvs[i * 2] = pos[i * 3] / 1.2;
    uvs[i * 2 + 1] = pos[i * 3 + 2] / 1.2;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return addMesh(group, geo, mat, { name, label, materialName });
}

// Guaranteed outward-wound triangular prism slab (thickness thkMm) with planar world UVs matching footMat
function addTriSlabMm(group, pA, pB, pC, thkMm, mat, name, label) {
  const ax = mm(pA[0]), ay = mm(pA[1]), az = mm(pA[2]);
  let bx = mm(pB[0]), by = mm(pB[1]), bz = mm(pB[2]);
  let cx = mm(pC[0]), cy = mm(pC[1]), cz = mm(pC[2]);
  const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
  if (ny < 0) {
    [bx, cx] = [cx, bx];
    [by, cy] = [cy, by];
    [bz, cz] = [cz, bz];
  }
  const t = mm(thkMm);
  const top = [[ax, ay, az], [bx, by, bz], [cx, cy, cz]];
  const bot = [[ax, ay - t, az], [bx, by - t, bz], [cx, cy - t, cz]];
  const pos = [];
  const idx = [];
  const pushTri = (u, v, w) => {
    const base = pos.length / 3;
    pos.push(...u, ...v, ...w);
    idx.push(base, base + 1, base + 2);
  };
  pushTri(top[0], top[1], top[2]);
  pushTri(bot[0], bot[2], bot[1]);
  for (let e = 0; e < 3; e++) {
    const ne = (e + 1) % 3;
    pushTri(top[e], bot[e], bot[ne]);
    pushTri(top[e], bot[ne], top[ne]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const uvs = new Float32Array((pos.length / 3) * 2);
  for (let i = 0; i < pos.length / 3; i++) {
    uvs[i * 2] = pos[i * 3] / 1.2;
    uvs[i * 2 + 1] = pos[i * 3 + 2] / 1.2;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return addMesh(group, geo, mat, { name, label });
}

// Crisp architectural grade-break / edge line segments (offset +2.5mm in Y to avoid z-fighting)
function addGradeLinesMm(group, segments, colorHex = 0x334155, yLiftMm = 2.5) {
  const pos = [];
  for (const [x1, y1, z1, x2, y2, z2] of segments) {
    pos.push(mm(x1), mm(y1 + yLiftMm), mm(z1), mm(x2), mm(y2 + yLiftMm), mm(z2));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.78 });
  const lines = new THREE.LineSegments(geo, mat);
  lines.name = 'grade_break_lines';
  lines.renderOrder = 4;
  group.add(lines);
  return lines;
}

// Extrude a closed 2D polygon defined in (zMm, yMm) CCW symmetrically along X [-lengthMm/2, +lengthMm/2]
function extrudeProfileAlongXMm(group, ptsZyMm, lengthMm, mat, opts = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(mm(ptsZyMm[0][0]), mm(ptsZyMm[0][1]));
  for (let i = 1; i < ptsZyMm.length; i++) {
    shape.lineTo(mm(ptsZyMm[i][0]), mm(ptsZyMm[i][1]));
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: mm(lengthMm), bevelEnabled: false });
  geo.rotateY(-Math.PI / 2);
  geo.translate(mm(lengthMm / 2), 0, 0);
  return addMesh(group, geo, mat, opts);
}

// Shared H 1101F Bituminous Pavement Layer Builder (reused by both h1101f model and HK Roadside overlay)
export function buildH1101FCrossSection(group, mats, {
  lengthMm = 3000,
  roadWidthMm = 2400,
  footwayWidthMm = 1200,
  wearingMm = 40,
  baseCourseMm = 65,
  roadBaseMm = 175,
  subBaseMm = 150,
  kerbCount = 3,
  kerbUnitLenMm = 1000,
  kerbBackZMm = 285,
  roadTopYMm = -125,
  includeFootway = true,
  includeSubgrade = true,
  includeKerbs = true,
  includeKerbBacking = true,
  subBaseBackZMm = null,
  roadTopMat = null,
} = {}) {
  const kerbFrontZ = kerbBackZMm + 125;
  const mortarThk = 20; // H 1101F Note 5: 10–40mm 1:3 cement mortar
  const foundH = 150;   // H 1101F: 150 min thick 20/20 concrete foundation
  const foundFrontExt = 50; // H 1101F: 50mm toe in front of kerb
  const foundBackExt = 150; // H 1101F: 150mm behind kerb
  const kerbBotY = roadTopYMm - 125; // K1 is 250 tall, 125 upstand above road

  const baseCourseMat = new THREE.MeshStandardMaterial({
    color: 0x383c42,
    roughness: 0.9,
    userData: { materialLabel: 'Bituminous Base Course (65mm, H 1101F)' },
  });
  const roadBaseMat = new THREE.MeshStandardMaterial({
    color: 0x4b4640,
    roughness: 0.94,
    userData: { materialLabel: 'Bituminous Road-Base (H 1101F)' },
  });
  const subBaseMat = new THREE.MeshStandardMaterial({
    color: 0x8b7e6a,
    roughness: 0.96,
    userData: { materialLabel: 'Granular Sub-Base (RD/GN/042, H 1101F)' },
  });
  const sandBedMat = new THREE.MeshStandardMaterial({
    color: 0xc2b280,
    roughness: 0.95,
    userData: { materialLabel: 'Sand / Sand-Cement Bedding (20–30mm, H 1103G)' },
  });
  const subgradeMat = new THREE.MeshStandardMaterial({
    color: 0x5c4a3a,
    roughness: 0.98,
    userData: { materialLabel: 'Compacted Subgrade (H 1101F)' },
  });
  const mortarMat = mats.mortarBed || mats.concreteExposed;
  const sandMortarMat = mats.sandCementMortar || mats.mortarBed || mats.concreteExposed;

  // Kerb units + 1:3 mortar bed + 20/20 concrete foundation + 20/20 backing (ZERO clashes, ZERO gaps)
  if (includeKerbs) {
    const k1Prof = sampleKerbProfilePts(250, 125, 25, 100, 15, 15, 5);
    const totalKerbSpan = kerbCount * kerbUnitLenMm;
    const kerbUnitGeo = createLoftedKerbGeo(k1Prof, k1Prof, -(kerbUnitLenMm / 2 - 1.5), kerbUnitLenMm / 2 - 1.5);
    for (let i = 0; i < kerbCount; i++) {
      const kx = -totalKerbSpan / 2 + kerbUnitLenMm * (i + 0.5);
      addMesh(group, kerbUnitGeo, mats.concreteExposed, {
        x: mm(kx),
        y: mm(kerbBotY),
        z: mm(kerbBackZMm),
        name: 'k1_kerb',
        label: 'Type K1 Precast Kerb (250×125, H 1118A)',
        dimsMm: `${kerbUnitLenMm} × 125 × 250 mm`,
        materialName: 'Grade 30/20 Precast Concrete (BS EN 1340)',
      });
    }
  }

  // 1:3 Sand-Cement mortar bed (20mm) with realistic 45° front splayed fillet sitting on concrete foundation toe
  const foundTopY = kerbBotY - mortarThk; // roadTopYMm - 145
  const mortarSplay = mortarThk; // exact 45° slope (20mm vertical × 20mm horizontal)
  const mortarShape = new THREE.Shape();
  mortarShape.moveTo(mm(kerbBackZMm), mm(foundTopY));
  mortarShape.lineTo(mm(kerbFrontZ + mortarSplay), mm(foundTopY));
  mortarShape.lineTo(mm(kerbFrontZ), mm(kerbBotY));
  mortarShape.lineTo(mm(kerbBackZMm), mm(kerbBotY));
  mortarShape.closePath();
  const mortarGeo = new THREE.ExtrudeGeometry(mortarShape, { depth: mm(lengthMm), bevelEnabled: false });
  mortarGeo.rotateY(-Math.PI / 2);
  mortarGeo.translate(mm(lengthMm / 2), 0, 0);
  addMesh(group, mortarGeo, sandMortarMat, {
    name: 'kerb_mortar_bed',
    label: '1:3 Sand-Cement Mortar Bed (45° front splay, H 1101F Note 5)',
    dimsMm: `${lengthMm} × ${125 + mortarSplay} × ${mortarThk} mm`,
    materialName: '1:3 Sand-Cement Mortar (H 1101F Note 5)',
  });

  // Compute exact road & foundation vertical bounds so concrete foundation sits on sub-base with ≥150mm depth
  const totalBitMm = wearingMm + baseCourseMm + roadBaseMm;
  const roadBotY = roadTopYMm - totalBitMm;
  const actualFoundH = Math.max(foundH, foundTopY - roadBotY); // ≥150mm, extends to road-base bottom on 350mm roads
  const foundBotY = foundTopY - actualFoundH;
  const foundDepthZ = foundBackExt + 125 + foundFrontExt; // 325mm (150 + 125 + 50)
  const foundCenterZ = kerbBackZMm - foundBackExt + foundDepthZ / 2;

  const backingMat = mats.mortarBed || mats.concreteExposed; // Opaque Grade 20/20 (controlled by Concrete slider)
  createBoxMm(group, lengthMm, actualFoundH, foundDepthZ, backingMat, {
    y: mm(foundTopY - actualFoundH / 2),
    z: mm(foundCenterZ),
    name: 'kerb_concrete_foundation',
    label: `20/20 Concrete Foundation (${actualFoundH}mm, H 1101F)`,
    dimsMm: `${lengthMm} × ${foundDepthZ} × ${actualFoundH} mm`,
    materialName: 'Grade 20/20 Concrete Foundation (H 1101F)',
  });

  // 20/20 Concrete backing (150mm wide behind kerb, from foundTopY flush up to underside of footway paving+bedding)
  const fwTopY = roadTopYMm + 125;
  const fwSurfAndBedMm = 90; // H 1103G: 60mm paving block + 30mm sand-cement bedding
  const backTopY = includeFootway ? fwTopY - fwSurfAndBedMm : foundTopY + 150;
  const backH = backTopY - foundTopY;
  if (includeKerbBacking) {
    createBoxMm(group, lengthMm, backH, foundBackExt, backingMat, {
      y: mm(foundTopY + backH / 2),
      z: mm(kerbBackZMm - foundBackExt / 2),
      name: 'kerb_concrete_backing',
      label: `20/20 Concrete Backing (150×${backH}mm, H 1101F)`,
      dimsMm: `${lengthMm} × ${foundBackExt} × ${backH} mm`,
      materialName: 'Grade 20/20 Concrete Backing (H 1101F)',
    });
  }

  // Bituminous pavement layers (layers below foundTopY stop cleanly at kerbFrontZ + 50 toe — ZERO clash!)
  const roadCenterZ = kerbFrontZ + roadWidthMm / 2;
  let curY = roadTopYMm;

  // Wearing course (entirely above foundTopY)
  createBoxMm(group, lengthMm, wearingMm, roadWidthMm, roadTopMat || mats.asphalt, {
    y: mm(curY - wearingMm / 2),
    z: mm(roadCenterZ),
    name: 'wearing_course',
    label: `Wearing Course (${wearingMm}mm, H 1101F)`,
    dimsMm: `${lengthMm} × ${roadWidthMm} × ${wearingMm} mm`,
    materialName: wearingMm === 30 ? 'HMSMA6 / HMFC' : wearingMm === 50 ? 'Semi-Flexible Pavement (SFP)' : 'WC20 / HMSMA10',
  });
  curY -= wearingMm;

  // Base course (entirely above foundTopY)
  createBoxMm(group, lengthMm, baseCourseMm, roadWidthMm, baseCourseMat, {
    y: mm(curY - baseCourseMm / 2),
    z: mm(roadCenterZ),
    name: 'base_course',
    label: `Base Course (${baseCourseMm}mm, H 1101F)`,
    dimsMm: `${lengthMm} × ${roadWidthMm} × ${baseCourseMm} mm`,
  });
  curY -= baseCourseMm;

  // Monolithic Bituminous Road-Base (ONE single entity hugging the 45° mortar splay & 50mm concrete foundation toe)
  const rbTopY = curY;
  const rbEndZ = kerbFrontZ + roadWidthMm;
  const rbPts = [];
  if (roadBotY < kerbBotY && rbTopY > foundTopY) {
    // Steps around 45° mortar splay (kerbBotY → foundTopY) and optionally 50mm foundation toe (below foundTopY)
    rbPts.push([kerbFrontZ, rbTopY]);
    rbPts.push([rbEndZ, rbTopY]);
    rbPts.push([rbEndZ, roadBotY]);
    if (roadBotY < foundTopY) {
      rbPts.push([kerbFrontZ + foundFrontExt, roadBotY]);
      rbPts.push([kerbFrontZ + foundFrontExt, foundTopY]);
    }
    rbPts.push([kerbFrontZ + mortarSplay, foundTopY]);
    rbPts.push([kerbFrontZ, kerbBotY]);
  } else if (roadBotY < foundTopY) {
    rbPts.push([kerbFrontZ + foundFrontExt, rbTopY]);
    rbPts.push([rbEndZ, rbTopY]);
    rbPts.push([rbEndZ, roadBotY]);
    rbPts.push([kerbFrontZ + foundFrontExt, roadBotY]);
  } else {
    rbPts.push([kerbFrontZ, rbTopY]);
    rbPts.push([rbEndZ, rbTopY]);
    rbPts.push([rbEndZ, roadBotY]);
    rbPts.push([kerbFrontZ, roadBotY]);
  }
  extrudeProfileAlongXMm(group, rbPts, lengthMm, roadBaseMat, {
    name: 'road_base',
    label: `Bituminous Road-Base (${roadBaseMm}mm, H 1101F)`,
    dimsMm: `${lengthMm} × ${roadWidthMm} × ${roadBaseMm} mm`,
    materialName: 'Bituminous Road-Base (H 1101F)',
  });

  // Monolithic Granular Sub-Base (H 1101F: 150mm flat extension behind kerb backing, THEN 45° ramp down)
  const backEdgeZ = kerbBackZMm - foundBackExt;
  const subBaseBotY = foundBotY - subBaseMm;
  const flatExt = 150; // Explicit 150mm horizontal shelf behind 20/20 kerb backing (H 1101F PDF: 212.4→170.2pt)
  const rampExt = subBaseMm; // Exact 45° slope down from shelf edge (H 1101F PDF: 170.2→127.7pt)
  const shoulderZ = backEdgeZ - flatExt;
  const toeZ = subBaseBackZMm !== null ? subBaseBackZMm : shoulderZ - rampExt;
  const fullEndZ = kerbFrontZ + roadWidthMm;
  const fullWidthZ = fullEndZ - toeZ;
  const sbPts = [[toeZ, subBaseBotY], [fullEndZ, subBaseBotY]];
  if (roadBotY > foundBotY) {
    sbPts.push([fullEndZ, roadBotY]);
    sbPts.push([kerbFrontZ + foundFrontExt, roadBotY]);
    sbPts.push([kerbFrontZ + foundFrontExt, foundBotY]);
  } else {
    sbPts.push([fullEndZ, foundBotY]);
  }
  if (subBaseBackZMm !== null) {
    sbPts.push([toeZ, foundBotY]);
  } else {
    sbPts.push([shoulderZ, foundBotY]); // 150mm flat shelf, THEN 45° ramp down to [toeZ, subBaseBotY]
  }
  extrudeProfileAlongXMm(group, sbPts, lengthMm, subBaseMat, {
    name: 'granular_sub_base',
    label: `Granular Sub-Base (${subBaseMm}mm, ${flatExt}mm ext + 45° ramp behind backing, H 1101F)`,
    dimsMm: `${lengthMm} × ${fullWidthZ} × ${subBaseMm} mm`,
    materialName: 'Granular Sub-Base (RD/GN/042, H 1101F)',
  });

  if (includeSubgrade) {
    createBoxMm(group, lengthMm, 120, fullWidthZ, subgradeMat, {
      y: mm(subBaseBotY - 60),
      z: mm(toeZ + fullWidthZ / 2),
      name: 'subgrade',
      label: 'Subgrade Layer (H 1101F)',
      dimsMm: `${lengthMm} × ${fullWidthZ} × 120 mm`,
    });
  }

  // Adjacent standard paved footway (H 1103G: 60mm block + 30mm bed run to kBack; 100mm sub-base stops flush at kBack-150 backing!)
  if (includeFootway) {
    const fwCZ = kerbBackZMm - footwayWidthMm / 2;
    createBoxMm(group, lengthMm, 60, footwayWidthMm, mats.blockPaving || mats.concreteExposed, {
      y: mm(fwTopY - 30),
      z: mm(fwCZ),
      name: 'footway_paving',
      label: 'Footway Paving Units (60mm, H 1103G)',
      dimsMm: `${lengthMm} × ${footwayWidthMm} × 60 mm`,
    });
    createBoxMm(group, lengthMm, 30, footwayWidthMm, sandBedMat, {
      y: mm(fwTopY - 75),
      z: mm(fwCZ),
      name: 'footway_bedding',
      label: 'Sand / Cement Bedding (30mm, H 1103G)',
      dimsMm: `${lengthMm} × ${footwayWidthMm} × 30 mm`,
    });
    const fwSubW = footwayWidthMm - foundBackExt;
    const fwSubCZ = kerbBackZMm - foundBackExt - fwSubW / 2;
    createBoxMm(group, lengthMm, 100, fwSubW, subBaseMat, {
      y: mm(backTopY - 50),
      z: mm(fwSubCZ),
      name: 'footway_sub_base',
      label: 'Footway Sub-Base (100mm, abutting backing, H 1103G)',
      dimsMm: `${lengthMm} × ${fwSubW} × 100 mm`,
    });
    // Compacted earth/formation fill beneath footway sub-base down to continuous road sub-base top (ZERO floating gap!)
    const fwSubBotY = backTopY - 100;
    const fillH = fwSubBotY - foundBotY;
    if (fillH > 0) {
      createBoxMm(group, lengthMm, fillH, fwSubW, subgradeMat, {
        y: mm(foundBotY + fillH / 2),
        z: mm(fwSubCZ),
        name: 'footway_formation_fill',
        label: 'Compacted Formation / Fill beneath Footway',
        dimsMm: `${lengthMm} × ${fwSubW} × ${fillH} mm`,
      });
    }
  }

  return { roadTopYMm, kerbFrontZ, subBaseBotY, totalDepthMm: roadTopYMm - subBaseBotY + (includeSubgrade ? 120 : 0) };
}

export const SECTION1_ROAD_MODELS = [
  {
    id: 'h1101f',
    drawingNo: 'H 1101F',
    hasOwnPavement: true,
    title: 'Typical Bituminous Pavement Construction',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1101f.pdf',
    description: 'Standard HyD flexible bituminous road pavement cross-section (Rev F, Oct 2026) showing exact wearing course options (30mm HMSMA6/HMFC, 40mm WC20/HMSMA10, or 50mm SFP), 65mm base course, RD/GN/042 road-base & granular sub-base, and Type K1 kerb on 1:3 mortar, 20/20 concrete foundation & backing.',
    specs: {
      steel: 'Unreinforced Flexible Pavement (Bituminous + Granular)',
      concrete: 'Grade 30/20 K1 Kerb; Grade 20/20 Foundation (150 min) & Backing (150×150)',
      finish: 'HMSMA6/HMFC (30mm) · WC20/HMSMA10 (40mm) · SFP (50mm)',
      notes: 'Min total bituminous thickness: 350mm (Expressway/Trunk/PD), 280mm (other roads), 205mm (low-volume).',
    },
    params: [
      {
        key: 'wearingCourse',
        label: 'Wearing Course (H 1101F)',
        type: 'select',
        options: [
          { value: '30', label: '30 mm — HMSMA6 / HMFC' },
          { value: '40', label: '40 mm — WC20 / HMSMA10 (Standard)' },
          { value: '50', label: '50 mm — Semi-Flexible Pavement (SFP)' },
        ],
        default: '40',
      },
      {
        key: 'roadClass',
        label: 'Road Class (Min Bituminous Thk.)',
        type: 'select',
        options: [
          { value: '350', label: 'Expressway / Trunk / PD (≥350 mm)' },
          { value: '280', label: 'Other Roads (≥280 mm)' },
          { value: '205', label: 'Low-Volume Road (≥205 mm)' },
        ],
        default: '280',
      },
      { key: 'subBaseMm', label: 'Granular Sub-Base', type: 'range', min: 150, max: 300, step: 25, default: 175, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const wearingMm = Number(params.wearingCourse) || 40;
      const totalBit = Number(params.roadClass) || 280;
      const baseCourseMm = 65;
      const roadBaseMm = Math.max(80, totalBit - wearingMm - baseCourseMm);
      const subBaseMm = Number(params.subBaseMm) || 175;
      const res = buildH1101FCrossSection(group, mats, {
        lengthMm: 3000,
        roadWidthMm: 2400,
        footwayWidthMm: 1200,
        wearingMm,
        baseCourseMm,
        roadBaseMm,
        subBaseMm,
        kerbCount: 3,
        kerbUnitLenMm: 1000,
        kerbBackZMm: -600,
        roadTopYMm: 0,
        includeFootway: true,
        includeSubgrade: true,
        includeKerbs: true,
      });
      // Center vertically so subgrade bottom sits flush at y = 0
      group.position.y = mm(-(res.subBaseBotY - 120));
      return {
        group,
        dimensionsMm: { length: 3000, width: 3725, height: res.totalDepthMm + 125 },
        summary: `H 1101F Bituminous · ${wearingMm}+65+${roadBaseMm}=${totalBit}mm + ${subBaseMm}mm sub-base`,
      };
    },
  },

  {
    id: 'h1102c',
    drawingNo: 'H 1102C',
    hasOwnPavement: true,
    title: 'Typical Concrete Pavement Construction',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1102c.pdf',
    description: 'Standard HyD rigid concrete carriageway cross-section (H 1102C): Grade 40/20 concrete slab, BS 4483 fabric mesh per RD/GN/042A Table 8 (C283/C385/C503/C636) or H 1102C* B503 (60±10mm top cover), 0.125mm polythene sheeting, sub-base, and Type K1 kerb w/ joined 1:3 mortar bed & 10mm vertical joint.',
    specs: {
      steel: 'BS 4483 Fabric per RD/GN/042A Table 8: C283 (<170) · C385 (170–210) · C503 (210–235) · C636 (235–300) · B503 (H 1102C* >4.5m wide)',
      concrete: 'Grade 40/20 Slab; Grade 20/20 Kerb Foundation (150 min) & Backing',
      finish: 'Finished Concrete Surface (Max Joint Spacing 20m Reinf. / 4–5m Unreinf.)',
      notes: '0.125mm polythene sheeting below slab; 10mm mortar abutting kerb (Note 7); 60±10mm top cover.',
    },
    params: [
      { key: 'slabThk', label: 'Concrete Slab Thickness', type: 'range', min: 150, max: 300, step: 25, default: 250, unit: 'mm' },
      { key: 'subBaseMm', label: 'Sub-Base Thickness', type: 'range', min: 150, max: 250, step: 25, default: 150, unit: 'mm' },
      {
        key: 'meshFabric',
        label: 'Fabric Mesh (RD/GN/042A Table 8)',
        type: 'select',
        options: [
          { value: 'auto', label: 'Auto — Min. per RD/GN/042A Table 8' },
          { value: 'C283', label: 'C283 — Ø6@100 × Ø5@400 (2.61 kg/m², <170mm)' },
          { value: 'C385', label: 'C385 — Ø7@100 × Ø5@400 (3.41 kg/m², 170–210mm)' },
          { value: 'C503', label: 'C503 — Ø8@100 × Ø5@400 (4.34 kg/m², 210–235mm)' },
          { value: 'C636', label: 'C636 — Ø9@100 × Ø6@400 (5.55 kg/m², 235–300mm)' },
          { value: 'B503', label: 'B503 — Ø8@100 × Ø8@200 (5.93 kg/m², H 1102C* >4.5m)' },
          { value: 'none', label: 'None — Unreinforced Concrete Slab' },
        ],
        default: 'auto',
      },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const lengthMm = 3000;
      const roadWidthMm = 2400;
      const footwayWidthMm = 1200;
      const slabThk = Number(params.slabThk) || 250;
      const subBaseMm = Number(params.subBaseMm) || 150;
      const kerbBackZ = -600;
      const kerbFrontZ = kerbBackZ + 125;
      const roadTopY = 0;
      const kerbBotY = roadTopY - 125;
      const mortarJoint = 10; // H 1102C Note 7: 10mm 1:3 cement mortar abutting kerb face
      const mortarBed = 20;
      const foundH = 150;
      const totalH = slabThk + subBaseMm + 120;

      const subBaseMat = new THREE.MeshStandardMaterial({ color: 0x8b7e6a, roughness: 0.96, userData: { materialLabel: 'Granular / Lean Concrete Sub-Base (H 1102C)' } });
      const polyMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35, metalness: 0.1, userData: { materialLabel: '0.125mm Polythene Sheeting (H 1102C)' } });
      const subgradeMat = new THREE.MeshStandardMaterial({ color: 0x5c4a3a, roughness: 0.98, userData: { materialLabel: 'Compacted Subgrade' } });

      // Type K1 kerbs (3 × 1000mm)
      const k1Prof = sampleKerbProfilePts(250, 125, 25, 100, 15, 15, 5);
      const kerbGeo = createLoftedKerbGeo(k1Prof, k1Prof, -498.5, 498.5);
      for (let i = 0; i < 3; i++) {
        addMesh(group, kerbGeo, mats.concreteExposed, {
          x: mm(-1000 + i * 1000),
          y: mm(kerbBotY),
          z: mm(kerbBackZ),
          name: 'k1_kerb',
          label: 'Type K1 Precast Kerb (250×125, H 1118A)',
        });
      }
      // Continuous monolithic L-shaped 1:3 Sand-Cement mortar bed + 10mm vertical kerb joint (H 1102C Note 7)
      const sandMortarMat = mats.sandCementMortar || mats.mortarBed || mats.concreteExposed;
      const foundTopY = kerbBotY - mortarBed; // -145
      const slabBotY = roadTopY - slabThk - 6; // bottom of slab + polythene sheeting
      const actualFoundH = Math.max(foundH, foundTopY - slabBotY);
      const foundBotY = foundTopY - actualFoundH;
      const foundDepthZ = 150 + 125 + mortarJoint; // 285mm (150 back + 125 kerb + 10 mortar)
      const lMortarShape = new THREE.Shape();
      lMortarShape.moveTo(mm(kerbBackZ), mm(foundTopY));
      lMortarShape.lineTo(mm(kerbFrontZ + mortarJoint), mm(foundTopY));
      lMortarShape.lineTo(mm(kerbFrontZ + mortarJoint), mm(roadTopY));
      lMortarShape.lineTo(mm(kerbFrontZ), mm(roadTopY));
      lMortarShape.lineTo(mm(kerbFrontZ), mm(kerbBotY));
      lMortarShape.lineTo(mm(kerbBackZ), mm(kerbBotY));
      lMortarShape.closePath();
      const lMortarGeo = new THREE.ExtrudeGeometry(lMortarShape, { depth: mm(lengthMm), bevelEnabled: false });
      lMortarGeo.rotateY(-Math.PI / 2);
      lMortarGeo.translate(mm(lengthMm / 2), 0, 0);
      addMesh(group, lMortarGeo, sandMortarMat, {
        name: 'sand_cement_mortar_l',
        label: '1:3 Sand-Cement Mortar Bed & 10mm Joint (joined, H 1102C Note 7)',
        dimsMm: `20mm bed + 10mm × 145mm vertical joint`,
        materialName: '1:3 Sand-Cement Mortar (H 1102C Note 7)',
      });
      const backingMat = mats.mortarBed || mats.concreteExposed;
      createBoxMm(group, lengthMm, actualFoundH, foundDepthZ, backingMat, {
        y: mm(foundTopY - actualFoundH / 2),
        z: mm(kerbBackZ - 150 + foundDepthZ / 2),
        name: 'kerb_foundation',
        label: `20/20 Concrete Foundation (${actualFoundH}mm, H 1102C)`,
      });
      // Backing sits flush on foundTopY and rises flush up to underside of 75mm footway slab (+50mm)
      const fwSlabThk = 75;
      const backTopY = roadTopY + 125 - fwSlabThk;
      const backH = backTopY - foundTopY;
      createBoxMm(group, lengthMm, backH, 150, backingMat, {
        y: mm(foundTopY + backH / 2),
        z: mm(kerbBackZ - 75),
        name: 'kerb_backing',
        label: `20/20 Concrete Backing (150×${backH}mm, H 1102C)`,
      });

      // Grade 40/20 concrete carriageway slab (controlled by Concrete opacity slider!)
      const slabStartZ = kerbFrontZ + mortarJoint;
      createBoxMm(group, lengthMm, slabThk, roadWidthMm, mats.concreteExposed, {
        y: mm(roadTopY - slabThk / 2),
        z: mm(slabStartZ + roadWidthMm / 2),
        name: 'concrete_carriageway_slab',
        label: `Grade 40/20 Concrete Slab (${slabThk}mm, H 1102C)`,
        dimsMm: `${lengthMm} × ${roadWidthMm} × ${slabThk} mm`,
        materialName: 'Grade 40/20 Concrete (H 1102C)',
      });

      // BS 4483 Fabric Mesh per RD/GN/042A Table 8 (60±10mm top cover, 125±25mm edge cover per H 1102C)
      const MESH_SPECS = {
        C283: { mainDia: 6, mainPitch: 100, crossDia: 5, crossPitch: 400, mass: '2.61 kg/m²', ref: 'RD/GN/042A Table 8 (<170mm)' },
        C385: { mainDia: 7, mainPitch: 100, crossDia: 5, crossPitch: 400, mass: '3.41 kg/m²', ref: 'RD/GN/042A Table 8 (170–210mm)' },
        C503: { mainDia: 8, mainPitch: 100, crossDia: 5, crossPitch: 400, mass: '4.34 kg/m²', ref: 'RD/GN/042A Table 8 (210–235mm)' },
        C636: { mainDia: 9, mainPitch: 100, crossDia: 6, crossPitch: 400, mass: '5.55 kg/m²', ref: 'RD/GN/042A Table 8 (235–300mm)' },
        B503: { mainDia: 8, mainPitch: 100, crossDia: 8, crossPitch: 200, mass: '5.93 kg/m²', ref: 'H 1102C* (>4.5–6.0m slab width)' },
      };
      const pickAutoMesh = (t) => (t < 170 ? 'C283' : t <= 210 ? 'C385' : t <= 235 ? 'C503' : 'C636');
      const selectedFabric = params.meshFabric && params.meshFabric !== 'auto' ? params.meshFabric : pickAutoMesh(slabThk);
      const meshSpec = selectedFabric !== 'none' ? MESH_SPECS[selectedFabric] : null;
      if (meshSpec) {
        const meshY = roadTopY - 60;
        const edgeCover = 125;
        const matLabel = `BS 4483 Type ${selectedFabric} (${meshSpec.mass}, ${meshSpec.ref})`;
        const mainR = meshSpec.mainDia / 2;
        const crossR = meshSpec.crossDia / 2;
        for (let mz = slabStartZ + edgeCover; mz <= slabStartZ + roadWidthMm - edgeCover + 1; mz += meshSpec.mainPitch) {
          createCylMm(group, mainR, mainR, lengthMm - edgeCover * 2, mats.rebarSteel, {
            y: mm(meshY),
            z: mm(mz),
            rz: Math.PI / 2,
            name: 'mesh_long_bar',
            label: `${selectedFabric} Main Bar (Ø${meshSpec.mainDia} @ ${meshSpec.mainPitch}mm c/c)`,
            dimsMm: `Ø${meshSpec.mainDia} × ${lengthMm - edgeCover * 2} mm`,
            materialName: matLabel,
          }, 8);
        }
        for (let mx = -lengthMm / 2 + edgeCover; mx <= lengthMm / 2 - edgeCover + 1; mx += meshSpec.crossPitch) {
          createCylMm(group, crossR, crossR, roadWidthMm - edgeCover * 2, mats.rebarSteel, {
            x: mm(mx),
            y: mm(meshY - (mainR + crossR)),
            z: mm(slabStartZ + roadWidthMm / 2),
            rx: Math.PI / 2,
            name: 'mesh_trans_bar',
            label: `${selectedFabric} Cross Bar (Ø${meshSpec.crossDia} @ ${meshSpec.crossPitch}mm c/c)`,
            dimsMm: `Ø${meshSpec.crossDia} × ${roadWidthMm - edgeCover * 2} mm`,
            materialName: matLabel,
          }, 8);
        }
      }

      // 0.125mm polythene sheeting (visually rendered as 6mm crisp blue membrane line)
      createBoxMm(group, lengthMm, 6, roadWidthMm, polyMat, {
        y: mm(roadTopY - slabThk - 3),
        z: mm(slabStartZ + roadWidthMm / 2),
        name: 'polythene_sheeting',
        label: '0.125mm Polythene Sheeting (H 1102C)',
      });

      // Monolithic Sub-Base (H 1102C: 150mm flat extension behind kerb backing, THEN 45° ramp down)
      const fullW = footwayWidthMm + 125 + mortarJoint + roadWidthMm;
      const cBackEdgeZ = kerbBackZ - 150;
      const cShoulderZ = cBackEdgeZ - 150; // explicit 150mm flat extension behind kerb backing
      const cToeZ = cShoulderZ - subBaseMm; // THEN exact 45° ramp down
      const fullEndZ = kerbBackZ + 125 + mortarJoint + roadWidthMm;
      const cSbWidthZ = fullEndZ - cToeZ;
      const cSbBotY = foundBotY - subBaseMm;
      const cSbPts = [[cToeZ, cSbBotY], [fullEndZ, cSbBotY]];
      if (slabBotY > foundBotY) {
        cSbPts.push([fullEndZ, slabBotY]);
        cSbPts.push([slabStartZ, slabBotY]);
        cSbPts.push([slabStartZ, foundBotY]);
      } else {
        cSbPts.push([fullEndZ, foundBotY]);
      }
      cSbPts.push([cShoulderZ, foundBotY]); // 150mm flat shelf, THEN 45° ramp down to [cToeZ, cSbBotY]
      extrudeProfileAlongXMm(group, cSbPts, lengthMm, subBaseMat, {
        name: 'concrete_road_subbase',
        label: `Sub-Base (${subBaseMm}mm, 150mm ext + 45° ramp behind backing, H 1102C)`,
        dimsMm: `${lengthMm} × ${cSbWidthZ} × ${subBaseMm} mm`,
        materialName: 'Granular / Lean Concrete Sub-Base (H 1102C)',
      });
      createBoxMm(group, lengthMm, 120, cSbWidthZ, subgradeMat, {
        y: mm(foundBotY - subBaseMm - 60),
        z: mm(cToeZ + cSbWidthZ / 2),
        name: 'subgrade',
        label: 'Compacted Subgrade (H 1102C)',
      });

      // Adjacent footway slab (75mm Grade 30/20) + 100mm sub-base stopping at backing + compacted fill below
      createBoxMm(group, lengthMm, fwSlabThk, footwayWidthMm, mats.concreteExposed, {
        y: mm(roadTopY + 125 - fwSlabThk / 2),
        z: mm(kerbBackZ - footwayWidthMm / 2),
        name: 'adjacent_footway',
        label: 'Adjacent Footway (75mm, H 1104C)',
      });
      const fwSubW = footwayWidthMm - 150;
      const fwSubCZ = kerbBackZ - 150 - fwSubW / 2;
      createBoxMm(group, lengthMm, 100, fwSubW, subBaseMat, {
        y: mm(backTopY - 50),
        z: mm(fwSubCZ),
        name: 'footway_sub_base',
        label: 'Footway Sub-Base (100mm, abutting backing)',
      });
      const fwFillH = (backTopY - 100) - foundBotY;
      if (fwFillH > 0) {
        createBoxMm(group, lengthMm, fwFillH, fwSubW, subgradeMat, {
          y: mm(foundBotY + fwFillH / 2),
          z: mm(fwSubCZ),
          name: 'footway_formation_fill',
          label: 'Compacted Formation / Fill beneath Footway',
        });
      }

      const finalTotalH = (roadTopY - (foundBotY - subBaseMm - 120));
      group.position.y = mm(finalTotalH);
      return {
        group,
        dimensionsMm: { length: lengthMm, width: fullW, height: finalTotalH + 125 },
        summary: `H 1102C Concrete Road · ${slabThk}mm Grade 40/20 · ${meshSpec ? `${selectedFabric} (${meshSpec.mass})` : 'Unreinforced'} + ${subBaseMm}mm sub-base`,
      };
    },
  },

  {
    id: 'h1118a',
    drawingNo: 'H 1118A / H 1119 / H 1134',
    title: 'Precast Concrete Kerbs, Quadrants & Edgings',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1118a.pdf',
    description: 'Complete family of HyD Grade 30/20 precast concrete kerbs (BS EN 1340): straight K1/K2/K3, radius K1 (R1/3/6/9m), 300R quadrant, footpath edgings E1/E2/E3, double drop crossing kerbs (H 1119: K5–K9), and pedestrian crossing drop kerbs (H 1134: K10–K14).',
    specs: {
      steel: 'Unreinforced Precast Concrete Units (BS EN 1340)',
      concrete: 'Grade 30/20 Concrete',
      finish: 'Precast Smooth Grey Fair-Faced Finish (R15 Fillets)',
      notes: 'Nominal length 1000mm (kerb), 750mm (edging/H 1119 dropper), 825/1250mm (H 1134 pedestrian dropper).',
    },
    params: [
      {
        key: 'variant',
        label: 'Kerb / Edging Unit',
        type: 'select',
        options: [
          { value: 'k1', label: 'Type K1 — Urban Battered (125×250, H 1118A)' },
          { value: 'k2', label: 'Type K2 — Rural Splayed (125×250, H 1118A)' },
          { value: 'k3', label: 'Type K3 — Bridge Deck (125×200, H 1118A)' },
          { value: 'radius_k1', label: 'Radius Kerb K1 (R=1/3/6/9m, H 1118A)' },
          { value: 'quadrant', label: 'Quadrant (300R × 250, H 1118A)' },
          { value: 'e1', label: 'Footpath Edging E1 — Chamfered (50×150×750)' },
          { value: 'e2', label: 'Footpath Edging E2 — Bullnose R25 (50×150×750)' },
          { value: 'e3', label: 'Footpath Edging E3 — Square (50×150×750)' },
          { value: 'drop_h1119', label: 'Double Drop Run (H 1119: K1–K5–K6–K7–K8–K9–K1)' },
          { value: 'drop_h1134', label: 'Pedestrian Drop Run (H 1134: K1–K10–K11–K12–K13–K14–K1)' },
        ],
        default: 'drop_h1134',
      },
      {
        key: 'curveRadius',
        label: 'External Radius (Radius K1)',
        type: 'select',
        options: [
          { value: 1000, label: 'R = 1 m (1000 mm)' },
          { value: 3000, label: 'R = 3 m (3000 mm)' },
          { value: 6000, label: 'R = 6 m (6000 mm)' },
          { value: 9000, label: 'R = 9 m (9000 mm)' },
        ],
        default: 3000,
        showWhen: (p) => p.variant === 'radius_k1',
      },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const v = params.variant || 'drop_h1134';
      const mat = mats.concreteExposed;
      const gap = 3;

      if (v === 'k1') {
        addLoftedKerbMm(group, -500, 1000, 250, 250, 25, 100, 25, 100, 125, mat, 'Type K1 Precast Kerb (H 1118A)', 15, 15);
        return { group, dimensionsMm: { length: 1000, width: 125, height: 250 }, summary: 'H 1118A Type K1 · 1000×125×250 · Grade 30/20' };
      }
      if (v === 'k2') {
        addLoftedKerbMm(group, -500, 1000, 250, 250, 75, 75, 75, 75, 125, mat, 'Type K2 Splayed Kerb (H 1118A)', 15, 15);
        return { group, dimensionsMm: { length: 1000, width: 125, height: 250 }, summary: 'H 1118A Type K2 · 1000×125×250 (75×75 splay)' };
      }
      if (v === 'k3') {
        addLoftedKerbMm(group, -500, 1000, 200, 200, 25, 100, 25, 100, 125, mat, 'Type K3 Bridge Deck Kerb (H 1118A)', 15, 15);
        return { group, dimensionsMm: { length: 1000, width: 125, height: 200 }, summary: 'H 1118A Type K3 · 1000×125×200 (Bridge Deck)' };
      }
      if (v === 'radius_k1') {
        const R = Number(params.curveRadius) || 3000;
        addRadiusKerbMm(group, R, 1000, mat);
        return { group, dimensionsMm: { length: 1000, width: 220, height: 250 }, summary: `H 1118A Radius Kerb K1 · R=${R / 1000}m · 1000 arc` };
      }
      if (v === 'quadrant') {
        addQuadrantMm(group, mat);
        return { group, dimensionsMm: { length: 300, width: 300, height: 250 }, summary: 'H 1118A Precast Quadrant · 300R × 250' };
      }
      if (v === 'e1') {
        addLoftedKerbMm(group, -375, 750, 150, 150, 25, 25, 25, 25, 50, mat, 'Type E1 Chamfered Edging (H 1118A)', 0, 0);
        return { group, dimensionsMm: { length: 750, width: 50, height: 150 }, summary: 'H 1118A Edging E1 · 750×50×150 (25×25 chamfer)' };
      }
      if (v === 'e2') {
        addLoftedKerbMm(group, -375, 750, 150, 150, 0, 0, 0, 0, 50, mat, 'Type E2 Bullnose Edging (H 1118A)', 25, 0);
        return { group, dimensionsMm: { length: 750, width: 50, height: 150 }, summary: 'H 1118A Edging E2 · 750×50×150 (R25 bullnose)' };
      }
      if (v === 'e3') {
        addLoftedKerbMm(group, -375, 750, 150, 150, 0, 0, 0, 0, 50, mat, 'Type E3 Square Edging (H 1118A)', 0, 0);
        return { group, dimensionsMm: { length: 750, width: 50, height: 150 }, summary: 'H 1118A Edging E3 · 750×50×150 (Square)' };
      }
      if (v === 'drop_h1119') {
        // K1 (600) + K5 (750: 250→200) + K6 (750: 200→150) + K7 (1000: 150) + K8 (750: 150→200) + K9 (750: 200→250) + K1 (600)
        const seq = [
          { len: 600, h0: 250, h1: 250, bx0: 25, by0: 100, bx1: 25, by1: 100, label: 'Type K1 End Kerb' },
          { len: 750, h0: 250, h1: 200, bx0: 25, by0: 100, bx1: 25, by1: 50, label: 'Type K5 LH Drop Kerb (H 1119)' },
          { len: 750, h0: 200, h1: 150, bx0: 25, by0: 50, bx1: 0, by1: 0, label: 'Type K6 LH Drop Kerb (H 1119)' },
          { len: 1000, h0: 150, h1: 150, bx0: 0, by0: 0, bx1: 0, by1: 0, label: 'Type K7 Centre Drop Kerb (H 1119)' },
          { len: 750, h0: 150, h1: 200, bx0: 0, by0: 0, bx1: 25, by1: 50, label: 'Type K8 RH Drop Kerb (H 1119)' },
          { len: 750, h0: 200, h1: 250, bx0: 25, by0: 50, bx1: 25, by1: 100, label: 'Type K9 RH Drop Kerb (H 1119)' },
          { len: 600, h0: 250, h1: 250, bx0: 25, by0: 100, bx1: 25, by1: 100, label: 'Type K1 End Kerb' },
        ];
        const total = seq.reduce((s, a) => s + a.len + gap, -gap);
        let cur = -total / 2;
        for (const u of seq) {
          addLoftedKerbMm(group, cur, u.len, u.h0, u.h1, u.bx0, u.by0, u.bx1, u.by1, 125, mat, u.label, 15, 15);
          cur += u.len + gap;
        }
        return { group, dimensionsMm: { length: Math.round(total), width: 125, height: 250 }, summary: 'H 1119 Double Drop Run · K1–K5–K6–K7–K8–K9–K1 (250→150→250)' };
      }

      // Default: H 1134 pedestrian crossing drop kerb run
      const seq = [
        { len: 600, h0: 250, h1: 250, bx0: 25, by0: 100, bx1: 25, by1: 100, label: 'Type K1 End Kerb' },
        { len: 825, h0: 250, h1: 195, bx0: 25, by0: 100, bx1: 25, by1: 55, label: 'Type K10 LH Drop Kerb (H 1134)' },
        { len: 825, h0: 195, h1: 140, bx0: 25, by0: 55, bx1: 0, by1: 0, label: 'Type K11 LH Drop Kerb (H 1134)' },
        { len: 1250, h0: 140, h1: 140, bx0: 0, by0: 0, bx1: 0, by1: 0, label: 'Type K12 Centre Drop Kerb (H 1134)' },
        { len: 825, h0: 140, h1: 195, bx0: 0, by0: 0, bx1: 25, by1: 55, label: 'Type K13 RH Drop Kerb (H 1134)' },
        { len: 825, h0: 195, h1: 250, bx0: 25, by0: 55, bx1: 25, by1: 100, label: 'Type K14 RH Drop Kerb (H 1134)' },
        { len: 600, h0: 250, h1: 250, bx0: 25, by0: 100, bx1: 25, by1: 100, label: 'Type K1 End Kerb' },
      ];
      const total = seq.reduce((s, a) => s + a.len + gap, -gap);
      let cur = -total / 2;
      for (const u of seq) {
        addLoftedKerbMm(group, cur, u.len, u.h0, u.h1, u.bx0, u.by0, u.bx1, u.by1, 125, mat, u.label, 15, 15);
        cur += u.len + gap;
      }
      return { group, dimensionsMm: { length: Math.round(total), width: 125, height: 250 }, summary: 'H 1134 Pedestrian Drop Run · K1–K10–K11–K12–K13–K14–K1 (250→140→250)' };
    },
  },

  {
    id: 'h1117b',
    drawingNo: 'H 1117B / H 1134',
    hasOwnPavement: true,
    title: 'Pedestrian Crossing Dropped Kerb & Tactile Ramp',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1117b.pdf',
    description: 'Designated pedestrian crossing dropped kerb and ramped footway arrangement per H 1117B with H 1134 K10–K14 drop kerbs (15mm upstand above road channel), 1650mm side ramps, 1:12 max footway gradient, 600mm yellow hazard warning tactile strip, and crossing edge studs.',
    specs: {
      steel: 'Stainless Steel / Cast Stud Markers along Crossing Edges',
      concrete: 'Grade 30/20 Precast Kerbs (H 1134) & Footway Slab',
      finish: 'Yellow Hazard Warning Tactile Blister Tiles (600mm deep, 300mm setback)',
      notes: 'Crossing width ≥2500mm; ramp wings 1650mm; kerb upstand 15mm above road channel.',
    },
    params: [
      { key: 'crossingW', label: 'Crossing Width', type: 'range', min: 2500, max: 4000, step: 250, default: 2500, unit: 'mm' },
      { key: 'footwayD', label: 'Footway Depth', type: 'range', min: 2100, max: 3600, step: 100, default: 2800, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const cw = Number(params.crossingW) || 2500;
      const fwD = Number(params.footwayD) || 2800;
      const rampW = 1650; // H 1117B
      const wingEndW = 1000;
      const totalL = cw + rampW * 2 + wingEndW * 2;
      const roadD = 1200;
      const roadY = 0;
      const kerbTopNormal = 125; // K1 exposed above road channel
      const kerbTopDrop = 15; // H 1117B: 15mm above road channel
      const kerbEmbed = 125;
      const fwSlope = 0.03; // 3% back-to-front crossfall on normal footway
      const rampGrad = 1 / 12; // Fixed 1:12 pedestrian crossing ramp gradient (H 1117B)
      // Exact intersection of 1:12 ramp (from 15mm at z=0) with 3% normal footway (from 125mm at z=0):
      // 15 + d/12 = 125 + 0.03*d => d = 110 / (1/12 - 0.03) = 2062.5mm
      const rampD = Math.min(fwD, Math.round((kerbTopNormal - kerbTopDrop) / (rampGrad - fwSlope)));
      const yRampBack = kerbTopNormal + rampD * fwSlope; // Exact match with 3% footway at z = -rampD

      // Unified H 1101F bituminous pavement cross-section (40+65+175 + 20mm 45° mortar + 150mm 20/20 foundation + 150mm 45° ramp-down sub-base & subgrade)
      const paveInfo = buildH1101FCrossSection(group, mats, {
        lengthMm: totalL,
        roadWidthMm: roadD,
        wearingMm: 40,
        baseCourseMm: 65,
        roadBaseMm: 175,
        subBaseMm: 150,
        kerbBackZMm: 0,
        roadTopYMm: roadY,
        includeFootway: false,
        includeSubgrade: true,
        includeKerbs: false,
        includeKerbBacking: false,
      });
      const foundTopY = -145;
      const foundBotY = -295;
      const fwSlabThk = 75; // H 1104C concrete footway thickness (keeps solid 85mm backing behind K12!)
      const fwSubThk = 100; // H 1103G/H 1104C footway granular sub-base above continuous road sub-base
      const backingMat = mats.mortarBed || mats.concreteExposed;
      const pedSubBaseMat = new THREE.MeshStandardMaterial({ color: 0x8b7e6a, roughness: 0.96, userData: { materialLabel: 'Granular Sub-Base (RD/GN/042, H 1101F)' } });
      const pedFillMat = new THREE.MeshStandardMaterial({ color: 0x5c4a3a, roughness: 0.98, userData: { materialLabel: 'Compacted Formation / Subgrade (H 1101F)' } });

      // Kerbline (z = 0..125, back at z=0, front at z=125, bottom sits flush on mortar bed y = -125)
      const kerbDefs = [
        { x: -totalL / 2, len: wingEndW, h0: 250, h1: 250, b0x: 25, b0y: 100, b1x: 25, b1y: 100, lbl: 'Type K1 Kerb' },
        { x: -cw / 2 - rampW, len: rampW / 2, h0: 250, h1: 195, b0x: 25, b0y: 100, b1x: 25, b1y: 55, lbl: 'Type K10 Drop Kerb (H 1134)' },
        { x: -cw / 2 - rampW / 2, len: rampW / 2, h0: 195, h1: 140, b0x: 25, b0y: 55, b1x: 0, b1y: 0, lbl: 'Type K11 Drop Kerb (H 1134)' },
        { x: -cw / 2, len: cw, h0: 140, h1: 140, b0x: 0, b0y: 0, b1x: 0, b1y: 0, lbl: 'Type K12 Flush Kerb (15mm upstand)' },
        { x: cw / 2, len: rampW / 2, h0: 140, h1: 195, b0x: 0, b0y: 0, b1x: 25, b1y: 55, lbl: 'Type K13 Drop Kerb (H 1134)' },
        { x: cw / 2 + rampW / 2, len: rampW / 2, h0: 195, h1: 250, b0x: 25, b0y: 55, b1x: 25, b1y: 100, lbl: 'Type K14 Drop Kerb (H 1134)' },
        { x: cw / 2 + rampW, len: wingEndW, h0: 250, h1: 250, b0x: 25, b0y: 100, b1x: 25, b1y: 100, lbl: 'Type K1 Kerb' },
      ];
      const kerbGroup = new THREE.Group();
      kerbGroup.position.y = mm(-kerbEmbed);
      for (const k of kerbDefs) {
        addLoftedKerbMm(kerbGroup, k.x, k.len - 2, k.h0, k.h1, k.b0x, k.b0y, k.b1x, k.b1y, 125, mats.concreteExposed, k.lbl, 15, 15);
      }
      group.add(kerbGroup);

      // Ramped footway slabs behind kerb — fixed 1:12 gradient (rampD ≈ 2063mm), normal 3% footway strip continues behind!
      const backY = kerbTopNormal + fwD * fwSlope; // 3% back-to-front crossfall at z = -fwD
      const zBackEdge = -150; // backing occupies z = -150..0, sub-base + formation fill occupy z = -fwD..-150
      const footMat = mats.blockPaving || mats.concreteExposed;
      const lerp = (a, b, t) => a + (b - a) * t;
      const addFootwayZone = (x0, x1, zB, zF, yBL, yBR, yFL, yFR, mat, name, label, ridgeDiag = 'BL_FR') => {
        const spanZ = zF - zB;
        if (spanZ <= 0) return;
        // 1. Continuous footway / ramp concrete slab (uniform fwSlabThk)
        addTaperedBandMm(group, x0, x1, zB, zF, yBL, yBR, yFL, yFR, yBL - fwSlabThk, yBR - fwSlabThk, yFL - fwSlabThk, yFR - fwSlabThk, mat, name, label, ridgeDiag);
        if (zF === 0) {
          const t = Math.abs(zBackEdge) / spanZ;
          const yMidL = lerp(yFL, yBL, t);
          const yMidR = lerp(yFR, yBR, t);
          // 2. Grade 20/20 concrete kerb backing (z = -150..0, y = -145 up to slab underside — ZERO poke-through!)
          addTaperedBandMm(
            group, x0, x1, zBackEdge, 0,
            yMidL - fwSlabThk, yMidR - fwSlabThk, yFL - fwSlabThk, yFR - fwSlabThk,
            foundTopY, foundTopY, foundTopY, foundTopY,
            backingMat, `backing_${name}`, '20/20 Concrete Backing (flush under slab, H 1101F)',
            ridgeDiag, 'Grade 20/20 Concrete Backing (H 1101F)'
          );
          // 3. Footway granular sub-base (z = zB..-150, 100mm thick beneath slab)
          addTaperedBandMm(
            group, x0, x1, zB, zBackEdge,
            yBL - fwSlabThk, yBR - fwSlabThk, yMidL - fwSlabThk, yMidR - fwSlabThk,
            yBL - fwSlabThk - fwSubThk, yBR - fwSlabThk - fwSubThk, yMidL - fwSlabThk - fwSubThk, yMidR - fwSlabThk - fwSubThk,
            pedSubBaseMat, `subbase_${name}`, 'Granular Sub-Base (100mm footway, H 1101F/1104C)',
            ridgeDiag, 'Granular Sub-Base (RD/GN/042, H 1101F)'
          );
          // 4. Compacted formation fill (z = zB..-150, down to foundBotY = -295)
          addTaperedBandMm(
            group, x0, x1, zB, zBackEdge,
            yBL - fwSlabThk - fwSubThk, yBR - fwSlabThk - fwSubThk, yMidL - fwSlabThk - fwSubThk, yMidR - fwSlabThk - fwSubThk,
            foundBotY, foundBotY, foundBotY, foundBotY,
            pedFillMat, `fill_${name}`, 'Compacted Formation Fill beneath Footway (H 1101F)',
            ridgeDiag, 'Compacted Formation / Subgrade (H 1101F)'
          );
        } else {
          // Rear normal 3% footway strip strictly behind z = -rampD (no kerb backing overlap)
          addTaperedBandMm(
            group, x0, x1, zB, zF,
            yBL - fwSlabThk, yBR - fwSlabThk, yFL - fwSlabThk, yFR - fwSlabThk,
            yBL - fwSlabThk - fwSubThk, yBR - fwSlabThk - fwSubThk, yFL - fwSlabThk - fwSubThk, yFR - fwSlabThk - fwSubThk,
            pedSubBaseMat, `subbase_${name}`, 'Granular Sub-Base (100mm footway, H 1101F/1104C)',
            ridgeDiag, 'Granular Sub-Base (RD/GN/042, H 1101F)'
          );
          addTaperedBandMm(
            group, x0, x1, zB, zF,
            yBL - fwSlabThk - fwSubThk, yBR - fwSlabThk - fwSubThk, yFL - fwSlabThk - fwSubThk, yFR - fwSlabThk - fwSubThk,
            foundBotY, foundBotY, foundBotY, foundBotY,
            pedFillMat, `fill_${name}`, 'Compacted Formation Fill beneath Footway (H 1101F)',
            ridgeDiag, 'Compacted Formation / Subgrade (H 1101F)'
          );
        }
      };

      const addFootwaySubOnly = (x0, x1, zB, zF, yBL, yBR, yFL, yFR, name, ridgeDiag = 'BL_FR') => {
        const spanZ = zF - zB;
        const t = Math.abs(zBackEdge) / spanZ;
        const yMidL = lerp(yFL, yBL, t);
        const yMidR = lerp(yFR, yBR, t);
        addTaperedBandMm(
          group, x0, x1, zBackEdge, 0,
          yMidL - fwSlabThk, yMidR - fwSlabThk, yFL - fwSlabThk, yFR - fwSlabThk,
          foundTopY, foundTopY, foundTopY, foundTopY,
          backingMat, `backing_${name}`, '20/20 Concrete Backing (flush under slab, H 1101F)',
          ridgeDiag, 'Grade 20/20 Concrete Backing (H 1101F)'
        );
        addTaperedBandMm(
          group, x0, x1, zB, zBackEdge,
          yBL - fwSlabThk, yBR - fwSlabThk, yMidL - fwSlabThk, yMidR - fwSlabThk,
          yBL - fwSlabThk - fwSubThk, yBR - fwSlabThk - fwSubThk, yMidL - fwSlabThk - fwSubThk, yMidR - fwSlabThk - fwSubThk,
          pedSubBaseMat, `subbase_${name}`, 'Granular Sub-Base (100mm footway, H 1101F/1104C)',
          ridgeDiag, 'Granular Sub-Base (RD/GN/042, H 1101F)'
        );
        addTaperedBandMm(
          group, x0, x1, zB, zBackEdge,
          yBL - fwSlabThk - fwSubThk, yBR - fwSlabThk - fwSubThk, yMidL - fwSlabThk - fwSubThk, yMidR - fwSlabThk - fwSubThk,
          foundBotY, foundBotY, foundBotY, foundBotY,
          pedFillMat, `fill_${name}`, 'Compacted Formation Fill beneath Footway (H 1101F)',
          ridgeDiag, 'Compacted Formation / Subgrade (H 1101F)'
        );
      };

      // Left & right full-depth normal footways (3% fall)
      addFootwayZone(-totalL / 2, -cw / 2 - rampW, -fwD, 0, backY, backY, kerbTopNormal, kerbTopNormal, footMat, 'footway_left', 'Normal Footway Paving');
      addFootwayZone(cw / 2 + rampW, totalL / 2, -fwD, 0, backY, backY, kerbTopNormal, kerbTopNormal, footMat, 'footway_right', 'Normal Footway Paving');
      // Left wing: outer/back half triangle matches normal footway paving (flush, no edge line); inner/front half triangle is sloped ramp!
      addTriSlabMm(group, [-cw / 2 - rampW, yRampBack, -rampD], [-cw / 2, yRampBack, -rampD], [-cw / 2 - rampW, kerbTopNormal, 0], fwSlabThk, footMat, 'footway_wing_flat_left', 'Normal Footway Paving (flush wing triangle)');
      addTriSlabMm(group, [-cw / 2, yRampBack, -rampD], [-cw / 2, kerbTopDrop, 0], [-cw / 2 - rampW, kerbTopNormal, 0], fwSlabThk, mats.concreteExposed, 'ramp_left', 'Ramped Footway Wing (1650mm, 1:12, H 1117B)');
      addFootwaySubOnly(-cw / 2 - rampW, -cw / 2, -rampD, 0, yRampBack, yRampBack, kerbTopNormal, kerbTopDrop, 'ramp_left', 'BR_FL');
      // Right wing: outer/back half triangle matches normal footway paving (flush, no edge line); inner/front half triangle is sloped ramp!
      addTriSlabMm(group, [cw / 2, yRampBack, -rampD], [cw / 2 + rampW, yRampBack, -rampD], [cw / 2 + rampW, kerbTopNormal, 0], fwSlabThk, footMat, 'footway_wing_flat_right', 'Normal Footway Paving (flush wing triangle)');
      addTriSlabMm(group, [cw / 2, yRampBack, -rampD], [cw / 2 + rampW, kerbTopNormal, 0], [cw / 2, kerbTopDrop, 0], fwSlabThk, mats.concreteExposed, 'ramp_right', 'Ramped Footway Wing (1650mm, 1:12, H 1117B)');
      addFootwaySubOnly(cw / 2, cw / 2 + rampW, -rampD, 0, yRampBack, yRampBack, kerbTopDrop, kerbTopNormal, 'ramp_right', 'BL_FR');
      // Centre dropped footway ramp — exact 1:12 gradient meeting normal 3% footway at z = -rampD!
      addFootwayZone(-cw / 2, cw / 2, -rampD, 0, yRampBack, yRampBack, kerbTopDrop, kerbTopDrop, mats.concreteExposed, 'ramp_centre', `Dropped Crossing Ramp (1:12 gradient, ${rampD}mm long, H 1117B)`);
      // Continuous normal 3% footway strip behind the 1:12 ramp (when footway depth > rampD)
      if (fwD > rampD) {
        addFootwayZone(-cw / 2 - rampW, cw / 2 + rampW, -fwD, -rampD, backY, backY, yRampBack, yRampBack, footMat, 'footway_behind_ramp', 'Normal Footway Paving (behind 1:12 ramp)');
      }

      // Crisp grade-break edge lines strictly along the sloped ramp trapezoid (NO outer edge lines on flush wing triangles!)
      addGradeLinesMm(group, [
        [-cw / 2, yRampBack, -rampD, -cw / 2 - rampW, kerbTopNormal, 0],
        [-cw / 2, yRampBack, -rampD, -cw / 2, kerbTopDrop, 0],
        [-cw / 2, yRampBack, -rampD, cw / 2, yRampBack, -rampD],
        [cw / 2, yRampBack, -rampD, cw / 2, kerbTopDrop, 0],
        [cw / 2, yRampBack, -rampD, cw / 2 + rampW, kerbTopNormal, 0],
      ], 0x263242, 3);

      // Hazard warning tactile paving strip (600mm deep, 300mm setback from kerb front z=125 → z=-175..-775, side inset 150mm max)
      const tacTex = createTactileWarningTexture('#e0ad1a', '#b5840b');
      const tacLen = cw - 300;
      const tacDepth = 600;
      if (tacTex) {
        tacTex.repeat.set(tacLen / 600, tacDepth / 600);
      }
      const tacMat = new THREE.MeshStandardMaterial({
        map: tacTex || undefined,
        color: tacTex ? 0xffffff : 0xe0ad1a,
        roughness: 0.72,
        metalness: 0.05,
        userData: { materialLabel: 'Hazard Warning Tactile Tiles/Blocks (H 1117B)' },
      });
      const zTacFront = -175;
      const zTacBack = zTacFront - tacDepth;
      const slope = (yRampBack - kerbTopDrop) / rampD; // exact 1:12 ramp slope
      const yTacFront = kerbTopDrop + Math.abs(zTacFront) * slope + 4;
      const yTacBack = kerbTopDrop + Math.abs(zTacBack) * slope + 4;
      addTaperedSlabMm(group, -tacLen / 2, tacLen / 2, zTacBack, zTacFront, yTacBack, yTacBack, yTacFront, yTacFront, 8, tacMat, 'tactile_warning_strip', 'Hazard Warning Tactile Strip (600mm deep, H 1117B)');

      // Roadway crossing edge studs (2 lines on carriageway, H 1117B)
      for (const sx of [-cw / 2, cw / 2]) {
        for (const sz of [325, 925]) {
          createBoxMm(group, 100, 12, 100, mats.stainlessSteel, {
            x: mm(sx),
            y: mm(roadY + 6),
            z: mm(sz),
            name: 'crossing_stud',
            label: 'Pedestrian Crossing Edge Stud (H 1117B)',
            dimsMm: '100 × 100 × 12 mm',
          });
        }
      }

      group.position.y = mm(paveInfo.totalDepthMm);
      return {
        group,
        dimensionsMm: { length: totalL, width: fwD + roadD + 125, height: paveInfo.totalDepthMm + Math.round(backY) },
        summary: `H 1117B Crossing · ${cw}W × ${fwD}D · 1:12 ramp (${rampD}mm) · 600mm tactile`,
      };
    },
  },

  {
    id: 'h1113c',
    drawingNo: 'H 1113C / H 1114B / H 1115B / H 1116B / H 1136',
    hasOwnPavement: true,
    title: 'Vehicular Run-In, Skew, Petrol Station & Levelled Run-In',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1113c.pdf',
    description: 'Four official HyD vehicular crossing standards: Standard Run-In (H 1113C + H 1114B ducts), Skew Run-In (H 1115B, ≥45° skew wings), Petrol Filling Station Run-In (H 1116B, 6750mm 45° entrance + 1800mm apron + 5000mm 60° exit), and Levelled Run-In (H 1136 Dec 2024, continuous ≥2% footway crossfall & 15% yellow mounting ramp).',
    specs: {
      steel: 'C283 Fabric Reinforcement (2.61 kg/m², H 1113C/1115B/1116B)',
      concrete: 'Grade 40/20 (150mm Run-In Slab) / Grade 30/20 Ramp on 20/20 Backing (H 1136)',
      finish: 'Class U4 Concrete; H 1119 Drop Kerbs (25mm upstand) or Yellow Ramp (H 1136)',
      notes: 'H 1114B ducts encased in Grade 20/20 concrete (min 150mm cover). Skew wing ≥45° (H 1115B).',
    },
    params: [
      {
        key: 'variant',
        label: 'Run-In Standard',
        type: 'select',
        options: [
          { value: 'standard_h1113c', label: 'Standard Run-In (H 1113C + H 1114B Ducts)' },
          { value: 'skew_h1115b', label: 'Skew Run-In (H 1115B — ≥45° Wings)' },
          { value: 'pfs_h1116b', label: 'Petrol Filling Station Run-In (H 1116B)' },
          { value: 'levelled_h1136', label: 'Levelled Run-In (H 1136 — Dec 2024)' },
        ],
        default: 'standard_h1113c',
      },
      {
        key: 'runInW',
        label: 'Run-In Opening Width (L)',
        type: 'range',
        min: 3000,
        max: 6000,
        step: 500,
        default: 3500,
        unit: 'mm',
        showWhen: (p) => p.variant !== 'pfs_h1116b',
      },
      {
        key: 'skewAngle',
        label: 'Skew Angle (≥45°)',
        type: 'range',
        min: 45,
        max: 75,
        step: 5,
        default: 50,
        unit: '°',
        showWhen: (p) => p.variant === 'skew_h1115b',
      },
      {
        key: 'ductOption',
        label: 'Spare Duct Bank (H 1114B)',
        type: 'select',
        options: [
          { value: 'A', label: 'Option A — Stacked (550×500 mm)' },
          { value: 'B', label: 'Option B — Flat (750×200 mm)' },
          { value: 'none', label: 'None' },
        ],
        default: 'A',
        showWhen: (p) => p.variant !== 'levelled_h1136',
      },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const variant = params.variant || 'standard_h1113c';
      const L = Number(params.runInW) || 3500;
      const fwD = 2200;
      const rampWing = 1500;
      const tacW = variant === 'levelled_h1136' ? 600 : 0;
      const sidePad = 600;
      const skewOffset = variant === 'skew_h1115b'
        ? Math.round(fwD / Math.tan(((Number(params.skewAngle) || 50) * Math.PI) / 180))
        : 0;
      const totalL = variant === 'pfs_h1116b'
        ? 1500 + 6750 + 1500 + 1800 + 1500 + 5000 + 1500 + sidePad * 2
        : L + (rampWing + tacW + sidePad) * 2 + skewOffset;
      const roadD = 1200;

      // Unified H 1101F bituminous pavement cross-section (40+65+175 + 20mm 45° mortar + 150mm 20/20 foundation + 150mm 45° ramp-down sub-base & subgrade)
      const paveInfo = buildH1101FCrossSection(group, mats, {
        lengthMm: totalL,
        roadWidthMm: roadD,
        wearingMm: 40,
        baseCourseMm: 65,
        roadBaseMm: 175,
        subBaseMm: 150,
        kerbBackZMm: 0,
        roadTopYMm: 0,
        includeFootway: false,
        includeSubgrade: true,
        includeKerbs: false,
        includeKerbBacking: false,
      });
      const foundTopY = -145;
      const foundBotY = -295;
      const backingMat = mats.mortarBed || mats.concreteExposed;
      const riSubBaseMat = new THREE.MeshStandardMaterial({ color: 0x8b7e6a, roughness: 0.96, userData: { materialLabel: 'Granular Sub-Base (RD/GN/042, H 1101F)' } });
      const riFillMat = new THREE.MeshStandardMaterial({ color: 0x5c4a3a, roughness: 0.98, userData: { materialLabel: 'Compacted Formation / Subgrade (H 1101F)' } });

      // Shared H 1114B Spare uPVC Duct Bank helper (always visible — not gated by Footings toggle)
      const addSpareDuctBank = (encasementTopY) => {
        const ductOpt = params.ductOption || 'A';
        if (ductOpt === 'none') return ductOpt;
        const dz = -fwD / 2;
        const ductMat = mats.pvcDuct || mats.paintedGrey;
        if (ductOpt === 'A') {
          // Stacked Option A: 550W × 500H Grade 20/20 concrete encasement flush beneath footway sub-base
          const cy = encasementTopY - 250;
          createBoxMm(group, totalL, 500, 550, mats.concreteFooting, {
            y: mm(cy),
            z: mm(dz),
            name: 'duct_encasement',
            label: 'Grade 20/20 Duct Encasement (550×500, H 1114B Opt A)',
            dimsMm: `${totalL} × 550 × 500 mm`,
          });
          for (const [dyOff, dzOff, r, lbl] of [
            [115, -135, 50, 'Ø100 uPVC Duct (ATC/CCTV)'],
            [115, 135, 50, 'Ø100 uPVC Duct (ATC/CCTV)'],
            [-105, -135, 75, 'Ø150 uPVC Duct (Power)'],
            [-105, 135, 75, 'Ø150 uPVC Duct (Power)'],
          ]) {
            createCylMm(group, r, r, totalL + 80, ductMat, {
              y: mm(cy + dyOff),
              z: mm(dz + dzOff),
              rz: Math.PI / 2,
              name: 'spare_upvc_duct',
              label: lbl,
            }, 18);
          }
        } else {
          // Flat Option B: 750W × 200H Grade 20/20 concrete encasement flush beneath footway sub-base
          const cy = encasementTopY - 100;
          createBoxMm(group, totalL, 200, 750, mats.concreteFooting, {
            y: mm(cy),
            z: mm(dz),
            name: 'duct_encasement',
            label: 'Grade 20/20 Duct Encasement (750×200, H 1114B Opt B)',
            dimsMm: `${totalL} × 750 × 200 mm`,
          });
          for (const [dzOff, r, lbl] of [
            [-260, 50, 'Ø100 uPVC Duct (ATC/CCTV)'],
            [-110, 50, 'Ø100 uPVC Duct (ATC/CCTV)'],
            [85, 75, 'Ø150 uPVC Duct (Power)'],
            [270, 75, 'Ø150 uPVC Duct (Power)'],
          ]) {
            createCylMm(group, r, r, totalL + 80, ductMat, {
              y: mm(cy),
              z: mm(dz + dzOff),
              rz: Math.PI / 2,
              name: 'spare_upvc_duct',
              label: lbl,
            }, 18);
          }
        }
        return ductOpt;
      };

      if (variant === 'levelled_h1136') {
        const fwFrontY = 125;
        const fwSlope = 0.025; // ≥2% continuous footway crossfall (H 1136)
        const fwBackY = fwFrontY + fwD * fwSlope;
        const kerbFrontZ = 125; // Flush with Type K1 kerb front face & carriageway edge — ZERO protrusion!
        // Exact intersection of 15% ramp (25mm at z=125) with 2.5% footway (125mm at z=0):
        // 25 + 0.15*(125 - z) = 125 + 0.025*(-z) => z = -650mm, y = 141.25mm
        const rampBackZ = -650;
        const rampBackY = fwFrontY + Math.abs(rampBackZ) * fwSlope; // 141.25mm
        const rampDepth = kerbFrontZ - rampBackZ; // 775mm
        const rampHalf = L / 2;
        const leftKerbEnd = -rampHalf - rampWing;
        const rightKerbStart = rampHalf + rampWing;
        const fwYAt = (z) => fwFrontY + Math.max(0, -z) * fwSlope;

        // Normal footway left & right (extend to z=0 behind Type K1 kerbs)
        addTaperedSlabMm(group, -totalL / 2, leftKerbEnd, -fwD, 0, fwBackY, fwBackY, fwFrontY, fwFrontY, 150, mats.concreteExposed, 'levelled_footway_left', 'Continuous Levelled Footway (≥2% fall, H 1136)');
        addTaperedSlabMm(group, rightKerbStart, totalL / 2, -fwD, 0, fwBackY, fwBackY, fwFrontY, fwFrontY, 150, mats.concreteExposed, 'levelled_footway_right', 'Continuous Levelled Footway (≥2% fall, H 1136)');
        // Central continuous footway slab behind the ramp zone (z = -fwD .. rampBackZ)
        addTaperedSlabMm(group, leftKerbEnd, rightKerbStart, -fwD, rampBackZ, fwBackY, fwBackY, rampBackY, rampBackY, 150, mats.concreteExposed, 'levelled_footway_centre', 'Continuous Levelled Footway (≥2% fall, H 1136)');

        // Grade 20/20 concrete kerb backing (z = -150..0, sitting flush on concrete foundation y = -145)
        const leftLen = totalL / 2 + leftKerbEnd;
        const rightLen = totalL / 2 - rightKerbStart;
        createBoxMm(group, leftLen, 120, 150, backingMat, {
          x: mm(-totalL / 2 + leftLen / 2),
          y: mm(foundTopY + 60),
          z: mm(-75),
          name: 'kerb_backing_left',
          label: '20/20 Concrete Backing (150×120mm, H 1101F)',
          materialName: 'Grade 20/20 Concrete Backing (H 1101F)',
        });
        createBoxMm(group, rightLen, 120, 150, backingMat, {
          x: mm(rightKerbStart + rightLen / 2),
          y: mm(foundTopY + 60),
          z: mm(-75),
          name: 'kerb_backing_right',
          label: '20/20 Concrete Backing (150×120mm, H 1101F)',
          materialName: 'Grade 20/20 Concrete Backing (H 1101F)',
        });
        // Flush 20mm Grade 20/20 levelling bed between foundation top (-145) and yellow ramp base (-125) over z = -150..0
        createBoxMm(group, rightKerbStart - leftKerbEnd, 20, 150, backingMat, {
          x: mm(0),
          y: mm(foundTopY + 10),
          z: mm(-75),
          name: 'ramp_concrete_bed_pad',
          label: '20/20 Concrete Ramp Bedding (H 1101F)',
          materialName: 'Grade 20/20 Concrete Foundation (H 1101F)',
        });

        // Footway granular sub-base (100mm) + compacted formation fill down to continuous H 1101F sub-base top (-295)
        const zBackEdge = -150;
        const fwMidY = fwYAt(zBackEdge);
        const addLevelledSubFill = (x0, x1, zB, zF, sTopB, sTopF, nameSfx, subThk = 100) => {
          addTaperedBandMm(
            group, x0, x1, zB, zF,
            sTopB, sTopB, sTopF, sTopF,
            sTopB - subThk, sTopB - subThk, sTopF - subThk, sTopF - subThk,
            riSubBaseMat, `footway_sub_base_${nameSfx}`, 'Granular Sub-Base (100mm, H 1101F/1136)',
            'BL_FR', 'Granular Sub-Base (RD/GN/042, H 1101F)'
          );
          addTaperedBandMm(
            group, x0, x1, zB, zF,
            sTopB - subThk, sTopB - subThk, sTopF - subThk, sTopF - subThk,
            foundBotY, foundBotY, foundBotY, foundBotY,
            riFillMat, `footway_fill_${nameSfx}`, 'Compacted Formation Fill beneath Footway (H 1101F)',
            'BL_FR', 'Compacted Formation / Subgrade (H 1101F)'
          );
        };
        addLevelledSubFill(-totalL / 2, leftKerbEnd, -fwD, zBackEdge, fwBackY - 150, fwMidY - 150, 'left');
        addLevelledSubFill(rightKerbStart, totalL / 2, -fwD, zBackEdge, fwBackY - 150, fwMidY - 150, 'right');
        addLevelledSubFill(leftKerbEnd, rightKerbStart, -fwD, rampBackZ, fwBackY - 150, rampBackY - 150, 'centre');
        // Sub-base & formation fill directly under yellow ramp + flared concrete infills (z = -650..-150, top = -125)
        addLevelledSubFill(leftKerbEnd, rightKerbStart, rampBackZ, zBackEdge, -125, -125, 'ramp');

        // Normal K1 kerbs left & right — front face at z = +125mm, bottom flush on mortar bed y = -125mm!
        const kerbY0 = -125;
        addLoftedKerbMm(group, -totalL / 2, leftLen, 250, 250, 25, 100, 25, 100, 125, mats.concreteExposed, 'Type K1 Kerb');
        addLoftedKerbMm(group, rightKerbStart, rightLen, 250, 250, 25, 100, 25, 100, 125, mats.concreteExposed, 'Type K1 Kerb');
        group.children.slice(-2).forEach((c) => { c.position.y = mm(kerbY0); });

        // Yellow-coloured concrete vehicle mounting ramp + flared trapezoidal side transitions matching K1 kerb (H 1136)
        const yellowRampMat = new THREE.MeshStandardMaterial({
          color: 0xe6b81e,
          roughness: 0.72,
          metalness: 0.04,
          userData: { materialLabel: 'Yellow Coloured Grade 30/20 Concrete Ramp (H 1136)' },
        });
        // Solid flat-bottom centre 15% ramp (strictly behind kerbline z = -650..+125, bottom flush on mortar bed y = -125!)
        extrudeProfileAlongXMm(group, [
          [rampBackZ, -125],
          [kerbFrontZ, -125],
          [kerbFrontZ, 25],
          [rampBackZ, rampBackY],
        ], L, yellowRampMat, {
          name: 'vehicle_ramp_centre',
          label: '15% Yellow Concrete Vehicle Mounting Ramp (behind kerbline, H 1136)',
          dimsMm: `${L} × ${rampDepth} mm (15% fall)`,
        });

        // Exact trapezoidal transition ramps (outer edge matches K1 kerb z=0..125, y=-125..+125 w/ 25×100 batter; inner matches yellow ramp z=-650..125)
        const buildK1Transition = (side) => {
          const k1EndProf = sampleKerbProfilePts(250, 125, 25, 100, 15, 15, 5); // bottom=0..top=250
          const k1Shift = k1EndProf.map(([pz, py]) => [pz, py - 125]); // [z, y] z=0..125, y=-125..+125 (EXACT K1 match!)
          const rampEndProf = k1Shift.map(([pz]) => {
            const t = pz / 125;
            const zMapped = rampBackZ + t * (kerbFrontZ - rampBackZ);
            const yTop = rampBackY - t * (rampBackY - 25);
            return [zMapped, yTop];
          });
          rampEndProf[0] = [rampBackZ, -125];
          rampEndProf[1] = [kerbFrontZ, -125];
          const x0 = side === -1 ? leftKerbEnd : rampHalf;
          const x1 = side === -1 ? -rampHalf : rightKerbStart;
          const sProf = side === -1 ? k1Shift : rampEndProf;
          const eProf = side === -1 ? rampEndProf : k1Shift;
          const tGeo = createLoftedKerbGeo(sProf, eProf, x0, x1);
          addMesh(group, tGeo, yellowRampMat, {
            name: side === -1 ? 'vehicle_ramp_left' : 'vehicle_ramp_right',
            label: 'Yellow Trapezoidal Transition Ramp (1500mm, H 1136)',
            dimsMm: `1500 × 125→${rampDepth} mm`,
            materialName: 'Yellow Coloured Grade 30/20 Concrete Ramp (H 1136)',
          });

          // Matching solid triangular concrete footway infill directly behind the trapezoidal yellow ramp edge (bottom flush at y = -125!)
          const xOut = side === -1 ? leftKerbEnd : rightKerbStart;
          const xIn = side === -1 ? -rampHalf : rampHalf;
          const triBot = -125; // sits flush on sub-base / bedding pad (-125) with zero internal void!
          const verts = [
            // Top triangle (flush with continuous 2.5% footway!)
            [mm(xOut), mm(rampBackY), mm(rampBackZ)],
            [mm(xIn), mm(rampBackY), mm(rampBackZ)],
            [mm(xOut), mm(fwFrontY), mm(0)],
            // Bottom triangle
            [mm(xOut), mm(triBot), mm(rampBackZ)],
            [mm(xIn), mm(triBot), mm(rampBackZ)],
            [mm(xOut), mm(triBot), mm(0)],
          ];
          const triIdx = side === 1
            ? [0, 1, 2, 3, 5, 4, 0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 2, 3, 0]
            : [0, 2, 1, 3, 4, 5, 0, 4, 3, 0, 1, 4, 1, 5, 4, 1, 2, 5, 2, 3, 5, 2, 0, 3];
          const fGeo = new THREE.BufferGeometry();
          fGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts.flat(), 3));
          fGeo.setIndex(triIdx);
          fGeo.computeVertexNormals();
          addMesh(group, fGeo, mats.concreteExposed, {
            name: side === -1 ? 'footway_flare_infill_left' : 'footway_flare_infill_right',
            label: 'Continuous Footway Flare Infill (H 1136)',
          });
        };
        buildK1Transition(-1);
        buildK1Transition(1);

        // Crisp grade-break edge lines along trapezoidal flare, ramp back, and opening transitions (H 1136)
        addGradeLinesMm(group, [
          [leftKerbEnd, fwFrontY, 0, -rampHalf, rampBackY, rampBackZ],
          [-rampHalf, rampBackY, rampBackZ, rampHalf, rampBackY, rampBackZ],
          [rampHalf, rampBackY, rampBackZ, rightKerbStart, fwFrontY, 0],
          [-rampHalf, rampBackY, rampBackZ, -rampHalf, 25, kerbFrontZ],
          [rampHalf, rampBackY, rampBackZ, rampHalf, 25, kerbFrontZ],
        ], 0x263242, 3);

        // Black directional arrows on yellow ramp (per H 1136 Road Markings, flush on exact 15% slope)
        const nArrows = Math.max(2, Math.round(L / 1300));
        const slopeAng = Math.atan(0.15);
        for (let i = 0; i < nArrows; i++) {
          const ax = -rampHalf + 450 + ((L - 900) * i) / Math.max(1, nArrows - 1);
          const triShape = new THREE.Shape();
          triShape.moveTo(mm(-180), mm(-180));
          triShape.lineTo(mm(180), mm(-180));
          triShape.lineTo(0, mm(180));
          triShape.closePath();
          const triGeo = new THREE.ExtrudeGeometry(triShape, { depth: mm(4), bevelEnabled: false });
          triGeo.rotateX(-Math.PI / 2 + slopeAng);
          const arrowZ = (rampBackZ + kerbFrontZ) / 2;
          const arrowY = 25 + 0.15 * (kerbFrontZ - arrowZ);
          addMesh(group, triGeo, mats.paintedBlack, {
            x: mm(ax),
            y: mm(arrowY + 0.5),
            z: mm(arrowZ),
            name: 'ramp_arrow_marking',
            label: 'Black Coloured Arrow Marking (H 1136)',
          });
        }

        // Flanking 600mm warning tactile strips running across footway (H 1136 Plan)
        const tacTex = createTactileWarningTexture('#e0ad1a', '#b5840b');
        if (tacTex) tacTex.repeat.set(1, (fwD - 200) / 600);
        const tacMat = new THREE.MeshStandardMaterial({
          map: tacTex || undefined,
          color: tacTex ? 0xffffff : 0xe0ad1a,
          roughness: 0.72,
          userData: { materialLabel: 'Warning Tactile Tile/Block (600mm wide, H 1136)' },
        });
        for (const side of [-1, 1]) {
          const tx = side * (rampHalf + rampWing + tacW / 2);
          addTaperedSlabMm(group, tx - 300, tx + 300, -fwD + 100, -100, fwYAt(-fwD + 100) + 6, fwYAt(-fwD + 100) + 6, fwYAt(-100) + 6, fwYAt(-100) + 6, 8, tacMat, 'warning_tactile_band', '600mm Warning Tactile Strip (H 1136)');
        }

        group.position.y = mm(paveInfo.totalDepthMm);
        return {
          group,
          dimensionsMm: { length: totalL, width: fwD + roadD + 125, height: paveInfo.totalDepthMm + Math.round(fwBackY) },
          summary: `H 1136 Levelled Run-In · ${L}W · H 1101F unified sub-layers · 15% yellow ramp`,
        };
      }

      // Helper to lay down a skewed or orthogonal H 1113C/1115B/1116B run-in bay along the unified H 1101F pavement
      const fwFrontY = 125;
      const runFrontY = 25; // Matches H 1119 K7 centre drop kerb (150mm tall at 125mm embedment → 25mm upstand)
      const fwBackY = fwFrontY + fwD * 0.03;
      const runBackY = fwBackY; // Back of footway at same grade line throughout
      const zBackEdge = -150;
      const riSlabThk = 150; // Grade 40/20 concrete slab
      const riSubThk = 150;  // 150mm granular sub-base above continuous road sub-base
      const lerp = (a, b, t) => a + (b - a) * t;
      const riFootMat = mats.blockPaving || mats.concreteExposed;
      const addRunInSubOnly = (x0, x1, yBL, yBR, yFL, yFR, name, ridgeDiag = 'BL_FR') => {
        const t = Math.abs(zBackEdge) / fwD;
        const yMidL = lerp(yFL, yBL, t);
        const yMidR = lerp(yFR, yBR, t);
        addTaperedBandMm(
          group, x0, x1, zBackEdge, 0,
          yMidL - riSlabThk, yMidR - riSlabThk, yFL - riSlabThk, yFR - riSlabThk,
          foundTopY, foundTopY, foundTopY, foundTopY,
          backingMat, `backing_${name}`, '20/20 Concrete Backing (flush under slab, H 1101F)',
          ridgeDiag, 'Grade 20/20 Concrete Backing (H 1101F)'
        );
        addTaperedBandMm(
          group, x0, x1, -fwD, zBackEdge,
          yBL - riSlabThk, yBR - riSlabThk, yMidL - riSlabThk, yMidR - riSlabThk,
          yBL - riSlabThk - riSubThk, yBR - riSlabThk - riSubThk, yMidL - riSlabThk - riSubThk, yMidR - riSlabThk - riSubThk,
          riSubBaseMat, `sub_base_${name}`, '150mm Granular Sub-Base (H 1101F/1113C)',
          ridgeDiag, 'Granular Sub-Base (RD/GN/042, H 1101F)'
        );
        addTaperedBandMm(
          group, x0, x1, -fwD, zBackEdge,
          yBL - riSlabThk - riSubThk, yBR - riSlabThk - riSubThk, yMidL - riSlabThk - riSubThk, yMidR - riSlabThk - riSubThk,
          foundBotY, foundBotY, foundBotY, foundBotY,
          riFillMat, `fill_${name}`, 'Compacted Formation Fill beneath Footway (H 1101F)',
          ridgeDiag, 'Compacted Formation / Subgrade (H 1101F)'
        );
      };

      const addRunInZone = (x0, x1, yBL, yBR, yFL, yFR, mat, name, label, ridgeDiag = 'BL_FR') => {
        addTaperedBandMm(group, x0, x1, -fwD, 0, yBL, yBR, yFL, yFR, yBL - riSlabThk, yBR - riSlabThk, yFL - riSlabThk, yFR - riSlabThk, mat, name, label, ridgeDiag);
        addRunInSubOnly(x0, x1, yBL, yBR, yFL, yFR, name, ridgeDiag);
      };

      // Skew / Petrol Filling Station Run-In (H 1115B & H 1116B)
      if (variant === 'skew_h1115b' || variant === 'pfs_h1116b') {
        const kGap = 2;
        const kerbG = new THREE.Group();
        kerbG.position.y = mm(-125);
        const addDropKerbBay = (xFrontStart, xFrontEnd) => {
          const wStart = xFrontStart - 1500;
          const wEnd = xFrontEnd + 1500;
          const openLen = xFrontEnd - xFrontStart;
          addLoftedKerbMm(kerbG, wStart, 750 - kGap, 250, 200, 25, 100, 25, 50, 125, mats.concreteExposed, 'Type K5 LH Drop Kerb (H 1119)', 15, 15);
          addLoftedKerbMm(kerbG, wStart + 750, 750 - kGap, 200, 150, 25, 50, 0, 0, 125, mats.concreteExposed, 'Type K6 LH Drop Kerb (H 1119)', 15, 15);
          const nK7 = Math.max(1, Math.round(openLen / 1000));
          const k7Len = openLen / nK7;
          for (let i = 0; i < nK7; i++) {
            addLoftedKerbMm(kerbG, xFrontStart + i * k7Len, k7Len - kGap, 150, 150, 0, 0, 0, 0, 125, mats.concreteExposed, 'Type K7 Centre Drop Kerb (H 1119)', 15, 15);
          }
          addLoftedKerbMm(kerbG, xFrontEnd, 750 - kGap, 150, 200, 0, 0, 25, 50, 125, mats.concreteExposed, 'Type K8 RH Drop Kerb (H 1119)', 15, 15);
          addLoftedKerbMm(kerbG, xFrontEnd + 750, 750 - kGap, 200, 250, 25, 50, 25, 100, 125, mats.concreteExposed, 'Type K9 RH Drop Kerb (H 1119)', 15, 15);
          return [wStart, wEnd];
        };

        // Skew trapezoidal concrete apron helper (uses quad split into 2 flush triangles for any skew angle)
        const addSkewRunInBay = (xFrontStart, xFrontEnd, xBackStart, xBackEnd, tag) => {
          const wStart = xFrontStart - 1500;
          const wEnd = xFrontEnd + 1500;
          // Sub-base & backing across full bay span
          addRunInSubOnly(wStart, wEnd, fwBackY, fwBackY, runFrontY, runFrontY, `${tag}_sub`);
          // Concrete centre skew slab (parallelogram/trapezoid from xFrontStart..xFrontEnd at z=0 to xBackStart..xBackEnd at z=-fwD)
          addTriSlabMm(group, [xBackStart, runBackY, -fwD], [xBackEnd, runBackY, -fwD], [xFrontEnd, runFrontY, 0], riSlabThk, mats.concreteExposed, `${tag}_slab_a`, `150mm Grade 40/20 Run-In Slab (${tag})`);
          addTriSlabMm(group, [xBackStart, runBackY, -fwD], [xFrontEnd, runFrontY, 0], [xFrontStart, runFrontY, 0], riSlabThk, mats.concreteExposed, `${tag}_slab_b`, `150mm Grade 40/20 Run-In Slab (${tag})`);
          // Left wing: sloped inner triangle + flush footway outer triangle
          addTriSlabMm(group, [wStart, fwBackY, -fwD], [xBackStart, runBackY, -fwD], [wStart, fwFrontY, 0], riSlabThk, riFootMat, `${tag}_fw_wing_l`, 'Normal Footway Paving (flush)');
          addTriSlabMm(group, [xBackStart, runBackY, -fwD], [xFrontStart, runFrontY, 0], [wStart, fwFrontY, 0], riSlabThk, mats.concreteExposed, `${tag}_wing_l`, '1500mm Run-In Wing Slab');
          // Right wing: sloped inner triangle + flush footway outer triangle
          addTriSlabMm(group, [xBackEnd, runBackY, -fwD], [wEnd, fwBackY, -fwD], [wEnd, fwFrontY, 0], riSlabThk, riFootMat, `${tag}_fw_wing_r`, 'Normal Footway Paving (flush)');
          addTriSlabMm(group, [xBackEnd, runBackY, -fwD], [wEnd, fwFrontY, 0], [xFrontEnd, runFrontY, 0], riSlabThk, mats.concreteExposed, `${tag}_wing_r`, '1500mm Run-In Wing Slab');
          addGradeLinesMm(group, [
            [xBackStart, runBackY, -fwD, wStart, fwFrontY, 0],
            [xBackStart, runBackY, -fwD, xFrontStart, runFrontY, 0],
            [xBackEnd, runBackY, -fwD, xFrontEnd, runFrontY, 0],
            [xBackEnd, runBackY, -fwD, wEnd, fwFrontY, 0],
          ], 0x263242, 3);
        };

        if (variant === 'skew_h1115b') {
          // Keep right wing & entrance cleanly non-overlapping across 45°–75° by setting right wing back edge to xBE
          const xFS = -L / 2 - skewOffset / 2;
          const xFE = xFS + L;
          const xBS = xFS + skewOffset;
          const xBE = xFE + skewOffset;
          const [wS, wE] = addDropKerbBay(xFS, xFE);
          addLoftedKerbMm(kerbG, -totalL / 2, wS + totalL / 2 - kGap, 250, 250, 25, 100, 25, 100, 125, mats.concreteExposed, 'Type K1 Kerb (H 1118A)', 15, 15);
          addLoftedKerbMm(kerbG, wE, totalL / 2 - wE, 250, 250, 25, 100, 25, 100, 125, mats.concreteExposed, 'Type K1 Kerb (H 1118A)', 15, 15);
          addRunInZone(-totalL / 2, wS, fwBackY, fwBackY, fwFrontY, fwFrontY, riFootMat, 'fw_left', 'Normal Footway Paving');
          const rightTopX = Math.max(wE, xBE);
          addRunInSubOnly(wS, rightTopX, fwBackY, fwBackY, runFrontY, runFrontY, 'skew_h1115b_sub');
          // Skew concrete centre slab
          addTriSlabMm(group, [xBS, runBackY, -fwD], [xBE, runBackY, -fwD], [xFE, runFrontY, 0], riSlabThk, mats.concreteExposed, 'skew_slab_a', '150mm Grade 40/20 Skew Run-In Slab (H 1115B)');
          addTriSlabMm(group, [xBS, runBackY, -fwD], [xFE, runFrontY, 0], [xFS, runFrontY, 0], riSlabThk, mats.concreteExposed, 'skew_slab_b', '150mm Grade 40/20 Skew Run-In Slab (H 1115B)');
          // Left wing (flush outer footway + sloped inner wing)
          addTriSlabMm(group, [wS, fwBackY, -fwD], [xBS, runBackY, -fwD], [wS, fwFrontY, 0], riSlabThk, riFootMat, 'skew_fw_wing_l', 'Normal Footway Paving (flush)');
          addTriSlabMm(group, [xBS, runBackY, -fwD], [xFS, runFrontY, 0], [wS, fwFrontY, 0], riSlabThk, mats.concreteExposed, 'skew_wing_l', '1500mm Skew Run-In Wing Slab');
          // Right wing (sloped inner triangle + flush outer footway; handles xBE > wE cleanly at 45°)
          addTriSlabMm(group, [xBE, runBackY, -fwD], [wE, fwFrontY, 0], [xFE, runFrontY, 0], riSlabThk, mats.concreteExposed, 'skew_wing_r', '1500mm Skew Run-In Wing Slab');
          addTriSlabMm(group, [xBE, runBackY, -fwD], [totalL / 2, fwBackY, -fwD], [wE, fwFrontY, 0], riSlabThk, riFootMat, 'skew_fw_wing_r_a', 'Normal Footway Paving (flush)');
          addTriSlabMm(group, [totalL / 2, fwBackY, -fwD], [totalL / 2, fwFrontY, 0], [wE, fwFrontY, 0], riSlabThk, riFootMat, 'skew_fw_wing_r_b', 'Normal Footway Paving (flush)');
          addRunInSubOnly(rightTopX, totalL / 2, fwBackY, fwBackY, fwFrontY, fwFrontY, 'fw_right_sub');
          addGradeLinesMm(group, [
            [xBS, runBackY, -fwD, wS, fwFrontY, 0],
            [xBS, runBackY, -fwD, xFS, runFrontY, 0],
            [xBE, runBackY, -fwD, xFE, runFrontY, 0],
            [xBE, runBackY, -fwD, wE, fwFrontY, 0],
          ], 0x263242, 3);
        } else {
          // H 1116B Petrol Filling Station: 6750mm Entrance (45° skew) + 1800mm forecourt apron + 5000mm Exit (60° skew)
          const entLen = 6750;
          const exitLen = 5000;
          const entBackShift = Math.round(fwD); // 45° skew
          const exitBackShift = Math.round(fwD / Math.tan(Math.PI / 3)); // 60° skew
          const xLeftPadEnd = -totalL / 2 + sidePad + 1500;
          const entFS = xLeftPadEnd;
          const entFE = entFS + entLen;
          const entBS = entFS + entBackShift;
          const entBE = entFE;
          const exitFE = totalL / 2 - sidePad - 1500;
          const exitFS = exitFE - exitLen;
          const exitBS = exitFS;
          const exitBE = exitFE - exitBackShift;
          const [entWS, entWE] = addDropKerbBay(entFS, entFE);
          const [exitWS, exitWE] = addDropKerbBay(exitFS, exitFE);
          addLoftedKerbMm(kerbG, -totalL / 2, entWS + totalL / 2 - kGap, 250, 250, 25, 100, 25, 100, 125, mats.concreteExposed, 'Type K1 Kerb (H 1118A)', 15, 15);
          addLoftedKerbMm(kerbG, entWE, exitWS - entWE - kGap, 250, 250, 25, 100, 25, 100, 125, mats.concreteExposed, 'Central 1800mm Forecourt Kerb (150 upstand, H 1116B)', 15, 15);
          addLoftedKerbMm(kerbG, exitWE, totalL / 2 - exitWE, 250, 250, 25, 100, 25, 100, 125, mats.concreteExposed, 'Type K1 Kerb (H 1118A)', 15, 15);
          addRunInZone(-totalL / 2, entWS, fwBackY, fwBackY, fwFrontY, fwFrontY, riFootMat, 'fw_left', 'Normal Footway Paving');
          addSkewRunInBay(entFS, entFE, entBS, entBE, 'pfs_entrance');
          addRunInZone(entWE, exitWS, fwBackY, fwBackY, fwFrontY, fwFrontY, riFootMat, 'fw_forecourt_island', 'Central 1800mm Forecourt Apron (H 1116B)');
          addSkewRunInBay(exitFS, exitFE, exitBS, exitBE, 'pfs_exit');
          addRunInZone(exitWE, totalL / 2, fwBackY, fwBackY, fwFrontY, fwFrontY, riFootMat, 'fw_right', 'Normal Footway Paving');
        }
        group.add(kerbG);
        const ductOpt = addSpareDuctBank(foundBotY);
        const ductH = ductOpt === 'A' ? 500 : ductOpt === 'B' ? 200 : 0;
        const totalDepth = Math.max(paveInfo.totalDepthMm, -foundBotY + ductH);
        group.position.y = mm(totalDepth);
        return {
          group,
          dimensionsMm: { length: totalL, width: fwD + roadD + 125, height: totalDepth + Math.round(fwBackY) },
          summary: variant === 'skew_h1115b'
            ? `H 1115B Skew Run-In · ${L}W · ${params.skewAngle || 50}° skew · H 1119 kerbs · Opt ${ductOpt}`
            : `H 1116B PFS Run-In · 6750 Ent (45°) + 1800 Apron + 5000 Exit (60°) · Opt ${ductOpt}`,
        };
      }

      // Standard Run-In (H 1113C / H 1114B) using exact H 1119 double drop crossing kerbs (K1–K5–K6–K7–K8–K9–K1)
      const wingStart = -L / 2 - rampWing;
      const wingEnd = L / 2 + rampWing;

      addRunInZone(-totalL / 2, wingStart, fwBackY, fwBackY, fwFrontY, fwFrontY, riFootMat, 'footway_left', 'Normal Footway Paving');
      // Left wing: outer/back half triangle matches normal footway paving (flush, no edge line); inner/front half triangle is sloped run-in wing!
      addTriSlabMm(group, [wingStart, fwBackY, -fwD], [-L / 2, runBackY, -fwD], [wingStart, fwFrontY, 0], riSlabThk, riFootMat, 'footway_wing_flat_left', 'Normal Footway Paving (flush wing triangle)');
      addTriSlabMm(group, [-L / 2, runBackY, -fwD], [-L / 2, runFrontY, 0], [wingStart, fwFrontY, 0], riSlabThk, mats.concreteExposed, 'run_in_wing_left', '1500mm Run-In Wing Slab (H 1113C)');
      addRunInSubOnly(wingStart, -L / 2, fwBackY, runBackY, fwFrontY, runFrontY, 'run_in_wing_left', 'BR_FL');
      // Centre run-in slab
      addRunInZone(-L / 2, L / 2, runBackY, runBackY, runFrontY, runFrontY, mats.concreteExposed, 'run_in_slab', '150mm Grade 40/20 Run-In Slab (C283 Mesh, H 1113C)');
      // Right wing: outer/back half triangle matches normal footway paving (flush, no edge line); inner/front half triangle is sloped run-in wing!
      addTriSlabMm(group, [L / 2, runBackY, -fwD], [wingEnd, fwBackY, -fwD], [wingEnd, fwFrontY, 0], riSlabThk, riFootMat, 'footway_wing_flat_right', 'Normal Footway Paving (flush wing triangle)');
      addTriSlabMm(group, [L / 2, runBackY, -fwD], [wingEnd, fwFrontY, 0], [L / 2, runFrontY, 0], riSlabThk, mats.concreteExposed, 'run_in_wing_right', '1500mm Run-In Wing Slab (H 1113C)');
      addRunInSubOnly(L / 2, wingEnd, runBackY, fwBackY, runFrontY, fwFrontY, 'run_in_wing_right');
      addRunInZone(wingEnd, totalL / 2, fwBackY, fwBackY, fwFrontY, fwFrontY, riFootMat, 'footway_right', 'Normal Footway Paving');

      // Crisp grade-break edge lines strictly along the sloped run-in ramp (NO outer edge lines on flush wing triangles!)
      addGradeLinesMm(group, [
        [-L / 2, fwBackY, -fwD, wingStart, fwFrontY, 0],
        [-L / 2, runBackY, -fwD, -L / 2, runFrontY, 0],
        [L / 2, runBackY, -fwD, L / 2, runFrontY, 0],
        [L / 2, fwBackY, -fwD, wingEnd, fwFrontY, 0],
      ], 0x263242, 3);

      // Exact H 1119 Double Drop Crossing Kerbs: K1 → K5 (750) → K6 (750) → K7 (1000 nom. units) → K8 (750) → K9 (750) → K1
      const kerbG = new THREE.Group();
      kerbG.position.y = mm(-125);
      const kGap = 2;
      addLoftedKerbMm(kerbG, -totalL / 2, totalL / 2 + wingStart - kGap, 250, 250, 25, 100, 25, 100, 125, mats.concreteExposed, 'Type K1 Kerb (H 1118A)', 15, 15);
      addLoftedKerbMm(kerbG, wingStart, 750 - kGap, 250, 200, 25, 100, 25, 50, 125, mats.concreteExposed, 'Type K5 LH Drop Kerb (H 1119)', 15, 15);
      addLoftedKerbMm(kerbG, wingStart + 750, 750 - kGap, 200, 150, 25, 50, 0, 0, 125, mats.concreteExposed, 'Type K6 LH Drop Kerb (H 1119)', 15, 15);
      const nK7 = Math.max(1, Math.round(L / 1000));
      const k7Len = L / nK7;
      for (let i = 0; i < nK7; i++) {
        addLoftedKerbMm(kerbG, -L / 2 + i * k7Len, k7Len - kGap, 150, 150, 0, 0, 0, 0, 125, mats.concreteExposed, 'Type K7 Centre Drop Kerb (H 1119)', 15, 15);
      }
      addLoftedKerbMm(kerbG, L / 2, 750 - kGap, 150, 200, 0, 0, 25, 50, 125, mats.concreteExposed, 'Type K8 RH Drop Kerb (H 1119)', 15, 15);
      addLoftedKerbMm(kerbG, L / 2 + 750, 750 - kGap, 200, 250, 25, 50, 25, 100, 125, mats.concreteExposed, 'Type K9 RH Drop Kerb (H 1119)', 15, 15);
      addLoftedKerbMm(kerbG, wingEnd, totalL / 2 - wingEnd, 250, 250, 25, 100, 25, 100, 125, mats.concreteExposed, 'Type K1 Kerb (H 1118A)', 15, 15);
      group.add(kerbG);

      // Optional H 1114B Spare uPVC Duct Bank flush beneath footway formation fill (y = -295, clear of carriageway sub-base/subgrade toe at z = -300)
      const ductOpt = addSpareDuctBank(foundBotY);
      const ductH = ductOpt === 'A' ? 500 : ductOpt === 'B' ? 200 : 0;
      const totalDepth = Math.max(paveInfo.totalDepthMm, -foundBotY + ductH);
      group.position.y = mm(totalDepth);

      return {
        group,
        dimensionsMm: { length: totalL, width: fwD + roadD + 125, height: totalDepth + Math.round(fwBackY) },
        summary: `H 1113C Standard Run-In · ${L}W · H 1101F unified sub-layers · H 1119 · Opt ${ductOpt}`,
      };
    },
  },

  {
    id: 'h1103g',
    drawingNo: 'H 1103G',
    hasOwnPavement: true,
    title: 'Paving Unit Carriageway',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1103g.pdf',
    description: 'HyD H 1103G carriageway paving unit cross-section (Design traffic load <5MSA, E subgrade >50MPa): 80mm interlocking paving blocks, 30mm 85:15 sand-cement bedding, 100mm bituminous or 200mm Grade 40/20 concrete road-base (Note 3), 225mm granular sub-base w/ 150mm shelf & 45° ramp down behind Type K1 kerb, plus adjacent 75mm Grade 30/20 concrete footway.',
    specs: {
      steel: 'Unreinforced Interlocking Paving Unit Carriageway (H 1103G)',
      concrete: 'Grade 30/20 K1 Kerb & 75mm Concrete Footway; Grade 20/20 Foundation (150 min) & Backing (150mm)',
      finish: '80mm Concrete / Clay / Granite Pavers on 85:15 Sand-Cement Bedding (20–30mm)',
      notes: 'Note 3: 100mm bituminous road-base (concrete pavers) or 200mm Grade 40/20 concrete (clay/granite pavers). Adjacent 75mm concrete footway (H 1104C, 3% fall).',
    },
    params: [
      {
        key: 'roadBaseType',
        label: 'Carriageway Road-Base (Note 3)',
        type: 'select',
        options: [
          { value: 'bituminous', label: '100 mm Bituminous (Concrete Pavers)' },
          { value: 'concrete', label: '200 mm Grade 40/20 Concrete (Clay/Granite)' },
        ],
        default: 'bituminous',
      },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const len = 2400;
      const cwayW = 2000;
      const cwayEndZ = 125 + cwayW;
      const isConcBase = params.roadBaseType === 'concrete';
      const cwayBlockH = 80;
      const bedH = 30;
      const baseH = isConcBase ? 200 : 100;
      const subH = 225; // H 1103G Table: carriageway / run-in sub-base
      const mortarH = 20;
      const foundTopY = -125 - mortarH; // -145
      const cwayUpperBot = -(cwayBlockH + bedH + baseH);
      const cwayTotalBot = cwayUpperBot - subH;
      const foundH = Math.max(150, foundTopY - cwayUpperBot);
      const foundBotY = foundTopY - foundH;

      const paverTex = createPaverPatternTexture();
      if (paverTex) paverTex.repeat.set(3, 3);
      const paverMat = new THREE.MeshStandardMaterial({
        map: paverTex || undefined,
        color: isConcBase ? 0xc8a48c : 0xffffff,
        roughness: 0.78,
        userData: { materialLabel: isConcBase ? 'Clay / Granite Paving Units (80mm, H 1103G)' : 'Precast Concrete Paving Units (80mm, H 1103G)' },
      });
      const sandMat = new THREE.MeshStandardMaterial({ color: 0xc2b280, roughness: 0.95, userData: { materialLabel: 'Sand / Sand-Cement Bedding (85:15, 20–30mm)' } });
      const subBaseMat = new THREE.MeshStandardMaterial({ color: 0x7c746b, roughness: 0.95, userData: { materialLabel: 'Granular Sub-Base Material (225mm, H 1103G)' } });
      const subgradeMat = new THREE.MeshStandardMaterial({ color: 0x5c4a3a, roughness: 0.98, userData: { materialLabel: 'Compacted Subgrade' } });
      const backingMat = mats.mortarBed || mats.concreteExposed;
      const sandMortarMat = mats.sandCementMortar || backingMat;
      const roadBaseMat = isConcBase ? mats.concreteExposed : mats.paintedBlack;
      const roadBaseLabel = isConcBase ? '200mm Grade 40/20 Concrete Road-Base (H 1103G Note 3)' : '100mm Bituminous Road-Base (H 1103G Note 3)';

      // Adjacent concrete footway behind Type K1 kerb (H 1104C: 75mm Grade 30/20 + 100mm sub-base + formation fill, 3% fall)
      const fwW = 1200;
      const fwBackY = 125 + fwW * 0.03; // 161mm
      const fwSlabThk = 75;
      const fwMidY = 125 + 150 * 0.03; // 129.5mm at z = -150
      addTaperedSlabMm(group, -len / 2, len / 2, -fwW, 0, fwBackY, fwBackY, 125, 125, fwSlabThk, mats.concreteExposed, 'adj_conc_footway', 'Adjacent Concrete Footway (75mm Grade 30/20, H 1104C)');
      addTaperedSlabMm(group, -len / 2, len / 2, -fwW, -150, fwBackY - fwSlabThk, fwBackY - fwSlabThk, fwMidY - fwSlabThk, fwMidY - fwSlabThk, 100, subBaseMat, 'adj_fw_subbase', '100mm Footway Sub-Base (abutting backing, H 1104C)');
      extrudeProfileAlongXMm(group, [
        [-fwW, foundBotY],
        [-150, foundBotY],
        [-150, fwMidY - fwSlabThk - 100],
        [-fwW, fwBackY - fwSlabThk - 100],
      ], len, subgradeMat, {
        name: 'adj_fw_formation_fill',
        label: 'Compacted Formation Fill beneath Footway',
      });

      // Type K1 kerb + 20mm warm sandy 1:3 mortar bed + solid cool-grey Grade 20/20 foundation & backing (flush under slab)
      addLoftedKerbMm(group, -len / 2, len, 250, 250, 25, 100, 25, 100, 125, mats.concreteExposed, 'Type K1 Kerb / Edge Restraint (H 1103G)');
      group.children[group.children.length - 1].position.y = mm(-125);
      createBoxMm(group, len, mortarH, 125, sandMortarMat, { y: mm(-125 - mortarH / 2), z: mm(62.5), name: 'kerb_mortar_bed', label: '1:3 Sand-Cement Mortar Bed (10–40mm, H 1103G)' });
      createBoxMm(group, len, foundH, 325, backingMat, { y: mm(foundTopY - foundH / 2), z: mm(12.5), name: 'kerb_foundation', label: `20/20 Concrete Foundation (${foundH}mm, H 1103G)` });
      const backH = (125 - fwSlabThk) - foundTopY; // 50 - (-145) = 195mm, flush under slab
      createBoxMm(group, len, backH, 150, backingMat, { y: mm(foundTopY + backH / 2), z: mm(-75), name: 'kerb_backing', label: `20/20 Concrete Backing (150×${backH}mm, H 1103G)` });

      // Carriageway side (80mm pavers + 30mm bed + monolithic road-base + 225mm sub-base w/ 150mm shelf + 45° ramp + subgrade)
      createBoxMm(group, len, cwayBlockH, cwayW, paverMat, { y: mm(-cwayBlockH / 2), z: mm(125 + cwayW / 2), name: 'cway_pavers', label: 'Carriageway Paving Blocks (80mm, H 1103G)' });
      createBoxMm(group, len, bedH, cwayW, sandMat, { y: mm(-cwayBlockH - bedH / 2), z: mm(125 + cwayW / 2), name: 'cway_bedding', label: 'Carriageway Sand / Cement Bedding (30mm)' });
      let curY = -(cwayBlockH + bedH);
      const rbBot = curY - baseH;
      const rbPts = rbBot < foundTopY && curY > foundTopY
        ? [[125, curY], [cwayEndZ, curY], [cwayEndZ, rbBot], [175, rbBot], [175, foundTopY], [125, foundTopY]]
        : [[125, curY], [cwayEndZ, curY], [cwayEndZ, rbBot], [125, rbBot]];
      extrudeProfileAlongXMm(group, rbPts, len, roadBaseMat, {
        name: 'cway_roadbase',
        label: roadBaseLabel,
        dimsMm: `${len} × ${cwayW} × ${baseH} mm`,
        materialName: roadBaseLabel,
      });
      curY = rbBot;

      // Carriageway Sub-Base (H 1103G: 150mm flat extension behind kerb backing, THEN 45° ramp down)
      const underSubH = Math.max(100, foundBotY - cwayTotalBot);
      const sbBotY = foundBotY - underSubH;
      const sbShoulderZ = -300; // explicit 150mm flat extension behind 150mm kerb backing (-150 → -300)
      const sbToeZ = sbShoulderZ - underSubH; // THEN exact 45° slope down to (sbToeZ, sbBotY)
      const sbWidthZ = cwayEndZ - sbToeZ;
      const sbPts = [[sbToeZ, sbBotY], [cwayEndZ, sbBotY]];
      if (curY > foundBotY) {
        sbPts.push([cwayEndZ, curY], [175, curY], [175, foundBotY]);
      } else {
        sbPts.push([cwayEndZ, foundBotY]);
      }
      sbPts.push([sbShoulderZ, foundBotY]);
      extrudeProfileAlongXMm(group, sbPts, len, subBaseMat, {
        name: 'cway_subbase',
        label: `${subH}mm Sub-Base (150mm ext + 45° ramp behind backing, H 1103G)`,
        dimsMm: `${len} × ${sbWidthZ} × ${subH} mm`,
        materialName: 'Granular Sub-Base (H 1103G)',
      });
      createBoxMm(group, len, 120, sbWidthZ, subgradeMat, {
        y: mm(sbBotY - 60),
        z: mm(sbToeZ + sbWidthZ / 2),
        name: 'subgrade',
        label: 'Compacted Subgrade (H 1103G)',
        dimsMm: `${len} × ${sbWidthZ} × 120 mm`,
      });
      const totalDepth = -(sbBotY - 120);
      group.position.y = mm(totalDepth);
      return {
        group,
        dimensionsMm: { length: len, width: fwW + 125 + cwayW, height: Math.round(fwBackY) + totalDepth },
        summary: `H 1103G Paving Unit Carriageway · 80+30+${baseH}+225mm + 75mm Conc. Footway`,
      };
    },
  },

  {
    id: 'h1104c_footway',
    drawingNo: 'H 1104C / H 1103G',
    hasOwnPavement: true,
    title: 'Footway Construction (Concrete, Bituminous & Paving Unit)',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1104c.pdf',
    description: 'HyD footway cross-sections with 3% crossfall and selectable Level / Sloping (30°) Verge rear edge treatment: Concrete Footway (75mm Grade 30/20 + 100mm sub-base, H 1104C), Bituminous Footway (25mm AC10 + 100mm sub-base + 150×125 edging on 200×75 20/20 bed, H 1104C), and Paving Unit Footway (60+30+100mm, blends directly with verge, H 1103G).',
    specs: {
      steel: 'Unreinforced Footway Construction (H 1104C / H 1103G)',
      concrete: 'Grade 30/20 (75mm Concrete Footway); Grade 20/20 Kerb/Edging Bed & Backing',
      finish: 'Class U4 Concrete / AC10 / 60mm Paving Units · 3% Crossfall · Level or 30° Sloping Verge',
      notes: 'H 1104C: Concrete uses 125×175 (level) or 125×325 w/ 150 upstand (sloping) edge curb; Bituminous uses 150×125×750 edging flush (level) or 65mm upstand (sloping). Paving unit blends directly with verge.',
    },
    params: [
      {
        key: 'footwayType',
        label: 'Footway Type',
        type: 'select',
        options: [
          { value: 'conc_footway', label: 'Concrete Footway (75 + 100 mm, H 1104C)' },
          { value: 'bit_footway', label: 'Bituminous Footway (25 + 100 mm, H 1104C)' },
          { value: 'paving_footway', label: 'Paving Unit Footway (60 + 30 + 100 mm, H 1103G)' },
        ],
        default: 'conc_footway',
      },
      {
        key: 'vergeType',
        label: 'Rear Verge Treatment (H 1104C)',
        type: 'select',
        options: [
          { value: 'sloping', label: 'Sloping Verge (30°)' },
          { value: 'level', label: 'Level Verge' },
        ],
        default: 'sloping',
      },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const len = 2400;
      const isSloping = (params.vergeType || 'sloping') === 'sloping';
      const vergeW = 550;
      const vergeSlopeRise = isSloping ? Math.round(vergeW * Math.tan(Math.PI / 6)) : 0; // exact 30° per H 1104C!
      const subBaseMat = new THREE.MeshStandardMaterial({ color: 0x7c746b, roughness: 0.95, userData: { materialLabel: 'Granular Sub-Base Material' } });
      const subgradeMat = new THREE.MeshStandardMaterial({ color: 0x5c4a3a, roughness: 0.98, userData: { materialLabel: 'Compacted Formation / Subgrade' } });
      const turfMat = new THREE.MeshStandardMaterial({ color: 0x5a7d4c, roughness: 0.96, userData: { materialLabel: 'Turfed Earth Verge (H 1104C)' } });
      const backingMat = mats.mortarBed || mats.concreteExposed;
      const sandMortarMat = mats.sandCementMortar || backingMat;

      // Helper to build level or 30° sloping turfed verge starting at (zStart, yStart) running toward -Z
      const addRearVerge = (zStart, yStart) => {
        const zEnd = zStart - vergeW;
        const yEnd = yStart + vergeSlopeRise;
        const turfThk = 50;
        extrudeProfileAlongXMm(group, [
          [zEnd, yEnd - turfThk],
          [zStart, yStart - turfThk],
          [zStart, yStart],
          [zEnd, yEnd],
        ], len, turfMat, {
          name: 'rear_verge_turf',
          label: isSloping ? 'Sloping Verge (30° turfed slope, H 1104C)' : 'Level Verge (turfed, H 1104C)',
          dimsMm: `${len} × ${vergeW} mm`,
        });
        extrudeProfileAlongXMm(group, [
          [zEnd, -295],
          [zStart, -295],
          [zStart, yStart - turfThk],
          [zEnd, yEnd - turfThk],
        ], len, subgradeMat, {
          name: 'rear_verge_subsoil',
          label: 'Verge Earth Subsoil',
        });
        return { widthAdded: vergeW, maxY: yEnd };
      };

      if (params.footwayType === 'paving_footway') {
        const paverTex = createPaverPatternTexture();
        if (paverTex) paverTex.repeat.set(1.5, 1.5);
        const fwPaverMat = new THREE.MeshStandardMaterial({
          map: paverTex || undefined,
          color: 0xffffff,
          roughness: 0.78,
          userData: { materialLabel: 'Precast Concrete Footway Pavers (60mm, H 1103G)' },
        });
        const sandMat = new THREE.MeshStandardMaterial({ color: 0xc2b280, roughness: 0.95, userData: { materialLabel: 'Sand / Sand-Cement Bedding (85:15, 20–30mm, H 1103G)' } });
        addTaperedSlabMm(group, -len / 2, len / 2, -1800, 0, 179, 179, 125, 125, 60, fwPaverMat, 'paving_fw_blocks', '60mm Footway Paving Units (3% fall, H 1103G)');
        addTaperedSlabMm(group, -len / 2, len / 2, -1800, 0, 119, 119, 65, 65, 30, sandMat, 'paving_fw_bedding', '30mm Sand / Sand-Cement Bedding (85:15, H 1103G)');
        addTaperedSlabMm(group, -len / 2, len / 2, -1800, -150, 89, 89, 39.5, 39.5, 100, subBaseMat, 'paving_fw_subbase', '100mm Sub-Base (abutting backing, H 1103G)');
        addLoftedKerbMm(group, -len / 2, len, 250, 250, 25, 100, 25, 100, 125, mats.concreteExposed, 'Type K1 Kerb');
        group.children[group.children.length - 1].position.y = mm(-125);
        createBoxMm(group, len, 20, 125, sandMortarMat, { y: mm(-135), z: mm(62.5), name: 'kerb_mortar_bed', label: '1:3 Sand-Cement Mortar Bed (20mm)' });
        createBoxMm(group, len, 150, 325, backingMat, { y: mm(-220), z: mm(12.5), name: 'kerb_foundation', label: '20/20 Concrete Foundation (150mm)' });
        createBoxMm(group, len, 180, 150, backingMat, { y: mm(-55), z: mm(-75), name: 'kerb_backing', label: '20/20 Concrete Backing (150×180mm)' });
        extrudeProfileAlongXMm(group, [[-1800, -295], [-150, -295], [-150, -60.5], [-1800, -11]], len, subgradeMat, {
          name: 'fw_formation_fill', label: 'Compacted Subgrade / Fill',
        });
        // Paving unit footway blends directly into the verge without special concrete edge treatment
        const vInfo = addRearVerge(-1800, 179);
        group.position.y = mm(295);
        return {
          group,
          dimensionsMm: { length: len, width: 1800 + 175 + vInfo.widthAdded, height: 295 + Math.round(vInfo.maxY) },
          summary: `H 1103G Paving Unit Footway · 60+30+100mm · ${isSloping ? 'Sloping (30°)' : 'Level'} verge`,
        };
      }

      if (params.footwayType === 'bit_footway') {
        addTaperedSlabMm(group, -len / 2, len / 2, -1800, 0, 179, 179, 125, 125, 25, mats.asphalt, 'bit_fw_wc', '25mm Bituminous Wearing Course (max 10mm agg.)');
        addLoftedKerbMm(group, -len / 2, len, 250, 250, 25, 100, 25, 100, 125, mats.concreteExposed, 'Type K1 Kerb');
        group.children[group.children.length - 1].position.y = mm(-125);
        createBoxMm(group, len, 20, 125, sandMortarMat, { y: mm(-135), z: mm(62.5), name: 'kerb_mortar_bed', label: '1:3 Sand-Cement Mortar Bed (20mm)' });
        createBoxMm(group, len, 150, 325, backingMat, { y: mm(-220), z: mm(12.5), name: 'kerb_foundation', label: '20/20 Concrete Foundation (150mm)' });
        createBoxMm(group, len, 249.5, 150, backingMat, { y: mm(-20.25), z: mm(-75), name: 'kerb_backing', label: '20/20 Concrete Backing (150mm)' });

        // H 1104C Bituminous Footway: sharp-cornered 150×125×750 precast edging on symmetric 200×75 Grade 20/20 bed w/ 45° haunches on BOTH sides
        const edgingTopY = isSloping ? 179 + 65 : 179; // 65mm upstand (sloping) vs flush (level) per H 1104C
        const edgingBotY = edgingTopY - 150;
        const bedTopY = edgingBotY; // flat middle seat — ZERO clash with edging bottom!
        const bedBotY = bedTopY - 75;
        const haunch = 37.5; // (200 - 125) / 2 = 37.5mm exact 45° haunch on each side!
        const haunchTopY = bedTopY + haunch;
        const bedFrontZ = -1762.5;
        const bedBackZ = -1962.5;
        const sbTopAt1800 = 154;
        const sbBotAt1800 = 54;
        const sbTopAt150 = 104.5;
        const sbBotAt150 = 4.5;
        const sbBotAtFront = sbBotAt1800 - haunch * 0.03; // 52.875

        // Sharp square-cornered 150×125×750 precast concrete edging (NO chamfer/rounding!)
        createBoxMm(group, len, 150, 125, mats.concreteExposed, {
          y: mm(edgingBotY + 75),
          z: mm(-1862.5),
          name: 'rear_precast_edging',
          label: `150×125×750 Precast Concrete Edging (${isSloping ? '65mm upstand' : 'flush'}, H 1104C)`,
          dimsMm: `${len} × 125 × 150 mm`,
          materialName: 'Grade 30/20 Precast Concrete (H 1104C)',
        });

        // Symmetric 200×75 Grade 20/20 concrete bed with exact 45° haunches on BOTH sides & flat seat underneath edging
        extrudeProfileAlongXMm(group, [
          [bedBackZ, bedBotY],
          [bedFrontZ, bedBotY],
          [bedFrontZ, bedTopY],
          [-1800, haunchTopY],
          [-1800, bedTopY],
          [-1925, bedTopY],
          [-1925, haunchTopY],
          [bedBackZ, bedTopY],
        ], len, backingMat, {
          name: 'edging_bed',
          label: '20/20 Concrete Bed (200×75 w/ dual 45° haunches, H 1104C)',
          materialName: 'Grade 20/20 Concrete Foundation (H 1104C)',
        });

        // Non-overlapping 100mm sub-base hugging the front 45° haunch cleanly (ZERO overlap/z-fighting!)
        const sbPts = [];
        if (haunchTopY > sbBotAt1800 && bedTopY < sbBotAt1800) {
          // Level verge: haunch (29→66.5) crosses sub-base bottom (54) at z = -1787.5
          const zCross = -1800 + (haunchTopY - sbBotAt1800);
          sbPts.push([zCross, sbBotAt1800], [-150, sbBotAt150], [-150, sbTopAt150], [-1800, sbTopAt1800], [-1800, haunchTopY]);
        } else if (bedTopY >= sbBotAt1800) {
          // Sloping verge: full front 45° haunch sits inside sub-base thickness (bedTopY=94, haunchTopY=131.5)
          sbPts.push([bedFrontZ, sbBotAtFront], [-150, sbBotAt150], [-150, sbTopAt150], [-1800, sbTopAt1800], [-1800, haunchTopY], [bedFrontZ, bedTopY]);
        } else {
          sbPts.push([-1800, sbBotAt1800], [-150, sbBotAt150], [-150, sbTopAt150], [-1800, sbTopAt1800]);
        }
        extrudeProfileAlongXMm(group, sbPts, len, subBaseMat, {
          name: 'bit_fw_subbase',
          label: '100mm Sub-Base (abutting backing & edging haunch, H 1104C)',
        });

        // Non-overlapping formation fill (stops cleanly at bedFrontZ = -1762.5)
        extrudeProfileAlongXMm(group, [
          [bedFrontZ, -295],
          [-150, -295],
          [-150, sbBotAt150],
          [bedFrontZ, sbBotAtFront],
        ], len, subgradeMat, {
          name: 'fw_formation_fill', label: 'Compacted Subgrade / Fill',
        });

        // Non-overlapping fill strictly between bedBackZ and bedFrontZ below bedBotY
        if (bedBotY > -295) {
          createBoxMm(group, len, bedBotY - (-295), 200, subgradeMat, {
            y: mm((-295 + bedBotY) / 2),
            z: mm(-1862.5),
            name: 'edging_fill',
            label: 'Compacted Subgrade',
          });
        }
        // Small non-overlapping wedge above front shoulder when sub-base bottom passes above bedTopY (Level verge)
        if (bedTopY < sbBotAt1800) {
          const zCross = haunchTopY > sbBotAt1800 ? -1800 + (haunchTopY - sbBotAt1800) : -1800;
          extrudeProfileAlongXMm(group, [
            [zCross, Math.min(haunchTopY, sbBotAt1800)],
            [bedFrontZ, bedTopY],
            [bedFrontZ, sbBotAtFront],
          ], len, subgradeMat, {
            name: 'edging_front_shoulder_fill',
            label: 'Compacted Subgrade',
          });
        }

        // Non-overlapping rear verge (turf + subsoil cleanly hugging the rear 45° haunch)
        const zEnd = -1925 - vergeW;
        const yEnd = edgingTopY + vergeSlopeRise;
        const turfThk = 50;
        extrudeProfileAlongXMm(group, [
          [zEnd, yEnd - turfThk],
          [-1925, edgingTopY - turfThk],
          [-1925, edgingTopY],
          [zEnd, yEnd],
        ], len, turfMat, {
          name: 'rear_verge_turf',
          label: isSloping ? 'Sloping Verge (30° turfed slope, H 1104C)' : 'Level Verge (turfed, H 1104C)',
          dimsMm: `${len} × ${vergeW} mm`,
        });
        extrudeProfileAlongXMm(group, [
          [zEnd, -295],
          [bedBackZ, -295],
          [bedBackZ, bedTopY],
          [-1925, haunchTopY],
          [-1925, edgingTopY - turfThk],
          [zEnd, yEnd - turfThk],
        ], len, subgradeMat, {
          name: 'rear_verge_subsoil',
          label: 'Verge Earth Subsoil',
        });
        const vInfo = { widthAdded: vergeW, maxY: yEnd };
        group.position.y = mm(295);
        return {
          group,
          dimensionsMm: { length: len, width: 1925 + 175 + vInfo.widthAdded, height: 295 + Math.round(vInfo.maxY) },
          summary: `H 1104C Bituminous Footway · 25+100mm · ${isSloping ? 'Sloping (30°)' : 'Level'} verge`,
        };
      }

      // Concrete Footway (H 1104C)
      addTaperedSlabMm(group, -len / 2, len / 2, -1800, 0, 179, 179, 125, 125, 75, mats.concreteExposed, 'conc_fw_slab', '75mm Grade 30/20 Concrete (3% fall, H 1104C)');
      addTaperedSlabMm(group, -len / 2, len / 2, -1800, -150, 104, 104, 54.5, 54.5, 100, subBaseMat, 'conc_fw_subbase', '100mm Sub-Base (abutting backing, H 1104C)');
      addLoftedKerbMm(group, -len / 2, len, 250, 250, 25, 100, 25, 100, 125, mats.concreteExposed, 'Type K1 Kerb');
      group.children[group.children.length - 1].position.y = mm(-125);
      createBoxMm(group, len, 20, 125, sandMortarMat, { y: mm(-135), z: mm(62.5), name: 'kerb_mortar_bed', label: '1:3 Sand-Cement Mortar Bed (20mm)' });
      createBoxMm(group, len, 150, 325, backingMat, { y: mm(-220), z: mm(12.5), name: 'kerb_foundation', label: '20/20 Concrete Foundation (150mm)' });
      createBoxMm(group, len, 199.5, 150, backingMat, { y: mm(-45.25), z: mm(-75), name: 'kerb_backing', label: '20/20 Concrete Backing (150×199.5mm)' });
      extrudeProfileAlongXMm(group, [[-1800, -295], [-150, -295], [-150, -45.5], [-1800, 4]], len, subgradeMat, {
        name: 'fw_formation_fill', label: 'Compacted Subgrade / Fill',
      });
      // H 1104C Concrete Footway rear thickened edge: 125×175 (level) or 125×325 w/ 150mm upstand (sloping)
      const edgeTopY = isSloping ? 179 + 150 : 179;
      const edgeBotY = 4; // flush with bottom of 100mm sub-base (179 - 75 - 100 = 4)
      const edgeH = edgeTopY - edgeBotY;
      createBoxMm(group, len, edgeH, 125, mats.concreteExposed, {
        y: mm(edgeBotY + edgeH / 2),
        z: mm(-1862.5),
        name: 'rear_edge_curb',
        label: isSloping ? '125×325 Concrete Edge Curb (150mm upstand, H 1104C)' : '125×175 Concrete Thickened Edge (flush, H 1104C)',
        dimsMm: `${len} × 125 × ${edgeH} mm`,
      });
      createBoxMm(group, len, edgeBotY - (-295), 125, subgradeMat, { y: mm((-295 + edgeBotY) / 2), z: mm(-1862.5), name: 'rear_fill', label: 'Compacted Subgrade' });
      const vInfo = addRearVerge(-1925, edgeTopY);
      group.position.y = mm(295);
      return {
        group,
        dimensionsMm: { length: len, width: 1925 + 175 + vInfo.widthAdded, height: 295 + Math.round(vInfo.maxY) },
        summary: `H 1104C Concrete Footway · 75+100mm · ${isSloping ? 'Sloping (30°)' : 'Level'} verge`,
      };
    },
  },

  {
    id: 'h1104c_cycle',
    drawingNo: 'H 1104C',
    hasOwnPavement: true,
    title: 'Cycle Track Construction',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1104c.pdf',
    description: 'Exact HyD H 1104C (Rev C, Dec 2018) cycle track cross-section: 50mm step down from Type E1 edging (50×150×750, 25×25 chamfer facing cycle track) in a 200mm Grade 20/20 haunched bed; 75mm wearing course (max 20mm agg.) + emulsion tack coat + 150mm granular sub-base at 3% crossfall.',
    specs: {
      steel: 'Unreinforced Flexible Cycle Track (H 1104C Rev C)',
      concrete: 'Grade 30/20 Type E1 Edging (50×150×750) in 200mm Grade 20/20 Concrete Bed w/ 45° Haunches',
      finish: 'Bituminous Wearing Course (75mm, max 20mm agg.) · 3% Crossfall',
      notes: 'H 1104C Rev C: 50mm drop from E1/footway top to cycle track top; 75mm wearing course + 150mm sub-base (tack coat between).',
    },
    params: [
      { key: 'trackW', label: 'Cycle Track Width', type: 'range', min: 1500, max: 3000, step: 250, default: 2000, unit: 'mm' },
      { key: 'includeAdjFootway', label: 'Show Adjacent Footway', type: 'toggle', default: false },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const len = 2400;
      const trackW = Number(params.trackW) || 2000;
      const e1TopY = 0; // Datum: top of Type E1 edging & adjacent footway front edge
      const ctTopAtE1 = -50; // H 1104C: 50mm vertical drop from E1 top to Cycle Track top!
      const ctTopOuter = ctTopAtE1 - trackW * 0.03; // 3% fall downward away from E1 edging
      const wcThk = 75; // H 1104C: 75mm wearing course (nominal max agg. 20mm)
      const subThk = 150; // H 1104C: 150mm granular sub-base material
      const botY = Math.min(-290, ctTopOuter - wcThk - subThk); // flat bottom matching bottom of E1 concrete bed

      const subBaseMat = new THREE.MeshStandardMaterial({ color: 0x7c746b, roughness: 0.95, userData: { materialLabel: 'Granular Sub-Base Material (150mm, H 1104C)' } });
      const subgradeMat = new THREE.MeshStandardMaterial({ color: 0x5c4a3a, roughness: 0.98, userData: { materialLabel: 'Compacted Formation / Subgrade' } });
      const backingMat = mats.mortarBed || mats.concreteExposed;

      // Type E1 precast concrete edging (z = 0..50, y = -150..0) — 25×25 chamfer faces Cycle Track (-Z)!
      const e1Pts = [
        [0, -150],
        [50, -150],
        [50, e1TopY],
        [25, e1TopY],
        [0, e1TopY - 25],
      ];
      extrudeProfileAlongXMm(group, e1Pts, len, mats.concreteExposed, {
        name: 'e1_edging',
        label: 'Type E1 Precast Edging (50×150×750, 25×25 chamfer)',
        dimsMm: `${len} × 50 × 150 mm`,
        materialName: 'Grade 30/20 Precast Concrete (BS EN 1340, H 1118A)',
      });

      // Grade 20/20 concrete bed & 45° haunches supporting E1 (z = -75..125, width = 200mm, bottom y = -290, shoulder y = -175, haunches to y = -100)
      const bedPts = [
        [-75, -290],
        [125, -290],
        [125, -175],
        [50, -100],
        [50, -150],
        [0, -150],
        [0, -100],
        [-75, -175],
      ];
      extrudeProfileAlongXMm(group, bedPts, len, backingMat, {
        name: 'e1_concrete_bed_haunch',
        label: 'Grade 20/20 Concrete Bed & 45° Haunches (200mm wide, H 1104C)',
        dimsMm: `${len} × 200 × 190 mm`,
        materialName: 'Grade 20/20 Concrete (H 1104C)',
      });

      // Cycle Track Wearing Course (75mm, z = -trackW..0, stopping neatly above E1 haunch top y=-100!)
      // Top slopes from ctTopOuter (z=-trackW) up to ctTopAtE1 (-50 at z=0). Bottom slopes from ctTopOuter-75 to -125, cut cleanly by left 45° haunch!
      const wcPts = [
        [-trackW, ctTopOuter - wcThk],
        [-75, -125 - 75 * 0.03],
        [-25, -125], // meets 45° haunch line (y = -100 + z) at z = -25, y = -125
        [0, -100],
        [0, ctTopAtE1],
        [-trackW, ctTopOuter],
      ];
      extrudeProfileAlongXMm(group, wcPts, len, mats.asphalt, {
        name: 'cycle_wc',
        label: '75mm Cycle Track Wearing Course (max 20mm agg., H 1104C)',
        dimsMm: `${len} × ${trackW} × 75 mm`,
        materialName: 'Bituminous Wearing Course AC20 (H 1104C)',
      });

      // Cycle Track Granular Sub-Base (150mm, z = -trackW..-75/-25, abutting left concrete haunch cleanly!)
      const subPts = [
        [-trackW, ctTopOuter - wcThk - subThk],
        [-75, -275 - 75 * 0.03],
        [-75, -175],
        [-25, -125],
        [-75, -125 - 75 * 0.03],
        [-trackW, ctTopOuter - wcThk],
      ];
      extrudeProfileAlongXMm(group, subPts, len, subBaseMat, {
        name: 'cycle_subbase',
        label: '150mm Granular Sub-Base (H 1104C)',
        dimsMm: `${len} × ${trackW} × 150 mm`,
        materialName: 'Granular Sub-Base Material (H 1104C)',
      });

      // Solid flat-bottom subgrade fill beneath Cycle Track sub-base down to botY (fills left of concrete bed z <= -75)
      extrudeProfileAlongXMm(group, [
        [-trackW, botY],
        [-75, botY],
        [-75, -275 - 75 * 0.03],
        [-trackW, ctTopOuter - wcThk - subThk],
      ], len, subgradeMat, {
        name: 'cycle_subgrade_fill',
        label: 'Compacted Subgrade / Formation',
      });
      if (botY < -290) {
        // Fill cleanly beneath the 200mm E1 concrete bed if track slope dips deeper than -290
        createBoxMm(group, len, -290 - botY, 200, subgradeMat, {
          y: mm(botY + (-290 - botY) / 2),
          z: mm(25),
          name: 'bed_subgrade_fill',
          label: 'Compacted Subgrade',
        });
      }

      // Optional adjacent Concrete Footway (z = 50..1300, flush with E1 top y=0, 3% fall toward E1!)
      let totalW = trackW + 125;
      let maxH = e1TopY - botY;
      if (params.includeAdjFootway) {
        const fwW = 1250;
        const fwBackZ = 50 + fwW;
        const fwBackY = e1TopY + fwW * 0.03;
        // 75mm Grade 30/20 concrete slab flush to E1 right vertical face
        addTaperedSlabMm(group, -len / 2, len / 2, 50, fwBackZ, e1TopY, e1TopY, fwBackY, fwBackY, 75, mats.concreteExposed, 'adj_footway', '75mm Concrete Footway (3% fall, H 1104C)');
        // 100mm sub-base abutting right 45° haunch cleanly (z = 125..fwBackZ)
        extrudeProfileAlongXMm(group, [
          [50, -100],
          [125, -175],
          [fwBackZ, fwBackY - 175],
          [fwBackZ, fwBackY - 75],
          [50, -75],
        ], len, subBaseMat, {
          name: 'adj_fw_subbase',
          label: '100mm Footway Sub-Base (H 1104C)',
        });
        extrudeProfileAlongXMm(group, [
          [125, botY],
          [fwBackZ, botY],
          [fwBackZ, fwBackY - 175],
          [125, -175],
        ], len, subgradeMat, {
          name: 'adj_fw_fill',
          label: 'Compacted Subgrade / Fill',
        });
        totalW = trackW + 50 + fwW;
        maxH = fwBackY - botY;
      }

      group.position.y = mm(-botY);
      group.rotation.y = Math.PI; // Place footpath at the back (-Z) and cycle track at the front (+Z) matching other road sections
      return {
        group,
        dimensionsMm: { length: len, width: totalW, height: Math.round(maxH) },
        summary: `H 1104C Cycle Track · ${trackW}W · 50mm drop · 75mm AC20 + 150mm sub-base (3%)`,
      };
    },
  },

  {
    id: 'h1132a',
    drawingNo: 'H 1132A',
    hidden: true,
    hasOwnPavement: true,
    title: 'Temporary Pedestrian Crossing over Trench (≤2000mm)',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1132a.pdf',
    description: 'Standard HyD timber pedestrian crossing bridge spanning utility trenches ≤2000mm wide: 1300mm wide deck of 225×25 timber boards over 150×50 / 100×50 bearers (400mm spacing, 750mm bearing each end) and 900mm high 150×63 / 50×38 timber safety railings.',
    specs: {
      steel: 'Timber Construction (Fasteners & Trench Shoring by Contractor)',
      concrete: 'Excavated Trench Cutaway (≤2000mm Wide)',
      finish: 'Natural Structural Timber Boarding & Framing',
      notes: '1300mm deck width; 750mm min bearing each side; 900mm railing height.',
    },
    params: [
      { key: 'trenchW', label: 'Trench Width (≤2000)', type: 'range', min: 800, max: 2000, step: 100, default: 1800, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const trenchW = Number(params.trenchW) || 1800;
      const bearLen = 750; // H 1132A
      const bridgeL = trenchW + bearLen * 2;
      const deckW = 1300;
      const railH = 900;
      const tTex = createTimberTexture();
      const timberMat = new THREE.MeshStandardMaterial({
        map: tTex || undefined,
        color: tTex ? 0xffffff : 0xa87d4b,
        roughness: 0.85,
        userData: { materialLabel: 'Structural Timber (H 1132A)' },
      });

      // Surrounding asphalt ground flanks + dark trench pit cutaway
      createBoxMm(group, 1000, 350, 2600, mats.asphalt, { x: mm(-trenchW / 2 - 500), y: mm(-175), name: 'ground_left', label: 'Road / Footway Edge' });
      createBoxMm(group, 1000, 350, 2600, mats.asphalt, { x: mm(trenchW / 2 + 500), y: mm(-175), name: 'ground_right', label: 'Road / Footway Edge' });
      createBoxMm(group, trenchW, 60, 2600, mats.paintedBlack, { y: mm(-320), name: 'trench_bottom', label: 'Utility Trench (≤2000mm Wide)' });

      // Longitudinal bearers (400mm spacing across 1300mm width: 2× 150×50 outer + 2× 100×50 inner)
      for (const [bz, bw, lbl] of [
        [-600, 100, '150×50 Timber Bearer'],
        [-200, 100, '100×50 Timber Bearer'],
        [200, 100, '100×50 Timber Bearer'],
        [600, 100, '150×50 Timber Bearer'],
      ]) {
        createBoxMm(group, bridgeL, 50, bw, timberMat, {
          y: mm(25),
          z: mm(bz),
          name: 'timber_bearer',
          label: lbl,
          dimsMm: `${bridgeL} × ${bw} × 50 mm`,
        });
      }

      // 225×25 timber deck boarding running transversely across deckW=1300
      const boardW = 225;
      const nBoards = Math.floor(bridgeL / boardW);
      const actualPitch = bridgeL / nBoards;
      for (let i = 0; i < nBoards; i++) {
        const bx = -bridgeL / 2 + actualPitch * (i + 0.5);
        createBoxMm(group, actualPitch - 6, 25, deckW, timberMat, {
          x: mm(bx),
          y: mm(62.5),
          name: 'deck_board',
          label: '225×25 Timber Boarding (H 1132A)',
          dimsMm: `225 × ${deckW} × 25 mm`,
        });
      }

      // Safety railings (900mm high) on both sides (z = ±618)
      const deckTopY = 75;
      for (const side of [-1, 1]) {
        const rz = side * (deckW / 2 - 31.5);
        // Outer inclined braces (150×63) from bridge ends to top rail over trench edge
        for (const endDir of [-1, 1]) {
          const x0 = endDir * (bridgeL / 2);
          const x1 = endDir * (trenchW / 2);
          const dx = x1 - x0;
          const len = Math.hypot(dx, railH);
          const ang = Math.atan2(railH, Math.abs(dx)) * -endDir;
          createBoxMm(group, len, 63, 63, timberMat, {
            x: mm((x0 + x1) / 2),
            y: mm(deckTopY + railH / 2),
            z: mm(rz),
            rz: ang,
            name: 'railing_end_brace',
            label: '150×63 Timber Railing Brace (H 1132A)',
          });
          // Vertical post at trench edge (150×63)
          createBoxMm(group, 63, railH, 63, timberMat, {
            x: mm(x1),
            y: mm(deckTopY + railH / 2),
            z: mm(rz),
            name: 'railing_post',
            label: '150×63 Timber Post (900mm high)',
          });
        }
        // Horizontal top rail (50×38) spanning trench width
        createBoxMm(group, trenchW + 120, 50, 38, timberMat, {
          y: mm(deckTopY + railH),
          z: mm(rz),
          name: 'railing_top_rail',
          label: '50×38 Timber Top Railing (H 1132A)',
        });
        // Inner W-truss diagonal braces (50×38) across trench span
        const segs = 4;
        for (let k = 0; k < segs; k++) {
          const xA = -trenchW / 2 + (trenchW * k) / segs;
          const xB = -trenchW / 2 + (trenchW * (k + 1)) / segs;
          const up = k % 2 === 0;
          const dLen = Math.hypot(xB - xA, railH);
          const dAng = Math.atan2(up ? railH : -railH, xB - xA);
          createBoxMm(group, dLen, 38, 38, timberMat, {
            x: mm((xA + xB) / 2),
            y: mm(deckTopY + railH / 2),
            z: mm(rz),
            rz: dAng,
            name: 'railing_diag',
            label: '50×38 Timber Diagonal Rail (H 1132A)',
          });
        }
      }

      return {
        group,
        dimensionsMm: { length: bridgeL, width: deckW, height: deckTopY + railH + 350 },
        summary: `H 1132A Trench Crossing · ${trenchW}mm trench · ${bridgeL}L × 1300W deck · 900mm rail`,
      };
    },
  },
];
