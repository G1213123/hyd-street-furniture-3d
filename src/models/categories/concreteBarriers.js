import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mm, addMesh, createBoxMm, createCylMm, getFinishMat } from '../geometryHelpers.js';

// ============================================================================
// 2D Fillet, Polyline & Polygon Utilities (coordinates in mm unless noted)
// ============================================================================

/**
 * Computes exact tangent points T1, T2, circle center O, and sweep direction
 * for a circular fillet of radius r at corner A -> B -> C.
 */
function computeFillet(A, B, C, r) {
  const u = new THREE.Vector2().subVectors(A, B).normalize();
  const v = new THREE.Vector2().subVectors(C, B).normalize();
  const dot = THREE.MathUtils.clamp(u.dot(v), -0.999, 0.999);
  const alpha = Math.acos(dot) / 2;
  const d = r / Math.tan(alpha);
  const T1 = B.clone().addScaledVector(u, d);
  const T2 = B.clone().addScaledVector(v, d);
  const bis = new THREE.Vector2().addVectors(u, v).normalize();
  const O = B.clone().addScaledVector(bis, r / Math.sin(alpha));
  const negU = u.clone().negate();
  const clockwise = negU.x * v.y - negU.y * v.x < 0;
  return {
    T1,
    T2,
    O,
    a1: Math.atan2(T1.y - O.y, T1.x - O.x),
    a2: Math.atan2(T2.y - O.y, T2.x - O.x),
    clockwise,
  };
}

function sampleCircleArc(O, r, aStart, aEnd, steps, includeStart = true) {
  const pts = [];
  for (let i = includeStart ? 0 : 1; i <= steps; i++) {
    const ang = aStart + (aEnd - aStart) * (i / steps);
    pts.push(new THREE.Vector2(O.x + r * Math.cos(ang), O.y + r * Math.sin(ang)));
  }
  return pts;
}

function appendArcPoints(pts, fillet, steps = 8) {
  let { a1, a2 } = fillet;
  if (fillet.clockwise && a2 > a1) a2 -= Math.PI * 2;
  if (!fillet.clockwise && a2 < a1) a2 += Math.PI * 2;
  const r = pts[pts.length - 1].distanceTo(fillet.O);
  pts.push(...sampleCircleArc(fillet.O, r, a1, a2, steps, false));
}

function lineIntersect2D(p1, p2, p3, p4) {
  const a1 = p2.y - p1.y;
  const b1 = p1.x - p2.x;
  const c1 = a1 * p1.x + b1 * p1.y;
  const a2 = p4.y - p3.y;
  const b2 = p3.x - p4.x;
  const c2 = a2 * p3.x + b2 * p3.y;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1e-9) return p2.clone();
  return new THREE.Vector2((b2 * c1 - b1 * c2) / det, (a1 * c2 - a2 * c1) / det);
}

function offsetSegmentInward(A, B, distMm) {
  // For front face segments ordered bottom->top (A -> B), inward into concrete is (-dy, +dx) in (z_world, y_world)
  const d = new THREE.Vector2().subVectors(B, A);
  const n = new THREE.Vector2(-d.y, d.x).normalize();
  return [A.clone().addScaledVector(n, distMm), B.clone().addScaledVector(n, distMm)];
}

function dedupePolygon2D(pts) {
  const out = [];
  for (const p of pts) {
    if (out.length === 0 || out[out.length - 1].distanceTo(p) > 1e-4) {
      out.push(p);
    }
  }
  if (out.length > 1 && out[0].distanceTo(out[out.length - 1]) <= 1e-4) out.pop();
  return out;
}

function clipPolygon2D(pts, nx, ny, c) {
  // Sutherland-Hodgman clip of 2D polygon to half-plane nx*x + ny*y >= c
  const inside = (p) => nx * p.x + ny * p.y >= c - 1e-6;
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const inA = inside(a);
    const inB = inside(b);
    if (inA && inB) {
      out.push(b.clone());
    } else if (inA !== inB) {
      const da = nx * a.x + ny * a.y - c;
      const db = nx * b.x + ny * b.y - c;
      const t = Math.abs(da - db) > 1e-9 ? THREE.MathUtils.clamp(da / (da - db), 0, 1) : 0.5;
      out.push(new THREE.Vector2().lerpVectors(a, b, t));
      if (inB) out.push(b.clone());
    }
  }
  return dedupePolygon2D(out);
}

function resamplePolyline2D(pts, numSegs) {
  if (pts.length <= 1) return Array.from({ length: numSegs + 1 }, () => pts[0].clone());
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const total = cum[cum.length - 1];
  if (total < 1e-6) return Array.from({ length: numSegs + 1 }, () => pts[0].clone());

  const out = [];
  let seg = 0;
  for (let k = 0; k <= numSegs; k++) {
    const target = (k / numSegs) * total;
    while (seg < pts.length - 2 && cum[seg + 1] < target) seg++;
    const segLen = cum[seg + 1] - cum[seg];
    const t = segLen > 1e-9 ? THREE.MathUtils.clamp((target - cum[seg]) / segLen, 0, 1) : 0;
    out.push(new THREE.Vector2().lerpVectors(pts[seg], pts[seg + 1], t));
  }
  return out;
}

function clipCurveByY(pts, targetY, ascending) {
  const out = [];
  if (ascending) {
    out.push(pts[0].clone());
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      if (b.y < targetY - 1e-6) {
        if (out[out.length - 1].distanceTo(b) > 1e-6) out.push(b.clone());
      } else {
        const dy = b.y - a.y;
        const t = Math.abs(dy) > 1e-9 ? THREE.MathUtils.clamp((targetY - a.y) / dy, 0, 1) : 1;
        const endPt = new THREE.Vector2().lerpVectors(a, b, t);
        if (out[out.length - 1].distanceTo(endPt) > 1e-6) out.push(endPt);
        break;
      }
    }
  } else {
    for (let i = 0; i < pts.length; i++) {
      const cur = pts[i];
      if (out.length === 0) {
        if (cur.y <= targetY + 1e-6) {
          out.push(cur.clone());
        } else if (i + 1 < pts.length && pts[i + 1].y <= targetY + 1e-6) {
          const next = pts[i + 1];
          const t = THREE.MathUtils.clamp((targetY - cur.y) / (next.y - cur.y), 0, 1);
          out.push(new THREE.Vector2().lerpVectors(cur, next, t));
        }
      } else if (out[out.length - 1].distanceTo(cur) > 1e-6) {
        out.push(cur.clone());
      }
    }
  }
  return out;
}

function closestPointOnPolyline2D(O, pts) {
  let bestDistSq = Infinity;
  let bestPt = pts[0].clone();
  let bestSegIdx = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const lenSq = abx * abx + aby * aby;
    const t = lenSq > 1e-12 ? THREE.MathUtils.clamp(((O.x - a.x) * abx + (O.y - a.y) * aby) / lenSq, 0, 1) : 0;
    const px = a.x + t * abx;
    const py = a.y + t * aby;
    const dSq = (O.x - px) ** 2 + (O.y - py) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestPt.set(px, py);
      bestSegIdx = i;
    }
  }
  return { dist: Math.sqrt(bestDistSq), pt: bestPt, segIdx: bestSegIdx };
}

function solveTopRollingBallFillet(pts, topPt, h, r, isRightFace) {
  // Rolls a circle of radius r along y = h - r until tangent to polyline pts; guarantees C1 tangency at all heights.
  const cy = h - r;
  let lo = isRightFace ? topPt.x : topPt.x - r * 3;
  let hi = isRightFace ? topPt.x + r * 3 : topPt.x;
  const center = new THREE.Vector2(topPt.x, cy);
  for (let iter = 0; iter < 28; iter++) {
    const mid = (lo + hi) * 0.5;
    center.set(mid, cy);
    const { dist } = closestPointOnPolyline2D(center, pts);
    if (isRightFace ? dist < r : dist >= r) lo = mid;
    else hi = mid;
  }
  const cx = (lo + hi) * 0.5;
  center.set(cx, cy);
  const hit = closestPointOnPolyline2D(center, pts);
  return { O: center, T: hit.pt, segIdx: hit.segIdx };
}

// ============================================================================
// Mesh & Shear Key BufferGeometry Primitives
// ============================================================================

function pushTriIfNonZero(positions, a, b, c) {
  const ux = b.x - a.x;
  const uy = b.y - a.y;
  const uz = b.z - a.z;
  const vx = c.x - a.x;
  const vy = c.y - a.y;
  const vz = c.z - a.z;
  const cx = uy * vz - uz * vy;
  const cy = uz * vx - ux * vz;
  const cz = ux * vy - uy * vx;
  if (cx * cx + cy * cy + cz * cz < 1e-18) return;
  positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
}

function pushQuad(positions, a, b, c, d, flip = false) {
  if (flip) {
    pushTriIfNonZero(positions, a, d, b);
    pushTriIfNonZero(positions, d, c, b);
  } else {
    pushTriIfNonZero(positions, a, b, d);
    pushTriIfNonZero(positions, d, b, c);
  }
}

function appendTriangulatedDeckXZ(positions, polyXZ, yAtPoint, zShiftMm = 0, flipForUp = false) {
  for (const [i0, i1, i2] of THREE.ShapeUtils.triangulateShape(polyXZ, [])) {
    const p0 = polyXZ[i0];
    const p1 = polyXZ[i1];
    const p2 = polyXZ[i2];
    const v0 = new THREE.Vector3(mm(p0.x), mm(yAtPoint(p0.x, p0.y)), mm(p0.y + zShiftMm));
    const v1 = new THREE.Vector3(mm(p1.x), mm(yAtPoint(p1.x, p1.y)), mm(p1.y + zShiftMm));
    const v2 = new THREE.Vector3(mm(p2.x), mm(yAtPoint(p2.x, p2.y)), mm(p2.y + zShiftMm));
    if (flipForUp) pushTriIfNonZero(positions, v0, v2, v1);
    else pushTriIfNonZero(positions, v0, v1, v2);
  }
}

function appendTriangulatedEndCapZY(positions, polyZY, xMm, zShiftMm = 0, outwardPlusX = false) {
  if (polyZY.length < 3) return;
  const xM = mm(xMm);
  const toVec = (p) => new THREE.Vector3(xM, mm(p.y), mm(p.x + zShiftMm));
  for (const [i0, i1, i2] of THREE.ShapeUtils.triangulateShape(polyZY, [])) {
    if (outwardPlusX) {
      pushTriIfNonZero(positions, toVec(polyZY[i0]), toVec(polyZY[i2]), toVec(polyZY[i1]));
    } else {
      pushTriIfNonZero(positions, toVec(polyZY[i0]), toVec(polyZY[i1]), toVec(polyZY[i2]));
    }
  }
}

function buildCreasedBufferGeo(positions) {
  const rawGeo = new THREE.BufferGeometry();
  rawGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  rawGeo.computeVertexNormals();
  const creased = toCreasedNormals(rawGeo, THREE.MathUtils.degToRad(35));
  rawGeo.dispose();
  const vertCount = creased.attributes.position.count;
  creased.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(vertCount * 2), 2));
  return creased;
}

function buildShearKeyContour(xBaseMm, zCenterMm, { halfOpen, depth, taperDeg, rootOffset = 0 }) {
  const halfEnd = halfOpen - depth * Math.tan(THREE.MathUtils.degToRad(taperDeg));
  const p0 = new THREE.Vector2(xBaseMm + rootOffset, zCenterMm - halfOpen);
  const p1 = new THREE.Vector2(xBaseMm + depth, zCenterMm - halfEnd);
  const p2 = new THREE.Vector2(xBaseMm + depth, zCenterMm + halfEnd);
  const p3 = new THREE.Vector2(xBaseMm + rootOffset, zCenterMm + halfOpen);

  const f1 = computeFillet(p0, p1, p2, 5);
  const f2 = computeFillet(p1, p2, p3, 5);
  const contour = [p0, f1.T1.clone()];
  appendArcPoints(contour, f1, 5);
  contour.push(f2.T1.clone());
  appendArcPoints(contour, f2, 5);
  contour.push(p3);
  return contour;
}

