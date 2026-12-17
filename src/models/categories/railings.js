import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  mm,
  addMesh,
  createBoxMm,
  createCylMm,
  createDomeCapMm,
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

function addType2PostAndJoint(
  group,
  pxMm,
  H,
  hasLeftPanel,
  hasRightPanel,
  mat,
  mats,
  stiffenerGeo,
  boltGeo95,
  boltGeo80,
  boltYs = [200, 550, H - 100],
  footTopY = 0
) {
  const px = mm(pxMm);
  const footDepth = 250;
  const footTopMm = footTopY * 1000;
  // Post spans from -200mm (below G.L. inside footing) up to H - 35mm (20mm below top flat inner face, flush with R20/R35 corner curve tangent)
  const postBottomMm = Math.min(-200, footTopMm - 200);
  const postTopMm = H - 35;
  const postHeightMm = postTopMm - postBottomMm;

  createBoxMm(group, 40, postHeightMm, 40, mat, {
    x: px,
    y: mm((postBottomMm + postTopMm) / 2),
    name: 'post',
    label: '40×40 Solid Square Post',
  });
  createConcreteFootingMm(group, 300, 300, footDepth, { w: 200, h: 5, d: 200, yOffsetFromBottom: 50 }, mats, {
    x: px,
    z: 0,
    topY: footTopY,
  });

  const leftSeatingMm = hasLeftPanel ? -35.1 : -20.1;
  const rightSeatingMm = hasRightPanel ? 35.1 : 20.1;
  const isIntermediate = hasLeftPanel && hasRightPanel;
  const boltLenMm = isIntermediate ? 95 : 80;
  const boltGeo = isIntermediate ? boltGeo95 : boltGeo80;

  for (const by of boltYs) {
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

function addHorizontalFlatsToFrame(group, cxMm, outerLenMm, flatLevels, rInLeftMm, rInRightMm, mat, label = '40×15 Horizontal Sightline Flat') {
  const innerSpan = outerLenMm - 30;
  const xInnerLeft = cxMm - innerSpan / 2;
  const xInnerRight = cxMm + innerSpan / 2;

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
        name: 'horiz_flat',
        label,
      });
    }
  }
}

function addCrossingHorizontalFlats(group, cxMm, outerLenMm, rInLeftMm, rInRightMm, mat) {
  // H 2132H horizontal 40x15 flats at 300mm from bottom (y=400) and top (y=700)
  addHorizontalFlatsToFrame(
    group,
    cxMm,
    outerLenMm,
    [
      { y: 400, distFromEdge: 285 },
      { y: 700, distFromEdge: 285 },
    ],
    rInLeftMm,
    rInRightMm,
    mat,
    '40×15 Horizontal Sightline Flat (H2132H)'
  );
}

/**
 * Shared Ø80mm G.M.S. C.H.S. post + U-bracket + M12 bolt assembly (HyD Types 5–11, H2284–H2294).
 */
function addChsRailingPost(
  group,
  pxMm,
  hasLeft,
  hasRight,
  postMat,
  mats,
  {
    heightMm = 1000,
    capType = 'flat',
    bracketYs = [135, 530, 860],
    bracketMat = postMat,
    postAccentMat = postMat,
    accentBracketYs = [],
    useH2286Hinge = false,
    footTopY = 0,
    wallLabel = 'Ø80×3.2 G.M.S. C.H.S. Post',
  } = {}
) {
  const px = mm(pxMm);
  const footTopMm = footTopY * 1000;
  const shaftBottomMm = footTopMm - 200;
  const isGrooved = capType === 'grooved_85_15';
  const isSegmented9 = capType === 'segmented_h2290';

  if (isSegmented9) {
    // H 2290 / H 2291 Section 1-1: segmented Ø80 barrels separated by four narrow Ø60×15mm recessed necks:
    // Upper barrel (717.5..1000mm) is painted NCS Blue (postAccentMat) per H 2291 Section 1-1.
    const segments = [
      { y0: shaftBottomMm, y1: 42.5, r: 40, mat: postMat, name: 'chs_post_base', label: 'Ø80×5.0 Post Base Barrel (200mm in footing)' },
      { y0: 42.5, y1: 57.5, r: 30, mat: postMat, name: 'post_recessed_neck', label: 'Ø60×15mm Narrow Post Section (42.5mm)' },
      { y0: 57.5, y1: 372.5, r: 40, mat: postMat, name: 'chs_post', label: 'Ø80×5.0 Lower Post Barrel (315mm)' },
      { y0: 372.5, y1: 387.5, r: 30, mat: postMat, name: 'post_recessed_neck', label: 'Ø60×15mm Narrow Post Section (372.5mm)' },
      { y0: 387.5, y1: 702.5, r: 40, mat: postMat, name: 'chs_post', label: 'Ø80×5.0 Middle Post Barrel (315mm)' },
      { y0: 702.5, y1: 717.5, r: 30, mat: postMat, name: 'post_recessed_neck', label: 'Ø60×15mm Narrow Post Section (702.5mm)' },
      { y0: 717.5, y1: 1000, r: 40, mat: postAccentMat, name: 'chs_post_accent', label: 'Ø80×5.0 Upper Post Barrel (282.5mm · NCS Blue)' },
      { y0: 1000, y1: 1015, r: 30, mat: postMat, name: 'post_recessed_neck', label: 'Ø60×15mm Solid Steel Plate Neck (1000mm)' },
      { y0: 1015, y1: 1100, r: 40, mat: postMat, name: 'post_top_head', label: 'Ø80×85mm Post Cap Head' },
    ];
    for (const seg of segments) {
      const h = seg.y1 - seg.y0;
      createCylMm(group, seg.r, seg.r, h, seg.mat, {
        x: px,
        y: mm((seg.y0 + seg.y1) / 2),
        name: seg.name,
        label: seg.label,
        dimsMm: `Ø${seg.r * 2} × ${h} mm`,
      }, 24);
    }
  } else {
    const shaftTopMm = capType === 'dome' ? heightMm - 20 : isGrooved ? 1000 : heightMm;
    const shaftH = shaftTopMm - shaftBottomMm;

    createCylMm(group, 40, 40, shaftH, postMat, {
      x: px,
      y: mm((shaftBottomMm + shaftTopMm) / 2),
      name: 'chs_post',
      label: wallLabel,
      dimsMm: isGrooved ? `Ø80 × ${Math.round(shaftH)} mm (200mm below G.L.)` : undefined,
    }, 24);

    if (capType === 'dome') {
      // R50 dome over Ø80 shaft (baseR = 40): dome rise = 50 - sqrt(50² - 40²) = 20mm => rim flush at shaftTopMm (980mm), apex at 1000mm
      createDomeCapMm(group, 50, 40, postMat, {
        x: px,
        y: mm(shaftTopMm),
        name: 'post_dome_cap',
        label: 'R50 Welded Dome Cap',
      });
    } else if (isGrooved) {
      // H 2284 / H 2285 End View (top to bottom): Ø80 × 85mm top head -> Ø60 × 15mm recessed solid steel plate -> Ø80 × 1200mm main post (200mm below G.L.)
      createCylMm(group, 30, 30, 15, postMat, {
        x: px,
        y: mm(1007.5),
        name: 'post_recessed_neck',
        label: 'Ø60mm Solid Steel Plate Neck (15mm)',
        dimsMm: 'Ø60 × 15 mm',
      }, 24);
      createCylMm(group, 40, 40, 85, postMat, {
        x: px,
        y: mm(1057.5),
        name: 'post_top_head',
        label: 'Ø80×85mm Post Cap Head',
        dimsMm: 'Ø80 × 85 mm',
      }, 24);
    } else {
      createCylMm(group, 30, 30, 6, postMat, {
        x: px,
        y: mm(heightMm + 3),
        name: 'post_flat_cap',
        label: 'Ø60mm Solid Steel Top Plate',
      }, 24);
    }
  }

  createConcreteFootingMm(group, 300, 300, 300, { w: 200, h: 5, d: 200, yOffsetFromBottom: 100 }, mats, {
    x: px,
    z: 0,
    topY: footTopY,
  });

  const sides = [];
  if (hasLeft) sides.push(-1);
  if (hasRight) sides.push(1);
  const accentSet = new Set(accentBracketYs);
  for (const by of bracketYs) {
    const postBrkMat = accentSet.has(by) ? postAccentMat : bracketMat;
    for (const s of sides) {
      if (useH2286Hinge) {
        // H 2286 Connection Detail & Section 1-1:
        // Both U-brackets are INVERTED U-channels (∏) pointing DOWN (top horizontal web + front/back downward vertical legs, open at bottom).
        // Inner post bracket (35 long outside cylinder -> extends to x=±36 inside Ø80 wall so top web and both vertical legs touch/weld cleanly to the curved cylinder at all z in [-15,+15])
        createBoxMm(group, 39, 5, 30, postBrkMat, {
          x: px + mm(s * 55.5),
          y: mm(by + 12.5),
          name: 'post_u_bracket_web',
          label: '35 Long 30×30×5 Inverted U-Bracket Top Web (H2286)',
        });
        for (const fz of [-12.5, 12.5]) {
          createBoxMm(group, 39, 25, 5, postBrkMat, {
            x: px + mm(s * 55.5),
            y: mm(by - 2.5),
            z: mm(fz),
            name: 'post_u_bracket_leg',
            label: '35 Long 30×30×5 Inverted U-Bracket Side Leg (H2286)',
          });
        }
        // Outer panel bracket: 35 long × 40 wide × 40 tall × 3 thk U-shape pointing DOWN, straddling post bracket (shares segment accent color)
        createBoxMm(group, 35, 3, 40, postBrkMat, {
          x: px + mm(s * 62.5),
          y: mm(by + 18.5),
          name: 'panel_u_bracket_web',
          label: '35 Long 40×40×3 Inverted U-Bracket Top Web (H2286)',
        });
        for (const fz of [-18.5, 18.5]) {
          createBoxMm(group, 35, 37, 3, postBrkMat, {
            x: px + mm(s * 62.5),
            y: mm(by - 1.5),
            z: mm(fz),
            name: 'panel_u_bracket_leg',
            label: '35 Long 40×40×3 Inverted U-Bracket Side Leg (H2286)',
          });
        }
        // Vertical M12 round-head bolt passing down through top webs (washer & nut tucked under 30×30×5 web inside ∏ cavity)
        const boltX = px + mm(s * 60);
        createCylMm(group, 6, 6, 26, mats.galvanizedSteel, {
          x: boltX,
          y: mm(by + 8),
          name: 'm12_hinge_bolt',
          label: 'M12 Round-Head Bolt (H2286 Hinge Pin)',
        }, 12);
        createDomeCapMm(group, 11, 10, mats.galvanizedSteel, {
          x: boltX,
          y: mm(by + 20),
          name: 'm12_round_head',
          label: 'M12 Bolt Round Head (H2286)',
        });
        createCylMm(group, 11, 11, 3, mats.galvanizedSteel, {
          x: boltX,
          y: mm(by + 8.5),
          name: 'm12_washer',
          label: 'M12 Washer (H2286)',
        }, 12);
        createCylMm(group, 9.5, 9.5, 8, mats.galvanizedSteel, {
          x: boltX,
          y: mm(by + 3),
          name: 'm12_nut',
          label: 'M12 Hex Nut (H2286)',
        }, 6);
      } else {
        createBoxMm(group, 35, 30, 30, bracketMat, {
          x: px + mm(s * 57),
          y: mm(by),
          name: 'u_bracket',
          label: '35mm U-Shape Connection Bracket',
        });
        createCylMm(group, 6, 6, 46, mats.galvanizedSteel, {
          x: px + mm(s * 60),
          y: mm(by),
          rx: Math.PI / 2,
          name: 'm12_bolt',
          label: 'M12 Round-Head Bolt & Nut',
        }, 12);
      }
    }
  }
}

