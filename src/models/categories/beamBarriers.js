import * as THREE from 'three';
import {
  mm,
  addMesh,
  createBoxMm,
  createCylMm,
  createConcreteFootingMm,
  createRoundedRectShapeMm,
} from '../geometryHelpers.js';

/**
 * Computes exact G1-tangent centerline geometry for the corrugated W-beam
 * cross-section per HyD Standard Drawing H 2112C (312 x 85 x 3.5 mm).
 *   - Overall height: 312 mm (+/- 156 mm about beam CL)
 *   - Overall depth:  85 mm (u = 0 back datum to u = 85 outer crests)
 *   - Thickness:      3.5 mm
 *   - Centre flat:    28 mm wide (+/- 14 mm) resting on u = 0..3.5
 *   - Valley & crest: R24 inside radius (R_cl = 25.75 mm)
 *   - Outer return:   R10 inside radius (R_cl = 11.75 mm)
 *   - End lips:       ~26-28 mm flared at 10 deg to edge +/- 156 mm
 */
function buildWBeamCenterlineHalf() {
  const halfT = 1.75;
  const r24Cl = 24 + halfT; // 25.75 mm
  const r10Cl = 10 + halfT; // 11.75 mm

  // Circle 1: Valley fillet tangent to centre flat at (u = 1.75, v = 14)
  const c1 = { u: halfT + r24Cl, v: 14, r: r24Cl }; // (27.5, 14)

  // Circle 2: Crest peak (outer face reaches u = 85 -> CL at 83.25)
  const c2 = { u: 85 - halfT - r24Cl, v: 78, r: r24Cl }; // (57.5, 78)

  // Circle 3: Outer R10 return bend near u = 0 datum
  const c3 = { u: 13.75, v: 128, r: r10Cl };

  // Internal common bitangent between C1 (CW) and C2 (CCW)
  const dx12 = c2.u - c1.u;
  const dv12 = c2.v - c1.v;
  const d12 = Math.hypot(dx12, dv12);
  const ang12 = Math.atan2(dv12, dx12);
  const offset12 = Math.acos((c1.r + c2.r) / d12);
  const n12Angle = ang12 + offset12;

  const p1End = {
    u: c1.u + c1.r * Math.cos(n12Angle),
    v: c1.v + c1.r * Math.sin(n12Angle),
  };
  const p2Start = {
    u: c2.u - c2.r * Math.cos(n12Angle),
    v: c2.v - c2.r * Math.sin(n12Angle),
  };

  // Internal common bitangent between C2 (CCW) and C3 (CW)
  const dx23 = c3.u - c2.u;
  const dv23 = c3.v - c2.v;
  const d23 = Math.hypot(dx23, dv23);
  const ang23 = Math.atan2(dv23, dx23);
  const offset23 = Math.acos((c2.r + c3.r) / d23);
  const n23Angle = ang23 - offset23;

  const p2End = {
    u: c2.u + c2.r * Math.cos(n23Angle),
    v: c2.v + c2.r * Math.sin(n23Angle),
  };
  const p3Start = {
    u: c3.u - c3.r * Math.cos(n23Angle),
    v: c3.v - c3.r * Math.sin(n23Angle),
  };

  // Exit tangent on C3 into the 10-deg flared end lip up to v = 156
  const lipAng = (10 * Math.PI) / 180;
  const nLipAngle = Math.PI - lipAng; // 170 deg on C3 rotating CW
  const p3End = {
    u: c3.u + c3.r * Math.cos(nLipAngle),
    v: c3.v + c3.r * Math.sin(nLipAngle),
  };
  const lipLen = (156 - p3End.v) / Math.cos(lipAng);
  const lipTip = {
    u: p3End.u + lipLen * Math.sin(lipAng),
    v: 156,
  };

  const pts = [{ u: halfT, v: 0 }, { u: halfT, v: 14 }];
  const sampleArc = (center, a0, a1, steps, ccw) => {
    let start = a0;
    let end = a1;
    if (ccw) {
      while (end < start) end += Math.PI * 2;
    } else {
      while (end > start) end -= Math.PI * 2;
    }
    for (let i = 1; i <= steps; i++) {
      const a = start + ((end - start) * i) / steps;
      pts.push({
        u: center.u + center.r * Math.cos(a),
        v: center.v + center.r * Math.sin(a),
      });
    }
  };

  sampleArc(c1, Math.PI, n12Angle, 10, false);
  pts.push(p2Start);
  sampleArc(c2, n12Angle + Math.PI, n23Angle, 14, true);
  pts.push(p3Start);
  sampleArc(c3, n23Angle + Math.PI, nLipAngle, 8, false);
  pts.push(lipTip);

  const cleaned = [];
  for (const p of pts) {
    const last = cleaned[cleaned.length - 1];
    if (!last || Math.hypot(p.u - last.u, p.v - last.v) > 0.05) {
      cleaned.push(p);
    }
  }

  return {
    halfPoints: cleaned,
    slopeSample: {
      // Midpoints & outward-front normals on inner & outer sloped webs for H 2112C View 'B' splices
      innerMid: {
        u: (p1End.u + p2Start.u) * 0.5,
        v: (p1End.v + p2Start.v) * 0.5,
        normalU: Math.cos(n12Angle + Math.PI), // wait: from C1 (108deg) toward front-down is -108? No: -n12Angle points toward -u? Check below
        normalV: -Math.sin(n12Angle),
        // Actually exact front-facing normal of p1End->p2Start:
      },
      outerMid: {
        u: (p2End.u + p3Start.u) * 0.5,
        v: (p2End.v + p3Start.v) * 0.5,
      },
      p1End,
      p2Start,
      p2End,
      p3Start,
    },
  };
}

function unitLeftNormal(pA, pB) {
  const tx = pB.u - pA.u;
  const ty = pB.v - pA.v;
  const len = Math.hypot(tx, ty) || 1;
  return { u: ty / len, v: -tx / len };
}

/**
 * Computes front/back offset rings and a closed THREE.Shape from any symmetric or
 * open corrugated beam centerline polyline (uMm outward from back datum, vMm vertical).
 */
function buildOffsetBeamProfile(fullCenter, halfT) {
  const frontPts = [];
  const backPts = [];
  for (let i = 0; i < fullCenter.length; i++) {
    const prev = fullCenter[Math.max(0, i - 1)];
    const next = fullCenter[Math.min(fullCenter.length - 1, i + 1)];
    const n = unitLeftNormal(prev, next);
    frontPts.push({ u: fullCenter[i].u + n.u * halfT, v: fullCenter[i].v + n.v * halfT });
    backPts.push({ u: fullCenter[i].u - n.u * halfT, v: fullCenter[i].v - n.v * halfT });
  }

  const ringPtsMm = [...frontPts, ...backPts.slice().reverse()];
  const shape = new THREE.Shape();
  shape.moveTo(mm(ringPtsMm[0].u), mm(ringPtsMm[0].v));
  for (let i = 1; i < ringPtsMm.length; i++) {
    shape.lineTo(mm(ringPtsMm[i].u), mm(ringPtsMm[i].v));
  }
  shape.closePath();

  return { fullCenter, shape, ringPtsMm };
}

function mirrorHalfCenterline(halfPoints) {
  const fullCenter = [];
  for (let i = halfPoints.length - 1; i >= 1; i--) {
    fullCenter.push({ u: halfPoints[i].u, v: -halfPoints[i].v });
  }
  for (let i = 0; i < halfPoints.length; i++) {
    fullCenter.push(halfPoints[i]);
  }
  return fullCenter;
}

function sampleCircleArc(pts, center, a0, a1, steps, ccw) {
  let start = a0;
  let end = a1;
  if (ccw) {
    while (end < start) end += Math.PI * 2;
  } else {
    while (end > start) end -= Math.PI * 2;
  }
  for (let i = 1; i <= steps; i++) {
    const a = start + ((end - start) * i) / steps;
    pts.push({
      u: center.u + center.r * Math.cos(a),
      v: center.v + center.r * Math.sin(a),
    });
  }
}

function dedupeCenterline(pts) {
  const cleaned = [];
  for (const p of pts) {
    const last = cleaned[cleaned.length - 1];
    if (!last || Math.hypot(p.u - last.u, p.v - last.v) > 0.05) {
      cleaned.push(p);
    }
  }
  return cleaned;
}

function solveInternalBitangent(cA, cB, sign) {
  const du = cB.u - cA.u;
  const dv = cB.v - cA.v;
  const d = Math.hypot(du, dv);
  const ang = Math.atan2(dv, du);
  const offset = Math.acos(Math.min(1, (cA.r + cB.r) / d));
  const nAngle = ang + sign * offset;
  return {
    nAngle,
    pA: { u: cA.u + cA.r * Math.cos(nAngle), v: cA.v + cA.r * Math.sin(nAngle) },
    pB: { u: cB.u - cB.r * Math.cos(nAngle), v: cB.v - cB.r * Math.sin(nAngle) },
  };
}

function createWBeamCrossSectionData(halfT = 1.75) {
  const { halfPoints, slopeSample } = buildWBeamCenterlineHalf();

  const innerN = unitLeftNormal(slopeSample.p1End, slopeSample.p2Start);
  const outerN = unitLeftNormal(slopeSample.p2End, slopeSample.p3Start);
  slopeSample.innerMid.normalU = innerN.u;
  slopeSample.innerMid.normalV = innerN.v;
  slopeSample.outerMid.normalU = outerN.u;
  slopeSample.outerMid.normalV = outerN.v;

  const fullCenter = mirrorHalfCenterline(halfPoints);
  return { ...buildOffsetBeamProfile(fullCenter, halfT), slopeSample };
}

/**
 * Computes exact G1-tangent centerline geometry for the 3-crest / 2-valley
 * Thrie-Beam cross-section per HyD Standard Drawing H 2190A (502 x 81 x 2.7 mm).
 *   - Overall height: 502 mm (+/- 251 mm about center crest CL)
 *   - Overall depth:  81 mm (u = 0 back datum at both valleys to u = 81 at 3 crests)
 *   - Valley flats:   28 mm wide (+/- 14 mm) centered at v = +/- 98.5 mm
 *   - Outer crests:   v = +/- 195.5 mm (98.5 + 97 mm from CL)
 *   - Radii / edge:   R24 crests & valleys, R10 outer return, 10 deg end lip
 */
function buildThrieBeamCenterlineHalf() {
  const halfT = 1.35; // 2.7 mm base metal thickness
  const r24Cl = 24 + halfT; // 25.35 mm
  const r10Cl = 10 + halfT; // 11.35 mm

  // C0: Center crest peak reaching u = 81 (centerline 79.65 at v = 0)
  const c0 = { u: 81 - halfT - r24Cl, v: 0, r: r24Cl };
  // C1a / C1b: Inner & outer R24 fillets bounding the 28 mm flat valley at v = 98.5 (84.5..112.5)
  const c1a = { u: halfT + r24Cl, v: 84.5, r: r24Cl };
  const c1b = { u: halfT + r24Cl, v: 112.5, r: r24Cl };
  // C2: Outer crest peak at v = 195.5 (98.5 + 97) reaching u = 81
  const c2 = { u: 81 - halfT - r24Cl, v: 195.5, r: r24Cl };
  // C3: Outer R10 return bend near u = 0 datum, exiting into 10 deg flared lip to v = 251
  const lipAng = (10 * Math.PI) / 180;
  const nLipAngle = Math.PI - lipAng;
  const c3 = { u: 13.75, v: 232.3, r: r10Cl };

  const seg01 = solveInternalBitangent(c0, c1a, -1);
  const seg12 = solveInternalBitangent(c1b, c2, +1);
  const seg23 = solveInternalBitangent(c2, c3, -1);

  const p3End = {
    u: c3.u + c3.r * Math.cos(nLipAngle),
    v: c3.v + c3.r * Math.sin(nLipAngle),
  };
  const lipLen = (251 - p3End.v) / Math.cos(lipAng);
  const lipTip = {
    u: p3End.u + lipLen * Math.sin(lipAng),
    v: 251,
  };

  const pts = [{ u: 81 - halfT, v: 0 }];
  sampleCircleArc(pts, c0, 0, seg01.nAngle, 10, true);
  pts.push(seg01.pB);
  sampleCircleArc(pts, c1a, seg01.nAngle + Math.PI, Math.PI, 8, false);
  pts.push({ u: halfT, v: 112.5 });
  sampleCircleArc(pts, c1b, Math.PI, seg12.nAngle, 8, false);
  pts.push(seg12.pB);
  sampleCircleArc(pts, c2, seg12.nAngle + Math.PI, seg23.nAngle, 14, true);
  pts.push(seg23.pB);
  sampleCircleArc(pts, c3, seg23.nAngle + Math.PI, nLipAngle, 8, false);
  pts.push(lipTip);

  const halfPoints = dedupeCenterline(pts);
  const midOf = (seg, flipNormal) => {
    const n = unitLeftNormal(seg.pA, seg.pB);
    return {
      u: (seg.pA.u + seg.pB.u) * 0.5,
      v: (seg.pA.v + seg.pB.v) * 0.5,
      normalU: flipNormal ? -n.u : n.u,
      normalV: flipNormal ? -n.v : n.v,
    };
  };

  // Three sloped webs per half (6 total for H 2190A View 'B' 12-bolt splice joints)
  const webA = midOf(seg01, false);
  const webB = midOf(seg12, false);
  const webC = midOf(seg23, false);
  // Ensure front-facing normal points outward (+u) on every sloped web
  for (const w of [webA, webB, webC]) {
    if (w.normalU < 0) {
      w.normalU = -w.normalU;
      w.normalV = -w.normalV;
    }
  }

  return {
    halfPoints,
    spliceWebsHalf: [webA, webB, webC],
  };
}

function createThrieBeamCrossSectionData() {
  const halfT = 1.35;
  const { halfPoints, spliceWebsHalf } = buildThrieBeamCenterlineHalf();
  const fullCenter = mirrorHalfCenterline(halfPoints);
  return { ...buildOffsetBeamProfile(fullCenter, halfT), spliceWebsHalf };
}

/**
 * Resamples an open 2D polyline to N evenly spaced stations by arc length
 * so dissimilar profiles (W-beam vs Thrie-beam) loft smoothly in H 2196.
 */