function appendMaleShearKey(positions, { xBaseMm, zCenterMm, yBotMm, yTopMm, topSlopePerMm = 0 }) {
  // 80x30mm full-height male shear key (5° taper, 5R outer corners) projecting +30mm from xBaseMm
  const contour = buildShearKeyContour(xBaseMm, zCenterMm, {
    halfOpen: 40,
    depth: 30,
    taperDeg: 5,
    rootOffset: -0.5,
  });
  const topYAt = (x) => yTopMm - topSlopePerMm * Math.max(0, x - xBaseMm);

  for (let k = 0; k < contour.length; k++) {
    const kNext = (k + 1) % contour.length;
    const xA = contour[k].x;
    const zA = contour[k].y;
    const xB = contour[kNext].x;
    const zB = contour[kNext].y;
    pushQuad(
      positions,
      new THREE.Vector3(mm(xA), mm(yBotMm), mm(zA)),
      new THREE.Vector3(mm(xA), mm(topYAt(xA)), mm(zA)),
      new THREE.Vector3(mm(xB), mm(topYAt(xB)), mm(zB)),
      new THREE.Vector3(mm(xB), mm(yBotMm), mm(zB))
    );
  }

  appendTriangulatedDeckXZ(positions, contour, topYAt, 0, true);
  appendTriangulatedDeckXZ(positions, contour, () => yBotMm, 0, false);
}

function appendFemaleGrooveWalls(positions, uContour, yBotMm, evalTopY, zShiftMm = 0) {
  for (let m = 0; m < uContour.length - 1; m++) {
    const uA = uContour[m];
    const uB = uContour[m + 1];
    pushQuad(
      positions,
      new THREE.Vector3(mm(uA.x), mm(yBotMm), mm(uA.y + zShiftMm)),
      new THREE.Vector3(mm(uA.x), mm(evalTopY(uA.x, uA.y)), mm(uA.y + zShiftMm)),
      new THREE.Vector3(mm(uB.x), mm(evalTopY(uB.x, uB.y)), mm(uB.y + zShiftMm)),
      new THREE.Vector3(mm(uB.x), mm(yBotMm), mm(uB.y + zShiftMm)),
      true
    );
  }
}

function appendFemaleCheeksZY(positions, outerPolyZY, zMinGroove, zMaxGroove, zShiftMm = 0) {
  for (const cheek of [
    clipPolygon2D(outerPolyZY, -1, 0, -zMinGroove),
    clipPolygon2D(outerPolyZY, 1, 0, zMaxGroove),
  ]) {
    appendTriangulatedEndCapZY(positions, cheek, 0, zShiftMm, false);
  }
}

// ============================================================================
// Single-Faced Unit Extrusion & Cutout Helpers (HyD H 2104/1C)
// ============================================================================

function createPocketWedgeGeos(centerMm, { topWidthMm, botWidthMm, yBotMm, yTopMm, zStartMm, zEndMm }) {
  const halfTop = topWidthMm / 2;
  const halfBot = botWidthMm / 2;
  const depthMm = zEndMm - zStartMm;

  const leftShape = new THREE.Shape();
  leftShape.moveTo(mm(centerMm - halfTop - 0.2), mm(yBotMm - 0.2));
  leftShape.lineTo(mm(centerMm - halfBot), mm(yBotMm - 0.2));
  leftShape.lineTo(mm(centerMm - halfBot), mm(yBotMm));
  leftShape.lineTo(mm(centerMm - halfTop), mm(yTopMm));
  leftShape.lineTo(mm(centerMm - halfTop - 0.2), mm(yTopMm));
  leftShape.closePath();

  const rightShape = new THREE.Shape();
  rightShape.moveTo(mm(centerMm + halfBot), mm(yBotMm - 0.2));
  rightShape.lineTo(mm(centerMm + halfTop + 0.2), mm(yBotMm - 0.2));
  rightShape.lineTo(mm(centerMm + halfTop + 0.2), mm(yTopMm));
  rightShape.lineTo(mm(centerMm + halfTop), mm(yTopMm));
  rightShape.lineTo(mm(centerMm + halfBot), mm(yBotMm));
  rightShape.closePath();

  return [leftShape, rightShape].map((s) => {
    const g = new THREE.ExtrudeGeometry(s, { depth: mm(depthMm), bevelEnabled: false });
    g.translate(0, 0, mm(zStartMm));
    return g;
  });
}

function createBottomChamferWedgeGeo(xSolidMm, xCutStartMm, zRearMm, zCutMm) {
  const isLeft = xCutStartMm > xSolidMm;
  const xIn = isLeft ? xSolidMm - 0.2 : xSolidMm + 0.2;
  const zIn = zCutMm + 0.2;

  const A0 = [mm(xSolidMm), -mm(250), mm(zRearMm)];
  const A2 = [mm(xSolidMm), mm(300), mm(zRearMm)];
  const C0 = [mm(xCutStartMm), -mm(250), mm(zCutMm)];
  const C1 = [mm(xCutStartMm), 0, mm(zCutMm)];

  const A0i = [mm(xIn), -mm(250), mm(zRearMm)];
  const A2i = [mm(xIn), mm(300.2), mm(zRearMm)];
  const B0i = [mm(xIn), -mm(250), mm(zIn)];
  const B1i = [mm(xIn), mm(0.2), mm(zIn)];
  const C0i = [mm(xCutStartMm), -mm(250), mm(zIn)];
  const C1i = [mm(xCutStartMm), mm(0.2), mm(zIn)];

  const tris = [];
  const pushTri = (p1, p2, p3) => {
    if (isLeft) tris.push(...p1, ...p2, ...p3);
    else tris.push(...p1, ...p3, ...p2);
  };

  pushTri(A0, A2, C1);
  pushTri(A0, C1, C0);
  pushTri(A0, C0, B0i);
  pushTri(A0i, B0i, B1i);
  pushTri(A0i, B1i, A2i);
  pushTri(B0i, C0i, C1i);
  pushTri(B0i, C1i, B1i);
  pushTri(A2i, B1i, C1i);

  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(tris);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return geo;
}

function buildExtrudedConcreteUnit(slices, pocketCentersMm, wedgeSpec = null, bottomChamfers = null) {
  const geos = slices.map((s) => {
    const g = new THREE.ExtrudeGeometry(s.shape, {
      depth: mm(s.len),
      bevelEnabled: false,
      curveSegments: 16,
    });
    g.translate(0, 0, mm(s.start));
    g.rotateY(Math.PI / 2);
    return g;
  });

  if (wedgeSpec) {
    for (const center of pocketCentersMm) {
      geos.push(...createPocketWedgeGeos(center, wedgeSpec));
    }
  }

  if (bottomChamfers) {
    for (const ch of bottomChamfers) {
      geos.push(createBottomChamferWedgeGeo(ch.xSolidMm, ch.xCutStartMm, ch.zRearMm, ch.zCutMm));
    }
  }

  return mergeGeometries(geos, false);
}

// ============================================================================
// A393 Steel Fabric & Lifting Bar Builders
// ============================================================================

function createCappedTubeGeo(path, tubularSegments, radius, radialSegments) {
  const tube = new THREE.TubeGeometry(path, tubularSegments, radius, radialSegments, false);
  const zAxis = new THREE.Vector3(0, 0, 1);

  const makeEndCap = (t, outwardSign) => {
    const cap = new THREE.CircleGeometry(radius, radialSegments);
    const dir = path.getTangentAt(t).normalize().multiplyScalar(outwardSign);
    const quat = new THREE.Quaternion().setFromUnitVectors(zAxis, dir);
    const pos = path.getPointAt(t);
    cap.applyMatrix4(new THREE.Matrix4().compose(pos, quat, new THREE.Vector3(1, 1, 1)));
    return cap;
  };

  const startCap = makeEndCap(0, -1);
  const endCap = makeEndCap(1, 1);
  const merged = mergeGeometries([tube, startCap, endCap], false);
  tube.dispose();
  startCap.dispose();
  endCap.dispose();
  return merged;
}

function findPathUForY(path, targetY, uMin = 0.5, uMax = 1) {
  let lo = uMin;
  let hi = uMax;
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) * 0.5;
    if (path.getPointAt(mid).y < targetY) lo = mid;
    else hi = mid;
  }
  return (lo + hi) * 0.5;
}

function createA393SheetGeo({ fBot, fToe, fElbow, fTop, topLongMaxY = Infinity }) {
  // BS 4483 Type A393 welded steel fabric (Ø10mm wires @ 200x200mm pitch, 60mm concrete cover)
  const cover = 60;
  const [s1A, s1B] = offsetSegmentInward(fBot, fToe, cover);
  const [s2A, s2B] = offsetSegmentInward(fToe, fElbow, cover);
  const [s3A, s3B] = offsetSegmentInward(fElbow, fTop, cover);

  const pStart = new THREE.Vector2(s1A.x, -250 + cover);
  const pToeBend = lineIntersect2D(s1A, s1B, s2A, s2B);
  const pElbowBend = lineIntersect2D(s2A, s2B, s3A, s3B);
  const tTop = (800 - cover - s3A.y) / (s3B.y - s3A.y);
  const pEnd = new THREE.Vector2(s3A.x + (s3B.x - s3A.x) * tTop, 800 - cover);

  const elbowF = computeFillet(pToeBend, pElbowBend, pEnd, 310); // R250 + 60 = R310 concentric elbow
  const pts2d = [pStart, pToeBend, elbowF.T1];
  appendArcPoints(pts2d, elbowF, 8);
  pts2d.push(pEnd);

  const wirePath = new THREE.CurvePath();
  for (let i = 0; i < pts2d.length - 1; i++) {
    const a = pts2d[i];
    const b = pts2d[i + 1];
    wirePath.add(new THREE.LineCurve3(new THREE.Vector3(0, mm(a.y), mm(a.x)), new THREE.Vector3(0, mm(b.y), mm(b.x))));
  }

  const geos = [];
  const baseTransGeo = createCappedTubeGeo(wirePath, 32, mm(5), 8);
  for (const xMm of [100, 300, 500, 700, 900]) {
    const g = baseTransGeo.clone();
    g.translate(mm(xMm), 0, 0);
    geos.push(g);
  }
  baseTransGeo.dispose();

  const totalLen = wirePath.getLength();
  const nLong = Math.max(2, Math.round(totalLen / mm(200)));
  const maxU = Number.isFinite(topLongMaxY) ? findPathUForY(wirePath, mm(topLongMaxY)) : 1;
  for (let k = 0; k <= nLong; k++) {
    const u = Math.min(k / nLong, maxU);
    const pt = wirePath.getPointAt(u);
    const tang = wirePath.getTangentAt(u);
    const nIn = new THREE.Vector3(0, tang.z, -tang.y).normalize();
    const longGeo = new THREE.CylinderGeometry(mm(5), mm(5), mm(880), 8);
    longGeo.rotateZ(Math.PI / 2);
    longGeo.translate(mm(500), pt.y + nIn.y * mm(10), pt.z + nIn.z * mm(10));
    geos.push(longGeo);
  }

  return mergeGeometries(geos, false);
}

function createDoubleFacedA393MeshGeo() {
  const frontSheet = createA393SheetGeo({
    fBot: new THREE.Vector2(310, -250),
    fToe: new THREE.Vector2(310, 0),
    fElbow: new THREE.Vector2(153, 300),
    fTop: new THREE.Vector2(100, 800),
    topLongMaxY: 724,
  });
  const rearSheet = frontSheet.clone();
  rearSheet.rotateY(Math.PI);
  rearSheet.translate(mm(1000), 0, 0);
  const merged = mergeGeometries([frontSheet, rearSheet], false);
  frontSheet.dispose();
  rearSheet.dispose();
  return merged;
}

