import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  mm,
  addMesh,
  createBoxMm,
  createCylMm,
  createConcreteFootingMm,
  getFinishMat,
  makeRoundedBentTubePath,
} from '../geometryHelpers.js';

function createH2131DomeStiffenerGeo() {
  // Grade 304 S.S. Dome Shape Stiffener per HyD H2131D:
  // Ø40mm OD, 15mm thick, R21 dome (center at y = -6mm), R2 edge fillet, Ø18x6mm counterbore, Ø11mm bore.
  // Ordered bottom-outer -> up dome -> down inner bore -> bottom-inner so LatheGeometry normals face OUTWARD.
  const pts = [];
  pts.push(new THREE.Vector2(mm(20), mm(0)));
  pts.push(new THREE.Vector2(mm(20), mm(1.2)));
  pts.push(new THREE.Vector2(mm(19.6), mm(2.6)));

  const rEdge = 18.2;
  const rRim = 9;
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const r = rEdge - (rEdge - rRim) * (i / steps);
    const y = -6 + Math.sqrt(Math.max(0, 21 * 21 - r * r));
    pts.push(new THREE.Vector2(mm(r), mm(y)));
  }

  pts.push(new THREE.Vector2(mm(9), mm(9)));
  pts.push(new THREE.Vector2(mm(5.5), mm(9)));
  pts.push(new THREE.Vector2(mm(5.5), mm(0)));
  pts.push(new THREE.Vector2(mm(20), mm(0)));

  const geo = new THREE.LatheGeometry(pts, 32);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createH2131TorxBoltGeo(totalLenMm = 95) {
  // Combined A2-70 S.S. M10 Torx Bolt (shaft + button head), origin at underside of bolt head, +X toward head top
  const headH = 5.5;
  const shaftLen = totalLenMm - headH;

  const shaft = new THREE.CylinderGeometry(mm(5), mm(5), mm(shaftLen), 12);
  shaft.rotateZ(Math.PI / 2);
  shaft.translate(-mm(shaftLen / 2), 0, 0);

  const head = new THREE.CylinderGeometry(mm(7.5), mm(8.5), mm(headH), 12);
  head.rotateZ(-Math.PI / 2);
  head.translate(mm(headH / 2), 0, 0);

  return mergeGeometries([shaft, head], false);
}

function createPerimeterFrameGeo(outerLenMm, frameH, thickMm, rInLeftMm, rInRightMm) {
  const rOutLeft = rInLeftMm + thickMm;
  const rOutRight = rInRightMm + thickMm;
  const hw = mm(outerLenMm / 2);
  const hh = mm(frameH / 2);
  const roL = Math.min(mm(rOutLeft), hh - 0.001, hw - 0.001);
  const roR = Math.min(mm(rOutRight), hh - 0.001, hw - 0.001);

  const frameShape = new THREE.Shape();
  frameShape.moveTo(-hw + roL, -hh);
  frameShape.lineTo(hw - roR, -hh);
  frameShape.absarc(hw - roR, -hh + roR, roR, -Math.PI / 2, 0, false);
  frameShape.lineTo(hw, hh - roR);
  frameShape.absarc(hw - roR, hh - roR, roR, 0, Math.PI / 2, false);
  frameShape.lineTo(-hw + roL, hh);
  frameShape.absarc(-hw + roL, hh - roL, roL, Math.PI / 2, Math.PI, false);
  frameShape.lineTo(-hw, -hh + roL);
  frameShape.absarc(-hw + roL, -hh + roL, roL, Math.PI, Math.PI * 1.5, false);

  const ihw = mm((outerLenMm - thickMm * 2) / 2);
  const ihh = mm((frameH - thickMm * 2) / 2);
  const riL = Math.max(0.001, roL - mm(thickMm));
  const riR = Math.max(0.001, roR - mm(thickMm));
  const hole = new THREE.Path();
  hole.moveTo(-ihw + riL, -ihh);
  hole.absarc(-ihw + riL, -ihh + riL, riL, -Math.PI / 2, -Math.PI, true);
  hole.lineTo(-ihw, ihh - riL);
  hole.absarc(-ihw + riL, ihh - riL, riL, Math.PI, Math.PI / 2, true);
  hole.lineTo(ihw - riR, ihh);
  hole.absarc(ihw - riR, ihh - riR, riR, Math.PI / 2, 0, true);
  hole.lineTo(ihw, -ihh + riR);
  hole.absarc(ihw - riR, -ihh + riR, riR, 0, -Math.PI / 2, true);
  hole.lineTo(-ihw + riL, -ihh);
  frameShape.holes.push(hole);

  const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
    depth: mm(40),
    bevelEnabled: false,
    curveSegments: 20,
  });
  frameGeo.translate(0, 0, -mm(20));
  return frameGeo;
}