/**
 * Shared Type 5/6/7/8 grid-lattice panel railing builder (1730mm bay c/c, H2284/H2285/H2287/H2288).
 */
function buildGridLatticeRailing(
  params,
  mats,
  { isFull = params.panelMode === 'full', capType = 'flat', drawingRef = 'H 2284/2285', postGapMm = 40, useH2286Hinge = false, footTopY = 0 } = {}
) {
  const group = new THREE.Group();
  const mat = getFinishMat(mats, params.finish);
  const bays = Number(params.bays);
  const baySpan = 1730;
  const totalL = bays * baySpan;
  const startX = -totalL / 2;
  const panelOuterLen = baySpan - 2 * (40 + postGapMm); // 40 post radius + 40 gap => 1570mm
  const innerSpan = panelOuterLen - 40; // two 20×40 stiles => 1530mm = 14×100mm clear + 13×10mm bars
  const cornerSteps = [105, 215, 325, 435]; // 4 columns at 100mm clear spacing (105, 110, 110, 110)

  // Top & bottom 40×20 flats rotated flatwise: 40mm wide (Z) × 20mm tall (Y)
  const topBarY = 970; // spans y = 960..980 (20mm below 1000mm post shoulder)
  const botBarY = isFull ? 120 : 520; // Full: 110..130 (110mm clr); Half: 510..530 (4 × 100mm rows + 3 × 10mm bars = 430mm below 960)
  // H2286 Section 1-1: Full Panel uses 3-point hinges (132, 632, 962mm along stile); Half Panel uses 2-point hinges (520, 962mm)
  const bracketYs = isFull ? [132, 632, 962] : [520, 962];

  for (let i = 0; i <= bays; i++) {
    addChsRailingPost(group, startX + i * baySpan, i > 0, i < bays, mat, mats, {
      heightMm: 1000,
      capType,
      bracketYs,
      useH2286Hinge,
      footTopY,
      wallLabel: `Ø80×3.2 G.M.S. C.H.S. Post (${drawingRef})`,
    });
  }

  const hLevels = [855, 745, 635, 525]; // 100mm clear rows downward from 960 -> 860..960, 750..850, 640..740, 530..630
  const barThick = 10; // 20×10 flat bar edge-on (10mm face × 20mm Z depth)
  const barDepthZ = 20;

  for (let b = 0; b < bays; b++) {
    const cx = mm(startX + b * baySpan + baySpan / 2);

    // Top & bottom 40×20 perimeter flats rotated (20mm tall in Y × 40mm wide in Z); Full panel has NO intermediate flat rail
    createBoxMm(group, panelOuterLen, 20, 40, mat, { x: cx, y: mm(topBarY), name: 'horiz_rail', label: '40×20 Top Flat Rail (40W×20H)' });
    createBoxMm(group, panelOuterLen, 20, 40, mat, { x: cx, y: mm(botBarY), name: 'bot_rail', label: '40×20 Bottom Flat Rail (40W×20H)' });

    // Side 40×20 vertical stiles (20mm wide in X × 40mm wide in Z, flush with top & bottom flats)
    const stileTop = 980;
    const stileBot = isFull ? 110 : 510;
    const stileH = stileTop - stileBot;
    for (const s of [-1, 1]) {
      createBoxMm(group, 20, stileH, 40, mat, {
        x: cx + s * mm(panelOuterLen / 2 - 10),
        y: mm((stileTop + stileBot) / 2),
        name: 'panel_stile',
        label: '40×20 Side Stile Flat',
      });
    }

    if (isFull) {
      // FULL PANEL (H2285 / H2288):
      // - Vertical 20×10 bars run full height (130..960mm) evenly across the ENTIRE 1530mm inner span at 100mm clear (110mm c/c)
      // - Left & right corners add 4 stepped horizontal bars (435, 325, 215, 105mm) -> 4, 3, 2, 1 closed 100×100 cells per column
      const vTop = 960;
      const vBot = 130;
      const vH = vTop - vBot;
      // Bars at 105, 215, 325, ..., 1425 from stile inner edge => 13 bars × 10mm + 14 × 100.0mm exact clear gaps = 1530mm
      for (let offset = 105; offset <= innerSpan - 100; offset += 110) {
        createBoxMm(group, barThick, vH, barDepthZ, mat, {
          x: cx - mm(innerSpan / 2) + mm(offset),
          y: mm((vTop + vBot) / 2),
          name: 'wing_vert_bar',
          label: '20×10 Full-Height Vertical Bar (100mm clr)',
        });
      }

      const hSpans = [435, 325, 215, 105];
      for (const s of [-1, 1]) {
        hLevels.forEach((hY, idx) => {
          const spanLen = hSpans[idx];
          createBoxMm(group, spanLen, barThick, barDepthZ, mat, {
            x: cx + s * mm(innerSpan / 2 - spanLen / 2),
            y: mm(hY),
            name: 'wing_horiz_grid',
            label: '20×10 Stepped Corner Horizontal Bar (100mm clr)',
          });
        });
      }
    } else {
      // HALF PANEL (H2284 / H2287) — exact 90° transpose of Full Panel:
      // - All 3 interior horizontal 20×10 bars (855, 745, 635mm) span across the ENTIRE 1530mm inner span (4 × 100mm rows above 530mm rail)
      // - Left & right corners add 4 stepped vertical bars (430, 325, 215, 105mm down from top rail) -> 4, 3, 2, 1 closed 100×100 cells per row/col
      for (const hY of hLevels.slice(0, 3)) {
        createBoxMm(group, innerSpan, barThick, barDepthZ, mat, {
          x: cx,
          y: mm(hY),
          name: 'wing_horiz_grid',
          label: '20×10 Full-Span Horizontal Bar (100mm clr)',
        });
      }

      const vTop = 960;
      const vBottoms = [530, 635, 745, 855]; // 4 rows (430mm at 105mm), 3 rows (325mm at 215mm), 2 rows (215mm at 325mm), 1 row (105mm at 435mm)
      for (const s of [-1, 1]) {
        cornerSteps.forEach((offset, idx) => {
          const vBot = vBottoms[idx];
          const vH = vTop - vBot;
          createBoxMm(group, barThick, vH, barDepthZ, mat, {
            x: cx + s * mm(innerSpan / 2 - offset),
            y: mm((vTop + vBot) / 2),
            name: 'wing_vert_bar',
            label: '20×10 Stepped Corner Vertical Bar (100mm clr)',
          });
        });
      }
    }
  }

  const totalHeightMm = capType === 'grooved_85_15' ? 1100 : 1000;
  return {
    group,
    dimensionsMm: { length: totalL + 80, width: 80, height: totalHeightMm },
    summary: `${bays} × 1730mm bay(s) · ${isFull ? 'Full Panel (110mm clr, 13 full verticals)' : 'Half Panel (510mm clr, 3 full horizontals)'} · ${capType === 'dome' ? 'R50 dome cap, 1000mm post' : '1100mm stepped post'}`,
  };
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

  {
    id: 'h2136b',
    drawingNo: 'H 2136B',
    title: 'Tubular Trip Rails',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2136b.pdf',
    description: 'Low-profile 440mm high DN 50 G.I. tubular trip rail for delineating pedestrian/cycle boundaries, with 150mm top corner radii and 1800mm bay spans.',
    specs: {
      steel: 'Grade 43 (BS 4360) DN 50 G.I. Tube (Ø60.3mm)',
      concrete: 'Grade 20/20 (300×300×250mm footing)',
      finish: 'Hot-dip galvanized to BS EN ISO 1461',
      notes: '440mm exposed height; 1800mm bay c/c; 150R top bends; footing lowered in block-paved footpath.',
    },
    params: [
      { key: 'unitMode', label: 'Unit Configuration', type: 'select', options: [{ value: 'multiple', label: 'Multiple Unit (Continuous Rail)' }, { value: 'single', label: 'Single Unit (1800mm U-Frame)' }], default: 'multiple' },
      { key: 'bays', label: 'Number of Bays (Multiple Unit)', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'bays' },
      { key: 'footpathType', label: 'Footpath Paving Allowance', type: 'select', options: [{ value: 0, label: 'Concrete Footpath (0 mm)' }, { value: -90, label: 'Block-Paved (-90 mm Footing)' }], default: 0 },
      { key: 'finish', label: 'Surface Finish', type: 'select', options: [{ value: 'galv', label: 'Hot-Dip Galvanized' }, { value: 'yellow', label: 'Painted Yellow' }, { value: 'grey', label: 'Painted Grey' }], default: 'galv' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const mat = getFinishMat(mats, params.finish);
      const isSingle = params.unitMode === 'single';
      const bays = isSingle ? 1 : Number(params.bays);
      const span = 1800;
      const totalL = bays * span;
      const startX = -totalL / 2;
      const endX = startX + totalL;
      const rTube = 30.15;
      const topCenterY = 440 - rTube;
      const footTopY = mm(Number(params.footpathType || 0));
      const legBotMm = Number(params.footpathType || 0) - 200;

      const mainPath = makeRoundedBentTubePath(
        [
          [startX, legBotMm, 0],
          [startX, topCenterY, 0],
          [endX, topCenterY, 0],
          [endX, legBotMm, 0],
        ],
        150
      );
      const mainGeo = new THREE.TubeGeometry(mainPath, 160 + bays * 64, mm(rTube), 16, false);
      addMesh(group, mainGeo, mat, {
        name: 'trip_rail_frame',
        label: 'DN 50 Bent Tubular Trip Rail',
        dimsMm: `Ø60.3 mm · Span ${totalL} × H 440 mm (150R)`,
        materialName: 'Grade 43 (BS 4360) DN 50 G.I. Tube · Hot-Dip Galvanized',
      });

      for (let i = 0; i <= bays; i++) {
        const pxMm = startX + i * span;
        if (i > 0 && i < bays) {
          const legH = topCenterY - legBotMm;
          createCylMm(group, rTube, rTube, legH, mat, {
            x: mm(pxMm),
            y: mm((topCenterY + legBotMm) / 2),
            name: 'trip_mid_leg',
            label: 'DN 50 Intermediate Vertical Leg',
            dimsMm: `Ø60.3 × ${Math.round(legH)} mm`,
          }, 16);
        }
        createConcreteFootingMm(group, 300, 300, 250, { w: 120, h: 6, d: 120, yOffsetFromBottom: 50 }, mats, {
          x: mm(pxMm),
          z: 0,
          topY: footTopY,
        });
      }

      return {
        group,
        dimensionsMm: { length: totalL + 60.3, width: 60.3, height: 440 },
        summary: `${isSingle ? 'Single U-Unit' : `Multiple (${bays} bays)`} · DN 50 @ ${span}mm c/c · 440mm high`,
      };
    },
  },

  {
    id: 'h2282a',
    drawingNo: 'H 2282A',
    title: 'Type 4 Railing — For Control Purpose',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2282a.pdf',
    description: 'High-clearance control railing with 230mm ground clearance, open upper 110mm horizontal sightline window, Ø16mm vertical rounds trimmed below the upper window flat, 40×40mm posts, and H2131D dome-stiffener joints.',
    specs: {
      steel: 'Grade S275 (40×15 Flats, 40×40 Posts, Ø16 Rounds)',
      concrete: 'Grade 20/20 (300×300×250mm min. footing)',
      finish: 'Hot-dip galvanized to BS EN ISO 1461:2022',
      notes: '1000mm standard height (1300mm special); 230mm bottom clearance; H2131D bolts at 330/615/900mm; covers H2282A & H2283A.',
    },
    params: [
      { key: 'bays', label: 'Number of Bays', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'bays' },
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

      const clearance = 230;
      const frameH = H - clearance;
      const upperBarY = H - 117.5; // 15mm top flat + 95mm clear opening + 7.5mm half-bar (~110mm window)
      const innerLen = L - 55;
      const nSpacings = Math.ceil(innerLen / 125);
      const Q = innerLen / nSpacings;
      const endPanelOverhang = hasEndPanel ? 3 * Q + 35 : 0;

      const totalL = bays * L + endPanelOverhang;
      const startX = -totalL / 2;
      const stiffenerGeo = createH2131DomeStiffenerGeo();
      const boltGeo95 = createH2131TorxBoltGeo(95);
      const boltGeo80 = createH2131TorxBoltGeo(80);
      const boltYs = H === 1300 ? [330, 765, 1200] : [330, 615, 900];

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
          boltGeo80,
          boltYs
        );
      }

      const panelOuterLen = L - 40;
      const stdFrameGeo = createPerimeterFrameGeo(panelOuterLen, frameH, 15, 20, 20);
      const upperFlatSpec = [{ y: upperBarY, distFromEdge: 110 }];
      // Vertical 16mm rounds stop cleanly at the upper 40x15 window flat (leaving upper 110mm band open)
      const verticalBarBot = clearance + 7.5;
      const verticalBarTop = upperBarY;
      const verticalBarH = verticalBarTop - verticalBarBot;
      const verticalBarCy = (verticalBarBot + verticalBarTop) / 2;

      for (let b = 0; b < bays; b++) {
        const bayCxMm = startX + b * L + L / 2;
        const cx = mm(bayCxMm);

        addMesh(group, stdFrameGeo, mat, {
          x: cx,
          y: mm(clearance + frameH / 2),
          name: `type4_frame_${b}`,
          label: '40×15 GMS Perimeter Frame (H2282A)',
          dimsMm: `${panelOuterLen} × ${frameH} × 40 mm (230mm clr)`,
        });

        addHorizontalFlatsToFrame(
          group,
          bayCxMm,
          panelOuterLen,
          upperFlatSpec,
          20,
          20,
          mat,
          '40×15 Upper Window Flat (110mm)'
        );

        for (let k = 1; k < nSpacings; k++) {
          createCylMm(group, 8, 8, verticalBarH, mat, {
            x: cx - mm(innerLen / 2) + mm(k * Q),
            y: mm(verticalBarCy),
            name: 'infill_bar',
            label: '16mm Ø Vertical Infill Bar',
          }, 12);
        }
      }

      if (hasEndPanel) {
        const lastPostX = startX + bays * L;
        const endOuterLen = 3 * Q + 15;
        const rEndInner = Math.max(20, Q - 15);
        const endFrameGeo = createPerimeterFrameGeo(endOuterLen, frameH, 15, 20, rEndInner);
        const endCxMm = lastPostX + 20 + endOuterLen / 2;

        addMesh(group, endFrameGeo, mat, {
          x: mm(endCxMm),
          y: mm(clearance + frameH / 2),
          name: 'type4_end_frame',
          label: 'Type 4 End Panel Frame (R=Q−15)',
          dimsMm: `${Math.round(endOuterLen)} × ${frameH} × 40 mm`,
        });

        addHorizontalFlatsToFrame(
          group,
          endCxMm,
          endOuterLen,
          upperFlatSpec,
          20,
          rEndInner,
          mat,
          '40×15 Upper Window Flat (H2282A End)'
        );

        const leftStileCenterX = lastPostX + 27.5;
        for (let k = 1; k <= 2; k++) {
          createCylMm(group, 8, 8, verticalBarH, mat, {
            x: mm(leftStileCenterX + k * Q),
            y: mm(verticalBarCy),
            name: 'end_infill_bar',
            label: '16mm Ø End Panel Infill Bar',
          }, 12);
        }
      }

      return {
        group,
        dimensionsMm: { length: totalL + 20 + (hasEndPanel ? 0 : 20), width: 40, height: H },
        summary: `${bays} bay(s) @ ${L}mm${hasEndPanel ? ` + End (${Math.round(endPanelOverhang)}mm)` : ''} · 230mm clr, 110mm upper window`,
      };
    },
  },

  {
    id: 'h2284',
    drawingNo: 'H 2284',
    title: 'Type 5 Railing (Half Panel) — For Control Purpose',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2284.pdf',
    description: 'Half-panel control railing (510mm ground clearance) with 1100mm stepped Ø80/Ø60/Ø80 C.H.S. posts, H2286 ∏-hinge brackets, flatwise 40×20mm top/bottom rails, 3 full-span horizontal bars (100mm clr), and stepped corner verticals.',
    specs: {
      steel: 'Grade 43 (BS 4360) Ø80×3.2 CHS, Ø60×15 Neck, 40×20 & 20×10 Flats',
      concrete: 'Grade 20/20 (300×300×300mm footing, 200×200×5 plate)',
      finish: 'Hot-dip galvanized + System D matt finish paint',
      notes: '1100mm post (Ø80×85 / Ø60×15 / Ø80×1200); 40W×20H flats; 100mm clear lattice (4-3-2-1); H2286 ∏-hinges at 520 & 962mm.',
    },
    params: [
      { key: 'bays', label: 'Number of Bays', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'bays' },
      { key: 'finish', label: 'Surface Finish', type: 'select', options: [{ value: 'galv', label: 'Hot-Dip Galvanized' }, { value: 'grey', label: 'Painted Grey (Matt)' }, { value: 'black', label: 'Painted Black (RAL 9017)' }], default: 'galv' },
    ],
    build(params, mats) {
      return buildGridLatticeRailing(params, mats, {
        isFull: false,
        capType: 'grooved_85_15',
        drawingRef: 'H 2284 / H 2286',
        postGapMm: 40,
        useH2286Hinge: true,
      });
    },
  },

  {
    id: 'h2285',
    drawingNo: 'H 2285',
    title: 'Type 6 Railing (Full Panel) — For Control Purpose',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2285.pdf',
    description: 'Full-panel control railing (110mm ground clearance) with 1100mm stepped Ø80/Ø60/Ø80 C.H.S. posts, H2286 ∏-hinge brackets, flatwise 40×20mm top/bottom rails, full-span vertical bars (100mm clr), and stepped corner horizontals.',
    specs: {
      steel: 'Grade 43 (BS 4360) Ø80×3.2 CHS, Ø60×15 Neck, 40×20 & 20×10 Flats',
      concrete: 'Grade 20/20 (300×300×300mm footing, 200×200×5 plate)',
      finish: 'Hot-dip galvanized + System D matt finish paint',
      notes: '1100mm post (Ø80×85 / Ø60×15 / Ø80×1200); 40W×20H flats; 100mm clear lattice (4-3-2-1); 3-point H2286 ∏-hinges at 132, 632 & 962mm.',
    },
    params: [
      { key: 'bays', label: 'Number of Bays', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'bays' },
      { key: 'finish', label: 'Surface Finish', type: 'select', options: [{ value: 'galv', label: 'Hot-Dip Galvanized' }, { value: 'grey', label: 'Painted Grey (Matt)' }, { value: 'black', label: 'Painted Black (RAL 9017)' }], default: 'galv' },
    ],
    build(params, mats) {
      return buildGridLatticeRailing(params, mats, {
        isFull: true,
        capType: 'grooved_85_15',
        drawingRef: 'H 2285 / H 2286',
        postGapMm: 40,
        useH2286Hinge: true,
      });
    },
  },

  {
    id: 'h2287',
    drawingNo: 'H 2287',
    title: 'Type 7 Railing (Half Panel) — For Control Purpose',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2287.pdf',
    description: 'Half-panel control railing in RAL 7021 Charcoal Grey featuring uniform Ø80×3.2mm C.H.S. posts with R50 dome caps (1000mm top), H2286 ∏-hinge brackets, flatwise 40×20mm top/bottom rails, 3 full-span horizontal bars (100mm clr), and 4-3-2-1 stepped corner verticals.',
    specs: {
      steel: 'Grade 43 (BS 4360) Ø80×3.2 CHS, 40×20 & 20×10 Flats',
      concrete: 'Grade 20/20 (300×300×300mm footing, 200×200×5 plate)',
      finish: 'Hot-dip galvanized + Powdercoat Charcoal Grey (RAL 7021)',
      notes: 'Uniform Ø80×1180mm post with R50 dome cap (1000mm above G.L.); 40W×20H flats; 100mm lattice; ∏-hinges at 520 & 962mm.',
    },
    params: [
      { key: 'bays', label: 'Number of Bays', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'bays' },
      { key: 'finish', label: 'Surface Finish', type: 'select', options: [{ value: 'charcoal', label: 'Charcoal Grey (RAL 7021)' }, { value: 'galv', label: 'Hot-Dip Galvanized' }, { value: 'black', label: 'Painted Black (RAL 9017)' }], default: 'charcoal' },
    ],
    build(params, mats) {
      return buildGridLatticeRailing(params, mats, {
        isFull: false,
        capType: 'dome',
        drawingRef: 'H 2287 / H 2289',
        postGapMm: 40,
        useH2286Hinge: true,
      });
    },
  },

  {
    id: 'h2288',
    drawingNo: 'H 2288',
    title: 'Type 8 Railing (Full Panel) — For Control Purpose',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2288.pdf',
    description: 'Full-panel control railing in RAL 7021 Charcoal Grey featuring uniform Ø80×3.2mm C.H.S. posts with R50 dome caps (1000mm top), H2286 ∏-hinge brackets, flatwise 40×20mm top/bottom rails, 13 full-span vertical bars (100mm clr), and 4-3-2-1 stepped corner horizontals.',
    specs: {
      steel: 'Grade 43 (BS 4360) Ø80×3.2 CHS, 40×20 & 20×10 Flats',
      concrete: 'Grade 20/20 (300×300×300mm footing, 200×200×5 plate)',
      finish: 'Hot-dip galvanized + Powdercoat Charcoal Grey (RAL 7021)',
      notes: 'Uniform Ø80×1180mm post with R50 dome cap (1000mm above G.L.); 40W×20H flats; 100mm lattice; 3-point ∏-hinges at 132, 632 & 962mm.',
    },
    params: [
      { key: 'bays', label: 'Number of Bays', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'bays' },
      { key: 'finish', label: 'Surface Finish', type: 'select', options: [{ value: 'charcoal', label: 'Charcoal Grey (RAL 7021)' }, { value: 'galv', label: 'Hot-Dip Galvanized' }, { value: 'black', label: 'Painted Black (RAL 9017)' }], default: 'charcoal' },
    ],
    build(params, mats) {
      return buildGridLatticeRailing(params, mats, {
        isFull: true,
        capType: 'dome',
        drawingRef: 'H 2288 / H 2289',
        postGapMm: 40,
        useH2286Hinge: true,
      });
    },
  },

  {
    id: 'h2290',
    drawingNo: 'H 2290',
    title: 'Type 9 Railing — For Control Purpose',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2290.pdf',
    description: 'Dual-tone Blue (NCS 1548-R89B) and Cool Grey (NCS 2010-R90B) wave railing with 1100mm segmented Ø80 posts (four Ø60×15mm narrow grooves per H2290/2291), H2291 ∏-hinge brackets, flatwise 40×20mm top/bottom rails (no mid rail), 12×100mm columns, and 10mm wave plates (L-S-L-S-S-L-L-S-S-L-S-L).',
    specs: {
      steel: 'Grade 43 (BS 4360) Ø80×5 CHS, Ø60×15 Necks, 40×20 & 20×10 Flats, 10mm Plate',
      concrete: 'Grade 20/20 (300×300×300mm footing, 200×200×5 plate)',
      finish: 'HDG + Blue (NCS 1548-R89B) & Cool Grey (NCS 2010-R90B)',
      notes: '1100mm segmented post (Ø60×15mm bands at 42.5, 372.5, 702.5 & 1000mm); 1510mm bay (12 cols @ 100mm clr); wave plates S=110, L=220.',
    },
    params: [
      { key: 'bays', label: 'Number of Bays', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'bays' },
      { key: 'scheme', label: 'Colour Scheme', type: 'select', options: [{ value: 'blue_grey', label: 'NCS Blue + Cool Grey (Standard)' }, { value: 'galv', label: 'Hot-Dip Galvanized' }], default: 'blue_grey' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const isStd = params.scheme === 'blue_grey';
      const postMat = isStd ? mats.paintedLightGrey : mats.galvanizedSteel;
      const accentMat = isStd ? mats.paintedBlue : mats.galvanizedSteel;
      const bays = Number(params.bays);
      const baySpan = 1510;
      const postGapMm = 40;
      const totalL = bays * baySpan;
      const startX = -totalL / 2;
      const panelOuterLen = baySpan - 2 * (40 + postGapMm); // 1350mm
      const innerSpan = panelOuterLen - 40; // 1310mm = 12 cols × 100mm clear + 11 bars × 10mm
      const bracketYs = [132, 547, 962]; // 3-point hinges matching H 2291 Section 1-1 (bottom, mid, top barrels)

      for (let i = 0; i <= bays; i++) {
        addChsRailingPost(group, startX + i * baySpan, i > 0, i < bays, postMat, mats, {
          heightMm: 1000,
          capType: 'segmented_h2290',
          bracketYs,
          bracketMat: postMat,
          postAccentMat: accentMat,
          accentBracketYs: [962],
          useH2286Hinge: true,
          wallLabel: 'Ø80×5.0 G.M.S. C.H.S. Post (H2290/H2291)',
        });
      }

      // Half-wave pattern for 12 columns: L S L S S L | L S S L S L (S=110mm, L=220mm), continuous stepped wave per H2290
      const archHalf = [
        [160, 380], // c0: L (220mm)
        [325, 435], // c1: S (110mm)
        [435, 655], // c2: L (220mm)
        [600, 710], // c3: S (110mm)
        [710, 820], // c4: S (110mm)
        [655, 875], // c5: L (220mm)
      ];
      const archRanges = [...archHalf, ...archHalf.slice().reverse()];

      for (let b = 0; b < bays; b++) {
        const cx = mm(startX + b * baySpan + baySpan / 2);

        // Flatwise 40×20 top (960..980) & bottom (110..130) rails — NO mid rail
        createBoxMm(group, panelOuterLen, 20, 40, postMat, { x: cx, y: mm(970), name: 'type9_top_rail', label: '40×20 Top Flat Rail (40W×20H)' });
        createBoxMm(group, panelOuterLen, 20, 40, postMat, { x: cx, y: mm(120), name: 'type9_bot_rail', label: '40×20 Bottom Flat Rail (40W×20H)' });

        // Side 40×20 stiles (y = 110..980)
        for (const s of [-1, 1]) {
          createBoxMm(group, 20, 870, 40, postMat, {
            x: cx + s * mm(panelOuterLen / 2 - 10),
            y: mm(545),
            name: 'type9_stile',
            label: '40×20 Panel Side Stile',
          });
        }

        // 11 full-height 20×10 vertical flats (y = 130..960) => 12 columns @ 100.0mm clear width
        const vTop = 960;
        const vBot = 130;
        const vH = vTop - vBot;
        for (let offset = 105; offset <= innerSpan - 100; offset += 110) {
          createBoxMm(group, 10, vH, 20, postMat, {
            x: cx - mm(innerSpan / 2) + mm(offset),
            y: mm((vTop + vBot) / 2),
            name: 'type9_vert_bar',
            label: '20×10 Full-Height Vertical Bar (100mm clr)',
          });
        }

        // One 10mm thick decorative steel plate per lattice column (12 cols), alternating arch/trough wave per bay
        const invertWave = b % 2 === 1;
        for (let c = 0; c < 12; c++) {
          const [rawBot, rawTop] = archRanges[c];
          const pBot = invertWave ? 1035 - rawTop : rawBot;
          const pTop = invertWave ? 1035 - rawBot : rawTop;
          const pH = pTop - pBot;
          const colCenterX = cx - mm(innerSpan / 2) + mm(50 + c * 110);
          createBoxMm(group, 100, pH, 10, accentMat, {
            x: colCenterX,
            y: mm((pBot + pTop) / 2),
            name: 'type9_wave_plate',
            label: `10mm Decorative Wave Plate (${pH === 220 ? 'L 220' : 'S 110'}mm)`,
          });
        }
      }

      return {
        group,
        dimensionsMm: { length: totalL + 80, width: 80, height: 1100 },
        summary: `${bays} × 1510mm bay(s) · 12 wave plates (L-S-L-S-S-L-L-S-S-L-S-L) · ${isStd ? 'NCS Blue & Cool Grey' : 'Galvanized'}`,
      };
    },
  },

  {
    id: 'h2292',
    drawingNo: 'H 2292 / H 2293',
    title: 'Type 10 (Green) & Type 11 (Black/Yellow) Railing',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2292.pdf',
    description: 'Ornamental control railing with Ø80×3.2mm R50 dome-capped CHS posts, continuous 40×20mm top flat rail, upper wing grid with circular steel rings, open center window, and lower vertical bars.',
    specs: {
      steel: 'Grade 43 (BS 4360) Ø80×3.2 CHS, 40×20 & 20×10 Flats',
      concrete: 'Grade 20/20 (300×300×300mm footing, 200×200×5 plate)',
      finish: 'Type 10: RAL 6000 Green; Type 11: RAL 9017 Black + RAL 1018 Yellow',
      notes: '1000mm height; 1730mm bay c/c; continuous top rail & U-bracket joints per H2294.',
    },
    params: [
      { key: 'typeVariant', label: 'Railing Type', type: 'select', options: [{ value: 'type10', label: 'Type 10 — Green (RAL 6000 · H 2292)' }, { value: 'type11', label: 'Type 11 — Black & Yellow (RAL 9017/1018 · H 2293)' }], default: 'type10' },
      { key: 'bays', label: 'Number of Bays', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'bays' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const isType11 = params.typeVariant === 'type11';
      const primaryMat = isType11 ? mats.paintedBlack : mats.paintedGreen;
      const ringMat = isType11 ? mats.paintedYellow : mats.paintedGreen;
      const bays = Number(params.bays);
      const baySpan = 1730;
      const totalL = bays * baySpan;
      const startX = -totalL / 2;
      const panelOuterLen = baySpan - 120; // 1610mm
      const innerSpan = panelOuterLen - 40; // 1570mm
      const wingCols = [110, 220, 330, 435];
      const wingW = 435;
      const bracketYs = [110, 530, 860];

      for (let i = 0; i <= bays; i++) {
        addChsRailingPost(group, startX + i * baySpan, i > 0, i < bays, primaryMat, mats, {
          heightMm: 1000,
          capType: 'dome',
          bracketYs,
          bracketMat: primaryMat,
          wallLabel: `Ø80×3.2 G.M.S. C.H.S. Post (${isType11 ? 'H2293' : 'H2292'})`,
        });
      }

      // Continuous 40x20 top flat rail lying flatwise along top of posts per H2294 Section 2-2
      createBoxMm(group, totalL + 40, 20, 40, primaryMat, {
        x: 0,
        y: mm(970),
        name: 'continuous_top_flat',
        label: 'Continuous 40×20 Top Rail (H2294)',
      });

      const ringGeo = new THREE.TorusGeometry(mm(55), mm(8), 10, 24);

      for (let b = 0; b < bays; b++) {
        const cx = mm(startX + b * baySpan + baySpan / 2);

        // Panel horizontal rails at 860 (upper), 530 (mid), 110 (bottom) per H2292 & H2294 Section 2-2
        for (const [ry, lbl] of [[860, '40×20 Upper Rail'], [530, '40×20 Mid Rail'], [110, '40×20 Bottom Rail']]) {
          createBoxMm(group, panelOuterLen, 40, 20, primaryMat, { x: cx, y: mm(ry), name: 'panel_rail', label: lbl });
        }

        // Side 40x20 stiles spanning 90..880 (plus short vertical posts to continuous 970 rail)
        for (const s of [-1, 1]) {
          createBoxMm(group, 20, 790, 40, primaryMat, {
            x: cx + s * mm(panelOuterLen / 2 - 10),
            y: mm(485),
            name: 'panel_stile',
            label: '40×20 Side Stile',
          });
        }

        // Upper wing lattice (y=550..840) + decorative ring
        for (const s of [-1, 1]) {
          const wingCx = cx + s * mm(innerSpan / 2 - wingW / 2);
          for (const hy of [655, 745]) {
            createBoxMm(group, wingW, 18, 10, primaryMat, { x: wingCx, y: mm(hy), name: 'wing_horiz', label: '20×10 Wing Horizontal Bar' });
          }
          for (const col of wingCols) {
            createBoxMm(group, 10, 710, 20, primaryMat, {
              x: cx + s * mm(innerSpan / 2 - col),
              y: mm(485),
              name: 'wing_vert',
              label: '20×10 Wing Vertical Bar',
            });
          }
          // Decorative circular ring centered in the 2nd-inner wing bay (offset ~275mm from stile)
          addMesh(group, ringGeo, ringMat, {
            x: cx + s * mm(innerSpan / 2 - 275),
            y: mm(695),
            name: 'ornamental_ring',
            label: 'Circular Accent Ring (110mm Ø)',
            dimsMm: 'Ø126 OD × 16mm thk',
          });
        }

        // Lower 380mm open center vertical 20x10 bars (between the two 435mm wings)
        const centerOpenW = innerSpan - 2 * wingW;
        const nCenter = 5;
        const cStep = centerOpenW / (nCenter + 1);
        for (let k = 1; k <= nCenter; k++) {
          createBoxMm(group, 10, 380, 20, primaryMat, {
            x: cx - mm(centerOpenW / 2) + mm(k * cStep),
            y: mm(320),
            name: 'lower_center_bar',
            label: '20×10 Lower Vertical Bar',
          });
        }
      }

      return {
        group,
        dimensionsMm: { length: totalL + 80, width: 80, height: 1000 },
        summary: `${bays} × 1730mm bay(s) · ${isType11 ? 'Type 11 (RAL 9017 + 1018 rings)' : 'Type 10 (RAL 6000 Green)'}`,
      };
    },
  },

  {
    id: 'h2295',
    drawingNo: 'H 2295 / H 2296',
    title: 'Type 12 Railing & End Panel',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2295.pdf',
    description: 'High-visibility architectural pedestrian railing with Ø35×3mm stainless steel handrail, RAL 9017 black twin-flange posts, and staggered RAL 1036 gold/yellow Ø25 & black Ø16 bars.',
    specs: {
      steel: 'GMS Flats (80×20, 50×20, 40×15), Ø25 & Ø16 Rounds, Ø35×3 SS Rail',
      concrete: 'Grade 20/20 (350×350×450mm footing, 250×250×10 plate)',
      finish: 'HDG + Powdercoat RAL 9017 Black & RAL 1036 Gold/Yellow; SS Mill Finish',
      notes: '1100mm above ground; 1620mm standard panel (H2295) + optional 990mm staggered horizontal End Panel (H2296).',
    },
    params: [
      { key: 'bays', label: 'Standard Panels (1620mm)', type: 'range', min: 1, max: 3, step: 1, default: 2, unit: 'panels' },
      { key: 'includeEndPanel', label: 'Include 990mm End Panel (H 2296)', type: 'toggle', default: true },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const bays = Number(params.bays);
      const hasEnd = Boolean(params.includeEndPanel);
      const panelLens = Array(bays).fill(1620);
      if (hasEnd) panelLens.push(990);

      const totalL = panelLens.reduce((a, b) => a + b, 0);
      const startX = -totalL / 2;

      // Twin-flange GMS Posts per H2295 Section A-A & B-B (20+100+20 wide × 80 deep, 350×350×450 footing)
      let curX = startX;
      for (let i = 0; i <= panelLens.length; i++) {
        const px = mm(curX);
        for (const s of [-1, 1]) {
          createBoxMm(group, 20, 1480, 40, mats.paintedBlack, {
            x: px + mm(s * 60),
            y: mm((1080 - 400) / 2),
            name: 'post_flange',
            label: '50×20 GMS Twin Post Flange',
          });
        }
        for (const wy of [-300, 120, 530, 950]) {
          createBoxMm(group, 100, 20, 80, mats.paintedBlack, {
            x: px,
            y: mm(wy),
            name: 'post_tie_plate',
            label: '80×20 GMS Post Stiffener Tie Plate',
          });
        }
        createConcreteFootingMm(group, 350, 350, 450, { w: 250, h: 10, d: 250, yOffsetFromBottom: 50 }, mats, { x: px, z: 0 });
        if (i < panelLens.length) curX += panelLens[i];
      }

      // Continuous Ø35×3 S.S. Top Handrail (y = 1100 top) + neck posts at post centers
      createCylMm(group, 17.5, 17.5, totalL + 160, mats.stainlessSteel, {
        x: 0,
        y: mm(1100 - 17.5),
        rz: Math.PI / 2,
        name: 'ss_handrail',
        label: 'Ø35×3 S.S. Top Handrail',
        materialName: 'Stainless Steel Hollow Section (Mill Finish)',
      }, 20);

      curX = startX;
      for (let i = 0; i <= panelLens.length; i++) {
        createBoxMm(group, 40, 130, 25, mats.stainlessSteel, {
          x: mm(curX),
          y: mm(1020),
          name: 'ss_post_neck',
          label: 'S.S. Handrail Support Neck',
        });
        if (i < panelLens.length) curX += panelLens[i];
      }

      // Build panels: H2295 standard 1620mm panels + optional H2296 990mm end panel
      curX = startX;
      for (let i = 0; i < panelLens.length; i++) {
        const len = panelLens[i];
        const isEndPanel = hasEnd && i === panelLens.length - 1;
        const innerLen = len - 140; // clear between ±70mm twin post outer faces
        const cx = mm(curX + len / 2);

        // Twin lower 40x15 horizontal flats (y=120, y=180) + upper 40x15 flat (y=950)
        for (const [ry, lbl] of [[120, '40×15 Bottom Outer Flat'], [180, '40×15 Lower Twin Flat'], [950, '40×15 Upper Panel Flat']]) {
          createBoxMm(group, innerLen, 40, 15, mats.paintedBlack, { x: cx, y: mm(ry), name: 'type12_horiz_flat', label: lbl });
        }

        if (!isEndPanel) {
          // H2295 Standard 1620mm Bay: staggered vertical Ø25 Yellow & Ø16 Black rounds
          const nCols = 9;
          const step = innerLen / (nCols + 1);
          const goldCols = new Set([2, 5, 8]);
          for (let k = 1; k <= nCols; k++) {
            const bx = cx - mm(innerLen / 2) + mm(k * step);
            if (goldCols.has(k)) {
              createCylMm(group, 12.5, 12.5, 850, mats.paintedYellow, {
                x: bx,
                y: mm(535),
                name: 'gold_round_25',
                label: '25mm Ø GMS Bar (RAL 1036 Yellow)',
              }, 14);
            } else {
              const splitLower = k % 2 === 1;
              if (splitLower) {
                createCylMm(group, 8, 8, 600, mats.paintedBlack, {
                  x: bx,
                  y: mm(640),
                  name: 'black_round_16',
                  label: '16mm Ø GMS Bar (RAL 9017 Black)',
                }, 12);
              } else {
                createCylMm(group, 8, 8, 830, mats.paintedBlack, {
                  x: bx,
                  y: mm(535),
                  name: 'black_round_16_full',
                  label: '16mm Ø Full GMS Bar (RAL 9017 Black)',
                }, 12);
              }
            }
          }
          // Mid horizontal 40x15 partial tie bars at y=340 & y=710 (staggered architectural accents)
          createBoxMm(group, innerLen * 0.68, 40, 15, mats.paintedBlack, { x: cx - mm(innerLen * 0.16), y: mm(340), name: 'stagger_tie_low', label: '40×15 Staggered Tie Flat' });
          createBoxMm(group, innerLen * 0.68, 40, 15, mats.paintedBlack, { x: cx + mm(innerLen * 0.16), y: mm(710), name: 'stagger_tie_high', label: '40×15 Staggered Tie Flat' });
        } else {
          // H2296 End Panel (990mm): center 40x15 vertical divider + horizontal staggered Ø25 Gold / Ø16 Black bars
          createBoxMm(group, 15, 850, 40, mats.paintedBlack, { x: cx, y: mm(535), name: 'end_mid_stile', label: '40×15 End Panel Vertical Stile' });
          for (const kx of [-0.32, -0.16]) {
            createCylMm(group, 12.5, 12.5, 850, mats.paintedYellow, { x: cx + mm(innerLen * kx), y: mm(535), name: 'end_vert_gold', label: '25mm Ø GMS Bar (RAL 1036)' }, 14);
          }
          const hLevels = [280, 390, 500, 610, 720, 830];
          hLevels.forEach((hy, idx) => {
            const isGold = idx % 2 === 0;
            createCylMm(group, isGold ? 12.5 : 8, isGold ? 12.5 : 8, innerLen / 2, isGold ? mats.paintedYellow : mats.paintedBlack, {
              x: cx + mm(innerLen / 4),
              y: mm(hy),
              rz: Math.PI / 2,
              name: isGold ? 'end_horiz_gold' : 'end_horiz_black',
              label: isGold ? '25mm Ø Horizontal Bar (RAL 1036)' : '16mm Ø Horizontal Bar (RAL 9017)',
            }, 12);
          });
        }

        curX += len;
      }

      return {
        group,
        dimensionsMm: { length: totalL + 150, width: 80, height: 1100 },
        summary: `${bays}×1620mm${hasEnd ? ' + 1×990mm end' : ''} · Ø35 SS top rail + RAL 1036/9017 staggered rounds`,
      };
    },
  },

  {
    id: 'h2310',
    drawingNo: 'H 2310',
    title: 'Type 14 Railing — For Guidance Purpose',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2310.pdf',
    description: 'Cycle-track pedestrian guidance railing built from Ø76.1mm (DN 70) hot-dip galvanized J-bent tubes (1000mm high, R126 bends, 190mm drop beaks) paired with 654mm dome-capped intermediate bollards on a continuous concrete strip footing.',
    specs: {
      steel: 'Grade S275 DN 70 G.I. Tube (Ø76.1×3mm), 50R M.S. Caps',
      concrete: 'Grade 20/20 (300×300 continuous strip footing + 798×150×5 plate)',
      finish: 'Hot-dip galvanized to GS Section 18 (Ground smooth)',
      notes: '1000mm tall L-rails (190mm beak, 110mm clear gap) pointing with adjacent cycle traffic + 654mm dome-capped short posts.',
    },
    params: [
      { key: 'bays', label: 'Number of Modules (798mm)', type: 'range', min: 2, max: 5, step: 1, default: 3, unit: 'modules' },
      { key: 'trafficDir', label: 'Cycle Traffic Direction', type: 'select', options: [{ value: 'right', label: 'Left → Right' }, { value: 'left', label: 'Right → Left' }], default: 'right' },
      { key: 'footpathType', label: 'Footpath Paving Allowance', type: 'select', options: [{ value: 0, label: 'Concrete Footpath (0 mm)' }, { value: -90, label: 'Block-Paved (-90 mm Footing)' }], default: 0 },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const mat = mats.galvanizedSteel;
      const bays = Number(params.bays);
      const dir = params.trafficDir === 'left' ? -1 : 1;
      const pitch = 798;
      const totalRailL = bays * pitch;
      const footingLen = totalRailL + 300;
      const footOffsetMm = Number(params.footpathType || 0);
      const footTopY = mm(footOffsetMm);
      const tubeR = 38.05; // DN 70 = 76.1mm OD
      const bendR = 88; // Outer R126 - 38mm = 88mm centerline bend radius
      const capRadius = 50;
      const capCosOff = Math.sqrt(capRadius * capRadius - tubeR * tubeR); // ~32.44mm
      const domeH = capRadius - capCosOff; // ~17.56mm dome protrusion
      const legBotMm = footOffsetMm - 200;
      const topCenterY = 1000 - tubeR; // 961.95mm
      const beakTipY = 810 + domeH; // 827.56mm rim so downward 50R cap apex sits at 810mm (190mm total drop)

      // Continuous 300x300 Grade 20/20 concrete strip footing (3mm below surface to prevent z-fighting)
      const footMesh = createBoxMm(group, footingLen, 297, 300, mats.concreteFooting, {
        x: 0,
        y: footTopY - mm(151.5),
        isFooting: true,
        name: 'strip_concrete_footing',
        label: '300×300 Grade 20/20 Strip Footing',
        dimsMm: `${footingLen} × 300 × 300 mm`,
        materialName: 'Grade 20/20 Concrete Strip Footing',
      });
      footMesh.receiveShadow = false;
      footMesh.renderOrder = 2;

      const startX = -((bays - 1) * pitch) / 2 - (dir === 1 ? pitch * 0.35 : -pitch * 0.35);

      for (let i = 0; i < bays; i++) {
        const xLeg = startX + i * dir * pitch;
        const xBeak = xLeg + dir * (pitch - 76.1 - 110); // 110mm clear gap before next tall leg

        // Base strip M.S. plate (798 × 150 × 5) embedded 200mm below G.L.
        createBoxMm(group, pitch - 10, 5, 150, mat, {
          x: mm((xLeg + xLeg + dir * pitch) / 2 - dir * (pitch / 2) + dir * 240),
          y: footTopY - mm(200),
          isFooting: true,
          name: 'strip_ms_plate',
          label: '798×150×5 Mild Steel Strip Plate',
        });

        // J-bent DN 70 L-post rail
        const railPath = makeRoundedBentTubePath(
          [
            [xLeg, legBotMm, 0],
            [xLeg, topCenterY, 0],
            [xBeak, topCenterY, 0],
            [xBeak, beakTipY, 0],
          ],
          bendR
        );
        const railGeo = new THREE.TubeGeometry(railPath, 180, mm(tubeR), 18, false);
        addMesh(group, railGeo, mat, {
          name: `guidance_j_rail_${i}`,
          label: 'DN 70 J-Bent Guidance Rail (R126)',
          dimsMm: `Ø76.1 × 3 mm · H 1000 mm, Beak 190 mm`,
        });

        // Welded 50R cap seated flush on hanging beak tip (inverted via rx=PI: rim sits 2*capCosOff below opts.y)
        createDomeCapMm(group, capRadius, tubeR, mat, {
          x: mm(xBeak),
          y: mm(beakTipY + 2 * capCosOff),
          rx: Math.PI,
          name: 'beak_cap',
          label: '50R Welded End Cap',
        });

        // Short intermediate 654mm dome-capped bollard post (shaft flush to dome rim)
        const xShort = xLeg + dir * 306;
        const shortShaftTop = 654 - domeH;
        createCylMm(group, tubeR, tubeR, shortShaftTop - legBotMm, mat, {
          x: mm(xShort),
          y: mm((shortShaftTop + legBotMm) / 2),
          name: `guidance_short_post_${i}`,
          label: 'DN 70 Short Guidance Post (654mm)',
          dimsMm: `Ø76.1 × 3 mm · 654 mm above G.L.`,
        }, 18);
        createDomeCapMm(group, capRadius, tubeR, mat, {
          x: mm(xShort),
          y: mm(shortShaftTop),
          name: `short_post_dome_${i}`,
          label: '50R Dome-Shape Mild Steel Cap',
        });
      }

      return {
        group,
        dimensionsMm: { length: footingLen, width: 300, height: 1000 },
        summary: `${bays} × 798mm module(s) · DN 70 J-rails + 654mm dome posts · Strip footing`,
      };
    },
  },

  {
    id: 'h2271',
    drawingNo: 'H 2271 / H 2272',
    title: 'Stainless Steel Railing Type SS01 (PTI)',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2271.pdf',
    description: 'Grade 316 marine-grade stainless steel railing for Public Transport Interchanges featuring 80×15mm built-up twin-flat posts, 40×15mm R20 frames, Ø16mm vertical rounds, and M8 hex SS bolts.',
    specs: {
      steel: 'Stainless Steel Grade 1.4401 (Grade 316) · 80×15, 40×15 Flats, Ø16 Rounds',
      concrete: 'Grade 20/20 (300×300×300mm footing, 220mm embedment)',
      finish: 'Grade 316 Mill Finish; Grade A4-80 S.S. M8 Hex Bolts',
      notes: '1000mm above ground; 100mm clearance; 1344mm clear bays (1464mm c/c); joint details per H2272.',
    },
    params: [
      { key: 'bays', label: 'Number of Bays', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'bays' },
      { key: 'footpathType', label: 'Footpath Paving Allowance', type: 'select', options: [{ value: 0, label: 'Concrete Footpath (0 mm)' }, { value: -90, label: 'Block-Paved (-90 mm Footing)' }], default: 0 },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const ssMat = mats.stainlessSteel;
      const bays = Number(params.bays);
      const bayPitch = 1464; // 120mm post width + 1344mm clear bay per H2271 & H2272
      const panelLen = 1334; // ~5mm clearance each side per Detail Z
      const frameH = 900;
      const clearance = 100;
      const footOffsetMm = Number(params.footpathType || 0);
      const footTopY = mm(footOffsetMm);
      const totalL = bays * bayPitch;
      const startX = -totalL / 2;

      for (let i = 0; i <= bays; i++) {
        const pxMm = startX + i * bayPitch;
        const px = mm(pxMm);
        const postBot = footOffsetMm - 220;
        const postTop = 980;
        const postH = postTop - postBot;

        // Twin 80×15 Grade 316 SS flat bars across 120mm post depth/width per H2271 & H2272 Detail X/Y
        for (const zOff of [-22.5, 22.5]) {
          createBoxMm(group, 120, postH, 15, ssMat, {
            x: px,
            y: mm((postBot + postTop) / 2),
            z: mm(zOff),
            name: 'ss_post_flange',
            label: '80×15 Grade 316 S.S. Post Bar',
          });
        }
        createBoxMm(group, 120, 20, 60, ssMat, {
          x: px,
          y: mm(990),
          name: 'ss_post_cap',
          label: 'Grade 316 S.S. Post Top Closure',
        });

        createConcreteFootingMm(group, 300, 300, 300, { w: 180, h: 8, d: 180, yOffsetFromBottom: 80 }, mats, {
          x: px,
          z: 0,
          topY: footTopY,
        });

        // 8 dia. Hex. SS bolts, nuts and washers at 100, 450, 800mm up panel (y=200, 550, 900mm) per Detail Z
        const sides = [];
        if (i > 0) sides.push(-1);
        if (i < bays) sides.push(1);
        for (const by of [200, 550, 900]) {
          for (const s of sides) {
            createCylMm(group, 4, 4, 96, ssMat, {
              x: px + mm(s * 68),
              y: mm(by),
              rx: Math.PI / 2,
              name: 'ss_m8_bolt',
              label: 'M8 Hex. S.S. Bolt (Grade A4-80)',
            }, 6);
            createCylMm(group, 8, 8, 6, ssMat, {
              x: px + mm(s * 68),
              y: mm(by),
              z: mm(44),
              rx: Math.PI / 2,
              name: 'ss_m8_nut',
              label: 'M8 S.S. Hex Nut & Washer',
            }, 6);
          }
        }
      }

      const frameGeo = createPerimeterFrameGeo(panelLen, frameH, 15, 20, 20);
      const innerSpan = panelLen - 30;
      const nBars = 10;
      const barStep = innerSpan / (nBars + 1);

      for (let b = 0; b < bays; b++) {
        const cx = mm(startX + b * bayPitch + bayPitch / 2);
        addMesh(group, frameGeo, ssMat, {
          x: cx,
          y: mm(clearance + frameH / 2),
          name: `ss_frame_${b}`,
          label: '40×15 Grade 316 S.S. Frame (R20)',
          dimsMm: `${panelLen} × ${frameH} × 40 mm`,
        });
        for (let k = 1; k <= nBars; k++) {
          createCylMm(group, 8, 8, frameH - 30, ssMat, {
            x: cx - mm(innerSpan / 2) + mm(k * barStep),
            y: mm(clearance + frameH / 2),
            name: 'ss_infill_round',
            label: 'Ø16mm Grade 316 S.S. Round Bar',
          }, 12);
        }
      }

      return {
        group,
        dimensionsMm: { length: totalL + 120, width: 80, height: 1000 },
        summary: `${bays} × 1464mm bay(s) · Grade 316 Stainless Steel Type SS01 · Mill Finish`,
      };
    },
  },

  {
    id: 'h2259',
    drawingNo: 'H 2259 — H 2262',
    title: 'Removable Bollards and Railings',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2259.pdf',
    description: 'Modular removable railing & 100×100mm SHS bollard system socketed into H2261 steel ground housings, with M8 SS hex bolts and sightline horizontal or Ø16 vertical infill panels.',
    specs: {
      steel: '100×100×6 SHS Bollard, 140×140 Socket (H2261), 40×15 Flats, Ø16 Rounds',
      concrete: 'Grade 20/20 (400×400×300mm footing below 80mm paving/sand)',
      finish: 'Hot-dip galvanized + Grade A4 S.S. M8 Hex Bolts (L≤150)',
      notes: '1100mm bollard height; 900mm high panels (L≤1560mm, 100mm clr); panels demountable for emergency access.',
    },
    params: [
      { key: 'panelStyle', label: 'Panel Infill Style', type: 'select', options: [{ value: 'mixed', label: 'Mixed (Sightline + Vertical, H2259)' }, { value: 'vertical', label: 'Vertical Ø16 Rounds' }, { value: 'horizontal', label: 'Horizontal Sightline Flats' }], default: 'mixed' },
      { key: 'bays', label: 'Number of Bays', type: 'range', min: 1, max: 3, step: 1, default: 2, unit: 'bays' },
      { key: 'finish', label: 'Surface Finish', type: 'select', options: [{ value: 'galv', label: 'Hot-Dip Galvanized' }, { value: 'yellow', label: 'Painted Yellow' }, { value: 'grey', label: 'Painted Grey' }, { value: 'black', label: 'Painted Black' }], default: 'galv' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const mat = getFinishMat(mats, params.finish);
      const bays = Number(params.bays);
      const bayPitch = 1560;
      const totalL = bays * bayPitch;
      const startX = -totalL / 2;
      const panelLen = 1445; // 1560 - 100 post - ~15mm M8 bracket clearances
      const frameH = 900;
      const clearance = 100;

      for (let i = 0; i <= bays; i++) {
        const pxMm = startX + i * bayPitch;
        const px = mm(pxMm);

        // Removable 100×100×6 SHS GMS Bollard (1100mm exposed + 260mm socketed shank)
        createBoxMm(group, 100, 1360, 100, mat, {
          x: px,
          y: mm((1100 - 260) / 2),
          name: 'removable_shs_bollard',
          label: '100×100×6 SHS Removable GMS Bollard',
        });
        // Curved Detail '1' R130 cap roof + 6×6 lift handle bar
        createBoxMm(group, 96, 12, 96, mat, {
          x: px,
          y: mm(1106),
          name: 'bollard_top_cap',
          label: '100×100 Cambered Lock Cap (H2260 Detail 1)',
        });
        createBoxMm(group, 36, 12, 8, mats.stainlessSteel, {
          x: px,
          y: mm(1114),
          name: 'bollard_lift_loop',
          label: '6×6 Recessed Lifting Bar',
        });

        // H2261 Ground Socket Housing (140×140×310mm) inside 400×400×300mm concrete footing
        createBoxMm(group, 140, 310, 140, mats.darkSteel, {
          x: px,
          y: mm(-155),
          isFooting: true,
          name: 'socket_housing_h2261',
          label: '140×140×310 Steel Ground Socket (H2261)',
        });
        createConcreteFootingMm(group, 400, 400, 300, null, mats, {
          x: px,
          z: 0,
          topY: mm(-80), // 50mm paving + 30mm sand course per H2259 Section A-A
        });

        // M8 S.S. hex bolts through 100×100 bollard at y=200, 550, 900mm (H2260 Detail 3/4/X/Y)
        const sides = [];
        if (i > 0) sides.push(-1);
        if (i < bays) sides.push(1);
        for (const by of [200, 550, 900]) {
          for (const s of sides) {
            createCylMm(group, 4.5, 4.5, 130, mats.stainlessSteel, {
              x: px + mm(s * 54),
              y: mm(by),
              rz: Math.PI / 2,
              name: 'rem_m8_bolt',
              label: 'S.S. M8 Hex Bolt (L≤150, H2260)',
            }, 6);
          }
        }
      }

      const frameGeo = createPerimeterFrameGeo(panelLen, frameH, 15, 20, 20);
      const innerLen = panelLen - 30;

      for (let b = 0; b < bays; b++) {
        const bayCxMm = startX + b * bayPitch + bayPitch / 2;
        const cx = mm(bayCxMm);

        addMesh(group, frameGeo, mat, {
          x: cx,
          y: mm(clearance + frameH / 2),
          name: `rem_panel_frame_${b}`,
          label: '40×15 GMS Panel Frame (20R)',
          dimsMm: `${panelLen} × ${frameH} × 40 mm`,
        });

        const useHoriz =
          params.panelStyle === 'horizontal' ||
          (params.panelStyle === 'mixed' && b % 2 === 0);

        if (useHoriz) {
          addHorizontalFlatsToFrame(
            group,
            bayCxMm,
            panelLen,
            [
              { y: 400, distFromEdge: 285 },
              { y: 700, distFromEdge: 285 },
            ],
            20,
            20,
            mat,
            '40×15 Horizontal Sightline Flat (H2259)'
          );
        } else {
          const nBars = Math.ceil(innerLen / 120) - 1;
          const step = innerLen / (nBars + 1);
          for (let k = 1; k <= nBars; k++) {
            createCylMm(group, 8, 8, frameH - 30, mat, {
              x: cx - mm(innerLen / 2) + mm(k * step),
              y: mm(clearance + frameH / 2),
              name: 'rem_infill_bar',
              label: '16mm Ø GMS Round Bar',
            }, 12);
          }
        }
      }

      return {
        group,
        dimensionsMm: { length: totalL + 100, width: 100, height: 1100 },
        summary: `${bays} × 1560mm removable bay(s) · 100×100 SHS bollards + H2261 sockets`,
      };
    },
  },
];