function createLiftingHookLoopGeo(zBottomOffsetMm = 0) {
  // Ø12mm M.S. permanent lifting bar: vertical (z=0) for double-faced or angled (+Z) for single-faced
  const path = new THREE.CurvePath();
  const p = (x, y, z = 0) => new THREE.Vector3(mm(x), mm(y), mm(z));
  const zb = zBottomOffsetMm;
  const zNearBot = zb * (406 / 424);
  const zMid = zb * (48 / 72);
  const zTopLeg = zb * (10 / 72);

  path.add(new THREE.LineCurve3(p(-160, -430, zb), p(-118, -430, zb)));
  path.add(new THREE.QuadraticBezierCurve3(p(-118, -430, zb), p(-100, -430, zb), p(-96, -412, zNearBot)));
  path.add(new THREE.LineCurve3(p(-96, -412, zNearBot), p(-57, -224, zMid)));
  path.add(new THREE.LineCurve3(p(-57, -224, zMid), p(-18, -36, zTopLeg)));
  path.add(new THREE.QuadraticBezierCurve3(p(-18, -36, zTopLeg), p(0, 0, 0), p(18, -36, zTopLeg)));
  path.add(new THREE.LineCurve3(p(18, -36, zTopLeg), p(57, -224, zMid)));
  path.add(new THREE.LineCurve3(p(57, -224, zMid), p(96, -412, zNearBot)));
  path.add(new THREE.QuadraticBezierCurve3(p(96, -412, zNearBot), p(100, -430, zb), p(118, -430, zb)));
  path.add(new THREE.LineCurve3(p(118, -430, zb), p(160, -430, zb)));

  return createCappedTubeGeo(path, 120, mm(6), 12);
}

// ============================================================================
// Single-Faced & Double-Faced Barrier Geometry Builders
// ============================================================================

function createSingleFacedShape({ notch = false, bottomCut = false } = {}) {
  // rotateY(+PI/2) maps shape X -> -worldZ and extrusion Z -> +worldX
  const xRear = mm(192.5);
  const xCut = mm(192.5 - 160);
  const xFrontToe = -mm(192.5);
  const xElbow = mm(192.5 - 178);
  const xTopFront = mm(192.5 - 125);
  const xTopRear = mm(192.5 - 50);

  const pTopRear = new THREE.Vector2(xTopRear, mm(800));
  const pTopFront = new THREE.Vector2(xTopFront, mm(800));
  const pElbow = new THREE.Vector2(xElbow, mm(300));
  const pFrontGround = new THREE.Vector2(xFrontToe, 0);

  const noseFillet = computeFillet(pTopRear, pTopFront, pElbow, mm(40));
  const elbowFillet = computeFillet(pTopFront, pElbow, pFrontGround, mm(250));

  const shape = new THREE.Shape();
  if (bottomCut) {
    shape.moveTo(xCut, -mm(250));
    shape.lineTo(xCut, 0);
    shape.lineTo(xRear, mm(300));
  } else {
    shape.moveTo(xRear, -mm(250));
  }

  const stepY = notch ? 670 : 750;
  shape.lineTo(xRear, mm(stepY));
  shape.lineTo(xTopRear, mm(stepY));
  shape.lineTo(xTopRear, mm(800));

  shape.lineTo(noseFillet.T1.x, noseFillet.T1.y);
  shape.absarc(noseFillet.O.x, noseFillet.O.y, mm(40), noseFillet.a1, noseFillet.a2, noseFillet.clockwise);
  shape.lineTo(elbowFillet.T1.x, elbowFillet.T1.y);
  shape.absarc(elbowFillet.O.x, elbowFillet.O.y, mm(250), elbowFillet.a1, elbowFillet.a2, elbowFillet.clockwise);
  shape.lineTo(xFrontToe, 0);
  shape.lineTo(xFrontToe, -mm(250));
  shape.closePath();
  return shape;
}

function buildDoubleFacedProfilePoints2D() {
  // Symmetric New Jersey outer profile in (zMm, yMm) CCW: 620mm base -> 200mm top, R250 elbow & R40 crest corners
  const pR0 = new THREE.Vector2(310, 0);
  const pR1 = new THREE.Vector2(153, 300);
  const pR2 = new THREE.Vector2(100, 800);
  const pL2 = new THREE.Vector2(-100, 800);
  const pL1 = new THREE.Vector2(-153, 300);
  const pL0 = new THREE.Vector2(-310, 0);

  const rElbow = computeFillet(pR0, pR1, pR2, 250);
  const rNose = computeFillet(pR1, pR2, pL2, 40);
  const lNose = computeFillet(pR2, pL2, pL1, 40);
  const lElbow = computeFillet(pL2, pL1, pL0, 250);

  const pts = [
    new THREE.Vector2(-310, -250),
    new THREE.Vector2(310, -250),
    pR0,
    rElbow.T1.clone(),
  ];
  appendArcPoints(pts, rElbow, 14);
  pts.push(rNose.T1.clone());
  appendArcPoints(pts, rNose, 8);
  pts.push(lNose.T1.clone());
  appendArcPoints(pts, lNose, 8);
  pts.push(lElbow.T1.clone());
  appendArcPoints(pts, lElbow, 14);
  pts.push(pL0);

  return { pts: dedupePolygon2D(pts), topZMin: lNose.T1.x, topZMax: rNose.T2.x };
}

function appendRectQuadXZ(positions, x0, x1, z0, z1, yMm, flipForUp = true) {
  const a = new THREE.Vector3(mm(x0), mm(yMm), mm(z0));
  const b = new THREE.Vector3(mm(x1), mm(yMm), mm(z0));
  const c = new THREE.Vector3(mm(x1), mm(yMm), mm(z1));
  const d = new THREE.Vector3(mm(x0), mm(yMm), mm(z1));
  if (flipForUp) {
    pushTriIfNonZero(positions, a, c, b);
    pushTriIfNonZero(positions, a, d, c);
  } else {
    pushTriIfNonZero(positions, a, b, c);
    pushTriIfNonZero(positions, a, c, d);
  }
}

function appendDoubleFacedLiftingPocket(positions, centerMm) {
  // Wedged pocket on y = 730..800mm, z = -35..+35mm (100mm top x-opening -> 80mm floor) with zero internal walls
  const xTopL = centerMm - 50;
  const xBotL = centerMm - 40;
  const xBotR = centerMm + 40;
  const xTopR = centerMm + 50;
  const yBot = 730;
  const yTop = 800;
  const zHalf = 35;

  // Floor (+Y normal) & tapered left/right end ramps (inward +Y / ±X)
  appendRectQuadXZ(positions, xBotL, xBotR, -zHalf, zHalf, yBot, true);
  pushQuad(
    positions,
    new THREE.Vector3(mm(xTopL), mm(yTop), -mm(zHalf)),
    new THREE.Vector3(mm(xBotL), mm(yBot), -mm(zHalf)),
    new THREE.Vector3(mm(xBotL), mm(yBot), mm(zHalf)),
    new THREE.Vector3(mm(xTopL), mm(yTop), mm(zHalf)),
    true
  );
  pushQuad(
    positions,
    new THREE.Vector3(mm(xBotR), mm(yBot), -mm(zHalf)),
    new THREE.Vector3(mm(xTopR), mm(yTop), -mm(zHalf)),
    new THREE.Vector3(mm(xTopR), mm(yTop), mm(zHalf)),
    new THREE.Vector3(mm(xBotR), mm(yBot), mm(zHalf)),
    true
  );

  // Trapezoidal side walls (z = -35 facing +Z, z = +35 facing -Z)
  for (const [zSide, flip] of [[-zHalf, false], [zHalf, true]]) {
    const tL = new THREE.Vector3(mm(xTopL), mm(yTop), mm(zSide));
    const bL = new THREE.Vector3(mm(xBotL), mm(yBot), mm(zSide));
    const bR = new THREE.Vector3(mm(xBotR), mm(yBot), mm(zSide));
    const tR = new THREE.Vector3(mm(xTopR), mm(yTop), mm(zSide));
    if (flip) {
      pushTriIfNonZero(positions, tL, tR, bR);
      pushTriIfNonZero(positions, tL, bR, bL);
    } else {
      pushTriIfNonZero(positions, tL, bR, tR);
      pushTriIfNonZero(positions, tL, bL, bR);
    }
  }
}

function createDoubleFacedUnitGeo() {
  // Single monolithic shell (zero internal transverse slice planes during transparent mode)
  // Includes full-height 90x40 female shear key groove at x=0, 2x wedged lifting pockets, and 80x30 male shear key at x=1000.
  const { pts: outer2d, topZMin, topZMax } = buildDoubleFacedProfilePoints2D();
  const positions = [];
  const yBot = -250;
  const yTop = 800;
  const uContour = buildShearKeyContour(0, 0, { halfOpen: 45, depth: 40, taperDeg: 4 });

  // 1. Continuous outer side/profile faces (x = 0..1000), skipping bottom (-250) and top flat (+800) decks
  for (let k = 0; k < outer2d.length; k++) {
    const pA = outer2d[k];
    const pB = outer2d[(k + 1) % outer2d.length];
    const isBottomDeck = Math.abs(pA.y - yBot) < 0.1 && Math.abs(pB.y - yBot) < 0.1;
    const isTopDeck = Math.abs(pA.y - yTop) < 0.1 && Math.abs(pB.y - yTop) < 0.1;
    if (isBottomDeck || isTopDeck) continue;
    pushQuad(
      positions,
      new THREE.Vector3(0, mm(pA.y), mm(pA.x)),
      new THREE.Vector3(mm(1000), mm(pA.y), mm(pA.x)),
      new THREE.Vector3(mm(1000), mm(pB.y), mm(pB.x)),
      new THREE.Vector3(0, mm(pB.y), mm(pB.x))
    );
  }

  // 2. Bottom base (y = -250) from x = 0..1000 notched seamlessly around the 90x40 female groove
  const botDeckPoly = [
    new THREE.Vector2(1000, -310),
    new THREE.Vector2(0, -310),
    ...uContour,
    new THREE.Vector2(0, 310),
    new THREE.Vector2(1000, 310),
  ];
  appendTriangulatedDeckXZ(positions, botDeckPoly, () => yBot, 0, false);

  // 3. Top flat crest (y = +800) with U-notch at x = 0..40 and two lifting pocket openings at 200..300 and 700..800
  const topGrooveDeck = [
    new THREE.Vector2(200, topZMin),
    new THREE.Vector2(0, topZMin),
    ...uContour,
    new THREE.Vector2(0, topZMax),
    new THREE.Vector2(200, topZMax),
  ];
  appendTriangulatedDeckXZ(positions, topGrooveDeck, () => yTop, 0, true);
  appendRectQuadXZ(positions, 300, 700, topZMin, topZMax, yTop, true);
  appendRectQuadXZ(positions, 800, 1000, topZMin, topZMax, yTop, true);

  for (const centerMm of [250, 750]) {
    appendRectQuadXZ(positions, centerMm - 50, centerMm + 50, topZMin, -35, yTop, true);
    appendRectQuadXZ(positions, centerMm - 50, centerMm + 50, 35, topZMax, yTop, true);
    appendDoubleFacedLiftingPocket(positions, centerMm);
  }

  // 4. Female groove walls (x = 0..40, y = -250..+800), -X cheeks, +X end cap, and 80x30 male key (x = 1000..1030)
  appendFemaleGrooveWalls(positions, uContour, yBot, () => yTop, 0);
  appendFemaleCheeksZY(positions, outer2d, -45, 45, 0);
  appendTriangulatedEndCapZY(positions, outer2d, 1000, 0, true);
  appendMaleShearKey(positions, { xBaseMm: 1000, zCenterMm: 0, yBotMm: yBot, yTopMm: yTop });

  return buildCreasedBufferGeo(positions);
}

// ============================================================================
// Tapered Terminal Section Geometry Builders (HyD H 2103)
// ============================================================================

const H2103_SIDE_SEGS = 28;
const H2103_CREST_ARC_SEGS = 6;
const H2103_TOP_RIGHT_IDX = 3 + H2103_SIDE_SEGS + H2103_CREST_ARC_SEGS; // rf.topTouch index
const H2103_TOP_LEFT_IDX = H2103_TOP_RIGHT_IDX + 1; // lf.topTouch index