function addType2PostAndJoint(group, pxMm, H, hasLeftPanel, hasRightPanel, mat, mats, stiffenerGeo, boltGeo95, boltGeo80) {
  const px = mm(pxMm);
  const footDepth = 250;
  const clearance = 100;
  const yMid1 = clearance + 100;
  const yMid2 = clearance + 450;
  const yMid3 = H - 100;

  createBoxMm(group, 40, H + 200 - 20 - 15, 40, mat, {
    x: px,
    y: mm((H - 200) / 2 - 20),
    name: 'post',
    label: '40×40 Solid Square Post',
  });
  createConcreteFootingMm(group, 300, 300, footDepth, { w: 200, h: 5, d: 200, yOffsetFromBottom: 50 }, mats, {
    x: px,
    z: 0,
  });

  const leftSeatingMm = hasLeftPanel ? -35.1 : -20.1;
  const rightSeatingMm = hasRightPanel ? 35.1 : 20.1;
  const isIntermediate = hasLeftPanel && hasRightPanel;
  const boltLenMm = isIntermediate ? 95 : 80;
  const boltGeo = isIntermediate ? boltGeo95 : boltGeo80;

  for (const by of [yMid1, yMid2, yMid3]) {
    addMesh(group, stiffenerGeo, mats.stainlessSteel, {
      x: px + mm(leftSeatingMm),
      y: mm(by),
      ry: Math.PI,
      name: 'dome_stiffener_left',
      label: 'Grade 304 S.S. Dome Shape Stiffener (H2131D)',
      dimsMm: 'Ø40 × 15 mm (R21 dome, Ø18×6 counterbore)',
      materialName: 'Grade 304 Stainless Steel',
    });

    addMesh(group, stiffenerGeo, mats.stainlessSteel, {
      x: px + mm(rightSeatingMm),
      y: mm(by),
      name: 'dome_stiffener_right',
      label: 'Grade 304 S.S. Dome Shape Stiffener (H2131D)',
      dimsMm: 'Ø40 × 15 mm (R21 dome, Ø18×6 counterbore)',
      materialName: 'Grade 304 Stainless Steel',
    });

    addMesh(group, boltGeo, mats.stainlessSteel, {
      x: px + mm(rightSeatingMm + 9),
      y: mm(by),
      name: 'm10_torx_bolt',
      label: `A2-70 S.S. M10×${boltLenMm} Torx Bolt (H2131D)`,
      dimsMm: `M10 × ${boltLenMm} mm (15 mm thread, Ø17 Torx head)`,
      materialName: 'Grade A2-70 Stainless Steel',
    });

    createCylMm(group, 8.5, 6.5, 6, mats.stainlessSteel, {
      x: px + mm(leftSeatingMm - 12),
      y: mm(by),
      rz: -Math.PI / 2,
      name: 'anti_theft_shear_nut',
      label: 'Anti-Theft Shear Nut (H2131D)',
      dimsMm: 'M10 Conical Anti-Theft Shear Nut',
      materialName: 'Grade A2-70 Stainless Steel',
    }, 6);
  }
}

