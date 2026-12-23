import * as THREE from 'three';

export const mm = (v) => v * 0.001;

const fmtMm = (v) => {
  const rounded = Math.round(v * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
};

function formatNameLabel(name) {
  if (!name) return '';
  return name
    .replace(/_\d+$/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function computeFallbackDimsMm(geometry) {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const s = new THREE.Vector3();
  geometry.boundingBox.getSize(s);
  return `${fmtMm(s.x * 1000)} × ${fmtMm(s.z * 1000)} × ${fmtMm(s.y * 1000)} mm`;
}

export function addMesh(
  parent,
  geometry,
  material,
  { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, isFooting = false, name = '', label = '', dimsMm = '', materialName = '' } = {}
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = !isFooting;
  mesh.receiveShadow = true;
  if (isFooting) mesh.userData.isFooting = true;
  if (name) mesh.name = name;
  mesh.userData.label = label || formatNameLabel(name) || 'Street Furniture Element';
  mesh.userData.dimsMm = dimsMm || computeFallbackDimsMm(geometry);
  mesh.userData.materialName = materialName || material?.userData?.materialLabel || 'Standard HyD Material';
  parent.add(mesh);
  return mesh;
}

export function createBoxMm(parent, w, h, d, material, opts = {}) {
  const geo = new THREE.BoxGeometry(mm(w), mm(h), mm(d));
  return addMesh(parent, geo, material, {
    ...opts,
    dimsMm: opts.dimsMm || `${fmtMm(w)} × ${fmtMm(d)} × ${fmtMm(h)} mm`,
  });
}

export function createCylMm(parent, rTop, rBot, h, material, opts = {}, radialSegs = 24) {
  const geo = new THREE.CylinderGeometry(mm(rTop), mm(rBot), mm(h), radialSegs);
  const defaultDims =
    rTop === rBot
      ? `Ø${fmtMm(rTop * 2)} × ${fmtMm(h)} mm`
      : `Ø${fmtMm(rTop * 2)}–${fmtMm(rBot * 2)} × ${fmtMm(h)} mm`;
  return addMesh(parent, geo, material, {
    ...opts,
    dimsMm: opts.dimsMm || defaultDims,
  });
}

export function createDomeCapMm(parent, radiusMm, baseRadiusMm, material, opts = {}) {
  // Spherical cap whose rim matches baseRadiusMm and curvature matches radiusMm
  const r = mm(radiusMm);
  const a = mm(baseRadiusMm);
  const sinTheta = Math.min(0.99, a / r);
  const theta = Math.asin(sinTheta);
  const geo = new THREE.SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, theta);
  const yOffset = -r * Math.cos(theta);
  // Shift in local geometry space so rx/rz rotations (e.g. horizontal sign arms) keep the rim flush
  geo.translate(0, yOffset, 0);
  const mesh = addMesh(parent, geo, material, {
    label: 'Welded Dome Cap',
    dimsMm: `R${fmtMm(radiusMm)} · Ø${fmtMm(baseRadiusMm * 2)} mm`,
    ...opts,
  });
  return mesh;
}

export function createConcreteFootingMm(parent, widthMm, depthMm, heightMm, basePlateMm, mats, { x = 0, z = 0, topY = 0, concreteGrade = 'Grade 20/20 Concrete Footing' } = {}) {
  const group = new THREE.Group();
  group.userData.isFooting = true;
  group.position.set(x, 0, z);

  // Offset top face by 3mm below ground plane (y = 0) to prevent coplanar z-fighting with floor/footpath
  const gapMm = 3;
  const effectiveH = Math.max(20, heightMm - gapMm);
  const footingMesh = createBoxMm(group, widthMm, effectiveH, depthMm, mats.concreteFooting, {
    y: topY - mm(gapMm + effectiveH / 2),
    isFooting: true,
    name: 'concrete_footing',
    label: 'Concrete Footing',
    dimsMm: `${fmtMm(widthMm)} × ${fmtMm(depthMm)} × ${fmtMm(heightMm)} mm`,
    materialName: concreteGrade,
  });
  footingMesh.receiveShadow = false;
  footingMesh.renderOrder = 2;

  if (basePlateMm) {
    const { w, h, d, yOffsetFromBottom = 50 } = basePlateMm;
    createBoxMm(group, w, h, d, mats.galvanizedSteel, {
      y: topY - mm(heightMm) + mm(yOffsetFromBottom),
      isFooting: true,
      name: 'base_plate',
      label: 'M.S. Base Plate',
      dimsMm: `${fmtMm(w)} × ${fmtMm(d)} × ${fmtMm(h)} thk mm`,
      materialName: 'Grade S275 Mild Steel · Hot-Dip Galvanized',
    });
  }

  parent.add(group);
  return group;
}

export function createCatenaryRopeMm(parent, x1, y1, z1, x2, y2, z2, sagMm, diaMm, material) {
  const pts = [];
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x1 + (x2 - x1) * t;
    const z = z1 + (z2 - z1) * t;
    // Parabolic approximation to catenary sag
    const sag = 4 * mm(sagMm) * t * (1 - t);
    const y = y1 + (y2 - y1) * t - sag;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 24, mm(diaMm / 2), 10, false);
  const spanMm = Math.round(Math.hypot(x2 - x1, z2 - z1) * 1000);
  return addMesh(parent, geo, material, {
    name: 'synthetic_rope',
    label: 'Synthetic Fibre Rope',
    dimsMm: `Ø${fmtMm(diaMm)} mm · Span ~${spanMm} mm`,
  });
}

export function createRoundedRectShapeMm(widthMm, heightMm, radiusMm) {
  const w = mm(widthMm);
  const h = mm(heightMm);
  const r = Math.min(mm(radiusMm), w / 2, h / 2);
  const x = -w / 2;
  const y = -h / 2;
  const shape = new THREE.Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

export function createVisibilityBandMm(parent, radiusMm, bandHeightMm, yCenterM, mats, blackWhiteBlack = true) {
  if (blackWhiteBlack) {
    // Per H2179C: 120mm band = 30mm black, 60mm white, 30mm black
    const segH = bandHeightMm / 4;
    createCylMm(parent, radiusMm, radiusMm, segH, mats.paintedBlack, {
      y: yCenterM + mm(bandHeightMm / 2 - segH / 2),
      label: 'Visibility Band (Black Stripe)',
      materialName: 'Black Paint Band (30 mm)',
    });
    createCylMm(parent, radiusMm, radiusMm, segH * 2, mats.whiteBand, {
      y: yCenterM,
      label: 'Visibility Band (White Stripe)',
      materialName: 'White Retro-Reflective / Paint Band (60 mm)',
    });
    createCylMm(parent, radiusMm, radiusMm, segH, mats.paintedBlack, {
      y: yCenterM - mm(bandHeightMm / 2 - segH / 2),
      label: 'Visibility Band (Black Stripe)',
      materialName: 'Black Paint Band (30 mm)',
    });
  } else {
    createCylMm(parent, radiusMm, radiusMm, bandHeightMm, mats.whiteBand, {
      y: yCenterM,
      label: 'Visibility Band',
    });
  }
}

export function getFinishMat(mats, finish) {
  if (finish === 'black') return mats.paintedBlack;
  if (finish === 'grey') return mats.paintedGrey;
  if (finish === 'charcoal') return mats.paintedCharcoal;
  if (finish === 'blue') return mats.paintedBlue;
  if (finish === 'lightGrey') return mats.paintedLightGrey;
  if (finish === 'yellow') return mats.paintedYellow;
  if (finish === 'green') return mats.paintedGreen;
  if (finish === 'red') return mats.paintedRed;
  if (finish === 'stainless') return mats.stainlessSteel;
  return mats.galvanizedSteel;
}

/**
 * Builds a continuous 3D path with rounded corner bends from a polyline of [x, y, z] points (in mm).
 * Used by TubeGeometry (e.g. H 2135C Tubular Amenity Railings) to sweep a pipe along straight legs
 * joined by smooth tangent bends instead of sharp 90° corners.
 *
 * Geometry at each interior vertex p1 (between incoming p0->p1 and outgoing p1->p2):
 *
 *     p0 --------> segEnd (r before p1)
 *                      \
 *                       * p1 (sharp corner = Bezier control point)
 *                        \
 *                     cornerEnd (r after p1) --------> p2
 */
export function makeRoundedBentTubePath(pointsMm, radiusMm) {
  const path = new THREE.CurvePath();
  const r = mm(radiusMm); // Convert bend setback distance from mm to scene meters

  for (let i = 0; i < pointsMm.length - 1; i++) {
    // Current straight leg endpoints p0 -> p1 in meters
    const p0 = new THREE.Vector3(mm(pointsMm[i][0]), mm(pointsMm[i][1]), mm(pointsMm[i][2]));
    const p1 = new THREE.Vector3(mm(pointsMm[i + 1][0]), mm(pointsMm[i + 1][1]), mm(pointsMm[i + 1][2]));
    // Unit direction vector along the current leg
    const dir = new THREE.Vector3().subVectors(p1, p0).normalize();

    // Trim the start of this leg by `r` only if p0 is an interior corner (i > 0);
    // the very first point (i === 0) starts flush at p0.
    const startOffset = i > 0 ? r : 0;
    // Trim the end of this leg by `r` only if p1 is an interior corner (has a next point p2);
    // the very last point ends flush at p1.
    const endOffset = i < pointsMm.length - 2 ? r : 0;

    // Straight portion of this leg after leaving the previous bend and before entering the next bend
    const segStart = p0.clone().addScaledVector(dir, startOffset);
    const segEnd = p1.clone().addScaledVector(dir, -endOffset);
    if (segEnd.distanceTo(segStart) > 0.0001) {
      path.add(new THREE.LineCurve3(segStart, segEnd));
    }

    // If p1 is an interior corner, bridge `segEnd` (on leg i) to `cornerEnd` (on leg i+1)
    if (i < pointsMm.length - 2) {
      const p2 = new THREE.Vector3(mm(pointsMm[i + 2][0]), mm(pointsMm[i + 2][1]), mm(pointsMm[i + 2][2]));
      // Unit direction vector along the next leg (p1 -> p2)
      const nextDir = new THREE.Vector3().subVectors(p2, p1).normalize();
      // Point `r` meters past p1 along the next leg (matches `startOffset` of iteration i+1)
      const cornerEnd = p1.clone().addScaledVector(nextDir, r);

      // Quadratic Bezier from `segEnd` to `cornerEnd` with sharp vertex `p1` as the control handle:
      // the curve is tangent to `dir` at `segEnd` and tangent to `nextDir` at `cornerEnd`,
      // creating a smooth rounded corner bend without kinks when swept by TubeGeometry.
      path.add(new THREE.QuadraticBezierCurve3(segEnd, p1, cornerEnd));
    }
  }
  return path;
}