function buildH2103RawRing(xMm, embedmentMm) {
  // Computes the 34/74-point (d_mm, y_mm) perimeter ring at station xMm in [0, 8000].
  // Footing below ground follows the upper barrier toe progressively with a minimum width of 170mm at the Unit 8 tip.
  const h = 800 * (1 - xMm / 8000);
  const dBaseR = 0;
  const dBaseL = xMm <= 5000 ? 675 - 105 * (xMm / 5000) : Math.max(170, 150 + 1.4 * h);

  if (xMm > 7830) {
    const uNose = THREE.MathUtils.clamp((xMm - 7830) / 170, 0, 1);
    const ring7830 = buildH2103RawRing(7830, embedmentMm);
    const xScale7830 = THREE.MathUtils.lerp(1, 170 / 174, uNose);
    const yShelf = embedmentMm > 0 ? -Math.min(3, embedmentMm * 0.15) : 0;
    const out = [
      new THREE.Vector2(dBaseL, -embedmentMm),
      new THREE.Vector2(dBaseR, -embedmentMm),
      new THREE.Vector2(dBaseR, yShelf),
    ];
    for (let idx = 2; idx < ring7830.length; idx++) {
      const pt = ring7830[idx];
      out.push(new THREE.Vector2(pt.x * xScale7830, THREE.MathUtils.lerp(pt.y, 0, uNose)));
    }
    out.push(new THREE.Vector2(dBaseL, yShelf));
    return out;
  }

  // 1. Right (traffic) profile polyline up to y = h
  const pR0 = new THREE.Vector2(0, 0);
  const pR1 = new THREE.Vector2(210, 300);
  const pR2 = new THREE.Vector2(263, 800);
  const rElbow = computeFillet(pR0, pR1, pR2, 250);
  const rMaster = [pR0, rElbow.T1.clone()];
  appendArcPoints(rMaster, rElbow, 16);
  rMaster.push(pR2);
  const rClipped = clipCurveByY(rMaster, h, true);
  const pTopR = rClipped[rClipped.length - 1];

  // 2. Left (tapered) profile polyline from y = h down to ground
  let lClipped;
  let dLGnd;
  if (h >= 300) {
    dLGnd = dBaseL;
    const pL0 = new THREE.Vector2(dLGnd, 0);
    const pL1 = new THREE.Vector2(430, 300);
    const pL2 = new THREE.Vector2(413, 800);
    const rElbowL = 250 * THREE.MathUtils.clamp((h - 300) / 55, 0, 1);
    let lMaster;
    if (rElbowL > 1) {
      const lElbow = computeFillet(pL2, pL1, pL0, rElbowL);
      lMaster = [pL2, lElbow.T1.clone()];
      appendArcPoints(lMaster, lElbow, 16);
      lMaster.push(pL0);
    } else {
      lMaster = [pL2, pL1, pL0];
    }
    lClipped = clipCurveByY(lMaster, h, false);
  } else {
    dLGnd = 150 + 1.4 * h;
    lClipped = [new THREE.Vector2(150 + (280 / 300) * h, h), new THREE.Vector2(dLGnd, 0)];
  }
  const pTopL = lClipped[0];

  // 3. Apply 40R (typical) curved fillets at both top crest corners via rolling-ball tangency
  const rCrest = Math.min(40, h * 0.42, Math.max(0, (pTopL.x - pTopR.x) * 0.32));
  let rightBodyPts = rClipped;
  let rightArcPts = Array.from({ length: H2103_CREST_ARC_SEGS }, () => pTopR.clone());
  let leftArcPts = Array.from({ length: H2103_CREST_ARC_SEGS }, () => pTopL.clone());
  let leftBodyPts = lClipped;

  if (rCrest > 0.5) {
    const rf = solveTopRollingBallFillet(rClipped, pTopR, h, rCrest, true);
    let aR1 = Math.atan2(rf.T.y - rf.O.y, rf.T.x - rf.O.x);
    const aR2 = Math.PI * 0.5;
    if (aR2 > aR1) aR1 += Math.PI * 2;
    rightBodyPts = [...rClipped.slice(0, rf.segIdx + 1), rf.T.clone()];
    rightArcPts = sampleCircleArc(rf.O, rCrest, aR1, aR2, H2103_CREST_ARC_SEGS, false);

    const lf = solveTopRollingBallFillet(lClipped, pTopL, h, rCrest, false);
    const aL1 = Math.PI * 0.5;
    let aL2 = Math.atan2(lf.T.y - lf.O.y, lf.T.x - lf.O.x);
    if (aL2 > aL1) aL2 -= Math.PI * 2;
    leftArcPts = sampleCircleArc(lf.O, rCrest, aL1, aL2, H2103_CREST_ARC_SEGS, true).slice(0, H2103_CREST_ARC_SEGS);
    leftBodyPts = [lf.T.clone(), ...lClipped.slice(lf.segIdx + 1)];
  }

  return [
    new THREE.Vector2(dBaseL, -embedmentMm),
    new THREE.Vector2(dBaseR, -embedmentMm),
    new THREE.Vector2(dBaseR, 0),
    ...resamplePolyline2D(rightBodyPts, H2103_SIDE_SEGS),
    ...rightArcPts,
    ...leftArcPts,
    ...resamplePolyline2D(leftBodyPts, H2103_SIDE_SEGS),
    new THREE.Vector2(dBaseL, 0),
  ];
}

function computeH2103ShearKeySpec(xMm, embedmentMm) {
  // Center shear key on the top flat crest midpoint and extend full height (-embedmentMm .. h)
  const ring = buildH2103RawRing(xMm, embedmentMm);
  const h = 800 * (1 - xMm / 8000);
  const dCenter = (ring[H2103_TOP_RIGHT_IDX].x + ring[H2103_TOP_LEFT_IDX].x) * 0.5;
  return { zCenterMm: dCenter - 337.5, yBotMm: -embedmentMm, yTopMm: h };
}

function evalTopProfileYAtD(ring, dMm) {
  const startIdx = H2103_TOP_RIGHT_IDX - H2103_CREST_ARC_SEGS;
  const endIdx = H2103_TOP_LEFT_IDX + H2103_CREST_ARC_SEGS + 1;
  for (let k = startIdx; k < endIdx; k++) {
    const a = ring[k];
    const b = ring[k + 1];
    if ((a.x <= dMm && b.x >= dMm) || (b.x <= dMm && a.x >= dMm)) {
      const dx = b.x - a.x;
      const t = Math.abs(dx) > 1e-6 ? THREE.MathUtils.clamp((dMm - a.x) / dx, 0, 1) : 0.5;
      return THREE.MathUtils.lerp(a.y, b.y, t);
    }
  }
  return ring[H2103_TOP_RIGHT_IDX].y;
}

function createH2103SegmentGeo(xStartMm, xEndMm, embedmentMm = 250, { hasFemaleKey = true, hasMaleKey = true } = {}) {
  const allStations = [
    0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000, 2250, 2500, 2750, 3000, 3250, 3500, 3750,
    4000, 4250, 4400, 4500, 4600, 4750, 4800, 4900, 5000, 5250, 5500, 5750, 6000, 6250, 6500,
    6750, 7000, 7250, 7500, 7700, 7750, 7830, 8000,
  ];
  const splitX = hasFemaleKey ? xStartMm + 40 : -1;
  const stationsMm = allStations.filter((x) => x > xStartMm && x < xEndMm && x !== splitX);
  stationsMm.unshift(xStartMm);
  if (hasFemaleKey && splitX < xEndMm) stationsMm.splice(1, 0, splitX);
  stationsMm.push(xEndMm);

  const rings2d = stationsMm.map((xMm) => buildH2103RawRing(xMm, embedmentMm));
  const rings = stationsMm.map((xMm, idx) =>
    rings2d[idx].map((p) => new THREE.Vector3(mm(xMm - xStartMm), mm(p.y), mm(p.x - 337.5)))
  );

  const positions = [];
  const ringLen = rings[0].length;
  const startSkinIdx = hasFemaleKey ? 1 : 0;

  if (hasFemaleKey) {
    const r0 = rings2d[0];
    const r1 = rings2d[1];
    const keySpecStart = computeH2103ShearKeySpec(xStartMm, embedmentMm);
    const dCenterStart = keySpecStart.zCenterMm + 337.5;
    const uContour = buildShearKeyContour(0, dCenterStart, { halfOpen: 45, depth: 40, taperDeg: 4 });
    const dL = dCenterStart - 45;
    const dR = dCenterStart + 45;

    let roofStartIdx = H2103_TOP_RIGHT_IDX;
    while (roofStartIdx > H2103_TOP_RIGHT_IDX - H2103_CREST_ARC_SEGS && r0[roofStartIdx].x > dL - 0.5) roofStartIdx--;
    let roofEndIdx = H2103_TOP_LEFT_IDX;
    while (roofEndIdx < H2103_TOP_LEFT_IDX + H2103_CREST_ARC_SEGS && r0[roofEndIdx].x < dR + 0.5) roofEndIdx++;

    for (let k = 1; k < ringLen; k++) {
      if (k >= roofStartIdx && k < roofEndIdx) continue;
      const kNext = (k + 1) % ringLen;
      pushQuad(positions, rings[0][k], rings[1][k], rings[1][kNext], rings[0][kNext], true);
    }

    const evalRoofY = (xLocal, dVal) => {
      const t = THREE.MathUtils.clamp(xLocal / 40, 0, 1);
      return THREE.MathUtils.lerp(evalTopProfileYAtD(r0, dVal), evalTopProfileYAtD(r1, dVal), t);
    };
    const topDeckPoly = [
      new THREE.Vector2(40, r1[roofStartIdx].x),
      new THREE.Vector2(0, r0[roofStartIdx].x),
      ...uContour,
      new THREE.Vector2(0, r0[roofEndIdx].x),
      new THREE.Vector2(40, r1[roofEndIdx].x),
    ];
    appendTriangulatedDeckXZ(positions, topDeckPoly, evalRoofY, -337.5, true);

    const botDeckPoly = [
      new THREE.Vector2(40, r1[1].x),
      new THREE.Vector2(0, r0[1].x),
      ...uContour,
      new THREE.Vector2(0, r0[0].x),
      new THREE.Vector2(40, r1[0].x),
    ];
    appendTriangulatedDeckXZ(positions, botDeckPoly, () => -embedmentMm, -337.5, false);

    appendFemaleGrooveWalls(positions, uContour, -embedmentMm, evalRoofY, -337.5);
    appendFemaleCheeksZY(positions, dedupePolygon2D(r0), dL, dR, -337.5);
  } else {
    appendTriangulatedEndCapZY(positions, dedupePolygon2D(rings2d[0]), 0, -337.5, false);
  }

  for (let s = startSkinIdx; s < rings.length - 1; s++) {
    for (let k = 0; k < ringLen; k++) {
      const kNext = (k + 1) % ringLen;
      pushQuad(positions, rings[s][k], rings[s + 1][k], rings[s + 1][kNext], rings[s][kNext], true);
    }
  }

  const segLenMm = xEndMm - xStartMm;
  appendTriangulatedEndCapZY(positions, dedupePolygon2D(rings2d[rings2d.length - 1]), segLenMm, -337.5, true);

  if (hasMaleKey) {
    const keySpec = computeH2103ShearKeySpec(xEndMm, embedmentMm);
    appendMaleShearKey(positions, {
      xBaseMm: segLenMm,
      zCenterMm: keySpec.zCenterMm,
      yBotMm: keySpec.yBotMm,
      yTopMm: keySpec.yTopMm,
      topSlopePerMm: 0.1,
    });
  }

  return buildCreasedBufferGeo(positions);
}

// ============================================================================
// Exported Concrete Profile & Median Barrier Models
// ============================================================================

function createSingleFacedUnitGeos() {
  const shapeFull = createSingleFacedShape({ notch: false, bottomCut: false });
  const shapeCut = createSingleFacedShape({ notch: false, bottomCut: true });
  const shapeCutNotch = createSingleFacedShape({ notch: true, bottomCut: true });

  const slices = [
    { shape: shapeFull, start: 0, len: 175 },
    { shape: shapeCut, start: 175, len: 25 },
    { shape: shapeCutNotch, start: 200, len: 100 },
    { shape: shapeCut, start: 300, len: 400 },
    { shape: shapeCutNotch, start: 700, len: 100 },
    { shape: shapeCut, start: 800, len: 25 },
    { shape: shapeFull, start: 825, len: 175 },
  ];

  const barrierGeo = buildExtrudedConcreteUnit(
    slices,
    [250, 750],
    { topWidthMm: 100, botWidthMm: 80, yBotMm: 670, yTopMm: 750, zStartMm: -192.5, zEndMm: -142.6 },
    [
      { xSolidMm: 175, xCutStartMm: 225, zRearMm: -192.5, zCutMm: -32.5 },
      { xSolidMm: 825, xCutStartMm: 775, zRearMm: -192.5, zCutMm: -32.5 },
    ]
  );
  const hookGeo = createLiftingHookLoopGeo(72);
  const a393Geo = createA393SheetGeo({
    fBot: new THREE.Vector2(192.5, -250),
    fToe: new THREE.Vector2(192.5, 0),
    fElbow: new THREE.Vector2(-14.5, 300),
    fTop: new THREE.Vector2(-67.5, 800),
  });

  return { barrierGeo, hookGeo, a393Geo };
}