function addCrossingHorizontalFlats(group, cxMm, outerLenMm, rInLeftMm, rInRightMm, mat) {
  // H 2132H horizontal 40x15 flats at 300mm from bottom (y=400) and top (y=700)
  const innerSpan = outerLenMm - 30;
  const xInnerLeft = cxMm - innerSpan / 2;
  const xInnerRight = cxMm + innerSpan / 2;

  const flatLevels = [
    { y: 400, distFromEdge: 285 },
    { y: 700, distFromEdge: 285 },
  ];

  for (const { y, distFromEdge } of flatLevels) {
    const trimL = rInLeftMm > distFromEdge
      ? rInLeftMm - Math.sqrt(Math.max(0, rInLeftMm * rInLeftMm - (rInLeftMm - distFromEdge) ** 2))
      : 0;
    const trimR = rInRightMm > distFromEdge
      ? rInRightMm - Math.sqrt(Math.max(0, rInRightMm * rInRightMm - (rInRightMm - distFromEdge) ** 2))
      : 0;
    const xL = xInnerLeft + trimL;
    const xR = xInnerRight - trimR;
    const flatLen = xR - xL;
    if (flatLen > 10) {
      createBoxMm(group, flatLen, 15, 40, mat, {
        x: mm((xL + xR) / 2),
        y: mm(y),
        name: 'crossing_horiz_flat',
        label: '40×15 Horizontal Sightline Flat (H2132H)',
      });
    }
  }
}