function resamplePolylineMm(pts, count) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i].u - pts[i - 1].u, pts[i].v - pts[i - 1].v));
  }
  const total = cum[cum.length - 1] || 1;
  const out = [];
  let seg = 0;
  for (let k = 0; k < count; k++) {
    const s = (total * k) / (count - 1);
    while (seg < cum.length - 2 && cum[seg + 1] < s) seg++;
    const span = cum[seg + 1] - cum[seg] || 1;
    const t = (s - cum[seg]) / span;
    out.push({
      u: pts[seg].u + (pts[seg + 1].u - pts[seg].u) * t,
      v: pts[seg].v + (pts[seg + 1].v - pts[seg].v) * t,
    });
  }
  return out;
}

/**
 * Builds the 2300 mm AS/NZS H 2196 W-beam (312×85) to Thrie-beam (502×81)
 * 2.7 mm transition rail along local +X (0 at W-beam tip -> 2300 at Thrie tip).
 * zSign (+1 or -1) sets which side the corrugation crests point toward.
 */
function createH2196TransitionBeamGeo(wCenter, thrieCenter, zSign = 1, halfT = 1.35) {
  const sampleN = 97;
  const wRes = resamplePolylineMm(wCenter, sampleN);
  const tRes = resamplePolylineMm(thrieCenter, sampleN);

  // Longitudinal stations (mm): 0..321 straight W-beam, 321..1979 1658 mm taper, 1979..2300 straight Thrie-beam
  const xStations = [0, 321];
  const taperSteps = 14;
  for (let i = 1; i < taperSteps; i++) {
    xStations.push(321 + (1658 * i) / taperSteps);
  }
  xStations.push(1979, 2300);

  const flip = zSign < 0;
  const rings = xStations.map((xMm) => {
    const blend = xMm <= 321 ? 0 : xMm >= 1979 ? 1 : (xMm - 321) / 1658;
    const centerAtX = [];
    for (let i = 0; i < sampleN; i++) {
      centerAtX.push({
        u: wRes[i].u * (1 - blend) + tRes[i].u * blend,
        v: wRes[i].v * (1 - blend) + tRes[i].v * blend,
      });
    }
    const { ringPtsMm } = buildOffsetBeamProfile(centerAtX, halfT);
    return ringPtsMm.map((pt) => new THREE.Vector3(mm(xMm), mm(pt.v), mm(pt.u * zSign)));
  });

  const nRing = rings[0].length;
  const posArr = [];
  const pushTri = (a, b, c) => {
    posArr.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  for (let s = 0; s < rings.length - 1; s++) {
    const rA = rings[s];
    const rB = rings[s + 1];
    for (let k = 0; k < nRing; k++) {
      const kn = (k + 1) % nRing;
      if (flip) {
        pushTri(rA[k], rA[kn], rB[kn]);
        pushTri(rA[k], rB[kn], rB[k]);
      } else {
        pushTri(rA[k], rB[kn], rA[kn]);
        pushTri(rA[k], rB[k], rB[kn]);
      }
    }
  }

  // Cap both ends using 2D triangulation on first/last rings
  const capEnd = (ring3D, pts2D, reverseWinding) => {
    const vec2 = pts2D.map((p) => new THREE.Vector2(mm(p.u), mm(p.v)));
    const tris = THREE.ShapeUtils.triangulateShape(vec2, []);
    const rev = flip ? !reverseWinding : reverseWinding;
    for (const [i0, i1, i2] of tris) {
      if (rev) pushTri(ring3D[i0], ring3D[i2], ring3D[i1]);
      else pushTri(ring3D[i0], ring3D[i1], ring3D[i2]);
    }
  };
  capEnd(rings[0], buildOffsetBeamProfile(wRes, halfT).ringPtsMm, false);
  capEnd(rings[rings.length - 1], buildOffsetBeamProfile(tRes, halfT).ringPtsMm, true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a closed, miter-jointed 3D W-beam BufferGeometry along a polyline of
 * { x, y, z } centerline-back stations (mm), maintaining exact 312×85×3.5 mm profile
 * perpendicular to each segment and clean cut-and-weld miters at H2115A / H2120A bends.
 */
function createSegmentedWBeamGeo(stationsMm, zSign, ringPtsMm) {
  const nSeg = stationsMm.length - 1;
  const nRing = ringPtsMm.length;
  const ptsVec = stationsMm.map((s) => new THREE.Vector3(mm(s.x), mm(s.y), mm(s.z)));

  const segDirs = [];
  const segOuts = [];
  const segUps = [];
  for (let i = 0; i < nSeg; i++) {
    const d = ptsVec[i + 1].clone().sub(ptsVec[i]).normalize();
    // Horizontal outward normal pointing in zSign side
    const out = new THREE.Vector3(-d.z, 0, d.x);
    if (out.z * zSign < 0) out.negate();
    if (out.lengthSq() < 1e-6) out.set(0, 0, zSign);
    out.normalize();
    const up = new THREE.Vector3().crossVectors(d, out).normalize();
    if (up.y < 0) up.negate();
    segDirs.push(d);
    segOuts.push(out);
    segUps.push(up);
  }

  // Miter plane normals at each station (square end at terminals, bisecting miter at bends)
  const planeNormals = [];
  for (let i = 0; i <= nSeg; i++) {
    if (i === 0) planeNormals.push(segDirs[0].clone());
    else if (i === nSeg) planeNormals.push(segDirs[nSeg - 1].clone());
    else planeNormals.push(segDirs[i - 1].clone().add(segDirs[i]).normalize());
  }

  const posArr = [];
  const pushTri = (a, b, c) => {
    posArr.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  const intersectJoint = (origin, segDir, out, up, uMm, vMm, planeOrigin, planeN) => {
    const r0 = origin
      .clone()
      .addScaledVector(out, mm(uMm))
      .addScaledVector(up, mm(vMm));
    const denom = segDir.dot(planeN) || 1;
    const t = planeOrigin.clone().sub(r0).dot(planeN) / denom;
    return r0.addScaledVector(segDir, t);
  };

  let firstStartRing = null;
  let lastEndRing = null;

  for (let s = 0; s < nSeg; s++) {
    const d = segDirs[s];
    const out = segOuts[s];
    const up = segUps[s];
    const ringA = [];
    const ringB = [];
    for (let k = 0; k < nRing; k++) {
      const { u, v } = ringPtsMm[k];
      ringA.push(intersectJoint(ptsVec[s], d, out, up, u, v, ptsVec[s], planeNormals[s]));
      ringB.push(intersectJoint(ptsVec[s], d, out, up, u, v, ptsVec[s + 1], planeNormals[s + 1]));
    }
    if (s === 0) firstStartRing = ringA;
    if (s === nSeg - 1) lastEndRing = ringB;

    // Orient side quads outward using frame handedness det([out, up, d])
    const handed = new THREE.Vector3().crossVectors(out, up).dot(d) >= 0;
    for (let k = 0; k < nRing; k++) {
      const kn = (k + 1) % nRing;
      if (handed) {
        pushTri(ringA[k], ringA[kn], ringB[kn]);
        pushTri(ringA[k], ringB[kn], ringB[k]);
      } else {
        pushTri(ringA[k], ringB[kn], ringA[kn]);
        pushTri(ringA[k], ringB[k], ringB[kn]);
      }
    }
  }

  // Triangulate end caps from 2D cross-section polygon
  const capVec2 = ringPtsMm.map((p) => new THREE.Vector2(mm(p.u), mm(p.v)));
  const capTris = THREE.ShapeUtils.triangulateShape(capVec2, []);
  const startHanded = new THREE.Vector3().crossVectors(segOuts[0], segUps[0]).dot(segDirs[0]) >= 0;
  const endHanded =
    new THREE.Vector3().crossVectors(segOuts[nSeg - 1], segUps[nSeg - 1]).dot(segDirs[nSeg - 1]) >= 0;

  for (const [i0, i1, i2] of capTris) {
    if (startHanded) pushTri(firstStartRing[i0], firstStartRing[i2], firstStartRing[i1]);
    else pushTri(firstStartRing[i0], firstStartRing[i1], firstStartRing[i2]);
    if (endHanded) pushTri(lastEndRing[i0], lastEndRing[i1], lastEndRing[i2]);
    else pushTri(lastEndRing[i0], lastEndRing[i2], lastEndRing[i1]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.computeVertexNormals();
  return geo;
}

function createHollowRhsGeo(depthMm, widthMm, wallMm, lengthMm) {
  const outer = createRoundedRectShapeMm(widthMm, depthMm, Math.min(8, wallMm * 1.5));
  const inner = createRoundedRectShapeMm(
    widthMm - wallMm * 2,
    depthMm - wallMm * 2,
    Math.max(1.5, wallMm * 0.6)
  );
  outer.holes.push(inner);
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: mm(lengthMm),
    bevelEnabled: false,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function createHollowChsGeo(diaMm, wallMm, lengthMm) {
  const outer = new THREE.Shape();
  outer.absarc(0, 0, mm(diaMm / 2), 0, Math.PI * 2, false);
  const inner = new THREE.Path();
  inner.absarc(0, 0, mm(diaMm / 2 - wallMm), 0, Math.PI * 2, true);
  outer.holes.push(inner);
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: mm(lengthMm),
    bevelEnabled: false,
    curveSegments: 28,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function createAngleGeo(wingAMm, wingBMm, thickMm, extrudeLengthMm) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(mm(wingAMm), 0);
  s.lineTo(mm(wingAMm), mm(thickMm));
  s.lineTo(mm(thickMm), mm(thickMm));
  s.lineTo(mm(thickMm), mm(wingBMm));
  s.lineTo(0, mm(wingBMm));
  s.closePath();
  return new THREE.ExtrudeGeometry(s, {
    depth: mm(extrudeLengthMm),
    bevelEnabled: false,
    curveSegments: 4,
  });
}

/**
 * Rounded lipped C-channel extruded along vertical Y (from y = 0 to y = +lenMm).
 * Local cross-section: X = widthMm (-w/2..+w/2), Z = depthMm (-d/2..+d/2), open 19 mm gap on +Z or -Z.
 */
function createThrieCChannelGeo(depthZMm, widthXMm, lipMm, wallMm, lenMm) {
  const hw = widthXMm / 2;
  const hd = depthZMm / 2;
  const t = wallMm;
  const rOut = 8;
  const gapHalf = Math.max(8, hw - lipMm);

  const s = new THREE.Shape();
  // Start at inner edge of right return lip (+Z open side)
  s.moveTo(mm(gapHalf), mm(hd));
  s.lineTo(mm(hw - rOut), mm(hd));
  s.quadraticCurveTo(mm(hw), mm(hd), mm(hw), mm(hd - rOut));
  s.lineTo(mm(hw), mm(-hd + rOut));
  s.quadraticCurveTo(mm(hw), mm(-hd), mm(hw - rOut), mm(-hd));
  s.lineTo(mm(-hw + rOut), mm(-hd));
  s.quadraticCurveTo(mm(-hw), mm(-hd), mm(-hw), mm(-hd + rOut));
  s.lineTo(mm(-hw), mm(hd - rOut));
  s.quadraticCurveTo(mm(-hw), mm(hd), mm(-hw + rOut), mm(hd));
  s.lineTo(mm(-gapHalf), mm(hd));
  s.lineTo(mm(-gapHalf), mm(hd - t));
  s.lineTo(mm(-hw + t), mm(hd - t));
  s.lineTo(mm(-hw + t), mm(-hd + t));
  s.lineTo(mm(hw - t), mm(-hd + t));
  s.lineTo(mm(hw - t), mm(hd - t));
  s.lineTo(mm(gapHalf), mm(hd - t));
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: mm(lenMm),
    bevelEnabled: false,
    curveSegments: 6,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Wide-flange I-section extruded along Y (0..lenMm), centered at X=0, Z=0 (web runs along Z).
 * Optional H 2193B bottom-rear triangular notch (cutDepthZ from rear -Z, cutHeightY from bottom y=0).
 */
function createThrieISectionGeo(depthZMm, flangeWidthXMm, webTMm, flangeTMm, lenMm, notch = null) {
  if (!notch) {
    const hw = flangeWidthXMm / 2;
    const hd = depthZMm / 2;
    const hwt = webTMm / 2;
    const fEnd = hd - flangeTMm;

    const s = new THREE.Shape();
    s.moveTo(mm(-hw), mm(hd));
    s.lineTo(mm(hw), mm(hd));
    s.lineTo(mm(hw), mm(fEnd));
    s.lineTo(mm(hwt), mm(fEnd));
    s.lineTo(mm(hwt), mm(-fEnd));
    s.lineTo(mm(hw), mm(-fEnd));
    s.lineTo(mm(hw), mm(-hd));
    s.lineTo(mm(-hw), mm(-hd));
    s.lineTo(mm(-hw), mm(-fEnd));
    s.lineTo(mm(-hwt), mm(-fEnd));
    s.lineTo(mm(-hwt), mm(fEnd));
    s.lineTo(mm(-hw), mm(fEnd));
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: mm(lenMm),
      bevelEnabled: false,
      curveSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }

  // Build H 2193B Modified I-Blockout with authentic 40 deg rear-bottom triangular web/flange cutout:
  // z runs 0 (post face) -> +depthZMm (traffic face); notch trims post-side bottom corner (z=0..cutZ, y=0..cutY)
  const { cutZMm, cutYMm } = notch;

  // Web in Z-Y plane extruded along X (-webT/2..+webT/2)
  const webShape = new THREE.Shape();
  webShape.moveTo(mm(cutZMm), 0);
  webShape.lineTo(mm(depthZMm), 0);
  webShape.lineTo(mm(depthZMm), mm(lenMm));
  webShape.lineTo(0, mm(lenMm));
  webShape.lineTo(0, mm(cutYMm));
  webShape.closePath();
  const webGeo = new THREE.ExtrudeGeometry(webShape, { depth: mm(webTMm), bevelEnabled: false });
  webGeo.rotateY(-Math.PI / 2);
  webGeo.translate(mm(webTMm / 2), 0, 0);
  return {
    parts: [
      { geo: webGeo, x: 0, y: 0, z: 0 },
      // Traffic flange (full height along z = depthZMm - flangeTMm/2)
      { box: [flangeWidthXMm, lenMm, flangeTMm], x: 0, y: lenMm / 2, z: depthZMm - flangeTMm / 2 },
      // Post flange (truncated above cutYMm along z = flangeTMm/2)
      { box: [flangeWidthXMm, lenMm - cutYMm, flangeTMm], x: 0, y: cutYMm + (lenMm - cutYMm) / 2, z: flangeTMm / 2 },
    ],
  };
}

/**
 * H 2193B Modified C-Blockout (350 × 110 × 6 mm × 430 mm tall) with 40 deg rear-bottom cutout:
 * z runs 0 (post face) -> +350 (traffic face), lips on ±X sides, solid back web truncated on post-side bottom corner.
 */
function createModifiedCBlockoutParts(depthZMm, widthXMm, wallMm, heightMm, cutZMm, cutYMm) {
  const hw = widthXMm / 2;
  const lipIn = Math.min(55, widthXMm / 2 - 9.5);
  // Two vertical C-legs (side webs) with 40 deg triangular corner cutout on post bottom (z=0..cutZ, y=0..cutY)
  const sideShape = new THREE.Shape();
  sideShape.moveTo(mm(cutZMm), 0);
  sideShape.lineTo(mm(depthZMm), 0);
  sideShape.lineTo(mm(depthZMm), mm(heightMm));
  sideShape.lineTo(0, mm(heightMm));
  sideShape.lineTo(0, mm(cutYMm));
  sideShape.closePath();
  const sideGeo = new THREE.ExtrudeGeometry(sideShape, { depth: mm(wallMm), bevelEnabled: false });
  sideGeo.rotateY(-Math.PI / 2);

  return [
    // Right & left side webs
    { geo: sideGeo.clone().translate(mm(hw), 0, 0) },
    { geo: sideGeo.clone().translate(mm(-hw + wallMm), 0, 0) },
    // Traffic face flange + return lip (full 430 mm height)
    { box: [widthXMm, heightMm, wallMm], x: 0, y: heightMm / 2, z: depthZMm - wallMm / 2 },
    // Post-facing truncated split flanges above cutout (y = cutYMm .. heightMm)
    { box: [lipIn, heightMm - cutYMm, wallMm], x: -hw + lipIn / 2, y: cutYMm + (heightMm - cutYMm) / 2, z: wallMm / 2 },
    { box: [lipIn, heightMm - cutYMm, wallMm], x: hw - lipIn / 2, y: cutYMm + (heightMm - cutYMm) / 2, z: wallMm / 2 },
  ];
}

/**
 * H 2195B Notes 4-8 unified uniform-width steel cap (20 mm skirt, >=5 mm external edge radius)
 * spanning continuously across the top of the post and blockout(s) to ease fabrication & welding.
 */
function addThrieSteelCap(parent, mat, { xMm, yTopMm, zMm, widthXMm, depthZMm, capH = 20, name, label }) {
  const outer = createRoundedRectShapeMm(widthXMm, depthZMm, 8);
  const capGeo = new THREE.ExtrudeGeometry(outer, {
    depth: mm(capH),
    bevelEnabled: true,
    bevelThickness: mm(2.5),
    bevelSize: mm(2.5),
    bevelSegments: 2,
    curveSegments: 6,
  });
  capGeo.rotateX(-Math.PI / 2);
  addMesh(parent, capGeo, mat, {
    x: mm(xMm),
    y: mm(yTopMm - capH + 2),
    z: mm(zMm),
    name,
    label,
    dimsMm: `${Math.round(widthXMm)} × ${Math.round(depthZMm)} × ${capH} mm Uniform-Width H 2195B Steel Cap (10 spot welds)`,
    materialName: 'BS 4360 Grade 43A Weldable Steel · Hot-Dip Galvanized (H 2195B)',
  });
}

/**
 * H 2127B M16 Round Head Bolt:
 * Ø40 mm domed mushroom head (R33 crown + R9 shoulder), M16 shank,
 * Ø34 × Ø18 × 3 mm washer, 24 mm A/F × 13 mm hex nut, and optional Hard Rubber Cap.
 */
function addM16RoundHeadBolt(
  parent,
  mats,
  { headPosMm, boltDir, shankLenMm, nutOffsetMm, label, withRubberCap = false }
) {
  const boltGroup = new THREE.Group();
  boltGroup.position.set(mm(headPosMm.x), mm(headPosMm.y), mm(headPosMm.z));
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    boltDir.clone().normalize().negate()
  );
  boltGroup.quaternion.copy(q);

  const mat = mats.galvanizedSteel;
  const dimsText = `M16 × ${shankLenMm} mm Round Head · Ø40 mm Dome · 24 mm A/F Hex Nut`;
  const matName = 'Hot-Dip Galvanized Steel Grade 4.6/8.8 (H 2127B)';

  const headPts = [
    new THREE.Vector2(mm(20), mm(0)),
    new THREE.Vector2(mm(20), mm(2.0)),
    new THREE.Vector2(mm(18.5), mm(4.4)),
    new THREE.Vector2(mm(14.5), mm(6.8)),
    new THREE.Vector2(mm(8.0), mm(8.3)),
    new THREE.Vector2(mm(0), mm(8.8)),
  ];
  const domeGeo = new THREE.LatheGeometry(headPts, 20);
  addMesh(boltGroup, domeGeo, mat, {
    name: `${label}-head`,
    label: `${label} Head`,
    dimsMm: dimsText,
    materialName: matName,
  });

  createCylMm(boltGroup, 8, 8, shankLenMm, mat, {
    y: mm(-shankLenMm / 2),
    name: `${label}-shank`,
    label: `${label} Shank`,
    dimsMm: dimsText,
    materialName: matName,
  }, 12);

  createCylMm(boltGroup, 17, 17, 3, mat, {
    y: mm(-(nutOffsetMm + 1.5)),
    name: `${label}-washer`,
    label: `${label} Washer (Ø34×3)`,
    dimsMm: 'Ø34 × Ø18 × 3 mm Flat Steel Washer',
    materialName: matName,
  }, 18);

  createCylMm(boltGroup, 13.86, 13.86, 13, mat, {
    y: mm(-(nutOffsetMm + 3 + 6.5)),
    name: `${label}-nut`,
    label: `${label} M16 Hex Nut`,
    dimsMm: 'M16 Hex Nut · 24 mm A/F × 13 mm thick',
    materialName: matName,
  }, 6);

  if (withRubberCap) {
    const capH = Math.max(22, shankLenMm - nutOffsetMm + 6);
    createCylMm(boltGroup, 15, 15.5, capH, mats.darkSteel, {
      y: mm(-(nutOffsetMm + 3 + capH / 2 - 1)),
      name: `${label}-rubber-cap`,
      label: 'Hard Rubber Protective Cap (H 2127B Note 5)',
      dimsMm: `Ø31 × ${Math.round(capH)} mm moulded cap`,
      materialName: 'Weather-Resistant Hard Rubber (H 2127B Note 5)',
    }, 16);
  }

  parent.add(boltGroup);
}

/**
 * H 2127B M16 Hexagonal Head Bolt:
 * 24 mm A/F × 10 mm hex head + 2× Ø34×3 washers + M16 shank + 13 mm hex nut.
 */
function addM16HexBolt(parent, mats, { headPosMm, boltDir, shankLenMm, gripLenMm, label }) {
  const boltGroup = new THREE.Group();
  boltGroup.position.set(mm(headPosMm.x), mm(headPosMm.y), mm(headPosMm.z));
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    boltDir.clone().normalize().negate()
  );
  boltGroup.quaternion.copy(q);

  const mat = mats.galvanizedSteel;
  const dimsText = `M16 × ${shankLenMm} mm Hex Bolt · 24 mm A/F Head & Nut · 2× Ø34 Washers`;
  const matName = 'Hot-Dip Galvanized Steel Grade 4.6/8.8 (H 2127B)';

  createCylMm(boltGroup, 17, 17, 3, mat, {
    y: mm(1.5),
    name: `${label}-head-washer`,
    label: `${label} Washer (Ø34×3)`,
    dimsMm: dimsText,
    materialName: matName,
  }, 18);

  createCylMm(boltGroup, 13.86, 13.86, 10, mat, {
    y: mm(3 + 5),
    name: `${label}-hex-head`,
    label: `${label} Hex Head`,
    dimsMm: dimsText,
    materialName: matName,
  }, 6);

  createCylMm(boltGroup, 8, 8, shankLenMm, mat, {
    y: mm(-(shankLenMm / 2 - 3)),
    name: `${label}-shank`,
    label: `${label} Shank`,
    dimsMm: dimsText,
    materialName: matName,
  }, 12);

  createCylMm(boltGroup, 17, 17, 3, mat, {
    y: mm(-(gripLenMm + 1.5)),
    name: `${label}-nut-washer`,
    label: `${label} Washer (Ø34×3)`,
    dimsMm: dimsText,
    materialName: matName,
  }, 18);

  createCylMm(boltGroup, 13.86, 13.86, 13, mat, {
    y: mm(-(gripLenMm + 3 + 6.5)),
    name: `${label}-nut`,
    label: `${label} Hex Nut`,
    dimsMm: dimsText,
    materialName: matName,
  }, 6);

  parent.add(boltGroup);
}

function addCleatSteelCap(parent, mat, { xRightMm, yTopMm, zBeamMm, zSign }) {
  const s = new THREE.Shape();
  const r = mm(6);
  const w = mm(72);
  const d = mm(45);
  s.moveTo(0, 0);
  s.lineTo(w, 0);
  s.lineTo(w, r);
  s.lineTo(mm(11), d - r);
  s.quadraticCurveTo(mm(11), d, 0, d);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, { depth: mm(4), bevelEnabled: false, curveSegments: 8 });
  geo.rotateX(-Math.PI / 2);

  const wrap = new THREE.Group();
  wrap.position.set(mm(xRightMm), mm(yTopMm), mm(zBeamMm));
  wrap.scale.set(-1, 1, zSign);
  addMesh(wrap, geo, mat, {
    name: 'cleat-steel-cap',
    label: 'Steel Cap for Cleat (H 2125B)',
    dimsMm: '72 × 45 × 4 mm welded steel cap',
    materialName: 'Grade S275 Steel · Hot-Dip Galvanized (H 2125B)',
  });
  parent.add(wrap);
}

function addSingleStrutEndCap(parent, mat, { xMm, yTopMm, zEndMm }) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(mm(75), 0);
  s.absellipse(0, 0, mm(75), mm(125), 0, Math.PI / 2, false, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: mm(4), bevelEnabled: false, curveSegments: 16 });
  const wrap = new THREE.Group();
  wrap.position.set(mm(xMm), mm(yTopMm), mm(zEndMm - 4));
  wrap.scale.set(1, -1, 1);
  addMesh(wrap, geo, mat, {
    name: 'strut-steel-cap',
    label: 'Steel Cap for Strut (H 2125B)',
    dimsMm: '75 × 125 × 4 mm elliptical steel end cap',
    materialName: 'Grade S275 Steel · Hot-Dip Galvanized (H 2125B)',
  });
  parent.add(wrap);
}

/**
 * H 2121 / H 2122 Concrete Anchor Block (1800 × 960 mm, -500 mm buried, 10 deg sloped top + R100 nose)
 * Supports Normal Double (480→380 mm), Direct Double (350 mm), and Single (300 mm H 2122)
 * with recessed 340 mm rail pockets, M16 through-bolt, and internal R12 rebar loops.
 */
function addConcreteAnchorBlock(
  parent,
  mats,
  { xFaceMm, dirSign, isDouble, isBlocked, railFaceZMm, endLabel }
) {
  const blockGroup = new THREE.Group();
  // Build in local X ∈ [-1800, 0] (nose at -1800, tall face at 0); rotate Y=PI for right (+X) terminal to preserve outward winding
  blockGroup.position.set(mm(xFaceMm), 0, 0);
  const rotPi = dirSign > 0;
  if (rotPi) blockGroup.rotation.y = Math.PI;
  const localZForWorldZ = (zWorldMm) => (rotPi ? -zWorldMm : zWorldMm);

  // Side silhouette in XY: x ∈ [-1800, 0] (nose at -1800, tall face at 0), y ∈ [-500, +460]
  const blockLen = 1800;
  const slopeRad = THREE.MathUtils.degToRad(10);
  const yTopTall = 460;
  const yBot = -500;
  const noseR = 100;
  const yTopNoseLine = yTopTall - blockLen * Math.tan(slopeRad); // ~142.6 mm

  const makeSlopedProfile = (xStartMm, xEndMm) => {
    const s = new THREE.Shape();
    const yAtStart = yTopTall + xStartMm * Math.tan(slopeRad);
    const yAtEnd = yTopTall + xEndMm * Math.tan(slopeRad);
    s.moveTo(mm(xStartMm), mm(yBot));
    s.lineTo(mm(xEndMm), mm(yBot));
    s.lineTo(mm(xEndMm), mm(yAtEnd));
    if (xStartMm <= -blockLen + 1) {
      const cArcX = -blockLen + noseR;
      const cArcY = yTopNoseLine - noseR / Math.cos(slopeRad);
      s.absarc(mm(cArcX), mm(cArcY), mm(noseR), Math.PI / 2 + slopeRad, Math.PI, false);
      s.lineTo(mm(xStartMm), mm(yBot));
    } else {
      s.lineTo(mm(xStartMm), mm(yAtStart));
    }
    s.closePath();
    return s;
  };

  const fullBodyShape = makeSlopedProfile(-blockLen, -340);
  const rearBodyGeo = new THREE.ExtrudeGeometry(fullBodyShape, {
    depth: mm(1),
    bevelEnabled: false,
    curveSegments: 10,
  });

  const pocketSpineShape = makeSlopedProfile(-340, 0);
  const pocketSpineGeo = new THREE.ExtrudeGeometry(pocketSpineShape, {
    depth: mm(1),
    bevelEnabled: false,
    curveSegments: 4,
  });

  if (isDouble) {
    // H 2121 Double Anchor Block: Normal Double (480/380 mm) or Direct Double (350 mm)
    const widthMm = isBlocked ? 480 : 350;
    const coreWidthMm = isBlocked ? 186 : 100;
    const dwgRef = isBlocked ? 'H 2121 (Normal Double)' : 'H 2121 (Direct Double)';

    // Main sloped body (-1800 .. -340) centered at z = 0
    const bodyMesh = new THREE.Mesh(rearBodyGeo, mats.concreteExposed);
    bodyMesh.scale.set(1, 1, widthMm);
    bodyMesh.position.set(0, 0, mm(-widthMm / 2));
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bodyMesh.name = `anchor-block-body-${endLabel}`;
    bodyMesh.userData = {
      label: `Concrete Anchor Block (${dwgRef})`,
      dimsMm: `1800 × ${widthMm} × 960 mm (-500 mm buried, 10° slope, R100 nose)`,
      materialName: 'Grade 20/20 In-situ / Precast Concrete (H 2121)',
    };
    blockGroup.add(bodyMesh);

    // Tall end (-340 .. 0): central concrete core + top/bottom pocket lips so both W-beams sit inside side pockets
    const spineMesh = new THREE.Mesh(pocketSpineGeo, mats.concreteExposed);
    spineMesh.scale.set(1, 1, coreWidthMm);
    spineMesh.position.set(0, 0, mm(-coreWidthMm / 2));
    spineMesh.castShadow = true;
    spineMesh.receiveShadow = true;
    spineMesh.name = `anchor-block-core-${endLabel}`;
    spineMesh.userData = bodyMesh.userData;
    blockGroup.add(spineMesh);

    // Through-bolt pinning both buried beam ends inside anchor block (-165 mm, y = +253 mm)
    addM16HexBolt(blockGroup, mats, {
      headPosMm: { x: -165, y: 253, z: widthMm / 2 - 15 },
      boltDir: new THREE.Vector3(0, 0, -1),
      shankLenMm: widthMm - 20,
      gripLenMm: widthMm - 50,
      label: `${dwgRef} Anchor Bolt`,
    });

    // Internal R12 rebar loops (01, 02) per H 2121 (parallel to 10° top slope with ~55mm concrete cover)
    for (const zBar of [-coreWidthMm * 0.32, +coreWidthMm * 0.32]) {
      const barGeo = new THREE.CylinderGeometry(mm(6), mm(6), mm(1580), 8);
      barGeo.rotateZ(Math.PI / 2 + slopeRad);
      addMesh(blockGroup, barGeo, mats.rebarSteel, {
        x: mm(-900),
        y: mm(245),
        z: mm(zBar),
        name: `anchor-rebar-${endLabel}`,
        label: 'R12 Longitudinal Anchor Rebar (H 2121)',
        dimsMm: 'Ø12 mm R12 Grade 250 Reinforcing Bar',
        materialName: 'Mild Steel Reinforcement R12 (H 2121)',
      });
    }
  } else {
    // H 2122 Single Mounting Anchor Block (300 mm wide: 200 mm spine + 100 mm pocket housing flared W-beam)
    const widthMm = 300;
    const zBackMm = localZForWorldZ(railFaceZMm); // Back valley of single flared rail at anchor face
    const zCenterMm = rotPi ? zBackMm + 50 : zBackMm - 50; // 200 mm spine behind rail + 100 mm pocket on beam side

    const bodyMesh = new THREE.Mesh(rearBodyGeo, mats.concreteExposed);
    bodyMesh.scale.set(1, 1, widthMm);
    bodyMesh.position.set(0, 0, mm(zCenterMm - widthMm / 2));
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bodyMesh.name = `anchor-block-body-${endLabel}`;
    bodyMesh.userData = {
      label: 'Concrete Anchor Block (H 2122 Single)',
      dimsMm: '1800 × 300 × 960 mm (-500 mm buried, 100 mm beam pocket)',
      materialName: 'Grade 20/20 In-situ / Precast Concrete (H 2122)',
    };
    blockGroup.add(bodyMesh);

    const spineMesh = new THREE.Mesh(pocketSpineGeo, mats.concreteExposed);
    spineMesh.scale.set(1, 1, 200);
    spineMesh.position.set(0, 0, mm(rotPi ? zBackMm : zBackMm - 200));
    spineMesh.castShadow = true;
    spineMesh.receiveShadow = true;
    spineMesh.name = `anchor-block-spine-${endLabel}`;
    spineMesh.userData = bodyMesh.userData;
    blockGroup.add(spineMesh);

    const boltDirZ = rotPi ? 1 : -1;
    addM16RoundHeadBolt(blockGroup, mats, {
      headPosMm: { x: -165, y: 253, z: zBackMm + (rotPi ? -4 : 4) },
      boltDir: new THREE.Vector3(0, 0, boltDirZ),
      shankLenMm: 240,
      nutOffsetMm: 204,
      label: 'H 2122 Anchor Block Bolt',
    });

    const barGeo = new THREE.CylinderGeometry(mm(6), mm(6), mm(1580), 8);
    barGeo.rotateZ(Math.PI / 2 + slopeRad);
    addMesh(blockGroup, barGeo, mats.rebarSteel, {
      x: mm(-900),
      y: mm(245),
      z: mm(rotPi ? zBackMm + 100 : zBackMm - 100),
      name: `anchor-rebar-${endLabel}`,
      label: 'R12 Anchor Rebar (H 2122)',
      dimsMm: 'Ø12 mm R12 Grade 250 Reinforcing Bar',
      materialName: 'Mild Steel Reinforcement R12 (H 2122)',
    });
  }

  parent.add(blockGroup);
}

/**
 * H 2116B Anchor for End Beam Section (Compacted Earth Footings):
 * 115 Dia × 1000 mm M.S. CHS (or 100×50×5 RHS per Note 2) buried anchor post
 * + 125 × 75 × 500 mm M.S. bearing angle + M20 galvanized bolt.
 */
function addEarthAnchorPost(
  parent,
  mats,
  earthMat,
  { xMm, zMm, useRhs, isDouble, endLabel }
) {
  const anchorLen = 1000;
  const anchorTopY = -28; // Flush just below ground; M20 hole at 140 down -> -168 mm matching beam CL
  const anchorBotY = anchorTopY - anchorLen;

  const postSpec = useRhs
    ? { shape: 'rhs', d: 100, b: 50, t: 5, label: 'H 2116B RHS 100×50×5 Anchor Post' }
    : { shape: 'chs', d: 115, b: 115, t: 4, label: 'H 2116B CHS Ø115×4 Anchor Post' };

  const anchorPostGeo =
    postSpec.shape === 'rhs'
      ? createHollowRhsGeo(postSpec.d, postSpec.b, postSpec.t, anchorLen)
      : createHollowChsGeo(postSpec.d, postSpec.t, anchorLen);

  addMesh(parent, anchorPostGeo, mats.galvanizedSteel, {
    x: mm(xMm),
    y: mm(anchorBotY),
    z: mm(zMm),
    name: `earth-anchor-post-${endLabel}`,
    label: postSpec.label,
    dimsMm: `${postSpec.shape === 'rhs' ? '100×50×5' : 'Ø115×4'} × 1000 mm (buried to -1028 mm)`,
    materialName: 'Grade S275 Steel · Hot-Dip Galvanized (H 2116B)',
  });

  // Soil bearing cleat: 125 × 75 × 10 mm M.S. angle × 500 mm wide at bottom (+60 mm from base)
  const angleGeo = createAngleGeo(125, 75, 10, 500);
  angleGeo.translate(mm(-postSpec.b / 2 - 75), mm(anchorBotY + 60), mm(-250));
  addMesh(parent, angleGeo, mats.galvanizedSteel, {
    x: mm(xMm),
    y: 0,
    z: mm(zMm),
    name: `earth-anchor-angle-${endLabel}`,
    label: 'H 2116B 125×75 M.S. Soil Anchor Angle',
    dimsMm: '125 × 75 × 10 mm × 500 mm',
    materialName: 'Grade S275 Steel · Hot-Dip Galvanized (H 2116B)',
  });

  // M20 Galvanized Bolt with nut & washers at -168 mm (140 mm below anchor post top)
  const boltSpanZ = isDouble ? 135 : postSpec.d + 35;
  addM16RoundHeadBolt(parent, mats, {
    headPosMm: { x: xMm, y: -168, z: zMm + (isDouble ? 68 : postSpec.d / 2 + 8) },
    boltDir: new THREE.Vector3(0, 0, -1),
    shankLenMm: Math.round(boltSpanZ),
    nutOffsetMm: Math.round(boltSpanZ - 24),
    label: 'H 2116B M20 Anchor Bolt',
  });

  // Compacted earth cylinder around buried anchor assembly
  createCylMm(parent, 250, 250, 1150, earthMat, {
    x: mm(xMm),
    y: mm(-575),
    z: mm(zMm),
    isFooting: true,
    name: `earth-anchor-soil-${endLabel}`,
    label: 'H 2116B Anchor Compacted Earth Zone',
    dimsMm: 'Ø500 × 1150 mm buried anchor zone',
    materialName: 'Compacted Backfill / Selected Earth (H 2113A / H 2116B)',
  }, 20);
}

export const BEAM_BARRIER_MODELS = [
  {
    id: 'h2112c',
    drawingNo: 'H 2112C–29C',
    title: 'Corrugated W-Beam Barrier',
    category: 'Beam Barriers',
    pdfUrl:
      'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2112c.pdf',
    description:
      'Complete corrugated W-beam barrier assembly featuring curved H 2112C profiles (R24/R10, 312×85×3.5 mm), H 2123A/H 2124B posts, H 2125B cleats/struts, H 2126A mountings, H 2127B bolts, H 2129C 2.0m spacing, and H 2113A–22 flared & ramped end terminals with H 2116B anchor posts or H 2121/22 concrete anchor blocks.',
    specs: {
      steel: '312×85×3.5 mm Grade S275 W-beam (H 2112C) · End beams H 2115A (12°/1:20) & H 2120A (10°/1:20) · H 2116B anchor post + 125×75 angle',
      concrete: 'Grade 20/20 footings (450×450 @ 4m, 300×300 @ 2m/end) + H 2121/22 Anchor Block (1800×960 mm) or Compacted Earth (L=1800 mm)',
      finish: 'Hot-dip galvanized (BS EN ISO 1461) · H 2127B M16 mushroom/hex bolts · Cut-and-weld seams ground flush & zinc-treated',
      notes: 'Concrete end uses H 2117D/20A 1:20 flare + 10° ramp to H 2121/22 Anchor Block. Earth end uses H 2113A/15A 1:20 flare + 12° ramp down to H 2116B anchor post.',
    },
    params: [
      {
        key: 'barrierSide',
        label: 'Barrier Arrangement (Sec. A-A / B-B)',
        type: 'select',
        options: [
          { value: 'double', label: 'Double-Sided Beam Barrier (Central Reservation)' },
          { value: 'single', label: 'Single-Sided Beam Barrier (Roadside)' },
        ],
        default: 'double',
      },
      {
        key: 'mountMethod',
        label: 'Mounting Method (H 2126A)',
        type: 'select',
        options: [
          { value: 'blocked', label: 'Blocked-Out (H 2125B Cleat + Strut)' },
          { value: 'direct', label: 'Direct Mounting (Bolt to Post)' },
        ],
        default: 'blocked',
      },
      {
        key: 'spans',
        label: 'Number of 4m Rail Units',
        type: 'range',
        min: 1,
        max: 3,
        step: 1,
        default: 2,
        unit: 'units',
      },
      {
        key: 'postSpacing',
        label: 'Post Spacing (H 2123A / H 2129C)',
        type: 'select',
        options: [
          { value: '4000', label: '4.0 m c/c (Standard H 2123A)' },
          { value: '2000', label: '2.0 m c/c (Close Spacing H 2129C)' },
        ],
        default: '4000',
      },
      {
        key: 'endDetail',
        label: 'End Terminal (H 2113A / H 2117D)',
        type: 'select',
        options: [
          { value: 'approach', label: 'Approach End Terminal (1:20 Flare + Ramp)' },
          { value: 'both', label: 'Both Ends Terminal (1:20 Flare + Ramp)' },
          { value: 'none', label: 'Open Run (No End Terminal)' },
        ],
        default: 'approach',
      },
      {
        key: 'postType',
        label: 'Post Section (H 2123A / H 2124B)',
        type: 'select',
        options: [
          { value: 'rhs', label: 'RHS Rectangular Hollow Section' },
          { value: 'chs', label: 'CHS Circular Hollow Section' },
        ],
        default: 'rhs',
      },
      {
        key: 'footingType',
        label: 'Footing Type (H 2123A / H 2124B)',
        type: 'select',
        options: [
          { value: 'concrete', label: 'Concrete Footing (Post L=1500 mm)' },
          { value: 'earth', label: 'Compacted Earth (Post L=1800 mm)' },
        ],
        default: 'concrete',
      },
    ],
    build(p, mats) {
      const rootGroup = new THREE.Group();
      const group = new THREE.Group();
      rootGroup.add(group);
      const railUnits = Number(p.spans) || 2;
      const railSpanMm = 4000;
      const postSpacing = Number(p.postSpacing) || 4000;
      const postCount = (railUnits * railSpanMm) / postSpacing;
      const halfTotalSpan = (railUnits * railSpanMm) / 2;
      const beamCenterY = 600;
      const barrierSide = p.barrierSide || (p.mounting?.includes('single') ? 'single' : 'double');
      const mountMethod = p.mountMethod || (p.mounting?.includes('direct') ? 'direct' : 'blocked');
      const mounting = `${mountMethod}_${barrierSide}`;
      const footingType = p.footingType || 'concrete';
      const endDetail = p.endDetail || 'approach';

      // H 2126A Note 1: CHS posts are not suitable for single blocked-out mountings
      const chsFallback = mounting === 'blocked_single' && p.postType === 'chs';
      const effPostType = chsFallback ? 'rhs' : (p.postType || 'rhs');

      const isBlocked = mounting === 'blocked_double' || mounting === 'blocked_single';
      const isDouble = mounting === 'blocked_double' || mounting === 'direct_double';

      const postSpec =
        footingType === 'concrete'
          ? effPostType === 'rhs'
            ? { shape: 'rhs', d: 100, b: 50, t: 5, len: 1500, label: 'RHS 100×50×5 Steel Post' }
            : { shape: 'chs', d: 115, b: 115, t: 4, len: 1500, label: 'CHS Ø115×4 Steel Post' }
          : effPostType === 'rhs'
            ? { shape: 'rhs', d: 80, b: 40, t: 4, len: 1800, label: 'RHS 80×40×4 Steel Post' }
            : { shape: 'chs', d: 75, b: 75, t: 4, len: 1800, label: 'CHS Ø75×4 Steel Post' };

      const postTopY = isBlocked ? 665 : 680;
      const postBottomY = postTopY - postSpec.len;

      const { shape: wbeamShape, ringPtsMm, slopeSample } = createWBeamCrossSectionData();
      const unitBeamLen = 4300;
      const railZOffsets = (() => {
        if (mounting === 'blocked_double') return [+250, -250];
        if (mounting === 'blocked_single') return [+215];
        if (mounting === 'direct_double') return [+postSpec.d / 2, -postSpec.d / 2];
        return [+postSpec.d / 2];
      })();

      const postGeo =
        postSpec.shape === 'rhs'
          ? createHollowRhsGeo(postSpec.d, postSpec.b, postSpec.t, postSpec.len)
          : createHollowChsGeo(postSpec.d, postSpec.t, postSpec.len);

      const capGeo =
        postSpec.shape === 'rhs'
          ? (() => {
              const s = createRoundedRectShapeMm(postSpec.b + 12, postSpec.d + 12, 4);
              const g = new THREE.ExtrudeGeometry(s, { depth: mm(25), bevelEnabled: false, curveSegments: 6 });
              g.rotateX(-Math.PI / 2);
              return g;
            })()
          : new THREE.CylinderGeometry(mm(postSpec.d / 2 + 6), mm(postSpec.d / 2 + 6), mm(25), 24);

      const earthFootingMat =
        footingType === 'earth'
          ? new THREE.MeshStandardMaterial({
              color: 0x6f5b47,
              metalness: 0.0,
              roughness: 0.96,
              transparent: true,
              opacity: 0.42,
              depthWrite: false,
            })
          : null;

      // RotateY(-PI/2) maps local +x (u depth) -> +Z (toward traffic), +z (0..4300) -> -X, so translate(+len,0,0) -> +X
      const unitBeamGeo = new THREE.ExtrudeGeometry(wbeamShape, {
        depth: mm(unitBeamLen),
        bevelEnabled: false,
        curveSegments: 1,
      });
      unitBeamGeo.rotateY(-Math.PI / 2);
      unitBeamGeo.translate(mm(unitBeamLen), 0, 0);

      for (const railZBase of railZOffsets) {
        const zSign = railZBase >= 0 ? 1 : -1;

        for (let sIdx = 0; sIdx < railUnits; sIdx++) {
          const xStart = sIdx * railSpanMm - halfTotalSpan - 150;
          const lapOffsetZ = (sIdx % 2 === 1 ? 3.6 : 0) * zSign;
          const beamGroup = new THREE.Group();
          beamGroup.position.set(
            mm(zSign > 0 ? xStart : xStart + unitBeamLen),
            mm(beamCenterY),
            mm(railZBase + lapOffsetZ)
          );
          if (zSign < 0) beamGroup.rotation.y = Math.PI;

          addMesh(beamGroup, unitBeamGeo, mats.galvanizedSteel, {
            name: `w-beam-unit-${sIdx + 1}-${zSign > 0 ? 'front' : 'rear'}`,
            label: `H 2112C Corrugated Beam Unit #${sIdx + 1}`,
            dimsMm: '4300 × 312 × 85 × 3.5 mm (R24/R10 bends)',
            materialName: 'Grade S275 Steel · Hot-Dip Galvanized (H 2112C)',
          });

          // View 'A' exposed mid-span slot detail (shown empty at 4.0 m c/c; bolted when 2.0 m H 2129C post sits here)
          if (postSpacing > 2000) {
            createBoxMm(beamGroup, 44, 20, 4.2, mats.darkSteel, {
              x: mm(2150),
              y: 0,
              z: mm(2.0),
              name: `midspan-slot-${sIdx + 1}`,
              label: "H 2112C View 'A' Mid-Span Slot",
              dimsMm: '44 × 20 mm slotted hole at CL',
              materialName: 'Slot Void in S275 Galvanized Beam',
            });
          }

          group.add(beamGroup);
        }

        // H 2127B 8-Bolt Splice Joints at each interior 4.0 m rail splice (and at outer splice posts if end terminal attaches there)
        const addSpliceAt = (postX) => {
          const colOffsets = [-108, +108];
          const webRows = [
            { ...slopeSample.innerMid, signV: +1 },
            { ...slopeSample.innerMid, signV: -1 },
            { ...slopeSample.outerMid, signV: +1 },
            { ...slopeSample.outerMid, signV: -1 },
          ];
          for (const dx of colOffsets) {
            for (const row of webRows) {
              const faceU = row.u + 5.5;
              const faceV = row.v * row.signV;
              const nU = row.normalU * zSign;
              const nV = row.normalV * row.signV;
              const dirInward = new THREE.Vector3(0, -nV, -nU).normalize();
              addM16RoundHeadBolt(group, mats, {
                headPosMm: {
                  x: postX + dx,
                  y: beamCenterY + faceV,
                  z: railZBase + zSign * faceU,
                },
                boltDir: dirInward,
                shankLenMm: 40,
                nutOffsetMm: 9,
                label: 'H 2127B Splice Bolt',
              });
            }
          }
        };

        for (let spliceIdx = 1; spliceIdx < railUnits; spliceIdx++) {
          addSpliceAt(spliceIdx * railSpanMm - halfTotalSpan);
        }
        if (endDetail === 'approach' || endDetail === 'both') {
          addSpliceAt(-halfTotalSpan);
        }
        if (endDetail === 'both') {
          addSpliceAt(+halfTotalSpan);
        }
      }

      const strutSingleLen = 335;
      const strutDoubleLen = 500;
      const strutGeo = isBlocked
        ? createAngleGeo(75, 125, 9, isDouble ? strutDoubleLen : strutSingleLen)
        : null;

      const cleatHeight = 320;
      const cleatGeo = isBlocked ? createAngleGeo(72, 45, 9, cleatHeight) : null;
      if (cleatGeo) cleatGeo.rotateX(-Math.PI / 2);

      const strutPostBoltLen =
        footingType === 'concrete'
          ? postSpec.shape === 'rhs'
            ? 90
            : 150
          : postSpec.shape === 'rhs'
            ? 80
            : 110;

      const directBoltLen =
        footingType === 'concrete'
          ? isDouble
            ? 150
            : postSpec.shape === 'rhs'
              ? 130
              : 150
          : isDouble
            ? 120
            : 110;

      const concFootingSize = postSpacing === 2000 ? 300 : 450;

      const addPostAssembly = (px, { tag, zOffsetMm = 0, customFootingSize, railOverrideZOffsets, outerFaceOffsetMm = 3.6 }) => {
        const effFootingSize = customFootingSize || concFootingSize;
        const localRailZOffsets = railOverrideZOffsets || railZOffsets;

        addMesh(group, postGeo, mats.galvanizedSteel, {
          x: mm(px),
          y: mm(postBottomY),
          z: mm(zOffsetMm),
          name: `post-${tag}`,
          label: `${postSpec.label}`,
          dimsMm: `${postSpec.shape === 'rhs' ? `${postSpec.d}×${postSpec.b}×${postSpec.t}` : `Ø${postSpec.d}×${postSpec.t}`} × ${postSpec.len} mm`,
          materialName: 'Grade S275 Steel · Hot-Dip Galvanized (H 2123A / H 2124B / H 2129C)',
        });

        addMesh(group, capGeo, mats.galvanizedSteel, {
          x: mm(px),
          y: mm(postSpec.shape === 'rhs' ? postTopY - 12 : postTopY),
          z: mm(zOffsetMm),
          name: `post-cap-${tag}`,
          label: 'Waterproof Steel Post Cap',
          dimsMm:
            postSpec.shape === 'rhs'
              ? `${postSpec.b + 12} × ${postSpec.d + 12} × 25 mm`
              : `Ø${postSpec.d + 12} × 25 mm`,
          materialName: 'Grade S275 Steel · Hot-Dip Galvanized (H 2123A / H 2124B)',
        });

        if (footingType === 'concrete') {
          createConcreteFootingMm(group, effFootingSize, effFootingSize, 900, 0, mats, {
            x: mm(px),
            z: mm(zOffsetMm),
            topY: 0,
            concreteGrade:
              effFootingSize === 300
                ? 'Grade 20/20 In-situ Concrete Footing (H 2117D / H 2129C · 300×300×900)'
                : 'Grade 20/20 In-situ Concrete Footing (H 2123A · 450×450×900)',
          });
        } else {
          createCylMm(group, 225, 225, 1200, earthFootingMat, {
            x: mm(px),
            y: mm(-600),
            z: mm(zOffsetMm),
            isFooting: true,
            name: `earth-footing-${tag}`,
            label: 'Compacted Earth Foundation (H 2124B)',
            dimsMm: `Embedded depth ${Math.abs(postBottomY)} mm in Compacted Earth`,
            materialName: 'Compacted Backfill / Selected Earth (H 2124B)',
          }, 20);
        }

        if (isBlocked) {
          const postHalfB = postSpec.b / 2;
          const strutLenHere = isDouble
            ? Math.round(Math.abs(localRailZOffsets[0] - localRailZOffsets[1]))
            : strutSingleLen;
          const localStrutGeo =
            strutLenHere === (isDouble ? strutDoubleLen : strutSingleLen)
              ? strutGeo
              : createAngleGeo(75, 125, 9, strutLenHere);
          const strutZStart = isDouble ? zOffsetMm - strutLenHere / 2 : zOffsetMm - 120;
          const strutGroup = new THREE.Group();
          strutGroup.position.set(mm(px + postHalfB), mm(postTopY), mm(strutZStart));
          strutGroup.scale.set(1, -1, 1);
          addMesh(strutGroup, localStrutGeo, mats.galvanizedSteel, {
            name: `strut-${tag}`,
            label: `H 2125B ${isDouble ? 'Double' : 'Single'} Strut`,
            dimsMm: `75 × 125 × 9 mm L-angle × ${strutLenHere} mm`,
            materialName: 'Grade S275 Steel · Hot-Dip Galvanized (H 2125B)',
          });
          group.add(strutGroup);

          if (!isDouble) {
            addSingleStrutEndCap(group, mats.galvanizedSteel, {
              xMm: px + postHalfB,
              yTopMm: postTopY,
              zEndMm: strutZStart,
            });
          }

          for (const boltY of [630, 570]) {
            addM16HexBolt(group, mats, {
              headPosMm: { x: px + postHalfB + 9, y: boltY, z: zOffsetMm },
              boltDir: new THREE.Vector3(-1, 0, 0),
              shankLenMm: strutPostBoltLen,
              gripLenMm: postSpec.b + 9,
              label: 'H 2127B Strut/Post Hex Bolt',
            });
          }

          for (const railZBase of localRailZOffsets) {
            const zSign = railZBase >= zOffsetMm ? 1 : -1;
            const cleatXRight = px + postHalfB;

            const cleatWrap = new THREE.Group();
            cleatWrap.position.set(mm(cleatXRight), mm(beamCenterY - cleatHeight / 2), mm(railZBase));
            cleatWrap.scale.set(-1, 1, zSign);
            addMesh(cleatWrap, cleatGeo, mats.galvanizedSteel, {
              name: `cleat-${tag}-${zSign > 0 ? 'front' : 'rear'}`,
              label: 'H 2125B Steel Cleat',
              dimsMm: '72 × 45 × 9 mm L-angle × 320 mm',
              materialName: 'Grade S275 Steel · Hot-Dip Galvanized (H 2125B)',
            });
            group.add(cleatWrap);

            addCleatSteelCap(group, mats.galvanizedSteel, {
              xRightMm: cleatXRight,
              yTopMm: beamCenterY + cleatHeight / 2,
              zBeamMm: railZBase,
              zSign,
            });

            const cleatBoltZ = railZBase - zSign * 22.5;
            for (const boltY of [630, 570]) {
              addM16HexBolt(group, mats, {
                headPosMm: { x: px + postHalfB + 9, y: boltY, z: cleatBoltZ },
                boltDir: new THREE.Vector3(-1, 0, 0),
                shankLenMm: 50,
                gripLenMm: 18,
                label: 'H 2127B Cleat/Strut Hex Bolt',
              });
            }

            addM16RoundHeadBolt(group, mats, {
              headPosMm: { x: px, y: beamCenterY, z: railZBase + zSign * outerFaceOffsetMm },
              boltDir: new THREE.Vector3(0, 0, -zSign),
              shankLenMm: 40,
              nutOffsetMm: outerFaceOffsetMm + 9,
              label: 'H 2127B Beam/Cleat Bolt',
            });
          }
        } else {
          const halfD = postSpec.d / 2;
          addM16RoundHeadBolt(group, mats, {
            headPosMm: { x: px, y: beamCenterY, z: zOffsetMm + halfD + outerFaceOffsetMm },
            boltDir: new THREE.Vector3(0, 0, -1),
            shankLenMm: directBoltLen,
            nutOffsetMm: isDouble ? postSpec.d + outerFaceOffsetMm * 2 : postSpec.d + outerFaceOffsetMm,
            label: 'H 2127B Beam/Post Bolt',
            withRubberCap: !isDouble,
          });
        }
      };

      for (let i = 0; i <= postCount; i++) {
        const px = i * postSpacing - halfTotalSpan;
        const distFromStart = i * postSpacing;
        const isEndPostWithTerminal =
          (i === 0 && (endDetail === 'approach' || endDetail === 'both')) ||
          (i === postCount && endDetail === 'both');
        const isSplicePost =
          isEndPostWithTerminal ||
          (distFromStart > 0 && distFromStart < railUnits * railSpanMm && distFromStart % railSpanMm === 0);
        const unitIdx = Math.min(railUnits - 1, Math.floor(distFromStart / railSpanMm));
        const hasOuterLap = isSplicePost || unitIdx % 2 === 1;
        const outerFaceOffsetMm = hasOuterLap ? 7.1 : 3.6;
        addPostAssembly(px, { tag: `${i + 1}`, outerFaceOffsetMm });
      }

      // 3. Flared & Ramped End Terminals (H 2113A/14B/15A/16B Earth OR H 2117D/19E/20A/21/22 Concrete)
      let minWorldX = -halfTotalSpan - 150;
      let maxWorldX = +halfTotalSpan + 150;

      const buildEndTerminal = (dirSign) => {
        const xPost0 = dirSign < 0 ? -halfTotalSpan : +halfTotalSpan;
        const endLabel = dirSign < 0 ? 'approach' : 'exit';
        const xAt = (dx) => xPost0 + dirSign * dx;

        const computeFlaredZ = (railZBase, dx, flareStartDx, minCoreHalf) => {
          const zSign = railZBase >= 0 ? 1 : -1;
          const flareOffset = Math.max(0, dx - flareStartDx) / 20;
          const targetAbs = Math.abs(railZBase) - flareOffset;
          if (!isDouble) return railZBase - zSign * flareOffset;
          return zSign * Math.max(minCoreHalf, targetAbs);
        };

        if (footingType === 'concrete') {
          const flareStart = 1000;
          const post1Dx = 2000;
          const rampStartDx = 2584;
          const blockFaceDx = 3947;
          const blockEndDx = 5747;
          const pocketInDx = 4287;
          const minCoreHalf = isDouble ? (isBlocked ? 93 : postSpec.d / 2) : 0;

          minWorldX = Math.min(minWorldX, xAt(blockEndDx));
          maxWorldX = Math.max(maxWorldX, xAt(blockEndDx));

          const anchorRailZAtFace = [];
          for (const railZBase of railZOffsets) {
            const zSign = railZBase >= 0 ? 1 : -1;
            const lapZ = railZBase + zSign * 3.6;
            const z1000 = lapZ;
            const z2584 = computeFlaredZ(lapZ, rampStartDx, flareStart, minCoreHalf);
            const zPocket = computeFlaredZ(lapZ, pocketInDx, flareStart, minCoreHalf);
            anchorRailZAtFace.push(computeFlaredZ(lapZ, blockFaceDx, flareStart, minCoreHalf));

            const stations = [
              { x: xAt(-150), y: beamCenterY, z: lapZ },
              { x: xAt(flareStart), y: beamCenterY, z: z1000 },
              { x: xAt(rampStartDx), y: beamCenterY, z: z2584 },
              { x: xAt(pocketInDx), y: 213, z: zPocket },
            ];
            if (dirSign < 0) stations.reverse();
            const endBeamGeo = createSegmentedWBeamGeo(stations, zSign, ringPtsMm);
            addMesh(group, endBeamGeo, mats.galvanizedSteel, {
              name: `end-beam-h2120a-${endLabel}-${zSign > 0 ? 'front' : 'rear'}`,
              label: 'H 2120A Fabricated End Beam (1:20 Flare + 10° Ramp)',
              dimsMm: '4300 mm cut-and-weld H 2120A terminal beam (R24/R10)',
              materialName: 'Grade S275 Steel · Hot-Dip Galvanized (H 2120A)',
            });
          }

          const z2000Offsets = railZOffsets.map((rz) =>
            computeFlaredZ(rz + (rz >= 0 ? 3.6 : -3.6), post1Dx, flareStart, minCoreHalf)
          );
          const singleMidShiftZ = !isDouble ? z2000Offsets[0] - railZOffsets[0] : 0;
          addPostAssembly(xAt(post1Dx), {
            tag: `end-${endLabel}`,
            zOffsetMm: singleMidShiftZ,
            customFootingSize: 300,
            railOverrideZOffsets: z2000Offsets,
            outerFaceOffsetMm: 3.6,
          });

          addConcreteAnchorBlock(group, mats, {
            xFaceMm: xAt(blockFaceDx),
            dirSign,
            isDouble,
            isBlocked,
            railFaceZMm: anchorRailZAtFace[0],
            endLabel,
          });
        } else {
          const flareStart = 200;
          const rampStartDx = 271;
          const anchorDx = 3882;
          const anchorUseRhs = effPostType === 'rhs';
          const minCoreHalf = isDouble ? (anchorUseRhs ? 52 : 60) : 0;

          minWorldX = Math.min(minWorldX, xAt(anchorDx + 250));
          maxWorldX = Math.max(maxWorldX, xAt(anchorDx + 250));

          const zAtAnchor = [];
          for (const railZBase of railZOffsets) {
            const zSign = railZBase >= 0 ? 1 : -1;
            const lapZ = railZBase + zSign * 3.6;
            const z271 = computeFlaredZ(lapZ, rampStartDx, flareStart, minCoreHalf);
            const z3882 = computeFlaredZ(lapZ, anchorDx, flareStart, minCoreHalf);
            zAtAnchor.push(z3882);

            const stations = [
              { x: xAt(-150), y: beamCenterY, z: lapZ },
              { x: xAt(flareStart), y: beamCenterY, z: lapZ },
              { x: xAt(rampStartDx), y: beamCenterY, z: z271 },
              { x: xAt(anchorDx), y: -168, z: z3882 },
            ];
            if (dirSign < 0) stations.reverse();
            const endBeamGeo = createSegmentedWBeamGeo(stations, zSign, ringPtsMm);
            addMesh(group, endBeamGeo, mats.galvanizedSteel, {
              name: `end-beam-h2115a-${endLabel}-${zSign > 0 ? 'front' : 'rear'}`,
              label: 'H 2115A Fabricated End Beam (1:20 Flare + 12° Ramp)',
              dimsMm: '3882 mm cut-and-weld H 2115A terminal beam (768 mm drop)',
              materialName: 'Grade S275 Steel · Hot-Dip Galvanized (H 2115A)',
            });
          }

          const anchorPostZ = isDouble ? 0 : zAtAnchor[0] - (anchorUseRhs ? 50 : 57.5);
          addEarthAnchorPost(group, mats, earthFootingMat, {
            xMm: xAt(anchorDx),
            zMm: anchorPostZ,
            useRhs: anchorUseRhs,
            isDouble,
            endLabel,
          });
        }
      };

      if (endDetail === 'approach' || endDetail === 'both') buildEndTerminal(-1);
      if (endDetail === 'both') buildEndTerminal(+1);

      const midXMm = (minWorldX + maxWorldX) * 0.5;
      group.position.x = mm(-midXMm);

      const overallLen = Math.round(maxWorldX - minWorldX);
      const totalWidth = isBlocked
        ? isDouble
          ? 670
          : 350
        : isDouble
          ? postSpec.d + 170
          : postSpec.d + 85;
      const mountingDesc =
        mounting === 'blocked_double'
          ? 'Blocked-Out Double (670 mm)'
          : mounting === 'blocked_single'
            ? `Blocked-Out Single (350 mm${chsFallback ? ' · RHS enforced per H 2126A Note 1' : ''})`
            : mounting === 'direct_double'
              ? `Direct Double (${totalWidth} mm)`
              : `Direct Single (${totalWidth} mm + Rubber Cap)`;
      const endDesc =
        endDetail === 'none'
          ? ''
          : footingType === 'concrete'
            ? ` · H 2117D/20A End + H ${isDouble ? '2121' : '2122'} Anchor Block`
            : ' · H 2113A/15A End + H 2116B Anchor Post';

      return {
        group: rootGroup,
        dimensionsMm: {
          length: overallLen,
          width: totalWidth,
          height: beamCenterY + 156,
        },
        summary: `${railUnits} rail(s) (${postCount + 1} main posts @ ${postSpacing} mm c/c${postSpacing === 2000 ? ' H 2129C' : ''})${endDesc} · ${mountingDesc} · ${postSpec.label}`,
      };
    },
  },
  {
    id: 'h2190a',
    drawingNo: 'H 2190A–97, H 2238',
    title: 'Thrie-Beam Barrier (Standard, Modified & Bus Containment)',
    category: 'Beam Barriers',
    pdfUrl:
      'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2190a.pdf',
    description:
      'Complete Thrie-beam safety barrier system per HyD Drawings H 2190A–H 2197 & H 2238: 502×81×2.7 mm 3-crest rail with 300×502×2.7 mm intermediate stiffener plates, H 2193B Modified (350 mm notched) & H 2194A Standard (150 mm) blockouts, H 2195B C-post/I-post @ 2.0 m c/c with optional steel caps, H 2197 12-bolt splice joints, H 2196 W-beam transition, and H 2238 bus containment additional rear rail.',
    specs: {
      steel: '502×81×2.7 mm HA300 Thrie-beam (H 2190A, 4300 mm unit) · C-post 150×110×4.3 or I-post W150×13.5 (L=2100 mm, H 2195B) · Modified 350 mm / Standard 150 mm blockout',
      concrete: 'Grade 20/20 concrete footing 310×310×1250 mm with 1:10 exposed top fall (H 2191A / H 2192A)',
      finish: 'Hot-dip galvanized (BS EN ISO 1461) · H 2197 Grade 8.8 M16×32 splice bolts & Grade 4.6 M16×50/30 blockout/post bolts · Optional BS 4360 Gr 43A steel caps',
      notes: 'H 2192A Note 2 restricts Standard Blockouts to roadside Single or H 2238 rear rail; Double-Sided median barriers use H 2193B Modified Blockouts. H 2238 adds a rear Thrie-beam on Standard blockout for bus containment.',
    },
    params: [
      {
        key: 'barrierSide',
        label: 'Barrier Configuration (H 2191A / 92A / H 2238)',
        type: 'select',
        options: [
          { value: 'double', label: 'Double-Sided Median (H 2191A)' },
          { value: 'single', label: 'Single-Sided Roadside (H 2191A / H 2192A)' },
          { value: 'bus_containment', label: 'Bus Containment + Rear Rail (H 2238)' },
        ],
        default: 'double',
      },
      {
        key: 'blockoutType',
        label: 'Blockout Type (H 2193B / H 2194A)',
        type: 'select',
        options: [
          { value: 'modified', label: 'Modified Blockout 350 mm (H 2193B · Notched)' },
          {
            value: 'standard',
            label: 'Standard Blockout 150 mm (H 2194A · Roadside)',
            showWhen: (ap) => (ap.barrierSide || 'double') !== 'double',
          },
        ],
        default: 'modified',
      },
      {
        key: 'postType',
        label: 'Post Section (H 2195B)',
        type: 'select',
        options: [
          { value: 'c_post', label: 'C-Post 150×110×4.3 mm (H 2195B Sec A-A)' },
          { value: 'i_post', label: 'I-Post W150×13.5 / M160M (H 2195B Sec B-B)' },
        ],
        default: 'c_post',
      },
      {
        key: 'spans',
        label: 'Number of 4m Rail Units',
        type: 'range',
        min: 1,
        max: 3,
        step: 1,
        default: 2,
        unit: 'units',
      },
      {
        key: 'transitionMode',
        label: 'W-Beam Transition (H 2196)',
        type: 'select',
        options: [
          { value: 'none', label: 'Continuous Thrie-Beam Run' },
          { value: 'wbeam', label: 'With H 2196 Transition to W-Beam (2.3m + 4m Bay)' },
        ],
        default: 'none',
      },
      {
        key: 'steelCap',
        label: 'Post & Blockout Steel Cap (H 2195B Note 4–8)',
        type: 'select',
        options: [
          { value: 'capped', label: 'With Welded Steel Caps (Footway / H 2195B)' },
          { value: 'uncapped', label: 'Open Top (Standard Carriageway)' },
        ],
        default: 'capped',
      },
    ],
    build(p, mats) {
      const rootGroup = new THREE.Group();
      const group = new THREE.Group();
      rootGroup.add(group);

      const railUnits = Number(p.spans) || 2;
      const railSpanMm = 4000;
      const postSpacing = 2000; // H 2191A / H 2192A / H 2238 standard 2000 mm c/c
      const postCount = (railUnits * railSpanMm) / postSpacing;
      const halfTotalSpan = (railUnits * railSpanMm) / 2;

      const beamTopY = 875; // H 2191A / H 2192A / H 2196 / H 2238
      const beamCenterY = beamTopY - 251; // 624 mm CL

      const barrierSide = p.barrierSide || 'double';
      const isDoubleMedian = barrierSide === 'double';
      const isBusContainment = barrierSide === 'bus_containment';
      // H 2192A Note 2: Double-sided median barriers must use Modified Blockout (H 2191A)
      const standardMedianOverride = isDoubleMedian && p.blockoutType === 'standard';
      const effFrontBlockout = standardMedianOverride ? 'modified' : (p.blockoutType || 'modified');
      const postType = p.postType || 'c_post';
      const transitionMode = p.transitionMode || 'none';
      const withCaps = (p.steelCap || 'capped') === 'capped';

      const postSpec =
        postType === 'c_post'
          ? { type: 'c_post', d: 150, b: 110, t: 4.3, lip: 45.5, len: 2100, label: 'C-Post 150×110×4.3 (H 2195B)' }
          : { type: 'i_post', d: 150, b: 100, webT: 5.8, flangeT: 7.2, len: 2100, label: 'I-Post W150×13.5 (H 2195B)' };

      const postTopY = beamTopY; // 875 mm above ground
      const postBotY = postTopY - postSpec.len; // -1225 mm

      const thrieData = createThrieBeamCrossSectionData();
      const { shape: thrieShape, fullCenter: thrieCenter, spliceWebsHalf } = thrieData;
      const unitBeamLen = 4300;
      const unitBeamGeo = new THREE.ExtrudeGeometry(thrieShape, {
        depth: mm(unitBeamLen),
        bevelEnabled: false,
        curveSegments: 1,
      });
      unitBeamGeo.rotateY(-Math.PI / 2);
      unitBeamGeo.translate(mm(unitBeamLen), 0, 0);

      // H 2190A Note 7: 300 × 502 × 2.7 mm Corrugated Stiffener Plate behind beam at intermediate posts
      const stiffenerLen = 300;
      const stiffenerGeo = new THREE.ExtrudeGeometry(thrieShape, {
        depth: mm(stiffenerLen),
        bevelEnabled: false,
        curveSegments: 1,
      });
      stiffenerGeo.rotateY(-Math.PI / 2);
      stiffenerGeo.translate(mm(stiffenerLen / 2), 0, 0);

      const postGeo =
        postType === 'c_post'
          ? createThrieCChannelGeo(postSpec.d, postSpec.b, postSpec.lip, postSpec.t, postSpec.len)
          : createThrieISectionGeo(postSpec.d, postSpec.b, postSpec.webT, postSpec.flangeT, postSpec.len);

      const buildBlockoutSpec = (kind) => {
        const isMod = kind === 'modified';
        if (postType === 'c_post') {
          return isMod
            ? {
                kind: 'modified',
                depth: 350,
                width: 110,
                height: 430,
                t: 6,
                cutZ: 150,
                cutY: 168,
                label: 'H 2193B Modified C-Blockout (350×110×6 × 430)',
              }
            : {
                kind: 'standard',
                depth: 150,
                width: 110,
                height: isBusContainment ? 430 : 550,
                t: 4.3,
                lip: 45.5,
                label: `H 2194A Standard C-Blockout (150×110×4.3 × ${isBusContainment ? 430 : 550})`,
              };
        }
        return isMod
          ? {
              kind: 'modified',
              depth: 350,
              width: 127,
              height: 554,
              webT: 6.4,
              flangeT: 9.0,
              cutZ: 150,
              cutY: 168,
              label: 'H 2193B Modified I-Blockout (M360×25.6 · 350×127×554)',
            }
          : {
              kind: 'standard',
              depth: 150,
              width: 100,
              height: isBusContainment ? 430 : 554,
              webT: 5.8,
              flangeT: 7.2,
              label: `H 2194A Standard I-Blockout (W150×13.5 · 150×100×${isBusContainment ? 430 : 554})`,
            };
      };

      const frontBlkSpec = buildBlockoutSpec(effFrontBlockout);
      const rearBlkSpec = isDoubleMedian
        ? buildBlockoutSpec('modified')
        : isBusContainment
          ? buildBlockoutSpec('standard')
          : null;

      // Prebuild blockout geometries/part specs (local origin: x=0, y=0 at bottom, z=0 at post face -> z=+depth at rail face)
      const makeBlockoutMeshes = (parent, spec, xMm, zSign, tag) => {
        const yBot = postTopY - spec.height;
        const wrap = new THREE.Group();
        wrap.position.set(mm(xMm), mm(yBot), mm(zSign * (postSpec.d / 2)));
        if (zSign < 0) wrap.rotation.y = Math.PI;

        const matName =
          postType === 'c_post'
            ? 'HA300 Steel · Hot-Dip Galvanized (H 2193B/94A)'
            : 'Grade 250 I-Section · Hot-Dip Galvanized (H 2193B/94A)';

        if (spec.kind === 'modified') {
          const partSpecs =
            postType === 'c_post'
              ? createModifiedCBlockoutParts(spec.depth, spec.width, spec.t, spec.height, spec.cutZ, spec.cutY)
              : createThrieISectionGeo(spec.depth, spec.width, spec.webT, spec.flangeT, spec.height, {
                  cutZMm: spec.cutZ,
                  cutYMm: spec.cutY,
                }).parts;

          partSpecs.forEach((ps, idx) => {
            if (ps.geo) {
              addMesh(wrap, ps.geo, mats.galvanizedSteel, {
                x: mm(ps.x || 0),
                y: mm(ps.y || 0),
                z: mm(ps.z || 0),
                name: `thrie-blockout-${tag}-p${idx}`,
                label: spec.label,
                dimsMm: `${spec.depth} × ${spec.width} × ${spec.height} mm (40° bottom notch)`,
                materialName: matName,
              });
            } else if (ps.box) {
              createBoxMm(wrap, ps.box[0], ps.box[1], ps.box[2], mats.galvanizedSteel, {
                x: mm(ps.x),
                y: mm(ps.y),
                z: mm(ps.z),
                name: `thrie-blockout-${tag}-b${idx}`,
                label: spec.label,
                dimsMm: `${spec.depth} × ${spec.width} × ${spec.height} mm (40° bottom notch)`,
                materialName: matName,
              });
            }
          });
        } else {
          const stdGeo =
            postType === 'c_post'
              ? createThrieCChannelGeo(spec.depth, spec.width, spec.lip, spec.t, spec.height)
              : createThrieISectionGeo(spec.depth, spec.width, spec.webT, spec.flangeT, spec.height);
          addMesh(wrap, stdGeo, mats.galvanizedSteel, {
            x: 0,
            y: 0,
            z: mm(spec.depth / 2),
            name: `thrie-blockout-${tag}`,
            label: spec.label,
            dimsMm: `${spec.depth} × ${spec.width} × ${spec.height} mm`,
            materialName: matName,
          });
        }
        parent.add(wrap);

        // H 2197: Blockout / Post M16×30 hex bolts at 149 & 405 mm from top
        const gaugeOffsets = postType === 'i_post' ? [-30, +30] : [0];
        const boltDrops = postType === 'i_post' ? [149, 405] : [145, 405];
        for (const gx of gaugeOffsets) {
          for (let bi = 0; bi < boltDrops.length; bi++) {
            const by = postTopY - boltDrops[bi];
            if (by < postTopY - spec.height + (spec.cutY || 0) + 18) continue;
            const postFaceZ = zSign * (postSpec.d / 2);
            const blkWallT = postType === 'c_post' ? spec.t || 6 : spec.flangeT;
            const postWallT = postType === 'c_post' ? postSpec.t : postSpec.flangeT;
            addM16HexBolt(parent, mats, {
              headPosMm: {
                x: xMm + gx,
                y: by,
                z: postFaceZ + zSign * blkWallT,
              },
              boltDir: new THREE.Vector3(0, 0, -zSign),
              shankLenMm: 30,
              gripLenMm: Math.round(blkWallT + postWallT),
              label: `H 2197 M16×30 Blockout-Post Hex Bolt`,
            });
          }
        }
      };

      const railSides = [
        {
          zSign: +1,
          blkSpec: frontBlkSpec,
          railZBase: postSpec.d / 2 + frontBlkSpec.depth,
          tag: 'front',
        },
      ];
      if (rearBlkSpec) {
        railSides.push({
          zSign: -1,
          blkSpec: rearBlkSpec,
          railZBase: -(postSpec.d / 2 + rearBlkSpec.depth),
          tag: 'rear',
        });
      }

      const addThrieSpliceBoltsAt = (xPostMm, railZFaceMm, zSign, labelPrefix) => {
        for (const colDx of [-108, +108]) {
          for (const halfSign of [+1, -1]) {
            for (let wi = 0; wi < spliceWebsHalf.length; wi++) {
              const w = spliceWebsHalf[wi];
              const wy = beamCenterY + halfSign * w.v;
              const wu = w.u + 2.8;
              const nVec = new THREE.Vector3(
                0,
                halfSign * w.normalV,
                zSign * w.normalU
              ).normalize();
              addM16RoundHeadBolt(group, mats, {
                headPosMm: {
                  x: xPostMm + colDx,
                  y: wy + nVec.y * 2.0,
                  z: railZFaceMm + zSign * wu + nVec.z * 2.0,
                },
                boltDir: nVec.clone().negate(),
                shankLenMm: 32,
                nutOffsetMm: 9,
                label: `${labelPrefix} M16×32 Splice Bolt (H 2197)`,
              });
            }
          }
        }
      };

      // Build longitudinal Thrie-beam units and splice/post bolts along each active side
      for (const side of railSides) {
        const { zSign, railZBase, blkSpec, tag } = side;
        for (let sIdx = 0; sIdx < railUnits; sIdx++) {
          const xStart = sIdx * railSpanMm - halfTotalSpan - 150;
          const lapOffsetZ = (sIdx % 2 === 1 ? 2.8 : 0) * zSign;
          const beamGroup = new THREE.Group();
          beamGroup.position.set(
            mm(zSign > 0 ? xStart : xStart + unitBeamLen),
            mm(beamCenterY),
            mm(railZBase + lapOffsetZ)
          );
          if (zSign < 0) beamGroup.rotation.y = Math.PI;

          addMesh(beamGroup, unitBeamGeo, mats.galvanizedSteel, {
            name: `thrie-beam-unit-${sIdx + 1}-${tag}`,
            label: `H 2190A Thrie-Beam Unit #${sIdx + 1}${isBusContainment && zSign < 0 ? ' (H 2238 Rear Additional Rail)' : ''}`,
            dimsMm: '4300 × 502 × 81 × 2.7 mm (3 crests / 2 valleys)',
            materialName: 'Grade HA300 Steel · Hot-Dip Galvanized (H 2190A)',
          });
          group.add(beamGroup);
        }

        // H 2190A View 'B' 12-bolt M16×32 splice joints at 4000 mm splice posts
        for (let spIdx = 0; spIdx <= railUnits; spIdx++) {
          if (transitionMode === 'wbeam' && spIdx === 0) continue; // handled by transition overlap
          const xSplice = spIdx * railSpanMm - halfTotalSpan;
          addThrieSpliceBoltsAt(xSplice, railZBase, zSign, `thrie-splice-${spIdx}-${tag}`);
        }
      }

      // Build all 2100 mm posts, concrete footings (310×310×1250), stiffener plates, and blockouts @ 2000 mm c/c
      const addPostFootingUnit = (xMm, pTag, addBlockouts = true) => {
        // Post
        addMesh(group, postGeo, mats.galvanizedSteel, {
          x: mm(xMm),
          y: mm(postBotY),
          z: 0,
          name: `thrie-post-${pTag}`,
          label: `${postSpec.label} (L=2100 mm)`,
          dimsMm: `${postSpec.d} × ${postSpec.b} × ${postSpec.len} mm (${postTopY} mm above ground)`,
          materialName:
            postType === 'c_post'
              ? 'AS/NZS 1594 HA300 Steel · Hot-Dip Galvanized (H 2195B)'
              : 'ASTM A709 Grade 250 Steel · Hot-Dip Galvanized (H 2195B)',
        });

        if (withCaps) {
          const capWidthX = Math.max(postSpec.b, frontBlkSpec.width, rearBlkSpec ? rearBlkSpec.width : 0) + 16;
          const zFrontFace = postSpec.d / 2 + (addBlockouts ? frontBlkSpec.depth : 0);
          const zRearFace = rearBlkSpec && addBlockouts ? -(postSpec.d / 2 + rearBlkSpec.depth) : -postSpec.d / 2;
          const zCapMax = zFrontFace - 1;
          const zCapMin = rearBlkSpec && addBlockouts ? zRearFace + 1 : zRearFace - 8;
          addThrieSteelCap(group, mats.galvanizedSteel, {
            xMm,
            yTopMm: postTopY,
            zMm: (zCapMin + zCapMax) * 0.5,
            widthXMm: capWidthX,
            depthZMm: zCapMax - zCapMin,
            name: `steel-cap-${pTag}`,
            label: 'Uniform-Width Post & Blockout Steel Cap (H 2195B Notes 4–8)',
          });
        }

        // 310 × 310 × 1250 mm Grade 20/20 concrete footing + 1:10 exposed collar
        createConcreteFootingMm(group, 310, 310, 1250, null, mats, {
          x: mm(xMm),
          z: 0,
          concreteGrade: 'Grade 20/20 Concrete Footing (H 2191A / H 2192A)',
        });
        createCylMm(group, 90, 210, 12, mats.concreteFooting, {
          x: mm(xMm),
          y: mm(6),
          z: 0,
          ry: Math.PI / 4,
          isFooting: true,
          name: `thrie-footing-fall-${pTag}`,
          label: '1:10 Footing Top Fall Collar',
          dimsMm: '310 × 310 × 12 mm sloped mortar fall',
          materialName: 'Grade 20/20 Mass Concrete',
        }, 4);

        if (addBlockouts) {
          for (const side of railSides) {
            makeBlockoutMeshes(group, side.blkSpec, xMm, side.zSign, `${pTag}-${side.tag}`);
          }
        }
      };

      for (let i = 0; i <= postCount; i++) {
        const xMm = i * postSpacing - halfTotalSpan;
        const isSplicePost = i % 2 === 0;
        addPostFootingUnit(xMm, `main-${i}`, true);

        for (const side of railSides) {
          const { zSign, railZBase, blkSpec, tag } = side;
          // Intermediate posts (odd index = 2000 mm mid-span): H 2190A Note 7 Corrugated Stiffener Plate behind beam
          if (!isSplicePost) {
            const stWrap = new THREE.Group();
            stWrap.position.set(mm(xMm), mm(beamCenterY), mm(railZBase - 2.8 * zSign));
            if (zSign < 0) stWrap.rotation.y = Math.PI;
            addMesh(stWrap, stiffenerGeo, mats.galvanizedSteel, {
              name: `stiffener-plate-${i}-${tag}`,
              label: 'H 2190A Corrugated Stiffener Plate',
              dimsMm: '300 × 502 × 2.7 mm (behind beam at mid-span post)',
              materialName: 'Grade HA300 Steel · Hot-Dip Galvanized (H 2190A Note 7)',
            });
            group.add(stWrap);
          }

          // H 2197: Beam / (Stiffener) / Blockout M16×50 mushroom bolts in both valleys (v = ±98.5 mm)
          const blkWallT = postType === 'c_post' ? blkSpec.t || 6 : blkSpec.flangeT;
          for (const vSign of [+1, -1]) {
            const valleyY = beamCenterY + vSign * 98.5;
            addM16RoundHeadBolt(group, mats, {
              headPosMm: {
                x: xMm,
                y: valleyY,
                z: railZBase + zSign * (isSplicePost ? 3.5 : 1.5),
              },
              boltDir: new THREE.Vector3(0, 0, -zSign),
              shankLenMm: 50,
              nutOffsetMm: Math.round(blkWallT + (isSplicePost ? 5.5 : 8)),
              label: `H 2197 M16×50 ${isSplicePost ? 'Beam-Blockout' : 'Beam-Stiffener-Blockout'} Bolt`,
            });
          }
        }
      }

      // Track world bounds for centering & summary dimensions
      let minWorldX = -halfTotalSpan - 150;
      let maxWorldX = halfTotalSpan + 150;

      // Optional H 2196 W-Beam Transition (2300 mm AS/NZS transition rail + 1500 mm RHS post + 4m W-beam bay)
      if (transitionMode === 'wbeam') {
        const wData = createWBeamCrossSectionData(1.35);
        const wBeamStdData = createWBeamCrossSectionData(1.75);
        const wUnitLen = 4300;
        const wUnitGeo = new THREE.ExtrudeGeometry(wBeamStdData.shape, {
          depth: mm(wUnitLen),
          bevelEnabled: false,
          curveSegments: 1,
        });
        wUnitGeo.rotateY(-Math.PI / 2);
        wUnitGeo.translate(mm(wUnitLen), 0, 0);

        const xThrieSplice = -halfTotalSpan;
        const xTransMidPost = xThrieSplice - 1000;
        const xWSplice = xThrieSplice - 2000;
        const xWEnd = xWSplice - 4000;
        minWorldX = xWEnd - 150;

        // Intermediate post at 1000 mm mid-transition bay (H 2196)
        addPostFootingUnit(xTransMidPost, 'trans-mid', false);

        for (const side of railSides) {
          const { zSign, railZBase, tag } = side;
          const tGeo = createH2196TransitionBeamGeo(wData.fullCenter, thrieCenter, zSign, 1.35);
          // 2300 mm rail: local x=0 -> W-beam splice end (xWSplice - 150), x=2300 -> Thrie splice end (xThrieSplice + 150)
          addMesh(group, tGeo, mats.galvanizedSteel, {
            x: mm(xWSplice - 150),
            y: mm(beamCenterY),
            z: mm(railZBase + 3.0 * zSign),
            name: `h2196-transition-rail-${tag}`,
            label: 'H 2196 Thrie-to-W-Beam Transition Rail',
            dimsMm: '2300 × 312→502 × 2.7 mm (1658 mm taper)',
            materialName: 'Grade HA300 Steel · Hot-Dip Galvanized (H 2196)',
          });

          // Tapered spacer blockout at mid-transition post (H 2196 19×64 slot location)
          const midBlkDepth = Math.abs(railZBase) - postSpec.d / 2;
          createBoxMm(group, 100, 380, midBlkDepth, mats.galvanizedSteel, {
            x: mm(xTransMidPost),
            y: mm(beamCenterY),
            z: mm(zSign * (postSpec.d / 2 + midBlkDepth / 2)),
            name: `trans-mid-blockout-${tag}`,
            label: 'H 2196 Transition Intermediate Blockout',
            dimsMm: `${Math.round(midBlkDepth)} × 100 × 380 mm`,
            materialName: 'Hot-Dip Galvanized Steel (H 2196)',
          });

          // H 2197 12-bolt splice at Thrie-beam junction
          addThrieSpliceBoltsAt(xThrieSplice, railZBase, zSign, `h2196-thrie-splice-${tag}`);

          // Continuing 4.3 m W-beam bay on left of H 2196 transition
          const wWrap = new THREE.Group();
          wWrap.position.set(
            mm(zSign > 0 ? xWEnd - 150 : xWSplice + 150),
            mm(beamCenterY),
            mm(railZBase)
          );
          if (zSign < 0) wWrap.rotation.y = Math.PI;
          addMesh(wWrap, wUnitGeo, mats.galvanizedSteel, {
            name: `h2196-wbeam-continuation-${tag}`,
            label: 'Connecting H 2112C W-Beam Guardrail',
            dimsMm: '4300 × 312 × 85 × 3.5 mm (aligned at CL 624 mm)',
            materialName: 'Grade S275 Steel · Hot-Dip Galvanized (H 2196 / H 2112C)',
          });
          group.add(wWrap);

          // 8-bolt W-beam splice at xWSplice (H 2196)
          const { slopeSample: wSlope } = wBeamStdData;
          for (const colDx of [-108, +108]) {
            for (const halfSign of [+1, -1]) {
              for (const wPt of [wSlope.innerMid, wSlope.outerMid]) {
                const nVec = new THREE.Vector3(0, halfSign * wPt.normalV, zSign * wPt.normalU).normalize();
                addM16RoundHeadBolt(group, mats, {
                  headPosMm: {
                    x: xWSplice + colDx,
                    y: beamCenterY + halfSign * wPt.v + nVec.y * 2.0,
                    z: railZBase + zSign * (wPt.u + 3.0) + nVec.z * 2.0,
                  },
                  boltDir: nVec.clone().negate(),
                  shankLenMm: 32,
                  nutOffsetMm: 10,
                  label: `H 2196 W-Beam Splice Bolt (M16×32)`,
                });
              }
            }
          }
        }

        // H 2196: 1500 long RHS 100×50×5 posts + 310×310 concrete footings at W-beam splice & outer end
        const wRhsGeo = createHollowRhsGeo(100, 50, 5, 1500);
        for (const [idxW, xW] of [xWSplice, xWEnd].entries()) {
          const wPostTopY = beamCenterY + 55; // 679 mm
          addMesh(group, wRhsGeo, mats.galvanizedSteel, {
            x: mm(xW),
            y: mm(wPostTopY - 1500),
            z: 0,
            name: `h2196-rhs-post-${idxW}`,
            label: 'H 2196 W-Beam 1500 mm RHS Post',
            dimsMm: '100 × 50 × 5 × 1500 mm RHS Steel Post',
            materialName: 'Grade S275/S355 Steel · Hot-Dip Galvanized (H 2196 / H 2123A)',
          });
          createConcreteFootingMm(group, 310, 310, 950, null, mats, {
            x: mm(xW),
            z: 0,
            concreteGrade: 'Grade 20/20 Concrete Footing (H 2196 W-Beam)',
          });
          // Cleat + Strut connecting W-beam post at Z=0 to railZBase
          for (const side of railSides) {
            const strutLen = Math.abs(side.railZBase) - 50;
            createBoxMm(group, 75, 290, strutLen, mats.galvanizedSteel, {
              x: mm(xW),
              y: mm(beamCenterY),
              z: mm(side.zSign * (50 + strutLen / 2)),
              name: `h2196-wbeam-blockout-${idxW}-${side.tag}`,
              label: 'H 2196 / H 2125B W-Beam Spacer Blockout',
              dimsMm: `${Math.round(strutLen)} × 75 × 290 mm`,
              materialName: 'Grade S275 Steel · Hot-Dip Galvanized',
            });
          }
        }
      }

      const midXMm = (minWorldX + maxWorldX) * 0.5;
      group.position.x = mm(-midXMm);

      const overallLen = Math.round(maxWorldX - minWorldX);
      const rearReach = rearBlkSpec ? postSpec.d / 2 + rearBlkSpec.depth + 81 : postSpec.d / 2;
      const frontReach = postSpec.d / 2 + frontBlkSpec.depth + 81;
      const totalWidth = Math.round(frontReach + rearReach);

      const configLabel = isBusContainment
        ? `Bus Containment H 2238 (Front ${effFrontBlockout === 'modified' ? 'Modified 350 mm' : 'Standard 150 mm'} + Rear Standard 150 mm + Rear Rail)`
        : isDoubleMedian
          ? `Double-Sided Median H 2191A (Modified 350 mm${standardMedianOverride ? ' · enforced per H 2192A Note 2' : ''})`
          : `Single-Sided Roadside (${effFrontBlockout === 'modified' ? 'Modified 350 mm H 2191A' : 'Standard 150 mm H 2192A'})`;

      return {
        group: rootGroup,
        dimensionsMm: {
          length: overallLen,
          width: totalWidth,
          height: beamTopY + (withCaps ? 6 : 0),
        },
        summary: `${railUnits} Thrie-beam unit(s) (${postCount + 1} posts @ 2.0 m c/c)${transitionMode === 'wbeam' ? ' + H 2196 2.3m W-Beam Transition' : ''} · ${configLabel} · ${postSpec.label}`,
      };
    },
  },

  {
    id: 'h2276b',
    drawingNo: 'H 2276B',
    title: 'Emergency Access Gate (EAG)',
    category: 'Gates',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2276b.pdf',
    description: 'Central-reserve emergency crossing gate (H 2276B) fabricated from 4 continuous rounded-corner 40×10 red (BS 381C No. 538) flat-bar loops (500mm tall, y=500..1000mm: left/right cantilever wing loops, central outer loop, and middle E.Q. inner loop) welded to twin 50×50×3.2 SHS removable posts in 60×60×3.2 sockets with T10 U-hooks and 600mm chains/shackles.',
    specs: {
      steel: 'S275JR 50×50×3.2 SHS Posts, 60×60×3.2 Sockets, 40×10 Continuous Flats (R55 bends), T10 U-Hooks',
      concrete: 'Grade 20/20 Footings (600×600×600mm, 150×100 recess, 200×200×10 plate)',
      finish: 'HDG (BS EN ISO 1461) + Paint System I Red (BS 381C No. 538)',
      notes: '1200–1800mm central span (3 E.Q. bays) + 500–900mm cantilever wings; 500mm clear + 500mm gate height; chain WLL ≥1350kg.',
    },
    params: [
      { key: 'centerSpan', label: 'Central Gate Span', type: 'range', min: 1200, max: 1800, step: 100, default: 1500, unit: 'mm' },
      { key: 'wingSpan', label: 'Cantilever Wing (each side)', type: 'range', min: 500, max: 900, step: 100, default: 700, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const span = Number(params.centerSpan);
      const wing = Number(params.wingSpan);
      const totalL = span + 50 + 2 * wing;
      const redMat = mats.paintedRed;

      // Helper: continuous rounded-corner 40×10 flat bar loop centered on Z=0 (40mm deep, 10mm thick, R_out=55mm)
      const addRoundedFlatLoop = (x0, x1, y0, y1, rOut, thk, depth, name, label) => {
        const w = x1 - x0;
        const h = y1 - y0;
        const r = Math.min(rOut, w * 0.45, h * 0.45);
        const makeRoundedRect = (px0, py0, px1, py1, rad, isHole = false) => {
          const p = isHole ? new THREE.Path() : new THREE.Shape();
          p.moveTo(mm(px0 + rad), mm(py0));
          p.lineTo(mm(px1 - rad), mm(py0));
          p.absarc(mm(px1 - rad), mm(py0 + rad), mm(rad), -Math.PI / 2, 0, false);
          p.lineTo(mm(px1), mm(py1 - rad));
          p.absarc(mm(px1 - rad), mm(py1 - rad), mm(rad), 0, Math.PI / 2, false);
          p.lineTo(mm(px0 + rad), mm(py1));
          p.absarc(mm(px0 + rad), mm(py1 - rad), mm(rad), Math.PI / 2, Math.PI, false);
          p.lineTo(mm(px0), mm(py0 + rad));
          p.absarc(mm(px0 + rad), mm(py0 + rad), mm(rad), Math.PI, Math.PI * 1.5, false);
          return p;
        };
        const outer = makeRoundedRect(x0, y0, x1, y1, r, false);
        const inner = makeRoundedRect(x0 + thk, y0 + thk, x1 - thk, y1 - thk, Math.max(4, r - thk), true);
        outer.holes.push(inner);
        const geo = new THREE.ExtrudeGeometry(outer, { depth: mm(depth), bevelEnabled: false, curveSegments: 16 });
        geo.translate(0, 0, -mm(depth / 2));
        addMesh(group, geo, redMat, {
          name,
          label,
          dimsMm: `${Math.round(w)} × ${Math.round(h)} × 40×10 flat (R${Math.round(r)})`,
          materialName: 'S275JR Steel · HDG + Red BS 381C No. 538',
        });
      };

      // Twin 50×50×3.2 SHS removable posts seated in 60×60×3.2 sockets inside 600×600×600 concrete footings
      for (const s of [-1, 1]) {
        const px = mm(s * (span / 2));
        createBoxMm(group, 50, 1400, 50, redMat, {
          x: px,
          y: mm(300),
          name: 'eag_post',
          label: '50×50×3.2 SHS Removable Post',
        });
        createBoxMm(group, 56, 3, 56, redMat, {
          x: px,
          y: mm(1001.5),
          name: 'eag_post_cap',
          label: '3mm Welded Post Top Cap',
        });
        // 60×60×3.2 SHS buried socket
        createBoxMm(group, 60, 400, 60, mats.galvanizedSteel, {
          x: px,
          y: mm(-200),
          isFooting: true,
          name: 'eag_socket',
          label: '60×60×3.2 SHS Socket (in 150×100 recess)',
        });
        // T10 U-hook anchor embedded below footing edge & emerging beside socket
        const uHookGeo = new THREE.TorusGeometry(mm(36), mm(5), 8, 16, Math.PI);
        addMesh(group, uHookGeo, mats.galvanizedSteel, {
          x: px + mm(s * 60),
          y: mm(2),
          z: mm(35),
          name: 't10_u_hook',
          label: 'T10 High-Tensile U-Hook (CS 2, HDG)',
        });
        // Latch plate (Detail '1': 5 thk steel plate welded to post face w/ shackle hole)
        createBoxMm(group, 50, 100, 5, redMat, {
          x: px + mm(s * 25),
          y: mm(100),
          z: mm(27.5),
          name: 'latch_plate',
          label: "5mm Steel Shackle Latch Plate (Detail '1')",
        });
        // Interlocking chain links connecting Detail '1' latch plate down to T10 U-hook
        const linkGeo = new THREE.TorusGeometry(mm(14), mm(3.5), 8, 14);
        for (let li = 0; li < 4; li++) {
          const ly = 92 - li * 22;
          addMesh(group, linkGeo, mats.galvanizedSteel, {
            x: px + mm(s * (38 + li * 7)),
            y: mm(ly),
            z: mm(35),
            ry: li % 2 === 0 ? 0 : Math.PI / 2,
            name: 'eag_chain',
            label: '600mm Steel Chain & Shackles (WLL ≥1350kg)',
          });
        }
        createConcreteFootingMm(group, 600, 600, 600, { w: 200, h: 10, d: 200, yOffsetFromBottom: 100 }, mats, { x: px, z: 0 });
      }

      // Exact H 2276B 4 continuous rounded-corner 40×10 flat bar loops (y = 500..1000mm, 500mm clear above ground):
      // 1 & 2. Left & right cantilevered wing loops (welded to outer faces of twin 50×50 SHS posts)
      addRoundedFlatLoop(-span / 2 - 25 - wing, -span / 2 - 25, 500, 1000, 55, 10, 40, 'eag_wing_left', 'Left Cantilever Wing Loop (40×10 Flat, H 2276B)');
      addRoundedFlatLoop(span / 2 + 25, span / 2 + 25 + wing, 500, 1000, 55, 10, 40, 'eag_wing_right', 'Right Cantilever Wing Loop (40×10 Flat, H 2276B)');
      // 3. Central outer loop (between inner faces of twin 50×50 SHS posts)
      const clearSpan = span - 50;
      addRoundedFlatLoop(-clearSpan / 2, clearSpan / 2, 500, 1000, 55, 10, 40, 'eag_center_outer', 'Central Outer Loop (40×10 Flat, H 2276B)');
      // 4. Inner middle-bay loop (divides central span into 3 equal bays: E.Q. | E.Q. | E.Q.)
      const bayW = clearSpan / 3;
      addRoundedFlatLoop(-bayW / 2, bayW / 2, 510, 990, 55, 10, 40, 'eag_center_inner', 'Central Inner Bay Loop (E.Q. 1/3 Span, 40×10 Flat, H 2276B)');

      return {
        group,
        dimensionsMm: { length: totalL, width: 600, height: 1003 },
        summary: `EAG (H 2276B) · ${span}mm center (3 E.Q. bays) + 2×${wing}mm wings · 40×10 rounded loops`,
      };
    },
  },
];
