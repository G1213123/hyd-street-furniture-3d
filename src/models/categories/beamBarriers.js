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

function createWBeamCrossSectionData() {
  const halfT = 1.75;
  const { halfPoints, slopeSample } = buildWBeamCenterlineHalf();

  const innerN = unitLeftNormal(slopeSample.p1End, slopeSample.p2Start);
  const outerN = unitLeftNormal(slopeSample.p2End, slopeSample.p3Start);
  slopeSample.innerMid.normalU = innerN.u;
  slopeSample.innerMid.normalV = innerN.v;
  slopeSample.outerMid.normalU = outerN.u;
  slopeSample.outerMid.normalV = outerN.v;

  // Mirror about v = 0 (-156 to +156)
  const fullCenter = [];
  for (let i = halfPoints.length - 1; i >= 1; i--) {
    fullCenter.push({ u: halfPoints[i].u, v: -halfPoints[i].v });
  }
  for (let i = 0; i < halfPoints.length; i++) {
    fullCenter.push(halfPoints[i]);
  }

  const frontPts = [];
  const backPts = [];
  for (let i = 0; i < fullCenter.length; i++) {
    const prev = fullCenter[Math.max(0, i - 1)];
    const next = fullCenter[Math.min(fullCenter.length - 1, i + 1)];
    const n = unitLeftNormal(prev, next);
    frontPts.push({ u: fullCenter[i].u + n.u * halfT, v: fullCenter[i].v + n.v * halfT });
    backPts.push({ u: fullCenter[i].u - n.u * halfT, v: fullCenter[i].v - n.v * halfT });
  }

  const ringPtsMm = [
    ...frontPts,
    ...backPts.slice().reverse(),
  ];

  const shape = new THREE.Shape();
  shape.moveTo(mm(ringPtsMm[0].u), mm(ringPtsMm[0].v));
  for (let i = 1; i < ringPtsMm.length; i++) {
    shape.lineTo(mm(ringPtsMm[i].u), mm(ringPtsMm[i].v));
  }
  shape.closePath();

  return { shape, ringPtsMm, slopeSample };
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
];