function appendSingleFacedRun(parent, mats, geos, { units, gap, startX, zCenterMm = 0, flipZ = false }) {
  const unitLen = 1000;
  for (let i = 0; i < units; i++) {
    const ux = startX + i * (unitLen + gap);
    const unitGroup = new THREE.Group();
    unitGroup.position.set(mm(flipZ ? ux + unitLen : ux), 0, mm(zCenterMm));
    if (flipZ) unitGroup.rotation.y = Math.PI;

    addMesh(unitGroup, geos.barrierGeo, mats.concreteExposed, {
      name: `concrete_barrier_unit_${flipZ ? 'rear_' : ''}${i}`,
      label: 'Precast Concrete Barrier (Single Faced · H 2104/1C)',
      dimsMm: '1000 × 385 × 1050 mm (R250/R40, 250 mm embedded)',
      materialName: 'Grade 30/20 Precast Concrete + BS 4483 Type A393 Fabric',
    });

    addMesh(unitGroup, geos.a393Geo, mats.rebarSteel, {
      name: `a393_mesh_${flipZ ? 'rear_' : ''}${i}`,
      label: 'BS 4483 Type A393 Steel Fabric',
      dimsMm: 'Ø10 mm @ 200×200 mm · 60 mm Cover',
      materialName: 'Welded Steel Fabric to BS 4483 Type A393',
    });

    for (const hx of [250, 750]) {
      addMesh(unitGroup, geos.hookGeo, mats.rebarSteel, {
        x: mm(hx),
        y: mm(765),
        z: -mm(192.5 - 10),
        name: 'lifting_bar',
        label: 'Ø12 M.S. Permanent Lifting Bar',
        dimsMm: 'Ø12 mm Bar (in 100×50×70 mm recess)',
        materialName: 'Grade 250 Mild Steel (Wrapped w/ Anti-Corrosion Tape)',
      });
    }

    parent.add(unitGroup);
  }
}

function pushTriOriented(positions, a, b, c, outwardVec) {
  const ux = b.x - a.x;
  const uy = b.y - a.y;
  const uz = b.z - a.z;
  const vx = c.x - a.x;
  const vy = c.y - a.y;
  const vz = c.z - a.z;
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  if (nx * outwardVec.x + ny * outwardVec.y + nz * outwardVec.z < 0) {
    pushTriIfNonZero(positions, a, c, b);
  } else {
    pushTriIfNonZero(positions, a, b, c);
  }
}