export const RAILING_MODELS = [
  {
    id: 'h2130i',
    drawingNo: 'H 2130I',
    title: 'Type 2 Railing — For Control Purpose',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2130i.pdf',
    description: 'Iconic Hong Kong pedestrian control railing with 40×15mm GMS flat perimeter frame, 16mm round vertical infill bars (≤125mm c/c), and 40×40mm solid square posts.',
    specs: {
      steel: 'Grade S275 (BS EN 10025-2)',
      concrete: 'Grade 20/20 (300×300mm footing)',
      finish: 'Hot-dip galvanized to BS EN ISO 1461:2022',
      notes: 'Top rail 1000mm above paved surface (1300mm special); 100mm bottom ground clearance; max 110mm clear infill gap.',
    },
    params: [
      { key: 'bays', label: 'Number of Bays', type: 'range', min: 1, max: 5, step: 1, default: 2, unit: 'bays' },
      { key: 'bayLength', label: 'Bay Length (L)', type: 'range', min: 900, max: 1500, step: 50, default: 1500, unit: 'mm' },
      { key: 'includeEndPanel', label: 'Include End Panel (3Q+35)', type: 'toggle', default: true },
      { key: 'height', label: 'Overall Height', type: 'select', options: [{ value: 1000, label: '1000 mm (Standard)' }, { value: 1300, label: '1300 mm (Note 8 Special)' }], default: 1000 },
      { key: 'finish', label: 'Surface Finish', type: 'select', options: [{ value: 'galv', label: 'Hot-Dip Galvanized' }, { value: 'grey', label: 'Painted Grey (BS 18B19)' }, { value: 'black', label: 'Painted Black (RAL 9017)' }], default: 'galv' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const mat = getFinishMat(mats, params.finish);
      const bays = Number(params.bays);
      const L = Number(params.bayLength);
      const H = Number(params.height);
      const hasEndPanel = Boolean(params.includeEndPanel);

      const innerLen = L - 55;
      const nSpacings = Math.ceil(innerLen / 125);
      const Q = innerLen / nSpacings;
      const endPanelOverhang = hasEndPanel ? 3 * Q + 35 : 0; // From last post centerline to free end

      const totalL = bays * L + endPanelOverhang;
      const startX = -totalL / 2;

      const clearance = 100;
      const frameH = H - clearance;
      const stiffenerGeo = createH2131DomeStiffenerGeo();
      const boltGeo95 = createH2131TorxBoltGeo(95);
      const boltGeo80 = createH2131TorxBoltGeo(80);

      // Posts + Concrete Footings + H2131D Bolt/Nut/Dome-Stiffener Assemblies
      for (let i = 0; i <= bays; i++) {
        addType2PostAndJoint(
          group,
          startX + i * L,
          H,
          i > 0,
          i < bays || hasEndPanel,
          mat,
          mats,
          stiffenerGeo,
          boltGeo95,
          boltGeo80
        );
      }

      // Intermediate Panels
      const panelOuterLen = L - 40;
      const stdFrameGeo = createPerimeterFrameGeo(panelOuterLen, frameH, 15, 20, 20);
      for (let b = 0; b < bays; b++) {
        const cx = mm(startX + b * L + L / 2);

        addMesh(group, stdFrameGeo, mat, {
          x: cx,
          y: mm(clearance + frameH / 2),
          name: `perimeter_frame_${b}`,
          label: '40×15 GMS Perimeter Frame (R20 Inner)',
          dimsMm: `${panelOuterLen} × ${frameH} × 40 mm (15 mm thk, R20 inner)`,
        });

        // 16mm Round vertical infill bars spaced <= 125mm c/c
        for (let k = 1; k < nSpacings; k++) {
          const bx = cx - mm(innerLen / 2) + mm(k * Q);
          createCylMm(group, 8, 8, frameH - 15, mat, {
            x: bx,
            y: mm(clearance + frameH / 2),
            name: 'infill_bar',
            label: '16mm Ø Vertical Infill Bar',
          }, 12);
        }
      }

      // End Panel (3Q + 35 from last post center, 3 spacings of Q, R = Q - 15 at 2 outer corners)
      if (hasEndPanel) {
        const lastPostX = startX + bays * L;
        const endOuterLen = 3 * Q + 15; // Meets post right face at +20mm -> ends at +3Q+35mm
        const rEndInner = Math.max(20, Q - 15);
        const endFrameGeo = createPerimeterFrameGeo(endOuterLen, frameH, 15, 20, rEndInner);
        const endCx = mm(lastPostX + 20 + endOuterLen / 2);

        addMesh(group, endFrameGeo, mat, {
          x: endCx,
          y: mm(clearance + frameH / 2),
          name: 'end_panel_frame',
          label: 'Type 2 End Panel Frame (R=Q−15)',
          dimsMm: `${Math.round(endOuterLen)} × ${frameH} × 40 mm (3Q+15, R_end=${Math.round(rEndInner)} mm)`,
        });

        // 2 vertical 16mm round infill bars dividing the 3Q span into 3 spacings of Q
        const leftStileCenterX = lastPostX + 27.5;
        for (let k = 1; k <= 2; k++) {
          createCylMm(group, 8, 8, frameH - 15, mat, {
            x: mm(leftStileCenterX + k * Q),
            y: mm(clearance + frameH / 2),
            name: 'end_infill_bar',
            label: '16mm Ø End Panel Infill Bar',
          }, 12);
        }
      }

      return {
        group,
        dimensionsMm: { length: totalL + 20 + (hasEndPanel ? 0 : 20), width: 40, height: H },
        summary: `${bays} bay(s) @ ${L}mm${hasEndPanel ? ` + End (${Math.round(endPanelOverhang)}mm)` : ''} · Q=${Math.round(Q)}mm, R=${Math.round(Math.max(20, Q - 15))}mm`,
      };
    },
  },

  {
    id: 'h2132h',
    drawingNo: 'H 2132H',
    title: 'Type 2 Railings at Junctions & Crossings',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2132h.pdf',
    description: 'Sightline-friendly Type 2 railing for junctions and pedestrian crossings featuring horizontal 40×15mm GMS flats (300mm open middle window) transitioning into standard vertical infill panels.',
    specs: {
      steel: 'Grade S275 (40×15 Flats, 40×40 Posts, Ø16 Rounds)',
      concrete: 'Grade 20/20 (300×300mm footing, 200×200×5 plate)',
      finish: 'Hot-dip galvanized to BS EN ISO 1461:2022',
      notes: '1000mm height; 4 horizontal flats (100/300mm from top & bottom) for visibility; end panel 3Q+35 with R=Q outer corners.',
    },
    params: [
      { key: 'crossingBays', label: 'Horizontal Crossing Bays', type: 'range', min: 1, max: 4, step: 1, default: 1, unit: 'bays' },
      { key: 'verticalBays', label: 'Vertical Transition Bays', type: 'range', min: 0, max: 3, step: 1, default: 1, unit: 'bays' },
      { key: 'bayLength', label: 'Bay Length (L)', type: 'range', min: 900, max: 1500, step: 50, default: 1500, unit: 'mm' },
      { key: 'includeEndPanel', label: 'Include Crossing End Panel (3Q+35)', type: 'toggle', default: true },
      { key: 'finish', label: 'Surface Finish', type: 'select', options: [{ value: 'galv', label: 'Hot-Dip Galvanized' }, { value: 'grey', label: 'Painted Grey (BS 18B19)' }, { value: 'black', label: 'Painted Black (RAL 9017)' }], default: 'galv' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const mat = getFinishMat(mats, params.finish);
      const crossingBays = Number(params.crossingBays);
      const verticalBays = Number(params.verticalBays);
      const totalBays = crossingBays + verticalBays;
      const L = Number(params.bayLength);
      const H = 1000;
      const clearance = 100;
      const frameH = H - clearance;
      const hasEndPanel = Boolean(params.includeEndPanel);

      const innerLen = L - 55;
      const nSpacings = Math.ceil(innerLen / 125);
      const Q = innerLen / nSpacings;
      const endOverhang = hasEndPanel ? 3 * Q + 35 : 0;

      // Leftmost end panel extends left of Post 0 (matching H 2132H elevation)
      const totalL = endOverhang + totalBays * L;
      const firstPostX = -totalL / 2 + endOverhang;

      const stiffenerGeo = createH2131DomeStiffenerGeo();
      const boltGeo95 = createH2131TorxBoltGeo(95);
      const boltGeo80 = createH2131TorxBoltGeo(80);

      for (let i = 0; i <= totalBays; i++) {
        addType2PostAndJoint(
          group,
          firstPostX + i * L,
          H,
          i > 0 || hasEndPanel,
          i < totalBays,
          mat,
          mats,
          stiffenerGeo,
          boltGeo95,
          boltGeo80
        );
      }

      // Leftmost Crossing End Panel (3Q + 35 left of Post 0, R = Q on outer left corners, horizontal flats)
      if (hasEndPanel) {
        const endOuterLen = 3 * Q + 15;
        const rEndInner = Math.max(20, Q);
        const endFrameGeo = createPerimeterFrameGeo(endOuterLen, frameH, 15, rEndInner, 20);
        const endCxMm = firstPostX - 20 - endOuterLen / 2;

        addMesh(group, endFrameGeo, mat, {
          x: mm(endCxMm),
          y: mm(clearance + frameH / 2),
          name: 'crossing_end_panel',
          label: 'Crossing End Panel Frame (R=Q)',
          dimsMm: `${Math.round(endOuterLen)} × ${frameH} × 40 mm (3Q+15, R=${Math.round(rEndInner)} mm)`,
        });
        addCrossingHorizontalFlats(group, endCxMm, endOuterLen, rEndInner, 20, mat);
      }

      // Intermediate Crossing & Transition Panels
      const panelOuterLen = L - 40;
      const stdFrameGeo = createPerimeterFrameGeo(panelOuterLen, frameH, 15, 20, 20);

      for (let b = 0; b < totalBays; b++) {
        const cxMm = firstPostX + b * L + L / 2;
        const isCrossingBay = b < crossingBays;

        addMesh(group, stdFrameGeo, mat, {
          x: mm(cxMm),
          y: mm(clearance + frameH / 2),
          name: isCrossingBay ? `crossing_frame_${b}` : `transition_frame_${b}`,
          label: isCrossingBay ? 'Crossing Sightline Perimeter Frame' : '40×15 GMS Perimeter Frame (R20 Inner)',
          dimsMm: `${panelOuterLen} × ${frameH} × 40 mm (15 mm thk, R20 inner)`,
        });

        if (isCrossingBay) {
          addCrossingHorizontalFlats(group, cxMm, panelOuterLen, 20, 20, mat);
        } else {
          for (let k = 1; k < nSpacings; k++) {
            createCylMm(group, 8, 8, frameH - 15, mat, {
              x: mm(cxMm - innerLen / 2 + k * Q),
              y: mm(clearance + frameH / 2),
              name: 'infill_bar',
              label: '16mm Ø Vertical Infill Bar',
            }, 12);
          }
        }
      }

      return {
        group,
        dimensionsMm: { length: totalL + (hasEndPanel ? 20 : 40), width: 40, height: H },
        summary: `${hasEndPanel ? 'End + ' : ''}${crossingBays} crossing + ${verticalBays} vertical bay(s) · Q=${Math.round(Q)}mm`,
      };
    },
  },

  {
    id: 'h2135c',
    drawingNo: 'H 2135C',
    title: 'Tubular Amenity Railings',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2135c.pdf',
    description: 'Continuous bent DN 50 G.I. tubular amenity guardrail with 150mm corner bend radii and 300×300mm concrete footings.',
    specs: {
      steel: 'Grade 43 (BS 4360) DN 50 G.I. Tube (Ø60.3mm)',
      concrete: 'Grade 20/20 (300×300×250mm min.)',
      finish: 'Hot-dip galvanized (GS Section 18)',
      notes: 'L1 = 1500–2500mm (max 2000mm if footway >2m, max 2500mm if footway <2m). No site welding.',
    },
    params: [
      { key: 'bays', label: 'Number of Units', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'units' },
      { key: 'spanL1', label: 'Unit Span (L1)', type: 'range', min: 1500, max: 2500, step: 100, default: 2000, unit: 'mm' },
      { key: 'gap', label: 'Gap Between Units', type: 'range', min: 150, max: 500, step: 50, default: 250, unit: 'mm' },
      { key: 'finish', label: 'Surface Finish', type: 'select', options: [{ value: 'galv', label: 'Hot-Dip Galvanized' }, { value: 'grey', label: 'Painted Grey' }, { value: 'yellow', label: 'Painted Yellow' }], default: 'galv' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const mat = getFinishMat(mats, params.finish);
      const bays = Number(params.bays);
      const span = Number(params.spanL1);
      const gap = Number(params.gap);
      const totalL = bays * span + (bays - 1) * gap;
      const startX = -totalL / 2;
      const tubeRadiusMm = 30.15; // DN 50 = 60.3mm OD
      const heightMm = 1000;

      for (let i = 0; i < bays; i++) {
        const x0 = startX + i * (span + gap);
        const x1 = x0 + span;
        const path = makeRoundedBentTubePath(
          [
            [x0, -200, 0],
            [x0, heightMm - tubeRadiusMm, 0],
            [x1, heightMm - tubeRadiusMm, 0],
            [x1, -200, 0],
          ],
          150
        );
        const geo = new THREE.TubeGeometry(path, 256, mm(tubeRadiusMm), 16, false);
        addMesh(group, geo, mat, {
          name: `tubular_rail_${i}`,
          label: 'DN 50 Bent Tubular Amenity Rail',
          dimsMm: `Ø60.3 mm · Span ${span} × H 1000 mm (150R)`,
          materialName: 'Grade 43 (BS 4360) DN 50 G.I. Tube · Hot-Dip Galvanized',
        });

        createConcreteFootingMm(group, 300, 300, 250, null, mats, { x: mm(x0), z: 0 });
        createConcreteFootingMm(group, 300, 300, 250, null, mats, { x: mm(x1), z: 0 });
      }

      return {
        group,
        dimensionsMm: { length: totalL, width: 60.3, height: heightMm },
        summary: `${bays} × DN 50 G.I. U-frame @ ${span}mm span (150R bends)`,
      };
    },
  },

  {
    id: 'h2297',
    drawingNo: 'H 2297',
    title: 'Type 13 Railing (High Visibility Panel)',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2297.pdf',
    description: 'High-visibility staggered pedestrian railing with 35mm Ø stainless steel top handrail, RAL 9017 black posts, and RAL 1036 powder-coated horizontal rails.',
    specs: {
      steel: 'GMS Flats (80×20, 50×20, 40×15) + Ø35×3 S.S. Top Rail',
      concrete: 'Grade 20/20 (350×350×450mm footing)',
      finish: 'Hot-dip galvanized + Powdercoat RAL 9017 / RAL 1036; S.S. Mill Finish',
      notes: '1100mm above ground; 1500mm intermediate panel + optional 600mm end panel.',
    },
    params: [
      { key: 'bays', label: 'Intermediate Panels (1500mm)', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'panels' },
      { key: 'includeEndPanel', label: 'Include 600mm End Panel', type: 'toggle', default: true },
      { key: 'railColor', label: 'Horizontal Rail Colour', type: 'select', options: [{ value: 'yellow', label: 'RAL 1036 Gold/Yellow (Standard)' }, { value: 'black', label: 'RAL 9017 Black' }], default: 'yellow' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const bays = Number(params.bays);
      const hasEnd = Boolean(params.includeEndPanel);
      const panelLens = Array(bays).fill(1500);
      if (hasEnd) panelLens.push(600);

      const totalL = panelLens.reduce((a, b) => a + b, 0);
      const startX = -totalL / 2;
      const railMat = params.railColor === 'yellow' ? mats.paintedYellow : mats.paintedBlack;

      let curX = startX;
      for (let i = 0; i <= panelLens.length; i++) {
        const px = mm(curX);
        createBoxMm(group, 20, 1450, 80, mats.paintedBlack, {
          x: px,
          y: mm((1100 - 350) / 2),
          name: 'post_80x20',
          label: '80×20 GMS Outer Post',
        });
        createBoxMm(group, 50, 1450, 20, mats.paintedBlack, {
          x: px,
          y: mm((1100 - 350) / 2),
          name: 'post_50x20',
          label: '50×20 GMS Web Post',
        });
        createConcreteFootingMm(group, 350, 350, 450, { w: 250, h: 10, d: 250, yOffsetFromBottom: 50 }, mats, { x: px, z: 0 });
        if (i < panelLens.length) curX += panelLens[i];
      }

      createCylMm(group, 17.5, 17.5, totalL + 80, mats.stainlessSteel, {
        x: 0,
        y: mm(1100 - 17.5),
        rz: Math.PI / 2,
        name: 'ss_handrail',
        label: 'Ø35×3 S.S. Top Handrail',
        materialName: 'Stainless Steel Hollow Section (Mill Finish)',
      }, 20);

      curX = startX;
      for (let i = 0; i < panelLens.length; i++) {
        const len = panelLens[i];
        const innerL = len - 150;
        const cx = mm(curX + len / 2);

        for (const ry of [107.5, 392.5, 672.5, 957.5]) {
          createBoxMm(group, innerL + 60, 15, 40, railMat, {
            x: cx,
            y: mm(ry),
            name: 'horiz_rail',
            label: '40×15 GMS Horizontal Rail',
          });
        }

        for (const s of [-1, 1]) {
          createBoxMm(group, 15, 865, 40, railMat, {
            x: cx + s * mm(innerL / 2 + 22),
            y: mm(532.5),
            name: 'panel_stile',
            label: '40×15 Panel End Stile',
          });
        }

        const nBars = Math.max(3, Math.floor(innerL / 135));
        const step = innerL / (nBars + 1);
        for (let k = 1; k <= nBars; k++) {
          const bx = cx - mm(innerL / 2) + mm(k * step);
          createCylMm(group, 12.5, 12.5, 850, mats.galvanizedSteel, {
            x: bx,
            y: mm(532.5),
            name: 'hv_bar',
            label: '25mm Ø Vertical Infill Bar',
          }, 12);
        }

        curX += len;
      }

      return {
        group,
        dimensionsMm: { length: totalL + 90, width: 90, height: 1100 },
        summary: `${bays}×1500mm${hasEnd ? ' + 1×600mm end' : ''} · Ø35 SS handrail + RAL ${params.railColor === 'yellow' ? '1036' : '9017'}`,
      };
    },
  },
];
