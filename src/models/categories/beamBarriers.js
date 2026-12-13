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

  const shape = new THREE.Shape();
  shape.moveTo(mm(frontPts[0].u), mm(frontPts[0].v));
  for (let i = 1; i < frontPts.length; i++) {
    shape.lineTo(mm(frontPts[i].u), mm(frontPts[i].v));
  }
  for (let i = backPts.length - 1; i >= 0; i--) {
    shape.lineTo(mm(backPts[i].u), mm(backPts[i].v));
  }
  shape.closePath();

  return { shape, slopeSample };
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

export const BEAM_BARRIER_MODELS = [
  {
    id: 'h2112c',
    drawingNo: 'H 2112C–29C',
    title: 'Corrugated W-Beam Barrier',
    category: 'Beam Barriers',
    pdfUrl:
      'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2112c.pdf',
    description:
      'Complete corrugated W-beam barrier assembly featuring curved H 2112C profiles (R24/R10, 312×85×3.5 mm), H 2123A/H 2124B RHS & CHS posts on concrete or compacted earth footings, H 2125B cleats/struts with steel caps, H 2126A mounting configurations, H 2127B M16 fasteners, and H 2129C 2.0 m close post spacing.',
    specs: {
      steel: '312×85×3.5 mm Grade S275 W-beam (H 2112C) · RHS/CHS posts (H 2123A/24B) · 75×125×9 strut & 72×45×9 cleat (H 2125B)',
      concrete: 'Grade 20/20 concrete footing (450×450×900 @ 4.0m or 300×300×900 @ 2.0m per H 2129C) or compacted earth (L=1800 mm posts)',
      finish: 'Hot-dip galvanized (BS EN ISO 1461) with H 2127B M16 mushroom/hex bolts, Ø34 washers & rubber cap (Direct Single)',
      notes: '4000 mm (H 2123A) or 2000 mm (H 2129C) post c/c · 4300 mm rail units with 300 mm 8-bolt splices · Beam CL at 600 mm · Per H 2126A Note 1, CHS posts excluded from Single Blocked-Out.',
    },
    params: [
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
        key: 'mounting',
        label: 'Mounting Option (H 2126A)',
        type: 'select',
        options: [
          { value: 'blocked_double', label: 'Blocked-Out Double (670 mm)' },
          { value: 'blocked_single', label: 'Blocked-Out Single (350 mm)' },
          { value: 'direct_double', label: 'Direct Double (280–300 mm)' },
          { value: 'direct_single', label: 'Direct Single (140–150 mm)' },
        ],
        default: 'blocked_double',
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
      const group = new THREE.Group();
      const railUnits = Number(p.spans) || 2;
      const railSpanMm = 4000;
      const postSpacing = Number(p.postSpacing) || 4000;
      const postCount = (railUnits * railSpanMm) / postSpacing;
      const halfTotalSpan = (railUnits * railSpanMm) / 2;
      const beamCenterY = 600;
      const mounting = p.mounting || 'blocked_double';
      const footingType = p.footingType || 'concrete';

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

      const { shape: wbeamShape, slopeSample } = createWBeamCrossSectionData();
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

        // H 2127B 8-Bolt Splice Joints at each interior 4.0 m rail splice (300 mm overlap)
        for (let spliceIdx = 1; spliceIdx < railUnits; spliceIdx++) {
          const postX = spliceIdx * railSpanMm - halfTotalSpan;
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

      for (let i = 0; i <= postCount; i++) {
        const px = i * postSpacing - halfTotalSpan;
        const distFromStart = i * postSpacing;
        const isSplicePost = distFromStart > 0 && distFromStart < railUnits * railSpanMm && distFromStart % railSpanMm === 0;
        const unitIdx = Math.min(railUnits - 1, Math.floor(distFromStart / railSpanMm));
        const hasOuterLap = isSplicePost || unitIdx % 2 === 1;
        const outerFaceOffsetMm = hasOuterLap ? 7.1 : 3.6;

        addMesh(group, postGeo, mats.galvanizedSteel, {
          x: mm(px),
          y: mm(postBottomY),
          z: 0,
          name: `post-${i + 1}`,
          label: `${postSpec.label} #${i + 1}`,
          dimsMm: `${postSpec.shape === 'rhs' ? `${postSpec.d}×${postSpec.b}×${postSpec.t}` : `Ø${postSpec.d}×${postSpec.t}`} × ${postSpec.len} mm`,
          materialName: 'Grade S275 Steel · Hot-Dip Galvanized (H 2123A / H 2124B / H 2129C)',
        });

        addMesh(group, capGeo, mats.galvanizedSteel, {
          x: mm(px),
          y: mm(postSpec.shape === 'rhs' ? postTopY - 12 : postTopY),
          z: 0,
          name: `post-cap-${i + 1}`,
          label: 'Waterproof Steel Post Cap',
          dimsMm:
            postSpec.shape === 'rhs'
              ? `${postSpec.b + 12} × ${postSpec.d + 12} × 25 mm`
              : `Ø${postSpec.d + 12} × 25 mm`,
          materialName: 'Grade S275 Steel · Hot-Dip Galvanized (H 2123A / H 2124B)',
        });

        if (footingType === 'concrete') {
          createConcreteFootingMm(group, concFootingSize, concFootingSize, 900, 0, mats, {
            x: mm(px),
            z: 0,
            topY: 0,
            concreteGrade:
              postSpacing === 2000
                ? 'Grade 20/20 In-situ Concrete Footing (H 2129C · 300×300×900)'
                : 'Grade 20/20 In-situ Concrete Footing (H 2123A · 450×450×900)',
          });
        } else {
          createCylMm(group, 225, 225, 1200, earthFootingMat, {
            x: mm(px),
            y: mm(-600),
            z: 0,
            isFooting: true,
            name: `earth-footing-${i + 1}`,
            label: 'Compacted Earth Foundation (H 2124B)',
            dimsMm: `Embedded depth ${Math.abs(postBottomY)} mm in Compacted Earth`,
            materialName: 'Compacted Backfill / Selected Earth (H 2124B)',
          }, 20);
        }

        if (isBlocked) {
          const postHalfB = postSpec.b / 2;
          const strutZStart = isDouble ? -strutDoubleLen / 2 : -120;
          const strutGroup = new THREE.Group();
          strutGroup.position.set(mm(px + postHalfB), mm(postTopY), mm(strutZStart));
          strutGroup.scale.set(1, -1, 1);
          addMesh(strutGroup, strutGeo, mats.galvanizedSteel, {
            name: `strut-${i + 1}`,
            label: `H 2125B ${isDouble ? 'Double' : 'Single'} Strut`,
            dimsMm: `75 × 125 × 9 mm L-angle × ${isDouble ? strutDoubleLen : strutSingleLen} mm`,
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
              headPosMm: { x: px + postHalfB + 9, y: boltY, z: 0 },
              boltDir: new THREE.Vector3(-1, 0, 0),
              shankLenMm: strutPostBoltLen,
              gripLenMm: postSpec.b + 9,
              label: 'H 2127B Strut/Post Hex Bolt',
            });
          }

          for (const railZBase of railZOffsets) {
            const zSign = railZBase >= 0 ? 1 : -1;
            const cleatXRight = px + postHalfB;

            const cleatWrap = new THREE.Group();
            cleatWrap.position.set(mm(cleatXRight), mm(beamCenterY - cleatHeight / 2), mm(railZBase));
            cleatWrap.scale.set(-1, 1, zSign);
            addMesh(cleatWrap, cleatGeo, mats.galvanizedSteel, {
              name: `cleat-${i + 1}-${zSign > 0 ? 'front' : 'rear'}`,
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
            headPosMm: { x: px, y: beamCenterY, z: halfD + outerFaceOffsetMm },
            boltDir: new THREE.Vector3(0, 0, -1),
            shankLenMm: directBoltLen,
            nutOffsetMm: isDouble ? postSpec.d + outerFaceOffsetMm * 2 : postSpec.d + outerFaceOffsetMm,
            label: 'H 2127B Beam/Post Bolt',
            withRubberCap: !isDouble,
          });
        }
      }

      const overallLen = railUnits * railSpanMm + 300;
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

      return {
        group,
        dimensionsMm: {
          length: overallLen,
          width: totalWidth,
          height: beamCenterY + 156, // 756 mm above ground (top of cleat/beam)
        },
        summary: `${railUnits} rail(s) (${postCount + 1} posts @ ${postSpacing} mm c/c${postSpacing === 2000 ? ' H 2129C' : ''}) · ${mountingDesc} · ${postSpec.label} · ${footingType === 'concrete' ? `Concrete ${concFootingSize}×${concFootingSize}` : 'Compacted Earth'}`,
      };
    },
  },
];