function createRemovableUnitWithHolesGeo(unitLenMm, halfBaseMm, halfElbowMm, halfTopMm) {
  const halfWAtY = (yMm) => halfElbowMm - ((yMm - 300) / 500) * (halfElbowMm - halfTopMm);
  const yLow = 300;
  const yHigh = 755;

  const pTR = new THREE.Vector2(halfTopMm, 800);
  const pER = new THREE.Vector2(halfElbowMm, 300);
  const pTL = new THREE.Vector2(-halfTopMm, 800);
  const pEL = new THREE.Vector2(-halfElbowMm, 300);
  const fTopL = computeFillet(pEL, pTL, pTR, 40);
  const fTopR = computeFillet(pTL, pTR, pER, 40);

  const positions = [];

  // 1. Sloped 84° side walls (y = 300..755) with 2 hollow Ø100 mm circular holes at x = 475, 1425, y = 460
  // Supply outer rect CW and holes CCW so ShapeUtils.triangulateShape preserves exact vertex indexing
  const rect = [
    new THREE.Vector2(0, yLow),
    new THREE.Vector2(0, yHigh),
    new THREE.Vector2(unitLenMm, yHigh),
    new THREE.Vector2(unitLenMm, yLow),
  ];
  const holeSpecs = [475, 1425].map((cx) => {
    const pts = [];
    const segs = 24;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector2(cx + 50 * Math.cos(a), 460 + 50 * Math.sin(a)));
    }
    return { cx, cy: 460, pts };
  });

  const allPts = [...rect, ...holeSpecs[0].pts, ...holeSpecs[1].pts];
  const tris = THREE.ShapeUtils.triangulateShape(
    rect.map((p) => p.clone()),
    holeSpecs.map((h) => h.pts.map((p) => p.clone()))
  );
  const outPlusZ = new THREE.Vector3(0, 0, 1);
  const outMinusZ = new THREE.Vector3(0, 0, -1);

  for (const [ia, ib, ic] of tris) {
    const pa = allPts[ia];
    const pb = allPts[ib];
    const pc = allPts[ic];
    const za = halfWAtY(pa.y);
    const zb = halfWAtY(pb.y);
    const zc = halfWAtY(pc.y);

    pushTriOriented(
      positions,
      new THREE.Vector3(mm(pa.x), mm(pa.y), mm(za)),
      new THREE.Vector3(mm(pb.x), mm(pb.y), mm(zb)),
      new THREE.Vector3(mm(pc.x), mm(pc.y), mm(zc)),
      outPlusZ
    );
    pushTriOriented(
      positions,
      new THREE.Vector3(mm(pa.x), mm(pa.y), -mm(za)),
      new THREE.Vector3(mm(pb.x), mm(pb.y), -mm(zb)),
      new THREE.Vector3(mm(pc.x), mm(pc.y), -mm(zc)),
      outMinusZ
    );
  }

  // 2. Interior cylindrical bore liners pointing inward toward each hole axis
  for (const { cx, cy, pts } of holeSpecs) {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const za = halfWAtY(a.y);
      const zb = halfWAtY(b.y);
      const midOut = new THREE.Vector3(cx - (a.x + b.x) * 0.5, cy - (a.y + b.y) * 0.5, 0);
      const v0 = new THREE.Vector3(mm(a.x), mm(a.y), mm(za));
      const v1 = new THREE.Vector3(mm(a.x), mm(a.y), -mm(za));
      const v2 = new THREE.Vector3(mm(b.x), mm(b.y), -mm(zb));
      const v3 = new THREE.Vector3(mm(b.x), mm(b.y), mm(zb));
      pushTriOriented(positions, v0, v1, v2, midOut);
      pushTriOriented(positions, v0, v2, v3, midOut);
    }
  }

  // 3. Lower 55° walls + 50mm underside relief + Upper 40R crest along x = 0..unitLenMm
  const padIn = Math.min(halfBaseMm - 40, 150);
  const lowerChain = [
    new THREE.Vector2(-halfWAtY(yLow), yLow),
    new THREE.Vector2(-halfBaseMm, 0),
    new THREE.Vector2(-(halfBaseMm - padIn), 0),
    new THREE.Vector2(-(halfBaseMm - padIn), 50),
    new THREE.Vector2(halfBaseMm - padIn, 50),
    new THREE.Vector2(halfBaseMm - padIn, 0),
    new THREE.Vector2(halfBaseMm, 0),
    new THREE.Vector2(halfWAtY(yLow), yLow),
  ];

  const topLeftToRight = [new THREE.Vector2(-halfWAtY(yHigh), yHigh), fTopL.T1.clone()];
  appendArcPoints(topLeftToRight, fTopL, 8);
  topLeftToRight.push(fTopR.T1.clone());
  appendArcPoints(topLeftToRight, fTopR, 8);
  topLeftToRight.push(new THREE.Vector2(halfWAtY(yHigh), yHigh));
  const topRightToLeft = topLeftToRight.slice().reverse();

  const extrudeOpenChain = (chain) => {
    for (let i = 0; i < chain.length - 1; i++) {
      const p0 = chain[i];
      const p1 = chain[i + 1];
      // Outward 2D normal in (z, y) for CCW perimeter walk p0 -> p1: (dy, -dz)
      const outDir = new THREE.Vector3(0, -(p1.x - p0.x), p1.y - p0.y);
      const v0 = new THREE.Vector3(0, mm(p0.y), mm(p0.x));
      const v1 = new THREE.Vector3(mm(unitLenMm), mm(p0.y), mm(p0.x));
      const v2 = new THREE.Vector3(mm(unitLenMm), mm(p1.y), mm(p1.x));
      const v3 = new THREE.Vector3(0, mm(p1.y), mm(p1.x));
      pushTriOriented(positions, v0, v1, v2, outDir);
      pushTriOriented(positions, v0, v2, v3, outDir);
    }
  };
  extrudeOpenChain(lowerChain);
  extrudeOpenChain(topRightToLeft);

  // 4. End Caps at x = 0 (-X) and x = unitLenMm (+X)
  const capPoly = dedupePolygon2D([...lowerChain, ...topRightToLeft]);
  const capTris = THREE.ShapeUtils.triangulateShape(
    capPoly.map((p) => p.clone()),
    []
  );
  const outNegX = new THREE.Vector3(-1, 0, 0);
  const outPosX = new THREE.Vector3(1, 0, 0);
  for (const [i0, i1, i2] of capTris) {
    const a = capPoly[i0];
    const b = capPoly[i1];
    const c = capPoly[i2];
    pushTriOriented(
      positions,
      new THREE.Vector3(0, mm(a.y), mm(a.x)),
      new THREE.Vector3(0, mm(b.y), mm(b.x)),
      new THREE.Vector3(0, mm(c.y), mm(c.x)),
      outNegX
    );
    pushTriOriented(
      positions,
      new THREE.Vector3(mm(unitLenMm), mm(a.y), mm(a.x)),
      new THREE.Vector3(mm(unitLenMm), mm(b.y), mm(b.x)),
      new THREE.Vector3(mm(unitLenMm), mm(c.y), mm(c.x)),
      outPosX
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return toCreasedNormals(geo, Math.PI / 6);
}

export const CONCRETE_BARRIER_MODELS = [
  {
    id: 'h2104',
    drawingNo: 'H 2103 – H 2106B',
    title: 'Concrete Profile Barrier',
    category: 'Concrete Profile & Median Barriers',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2104-1c.pdf',
    description:
      'Complete precast Grade 30/20 New Jersey concrete profile barrier family (R250/R40 fillets, 250mm fixed embedment, BS 4483 A393 mesh & Ø12 lifting bars) covering H 2104/1C Single Faced, H 2104/2A Double Faced, H 2103 1:10 Terminal Section, H 2105/2 Granular/Planter Infill, and H 2106B Flanged Lighting Column Mount.',
    specs: {
      steel: 'BS 4483 Type A393 Welded Fabric (60mm cover) + 2× Ø12 M.S. Lifting Bars · 4× M24 Gr. 8.8 Bolts (H 2106B)',
      concrete: 'Grade 30/20 Precast + 50mm Topping (H 2105/2) / Grade 20/20 Plinth Fill (H 2106B)',
      finish: 'Smooth precast steel-mould finish (R250/R40 fillets) · 0.25mm PE sheeting & 20×20 joint sealant',
      notes: 'H 2104/1C (385×1050), H 2104/2A (620×1050), H 2103 (8×1000mm 1:10 taper), H 2105/2 (infill), H 2106B (flanged mount + draw pit + ducts).',
    },
    params: [
      {
        key: 'barrierVariant',
        label: 'Barrier Type (H 2103 – H 2106B)',
        type: 'select',
        options: [
          { value: 'single', label: 'Single Faced (H 2104/1C)' },
          { value: 'double', label: 'Double Faced (H 2104/2A)' },
          { value: 'terminal', label: 'Terminal Section 1:10 Taper (H 2103)' },
          { value: 'infill', label: 'With Granular / Planter Infill (H 2105/2)' },
          { value: 'flanged_mount', label: 'Flanged Lighting Column Mount (H 2106B)' },
        ],
        default: 'single',
      },
      {
        key: 'units',
        label: 'Precast Units (1000mm/unit)',
        type: 'range',
        min: 1,
        max: 5,
        step: 1,
        default: 3,
        unit: 'units',
        showWhen: (p) => p.barrierVariant !== 'terminal',
      },
      {
        key: 'jointGap',
        label: 'Sealant Joint Gap',
        type: 'range',
        min: 10,
        max: 25,
        step: 5,
        default: 15,
        unit: 'mm',
      },
      {
        key: 'infillWidth',
        label: 'Infill Core Width (H 2105/2)',
        type: 'range',
        min: 400,
        max: 1400,
        step: 100,
        default: 600,
        unit: 'mm',
        showWhen: (p) => p.barrierVariant === 'infill',
      },
      {
        key: 'infillType',
        label: 'Infill & Topping (H 2105/2 Note 4)',
        type: 'select',
        options: [
          { value: 'granular', label: 'Compacted Granular Fill + 50mm Concrete Topping' },
          { value: 'planter', label: 'Planter Soil Infill (Note 4 Open Top)' },
        ],
        default: 'granular',
        showWhen: (p) => p.barrierVariant === 'infill',
      },
      {
        key: 'coreWidth',
        label: 'Central Core Width Between Barriers',
        type: 'range',
        min: 500,
        max: 1000,
        step: 50,
        default: 500,
        unit: 'mm',
        showWhen: (p) => p.barrierVariant === 'flanged_mount',
      },
      {
        key: 'showColumnStub',
        label: 'Show Column Base Stub (By Others)',
        type: 'toggle',
        default: false,
        showWhen: (p) => p.barrierVariant === 'flanged_mount',
      },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const variant = params.barrierVariant || 'single';
      const units = variant === 'terminal' ? 8 : (Number(params.units) || 3);
      const gap = Number(params.jointGap) || 15;
      const unitLen = 1000;
      const totalL = units * unitLen + (units - 1) * gap;
      const startX = -totalL / 2;

      if (variant === 'single') {
        const geos = createSingleFacedUnitGeos();
        appendSingleFacedRun(group, mats, geos, { units, gap, startX, zCenterMm: 0, flipZ: false });
        return {
          group,
          dimensionsMm: { length: totalL, width: 385, height: 1050 },
          summary: `${units} × H 2104/1C Single-Faced unit(s) · R250/R40 profile · 250mm embedment`,
        };
      }

      if (variant === 'double') {
        const barrierGeo = createDoubleFacedUnitGeo();
        const hookGeo = createLiftingHookLoopGeo(0);
        const a393Geo = createDoubleFacedA393MeshGeo();

        for (let i = 0; i < units; i++) {
          const ux = startX + i * (unitLen + gap);
          addMesh(group, barrierGeo, mats.concreteExposed, {
            x: mm(ux),
            name: `double_barrier_${i}`,
            label: 'Precast Concrete Barrier (Double Faced · H 2104/2A)',
            dimsMm: '1000 × 620 × 1050 mm (R250/R40, 90×40 / 80×30 Shear Keys)',
            materialName: 'Grade 30/20 Precast Concrete + BS 4483 Type A393 Fabric',
          });

          addMesh(group, a393Geo, mats.rebarSteel, {
            x: mm(ux),
            name: `a393_mesh_${i}`,
            label: 'BS 4483 Type A393 Steel Fabric (Double-Sided)',
            dimsMm: '2× Ø10 mm @ 200×200 mm · 60 mm Cover',
            materialName: 'Welded Steel Fabric to BS 4483 Type A393',
          });

          for (const hx of [250, 750]) {
            addMesh(group, hookGeo, mats.rebarSteel, {
              x: mm(ux + hx),
              y: mm(765),
              z: 0,
              name: 'lifting_bar',
              label: 'Ø12 M.S. Permanent Lifting Bar',
              dimsMm: 'Ø12 mm Bar (in 100×70×70 mm recess)',
              materialName: 'Grade 250 Mild Steel (Wrapped w/ Anti-Corrosion Tape)',
            });
          }
        }

        return {
          group,
          dimensionsMm: { length: totalL, width: 620, height: 1050 },
          summary: `${units} × H 2104/2A Double-Faced unit(s) · 620mm base → 200mm top · R250/R40`,
        };
      }

      if (variant === 'terminal') {
        const embedmentMm = 250;
        const widthAtMm = (x) =>
          x <= 5000
            ? Math.round(675 - 105 * (x / 5000))
            : Math.round(Math.max(170, 150 + 1.4 * 800 * (1 - x / 8000)));

        for (let i = 0; i < units; i++) {
          const x0 = i * unitLen;
          const x1 = (i + 1) * unitLen;
          const ux = startX + i * (unitLen + gap);
          const h0 = Math.round(800 * (1 - x0 / 8000));
          const h1 = Math.round(800 * (1 - x1 / 8000));
          const w0 = widthAtMm(x0);
          const w1 = widthAtMm(x1);
          const unitGeo = createH2103SegmentGeo(x0, x1, embedmentMm, {
            hasFemaleKey: true,
            hasMaleKey: i < units - 1,
          });

          addMesh(group, unitGeo, mats.concreteExposed, {
            x: mm(ux),
            name: `concrete_terminal_unit_${i}`,
            label: `Terminal Concrete Barrier Unit #${i + 1} (H 2103)`,
            dimsMm: `1000 × ${w0}→${w1} mm · Height ${h0}→${h1} mm (+${embedmentMm} mm base, 90×40/80×30 keys)`,
            materialName: 'Grade 30/20 Precast Concrete (250R / 40R Fillets)',
          });
        }

        return {
          group,
          dimensionsMm: { length: totalL, width: 675, height: 1050 },
          summary: `H 2103 Terminal · 8 precast units (${gap}mm joints) · 1:10 taper to ground`,
        };
      }

      if (variant === 'flanged_mount') {
        // H 2106B — uses exact same single-faced H 2104/1C CPB units back-to-back across coreWidth (min 3 units for 3000mm plinth)
        const effUnits = Math.max(3, units);
        const effL = effUnits * unitLen + (effUnits - 1) * gap;
        const effStartX = -effL / 2;
        const coreW = Math.max(500, Number(params.coreWidth) || 500);
        const halfCore = coreW / 2;
        const totalWidth = 385 + coreW + 385;
        const geos = createSingleFacedUnitGeos();
        appendSingleFacedRun(group, mats, geos, { units: effUnits, gap, startX: effStartX, zCenterMm: +(halfCore + 192.5), flipZ: false });
        appendSingleFacedRun(group, mats, geos, { units: effUnits, gap, startX: effStartX, zCenterMm: -(halfCore + 192.5), flipZ: true });

        // Grade 20/20 reinforced concrete infill (full depth y=-250..+800, hollow pocket around draw pit x=-500..+100)
        const leftFillL = effL / 2 - 500;
        if (leftFillL > 0) {
          createBoxMm(group, leftFillL, 1050, coreW, mats.concreteExposed, {
            x: mm(-effL / 2 + leftFillL / 2),
            y: mm(275),
            name: 'plinth_fill_left',
            label: 'Grade 20/20 In-situ Concrete Fill (H 2106B)',
          });
        }
        const rightFillL = effL / 2 - 100;
        if (rightFillL > 0) {
          createBoxMm(group, rightFillL, 1050, coreW, mats.concreteExposed, {
            x: mm(100 + rightFillL / 2),
            y: mm(275),
            name: 'plinth_fill_right',
            label: 'Grade 20/20 In-situ Concrete Fill (H 2106B)',
          });
        }
        // Lower concrete base under draw pit (600mm span, y=-250..+300)
        createBoxMm(group, 600, 550, coreW, mats.concreteExposed, {
          x: mm(-200),
          y: mm(25),
          name: 'plinth_fill_mid_base',
          label: 'Concrete Base Under Draw Pit (H 2106B)',
        });
        // Removable concrete draw-pit cover (550×300×50) + M.S. lifting handle
        createBoxMm(group, 550, 50, 300, mats.concreteExposed, {
          x: mm(-200),
          y: mm(775),
          name: 'pit_cover',
          label: 'Removable Concrete Cover (550×300×50, H 2106B)',
        });
        createBoxMm(group, 100, 22, 12, mats.galvanizedSteel, {
          x: mm(-200),
          y: mm(811),
          name: 'lifting_handle',
          label: 'M.S. Lifting Handle (H 2106B)',
        });
        // Ø100 & Ø75 PVC ducts running longitudinally through barrier plinth
        createCylMm(group, 50, 50, effL + 400, mats.darkSteel, {
          y: mm(250),
          z: mm(-70),
          rz: Math.PI / 2,
          name: 'pvc_duct_100',
          label: 'Ø100 PVC Cable Duct (H 2106B)',
        }, 18);
        createCylMm(group, 37.5, 37.5, effL + 400, mats.darkSteel, {
          y: mm(470),
          z: mm(70),
          rz: Math.PI / 2,
          name: 'pvc_duct_75',
          label: 'Ø75 PVC Cable Duct (H 2106B)',
        }, 16);
        // Anchor assembly centered at x = +450mm
        const ax = mm(450);
        createBoxMm(group, 400, 10, 400, mats.galvanizedSteel, {
          x: ax,
          y: mm(105),
          name: 'anchor_plate',
          label: '400×400×10 M.S. Anchor Plate (H 2106B)',
        });
        for (const bx of [-150, 150]) {
          for (const bz of [-150, 150]) {
            createCylMm(group, 12, 12, 820, mats.galvanizedSteel, {
              x: ax + mm(bx),
              y: mm(510),
              z: mm(bz),
              name: 'm24_anchor_bolt',
              label: 'M24 Gr. 8.8 Anchor Bolt (800mm, H 2106B)',
            }, 12);
            createCylMm(group, 30, 30, 16, mats.darkSteel, {
              x: ax + mm(bx),
              y: mm(840),
              z: mm(bz),
              name: 'm24_nut_washer',
              label: 'M24 Nut & Ø60×6 Washer (Bitumen Coated)',
            }, 6);
          }
        }
        createBoxMm(group, 400, 20, 400, mats.galvanizedSteel, {
          x: ax,
          y: mm(820),
          name: 'flange_plate',
          label: '400×400×20 Galv. Column Flange Plate (H 2106B)',
        });
        if (params.showColumnStub) {
          createCylMm(group, 110, 115, 650, mats.galvanizedSteel, {
            x: ax,
            y: mm(1155),
            name: 'lighting_column_stub',
            label: '10m/12m Flanged Lighting Column Stub (By Others)',
          }, 24);
        }
        return {
          group,
          dimensionsMm: { length: effL + 400, width: totalWidth, height: params.showColumnStub ? 1730 : 1170 },
          summary: `H 2106B Flanged Column Mount · Core ${coreW}mm · ${effUnits} H 2104/1C pair(s) · 4× M24 bolts`,
        };
      }

      // variant === 'infill' — HyD Drawing No. H 2105/2
      const infillWidth = Number(params.infillWidth) || 600;
      const infillType = params.infillType || 'granular';
      const isGranular = infillType === 'granular';
      const halfInfill = infillWidth / 2;
      const totalWidth = 385 + infillWidth + 385;

      const geos = createSingleFacedUnitGeos();
      // Right (+Z traffic-facing) and Left (-Z traffic-facing) H 2104/1C barriers back-to-back across infill core
      appendSingleFacedRun(group, mats, geos, {
        units,
        gap,
        startX,
        zCenterMm: +(halfInfill + 192.5),
        flipZ: false,
      });
      appendSingleFacedRun(group, mats, geos, {
        units,
        gap,
        startX,
        zCenterMm: -(halfInfill + 192.5),
        flipZ: true,
      });

      // 0.25mm Polyethylene sheeting lining inner concrete walls and base (H 2105/2 Note 3)
      const polyMat = new THREE.MeshStandardMaterial({
        color: 0x1b212c,
        metalness: 0.15,
        roughness: 0.42,
      });
      const sheetWallH = isGranular ? 1000 : 950;
      const sheetWallGeo = new THREE.BoxGeometry(mm(totalL), mm(sheetWallH), mm(4));
      for (const sSign of [-1, +1]) {
        addMesh(group, sheetWallGeo, polyMat, {
          x: 0,
          y: mm(-250 + sheetWallH / 2),
          z: mm(sSign * (halfInfill - 2)),
          name: `poly_sheeting_wall_${sSign > 0 ? 'front' : 'rear'}`,
          label: '0.25 mm Polyethylene Sheeting (H 2105/2)',
          dimsMm: `${totalL} × ${sheetWallH} × 0.25 mm liner`,
          materialName: '0.25 mm Nominal Polyethylene Sheeting (H 2105/2 Note 3)',
        });
      }
      const sheetBotGeo = new THREE.BoxGeometry(mm(totalL), mm(4), mm(infillWidth));
      addMesh(group, sheetBotGeo, polyMat, {
        x: 0,
        y: mm(-248),
        z: 0,
        name: 'poly_sheeting_base',
        label: '0.25 mm Polyethylene Base Sheeting (H 2105/2)',
        dimsMm: `${totalL} × ${infillWidth} × 0.25 mm liner`,
        materialName: '0.25 mm Nominal Polyethylene Sheeting (H 2105/2 Note 3)',
      });

      // Core infill: Compacted Granular Fill (H 2105/2) OR Planter Soil Infill (Note 4)
      const coreTopY = isGranular ? 748 : 700;
      const coreH = coreTopY - -246;
      const coreW = Math.max(20, infillWidth - 8);
      const fillMat = new THREE.MeshStandardMaterial(
        isGranular
          ? { color: 0x8f8272, metalness: 0.02, roughness: 0.96 }
          : { color: 0x4c3a28, metalness: 0.0, roughness: 0.98 }
      );
      const fillGeo = new THREE.BoxGeometry(mm(totalL), mm(coreH), mm(coreW));
      addMesh(group, fillGeo, fillMat, {
        x: 0,
        y: mm(-246 + coreH / 2),
        z: 0,
        name: isGranular ? 'granular_infill_core' : 'planter_soil_core',
        label: isGranular ? 'Compacted Granular Fill (H 2105/2)' : 'Planter Soil Infill (H 2105/2 Note 4)',
        dimsMm: `${totalL} × ${infillWidth} × ${Math.round(coreH)} mm`,
        materialName: isGranular
          ? 'Compacted Selected Granular Fill (H 2105/2)'
          : 'Topsoil / Planter Soil Infill (H 2105/2 Note 4)',
      });

      if (isGranular) {
        // 50mm Grade 30/20 concrete topping seated inside the 50×50 rebates, bordered by 20×20 joint sealant
        const toppingWidth = infillWidth + 60; // Laps 30mm into each 50×50 rebate, leaving 20mm outer gap for 20×20 sealant
        const toppingGeo = new THREE.BoxGeometry(mm(totalL), mm(50), mm(toppingWidth));
        addMesh(group, toppingGeo, mats.concreteExposed, {
          x: 0,
          y: mm(775),
          z: 0,
          name: 'concrete_topping_50',
          label: '50 mm Grade 30/20 Concrete Topping (H 2105/2)',
          dimsMm: `${totalL} × ${toppingWidth} × 50 mm thk`,
          materialName: 'Grade 30/20 In-situ Concrete Topping (H 2105/2)',
        });

        // 2× 20×20 mm Joint Sealant along both top edges of the 50×50 rebates
        const sealantGeo = new THREE.BoxGeometry(mm(totalL), mm(20), mm(20));
        for (const sSign of [-1, +1]) {
          addMesh(group, sealantGeo, mats.darkSteel, {
            x: 0,
            y: mm(790),
            z: mm(sSign * (halfInfill + 40)),
            name: `top_joint_sealant_${sSign > 0 ? 'front' : 'rear'}`,
            label: '20×20 mm Joint Sealant (H 2105/2)',
            dimsMm: `${totalL} × 20 × 20 mm elastomeric sealant`,
            materialName: 'Elastomeric Joint Sealant 20×20 mm (H 2105/2)',
          });
        }
      }

      return {
        group,
        dimensionsMm: { length: totalL, width: totalWidth, height: 1050 },
        summary: `H 2105/2 With ${isGranular ? 'Granular Fill + 50mm Topping' : 'Planter Soil'} · ${infillWidth}mm infill · ${units} pair(s)`,
      };
    },
  },

  {
    id: 'h2108c',
    drawingNo: 'H 2108C',
    title: 'Emergency Crash Gate',
    category: 'Gates',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2108c.pdf',
    description:
      'Removable red-painted DN 50 & DN 20 tubular steel emergency crash gate with cantilevered rounded wings, X-braced 1200 mm central frame, Ø45×900 mm cast iron shear rods sliding into DN 50 concrete-embedded sleeves, and 600×600×600 mm Grade 20/20 footings.',
    specs: {
      steel: 'DN 50 Type L2 G.I. perimeter frame (OD 60.3 mm) + DN 20 X-bracing (OD 26.9 mm) · Ø45×900 mm Cast Iron Rods + M10 bolts',
      concrete: '2× Grade 20/20 concrete footings (600×600×600 mm) with 150×150×460 mm weak-mortar recesses & DN 50 sleeves',
      finish: 'Galvanized to BS EN 10255 + Paint System I Red (H 2108C Note 2)',
      notes: 'Center bay 1200 mm; side wings adjustable 500–1200 mm (Note 3). Refer to H 2276 for emergency access gate at central reserve crossings (Note 5).',
    },
    params: [
      {
        key: 'wingWidth',
        label: 'Side Wing Length (Note 3)',
        type: 'range',
        min: 500,
        max: 1200,
        step: 100,
        default: 800,
        unit: 'mm',
      },
      {
        key: 'finish',
        label: 'Gate Surface Finish (Note 2)',
        type: 'select',
        options: [
          { value: 'red', label: 'Paint System I Red (Standard H 2108C)' },
          { value: 'galv', label: 'Hot-Dip Galvanized Only' },
        ],
        default: 'red',
      },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const wingW = Number(params.wingWidth) || 800;
      const mat = getFinishMat(mats, params.finish || 'red');
      const totalL = 1200 + wingW * 2;
      const halfSpan = 600;
      const halfOuterX = halfSpan + wingW;

      // DN 50 (OD 60.3mm -> R = 30.15mm) perimeter frame: top CL y=935, lower CL y=405 (height diff 530, R_bend=265)
      const yLow = 405;
      const yHigh = 935;
      const yMid = (yLow + yHigh) / 2; // 670 mm
      const rBend = (yHigh - yLow) / 2; // 265 mm
      const xBendCenter = halfOuterX - rBend;
      const rTube50 = 30.15;
      const rTube20 = 13.45;

      // Build continuous closed loop for upper/lower horizontal rails + two semicircular end wings
      const loopPts = [];
      const addArcPts = (cx, cy, r, aStart, aEnd, steps = 16) => {
        for (let i = 0; i <= steps; i++) {
          const a = aStart + ((aEnd - aStart) * i) / steps;
          loopPts.push(new THREE.Vector3(mm(cx + r * Math.cos(a)), mm(cy + r * Math.sin(a)), 0));
        }
      };
      addArcPts(xBendCenter, yMid, rBend, -Math.PI / 2, Math.PI / 2, 18);
      addArcPts(-xBendCenter, yMid, rBend, Math.PI / 2, (Math.PI * 3) / 2, 18);
      loopPts.push(loopPts[0].clone());

      const frameCurve = new THREE.CurvePath();
      for (let i = 0; i < loopPts.length - 1; i++) {
        frameCurve.add(new THREE.LineCurve3(loopPts[i], loopPts[i + 1]));
      }
      const frameGeo = new THREE.TubeGeometry(frameCurve, 120, mm(rTube50), 14, true);
      addMesh(group, frameGeo, mat, {
        name: 'crash_gate_frame',
        label: 'DN 50 Tubular Crash Gate Frame (H 2108C)',
        dimsMm: `${totalL} × 590 × 60.3 mm OD (R265 mm Wing Loops)`,
        materialName: params.finish === 'galv' ? 'DN 50 Galvanized Steel Tube (BS EN 10255)' : 'DN 50 G.I. Tube · Paint System I Red (H 2108C)',
      });

      // Vertical DN 50 frame posts & buried sleeves/shear rods at x = ±600 mm
      for (const sx of [-halfSpan, +halfSpan]) {
        const tag = sx < 0 ? 'left' : 'right';

        // Removable upper gate leg (y = 45..935 mm, leaving 5mm clearance gap above ground sleeve collar)
        createCylMm(group, rTube50, rTube50, 890, mat, {
          x: mm(sx),
          y: mm(490),
          z: 0,
          name: `gate_leg_${tag}`,
          label: 'DN 50 Vertical Gate Leg',
          dimsMm: 'Ø60.3 × 890 mm (5 mm gap above ground collar)',
          materialName: 'DN 50 G.I. Tube (BS EN 10255)',
        }, 18);

        // Ground-embedded DN 50 socket sleeve (-460..+40 mm)
        createCylMm(group, rTube50, rTube50, 500, mats.galvanizedSteel, {
          x: mm(sx),
          y: mm(-210),
          z: 0,
          isFooting: true,
          name: `ground_sleeve_${tag}`,
          label: 'DN 50 Concrete-Embedded Sleeve',
          dimsMm: 'Ø60.3 × 500 mm (-460 mm embedded + 40 mm lip)',
          materialName: 'DN 50 Hot-Dip Galvanized Steel Sleeve',
        }, 18);

        // Ø45 × 900 mm Cast Iron Shear Rod inside post & sleeve (-330..+570 mm)
        createCylMm(group, 22.5, 22.5, 900, mats.darkSteel, {
          x: mm(sx),
          y: mm(120),
          z: 0,
          name: `cast_iron_rod_${tag}`,
          label: 'Ø45 × 900 mm Cast Iron Shear Rod (H 2108C)',
          dimsMm: 'Ø45 × 900 mm (330 mm in sleeve, 570 mm in leg)',
          materialName: 'Cast Iron Shear Rod (H 2108C)',
        }, 16);

        // 2× Ø10 mm locking/pin bolts through leg & sleeve collar
        for (const boltY of [75, 260]) {
          createCylMm(group, 5, 5, 92, mats.galvanizedSteel, {
            x: mm(sx),
            y: mm(boltY),
            z: 0,
            rx: Math.PI / 2,
            name: `gate_pin_bolt_${tag}_${boltY}`,
            label: 'Ø10 mm Gate Locking Bolt & Nut',
            dimsMm: 'Ø10 × 92 mm Galvanized Bolt',
            materialName: 'Galvanized Steel Bolt, Nut & Washer',
          }, 10);
        }

        // 150×150×330 mm weak-mortar pocket & 600×600×600 mm Grade 20/20 footing
        createBoxMm(group, 150, 330, 150, mats.concreteExposed, {
          x: mm(sx),
          y: mm(-165),
          z: 0,
          isFooting: true,
          name: `weak_mortar_pocket_${tag}`,
          label: '150×150 mm Weak Mortar Pocket (H 2108C)',
          dimsMm: '150 × 150 × 330 mm Weak Mortar Infill',
          materialName: 'Weak Mortar Infill inside 150×150 Recess',
        });

        createBoxMm(group, 600, 597, 600, mats.concreteFooting, {
          x: mm(sx),
          y: mm(-301.5),
          z: 0,
          isFooting: true,
          name: `crash_gate_footing_${tag}`,
          label: 'Grade 20/20 Concrete Footing (H 2108C)',
          dimsMm: '600 × 600 × 600 mm (Grade 20/20)',
          materialName: 'Grade 20/20 In-situ Concrete Footing',
        });
      }

      // DN 20 (OD 26.9 mm) diagonal X-bracing inside 1200 mm central opening
      const diagLen = Math.hypot(1200, yHigh - yLow);
      const diagAngle = Math.atan2(yHigh - yLow, 1200);
      for (const sign of [-1, +1]) {
        createCylMm(group, rTube20, rTube20, diagLen, mat, {
          x: 0,
          y: mm(yMid),
          z: 0,
          rz: sign * (Math.PI / 2 - diagAngle),
          name: `x_brace_${sign > 0 ? 'a' : 'b'}`,
          label: 'DN 20 Diagonal Cross-Brace (H 2108C)',
          dimsMm: `Ø26.9 × ${Math.round(diagLen)} mm`,
          materialName: 'DN 20 G.I. Tube · Paint System I Red',
        }, 12);
      }

      return {
        group,
        dimensionsMm: { length: totalL, width: 600, height: 965 },
        summary: `H 2108C Emergency Crash Gate · 1200mm bay + 2×${wingW}mm wings · Ø45×900mm C.I. rods`,
      };
    },
  },

  {
    id: 'h2254',
    drawingNo: 'H 2254 – H 2256',
    title: 'Removable Concrete Barrier (Traffic Diversion)',
    category: 'Concrete Profile & Median Barriers',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2254.pdf',
    description:
      'Grade 30/20 removable precast concrete barrier system for contraflow & traffic diversion: H 2255 3000mm buried end anchor block, H 2256 1900mm surface-resting removable units with 100mm interlocking T20 U-bar pin joints & Ø40 drop-wedge locking pins, and H 2254 red/white painted top bands.',
    specs: {
      steel: 'T16/T20 rebar (40mm cover) · Hot-dip galvanized T20 U-bars (R40/60R) + Ø40mm drop-wedge Locking Pins + 20mm steel end plates',
      concrete: 'Grade 30/20 (Class F3 formed, U3 unformed) · H 2255 anchor embedded 250mm; H 2256 units surface-resting with 50mm relief',
      finish: 'H 2254 top surface painted in alternate red (BS 381C No. 538) and white bands · Ø100mm lift eyes',
      notes: '3000mm anchor block + 1900mm removable units with 100mm pin joints. Base width 775+w mm (top 250+w mm), w <= 525mm (H 2255/56 Note 2).',
    },
    params: [
      {
        key: 'units',
        label: 'Removable Units (1900mm/unit)',
        type: 'range',
        min: 1,
        max: 5,
        step: 1,
        default: 3,
        unit: 'units',
      },
      {
        key: 'anchorConfig',
        label: 'End Anchor Blocks (H 2255)',
        type: 'select',
        options: [
          { value: 'left', label: 'Left 3m End Anchor Block + Units (H 2254)' },
          { value: 'both', label: 'Both Ends 3m Anchor Blocks + Units' },
          { value: 'units_only', label: 'Typical Removable Units Only (H 2256)' },
        ],
        default: 'left',
      },
      {
        key: 'extraWidth',
        label: "Widening Parameter 'w' (Note 2)",
        type: 'range',
        min: 0,
        max: 500,
        step: 50,
        default: 0,
        unit: 'mm',
      },
      {
        key: 'redWhiteTop',
        label: 'Red / White Top Stripes (H 2254)',
        type: 'toggle',
        default: true,
      },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const units = Number(params.units) || 3;
      const anchorCfg = params.anchorConfig || 'left';
      const w = THREE.MathUtils.clamp(Number(params.extraWidth) || 0, 0, 525);
      const redWhiteTop = params.redWhiteTop !== false;

      const halfTop = (250 + w) / 2;
      const halfElbow = halfTop + 500 * Math.tan(THREE.MathUtils.degToRad(6)); // 84° wall
      const halfBase = (775 + w) / 2;
      const baseWidth = Math.round(775 + w);
      const topWidth = Math.round(250 + w);

      const anchorLen = 3000;
      const unitLen = 1900;
      const pinGap = 100;
      const hasLeftAnchor = anchorCfg === 'left' || anchorCfg === 'both';
      const hasRightAnchor = anchorCfg === 'both';

      const totalUnitsSpan = units * unitLen + Math.max(0, units - 1) * pinGap;
      const totalL =
        totalUnitsSpan +
        (hasLeftAnchor ? anchorLen + pinGap : 0) +
        (hasRightAnchor ? anchorLen + pinGap : 0);

      let cursorX = -totalL / 2;

      const anchorGeo = new THREE.ExtrudeGeometry(
        (() => {
          const pTR = new THREE.Vector2(mm(halfTop), mm(800));
          const pER = new THREE.Vector2(mm(halfElbow), mm(300));
          const pBR = new THREE.Vector2(mm(halfBase), 0);
          const pTL = new THREE.Vector2(mm(-halfTop), mm(800));
          const pEL = new THREE.Vector2(mm(-halfElbow), mm(300));
          const pBL = new THREE.Vector2(mm(-halfBase), 0);
          const fTopL = computeFillet(pEL, pTL, pTR, mm(40));
          const fTopR = computeFillet(pTL, pTR, pER, mm(40));
          const s = new THREE.Shape();
          s.moveTo(pBL.x, 0);
          s.lineTo(pEL.x, pEL.y);
          s.lineTo(fTopL.T1.x, fTopL.T1.y);
          s.absarc(fTopL.O.x, fTopL.O.y, mm(40), fTopL.a1, fTopL.a2, fTopL.clockwise);
          s.lineTo(fTopR.T1.x, fTopR.T1.y);
          s.absarc(fTopR.O.x, fTopR.O.y, mm(40), fTopR.a1, fTopR.a2, fTopR.clockwise);
          s.lineTo(pER.x, pER.y);
          s.lineTo(pBR.x, 0);
          s.lineTo(pBR.x, -mm(250));
          s.lineTo(pBL.x, -mm(250));
          s.closePath();
          return s;
        })(),
        { depth: mm(anchorLen), bevelEnabled: false, curveSegments: 8 }
      );
      anchorGeo.rotateY(Math.PI / 2);

      const unitGeo = createRemovableUnitWithHolesGeo(unitLen, halfBase, halfElbow, halfTop);

      // Shared T20 Hot-Dip Galvanized U-Bar eye projecting 50mm into the 100mm pin joint (R40 outer, Ø20mm)
      const makeUBarGeo = (dirSign) => {
        const p = new THREE.CurvePath();
        const xIn = -dirSign * mm(180);
        const xArc = dirSign * mm(42);
        const r = mm(32);
        p.add(new THREE.LineCurve3(new THREE.Vector3(xIn, 0, -r), new THREE.Vector3(xArc - dirSign * r, 0, -r)));
        const curvePts = [];
        for (let i = 0; i <= 12; i++) {
          const a = -Math.PI / 2 + (Math.PI * i) / 12;
          curvePts.push(
            new THREE.Vector3(xArc + dirSign * r * Math.cos(a) - dirSign * r, 0, r * Math.sin(a))
          );
        }
        for (let i = 0; i < curvePts.length - 1; i++) {
          p.add(new THREE.LineCurve3(curvePts[i], curvePts[i + 1]));
        }
        p.add(new THREE.LineCurve3(new THREE.Vector3(xArc - dirSign * r, 0, r), new THREE.Vector3(xIn, 0, r)));
        return createCappedTubeGeo(p, 36, mm(10), 10);
      };
      const uBarRightGeo = makeUBarGeo(+1);
      const uBarLeftGeo = makeUBarGeo(-1);

      const addPinConnectionAt = (xCenterMm) => {
        // Interlocking T20 U-bars at upper (y=650 / 610) & lower (y=190 / 150) + Ø40mm Locking Pin
        addMesh(group, uBarRightGeo, mats.galvanizedSteel, {
          x: mm(xCenterMm - 50),
          y: mm(650),
          z: 0,
          name: 'u_bar_upper_l',
          label: 'T20 Galvanized U-Bar Loop (H 2256)',
          dimsMm: 'Ø20 mm T20 U-Bar (40R, +50 mm projection)',
          materialName: 'Grade 460 T20 Steel · Hot-Dip Galvanized',
        });
        addMesh(group, uBarLeftGeo, mats.galvanizedSteel, {
          x: mm(xCenterMm + 50),
          y: mm(610),
          z: 0,
          name: 'u_bar_upper_r',
          label: 'T20 Galvanized U-Bar Loop (H 2256)',
          dimsMm: 'Ø20 mm T20 U-Bar (40R, +50 mm projection)',
          materialName: 'Grade 460 T20 Steel · Hot-Dip Galvanized',
        });
        addMesh(group, uBarRightGeo, mats.galvanizedSteel, {
          x: mm(xCenterMm - 50),
          y: mm(190),
          z: 0,
          name: 'u_bar_lower_l',
          label: 'T20 Galvanized U-Bar Loop (H 2256)',
          dimsMm: 'Ø20 mm T20 U-Bar (40R, +50 mm projection)',
          materialName: 'Grade 460 T20 Steel · Hot-Dip Galvanized',
        });
        addMesh(group, uBarLeftGeo, mats.galvanizedSteel, {
          x: mm(xCenterMm + 50),
          y: mm(150),
          z: 0,
          name: 'u_bar_lower_r',
          label: 'T20 Galvanized U-Bar Loop (H 2256)',
          dimsMm: 'Ø20 mm T20 U-Bar (40R, +50 mm projection)',
          materialName: 'Grade 460 T20 Steel · Hot-Dip Galvanized',
        });

        // Ø40mm Hot-Dip Galvanized Locking Pin + top L-handle
        createCylMm(group, 20, 20, 620, mats.galvanizedSteel, {
          x: mm(xCenterMm),
          y: mm(400),
          z: 0,
          name: 'locking_pin',
          label: 'Ø40 mm Drop-Wedge Locking Pin (H 2256)',
          dimsMm: 'Ø40 × 620 mm + Top L-Handle',
          materialName: 'Mild Steel · Hot-Dip Galvanized (H 2256)',
        }, 16);
        createCylMm(group, 10, 10, 110, mats.galvanizedSteel, {
          x: mm(xCenterMm + 45),
          y: mm(720),
          z: 0,
          rz: Math.PI / 2,
          name: 'locking_pin_handle',
          label: 'Locking Pin L-Handle (R16)',
          dimsMm: 'Ø20 × 110 mm bent handle',
          materialName: 'Mild Steel · Hot-Dip Galvanized (H 2256)',
        }, 10);
      };

      const addAnchorBlockAt = (xStartMm, sideTag) => {
        addMesh(group, anchorGeo, mats.concreteExposed, {
          x: mm(xStartMm),
          name: `anchor_block_${sideTag}`,
          label: '3m Concrete End Anchor Block (H 2255)',
          dimsMm: `3000 × ${baseWidth} × 1050 mm (250 mm buried base)`,
          materialName: 'Grade 30/20 In-situ / Precast Concrete (H 2255)',
        });
      };

      const pinCenters = [];

      if (hasLeftAnchor) {
        addAnchorBlockAt(cursorX, 'left');
        pinCenters.push(cursorX + anchorLen + pinGap / 2);
        cursorX += anchorLen + pinGap;
      }

      for (let i = 0; i < units; i++) {
        const ux = cursorX;
        addMesh(group, unitGeo, mats.concreteExposed, {
          x: mm(ux),
          name: `removable_unit_${i + 1}`,
          label: `Typical Removable Barrier Unit #${i + 1} (H 2256)`,
          dimsMm: `1900 × ${baseWidth} × 800 mm (Hollow Ø100 mm Lift Eyes, 50 mm Relief)`,
          materialName: 'Grade 30/20 Precast Concrete (H 2256)',
        });

        // H 2254 alternate Red (BS 381C No. 538) & White painted top bands on 250+w mm top surface
        if (redWhiteTop) {
          const bandW = topWidth - 82;
          const bands = 4;
          const bandLen = unitLen / bands;
          for (let b = 0; b < bands; b++) {
            const isRed = (i * bands + b) % 2 === 0;
            createBoxMm(group, bandLen - 2, 4, bandW, isRed ? mats.paintedRed : mats.whiteBand, {
              x: mm(ux + b * bandLen + bandLen / 2),
              y: mm(802),
              z: 0,
              name: `top_stripe_${i + 1}_${b}`,
              label: `H 2254 Top Hazard Stripe (${isRed ? 'Red BS 381C No. 538' : 'White'})`,
              dimsMm: `${Math.round(bandLen)} × ${Math.round(bandW)} mm painted stripe`,
              materialName: isRed ? 'Road Barrier Paint · Red (BS 381C No. 538)' : 'Road Barrier Paint · White',
            });
          }
        }

        if (i < units - 1 || hasRightAnchor) {
          pinCenters.push(ux + unitLen + pinGap / 2);
        }
        cursorX += unitLen + (i < units - 1 ? pinGap : 0);
      }

      if (hasRightAnchor) {
        cursorX += pinGap;
        addAnchorBlockAt(cursorX, 'right');
      }

      for (const px of pinCenters) {
        addPinConnectionAt(px);
      }

      return {
        group,
        dimensionsMm: { length: totalL, width: baseWidth, height: hasLeftAnchor || hasRightAnchor ? 1050 : 800 },
        summary: `H 2254–56 Removable Barrier · ${units} × 1900mm unit(s)${hasLeftAnchor ? ` + ${hasRightAnchor ? '2×' : ''}3m Anchor Block` : ''} · Width ${baseWidth}mm (w=${w}mm)`,
      };
    },
  },

];
