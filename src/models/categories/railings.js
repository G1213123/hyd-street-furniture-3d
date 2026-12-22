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
    drawingNo: 'H 2292',
    title: 'Type 10 Railing — For Control Purpose',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2292.pdf',
    description: 'Green (RAL 6000) control railing per H 2292 & H 2294 with uniform Ø80 R50 dome-capped posts, 3-point ∏-hinges (112, 532, 862mm), flatwise 40×20mm top & bottom rails, 20×40mm side stiles, and symmetric 20×10mm stepped window lattice (no rings).',
    specs: {
      steel: 'Grade 43 (BS 4360) Ø80×3.2 CHS, 40×20 & 20×10 Flats',
      concrete: 'Grade 20/20 (300×300×300mm footing, 200×200×5 plate)',
      finish: 'Hot-dip galvanized + Green (RAL 6000)',
      notes: '1000mm height; 1730mm bay c/c (1530mm inner, 14 × 100mm clr); flatwise 40×20 top (980–1000) & bottom (90–110) rails, 20×40 stiles (90–980), ∏-hinges at 112, 532 & 862mm.',
    },
    params: [
      { key: 'bays', label: 'Number of Bays', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'bays' },
      { key: 'finish', label: 'Surface Finish', type: 'select', options: [{ value: 'green', label: 'Green (RAL 6000 · Standard)' }, { value: 'galv', label: 'Hot-Dip Galvanized' }], default: 'green' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const primaryMat = params.finish === 'galv' ? mats.galvanizedSteel : mats.paintedGreen;
      const bays = Number(params.bays);
      const baySpan = 1730;
      const postGapMm = 40;
      const totalL = bays * baySpan;
      const startX = -totalL / 2;
      const panelOuterLen = baySpan - 2 * (40 + postGapMm); // 1570mm (x=80..1650)
      const innerSpan = panelOuterLen - 40; // 1530mm (x=100..1630, 14 × 100mm clear bays)
      const bracketYs = [112, 532, 862]; // H 2294 Section 1-1: 97 | 30 | 390 | 30 | 300 | 30 | 123

      for (let i = 0; i <= bays; i++) {
        addChsRailingPost(group, startX + i * baySpan, i > 0, i < bays, primaryMat, mats, {
          heightMm: 1000,
          capType: 'dome',
          bracketYs,
          bracketMat: primaryMat,
          useH2286Hinge: true,
          wallLabel: 'Ø80×3.2 G.M.S. C.H.S. Post (H2292/H2294)',
        });
      }

      const barThick = 10;
      const barDepthZ = 20;
      // H 2292 internal vertical bars k=1..13 (x from left post center = 100 + 110*k - 5)
      // Bars k=2, 5, 9, 12 stop at y=870mm under twin-column top openings; all others run full 110..980mm.
      const shortVertKs = new Set([2, 5, 9, 12]);
      // H 2292 internal 20×10 horizontal bars [yBot, startCol, endColInclusive] (14 clear cols 0..13)
      const h2292HorizBars = [
        // y=870..880 (open slots at col 3 & col 10)
        [870, 0, 0],
        [870, 1, 2],
        [870, 4, 5],
        [870, 6, 6],
        [870, 7, 7],
        [870, 8, 9],
        [870, 11, 12],
        [870, 13, 13],
        // y=760..770
        [760, 1, 1],
        [760, 5, 5],
        [760, 8, 8],
        [760, 12, 12],
        // y=650..660
        [650, 0, 0],
        [650, 6, 6],
        [650, 7, 7],
        [650, 13, 13],
      ];

      for (let b = 0; b < bays; b++) {
        const bayLeft = startX + b * baySpan;
        const cx = mm(bayLeft + baySpan / 2);

        // Top bay 40×20 flat bar lying flatwise (20H×40Z) at y=980..1000mm with 3mm clearance to each Ø80 post face
        createBoxMm(group, baySpan - 80 - 6, 20, 40, primaryMat, {
          x: cx,
          y: mm(990),
          name: 'top_flat_rail',
          label: '40×20 Top Flat Rail (flatwise 20H×40Z · 3mm clr to post)',
        });

        // Bottom panel 40×20 flat bar lying flatwise (20H×40Z) at y=90..110mm
        createBoxMm(group, panelOuterLen, 20, 40, primaryMat, {
          x: cx,
          y: mm(100),
          name: 'bot_rail',
          label: '40×20 Bottom Flat Rail (flatwise 20H×40Z · 90–110mm)',
        });

        // Side 20×40 vertical stiles (90..980mm) per H 2292 & H 2294 Section 3-3
        for (const s of [-1, 1]) {
          createBoxMm(group, 20, 890, 40, primaryMat, {
            x: cx + s * mm(panelOuterLen / 2 - 10),
            y: mm(535),
            name: 'panel_stile',
            label: '20×40 Side Stile Flat (H2294 · 90–980mm)',
          });
        }

        // 13 internal 20×10 vertical bars at 110mm c/c (100mm clear bays)
        for (let k = 1; k <= 13; k++) {
          const xMm = bayLeft + 100 + 110 * k - 5;
          const yTop = shortVertKs.has(k) ? 870 : 980;
          const hMm = yTop - 110;
          createBoxMm(group, barThick, hMm, barDepthZ, primaryMat, {
            x: mm(xMm),
            y: mm(110 + hMm / 2),
            name: 'wing_vert_bar',
            label: `20×10 Vertical Bar (110–${yTop}mm)`,
          });
        }

        // Stepped symmetric 20×10 horizontal lattice bars (no rings) per H 2292
        for (const [yBot, cStart, cEnd] of h2292HorizBars) {
          const xStart = bayLeft + 100 + 110 * cStart;
          const xEnd = bayLeft + 200 + 110 * cEnd;
          const lenMm = xEnd - xStart;
          createBoxMm(group, lenMm, barThick, barDepthZ, primaryMat, {
            x: mm((xStart + xEnd) / 2),
            y: mm(yBot + 5),
            name: 'wing_horiz_grid',
            label: `20×10 Horizontal Lattice Bar (y=${yBot}–${yBot + 10}mm)`,
          });
        }
      }

      return {
        group,
        dimensionsMm: { length: totalL + 80, width: 80, height: 1000 },
        summary: `${bays} × 1730mm bay(s) · Type 10 (RAL 6000 Green · H 2292/2294 stepped lattice, no rings)`,
      };
    },
  },

  {
    id: 'h2293',
    drawingNo: 'H 2293',
    title: 'Type 11 Railing — For Control Purpose',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2293.pdf',
    description: 'Two-tone Black (RAL 9017) & Yellow (RAL 1018) control railing per H 2293 & H 2294 with uniform Ø80 R50 dome-capped posts, 3-point ∏-hinges (112, 532, 862mm), flatwise 40×20mm top & bottom rails, 20×40mm side stiles, 20×10mm frieze bar, and 5 yellow Ø100 OD flat rings per bay.',
    specs: {
      steel: 'Grade 43 (BS 4360) Ø80×3.2 CHS, 40×20 & 20×10 Flats',
      concrete: 'Grade 20/20 (300×300×300mm footing, 200×200×5 plate)',
      finish: 'Hot-dip galvanized + Black (RAL 9017) & Yellow (RAL 1018)',
      notes: '1000mm height; 1730mm bay c/c (1530mm inner, 14 × 100mm clr); flatwise 40×20 top (980–1000) & bottom (90–110) rails, 20×40 stiles (90–980), 5 yellow Ø100 OD / Ø80 ID × 20mm flat rings per bay.',
    },
    params: [
      { key: 'bays', label: 'Number of Bays', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'bays' },
      { key: 'scheme', label: 'Colour Scheme', type: 'select', options: [{ value: 'black_yellow', label: 'Black (RAL 9017) + Yellow Rings (RAL 1018)' }, { value: 'galv', label: 'Hot-Dip Galvanized' }], default: 'black_yellow' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const isStd = params.scheme !== 'galv';
      const primaryMat = isStd ? mats.paintedBlack : mats.galvanizedSteel;
      const ringMat = isStd ? mats.paintedYellow : mats.galvanizedSteel;
      const bays = Number(params.bays);
      const baySpan = 1730;
      const postGapMm = 40;
      const totalL = bays * baySpan;
      const startX = -totalL / 2;
      const panelOuterLen = baySpan - 2 * (40 + postGapMm); // 1570mm (x=80..1650)
      const innerSpan = panelOuterLen - 40; // 1530mm (x=100..1630, 14 × 100mm clear bays)
      const bracketYs = [112, 532, 862]; // H 2294 Section 1-1: 97 | 30 | 390 | 30 | 300 | 30 | 123

      for (let i = 0; i <= bays; i++) {
        addChsRailingPost(group, startX + i * baySpan, i > 0, i < bays, primaryMat, mats, {
          heightMm: 1000,
          capType: 'dome',
          bracketYs,
          bracketMat: primaryMat,
          useH2286Hinge: true,
          wallLabel: 'Ø80×3.2 G.M.S. C.H.S. Post (H2293/H2294)',
        });
      }

      const barThick = 10;
      const barDepthZ = 20;
      // Flat rolled 20×10 ring per H 2293 CAD: Ø100 OD (R50), Ø80 ID (R40), 20mm Z depth
      const ringShape = new THREE.Shape();
      ringShape.absarc(0, 0, mm(50), 0, Math.PI * 2, false);
      const ringHole = new THREE.Path();
      ringHole.absarc(0, 0, mm(40), 0, Math.PI * 2, true);
      ringShape.holes.push(ringHole);
      const ringGeo = new THREE.ExtrudeGeometry(ringShape, {
        depth: mm(20),
        bevelEnabled: false,
        curveSegments: 36,
      });
      ringGeo.translate(0, 0, -mm(10));

      // Ring-bearing vertical bars k=2, 5, 9, 12 split tangentially around lower yellow rings at y=765mm (715..815mm)
      const ringVertKs = new Set([2, 5, 9, 12]);
      const fullTopVertKs = new Set([1, 13]);
      // Ring centers from left post center (0..1730mm): 4 lower rings @ y=765 + 1 top center ring @ y=930
      const lowerRingOffsetsX = [315, 645, 1085, 1415];

      for (let b = 0; b < bays; b++) {
        const bayLeft = startX + b * baySpan;
        const cx = mm(bayLeft + baySpan / 2);

        // Top bay 40×20 flat bar lying flatwise (20H×40Z) at y=980..1000mm with 3mm clearance to each Ø80 post face
        createBoxMm(group, baySpan - 80 - 6, 20, 40, primaryMat, {
          x: cx,
          y: mm(990),
          name: 'top_flat_rail',
          label: '40×20 Top Flat Rail (flatwise 20H×40Z · 3mm clr to post)',
        });

        // Bottom panel 40×20 flat bar lying flatwise (20H×40Z) at y=90..110mm
        createBoxMm(group, panelOuterLen, 20, 40, primaryMat, {
          x: cx,
          y: mm(100),
          name: 'bot_rail',
          label: '40×20 Bottom Flat Rail (flatwise 20H×40Z · 90–110mm)',
        });

        // Side 20×40 vertical stiles (90..980mm) per H 2293 & H 2294 Section 3-3
        for (const s of [-1, 1]) {
          createBoxMm(group, 20, 890, 40, primaryMat, {
            x: cx + s * mm(panelOuterLen / 2 - 10),
            y: mm(535),
            name: 'panel_stile',
            label: '20×40 Side Stile Flat (H2294 · 90–980mm)',
          });
        }

        // Full-span 20×10 upper frieze bar (10H×20Z) at y=870..880mm across inner span (1530mm)
        createBoxMm(group, innerSpan, barThick, barDepthZ, primaryMat, {
          x: cx,
          y: mm(875),
          name: 'horiz_rail',
          label: '20×10 Upper Horizontal Flat Bar (870–880mm)',
        });

        // 13 internal 20×10 vertical bars at 110mm c/c
        for (let k = 1; k <= 13; k++) {
          const xMm = bayLeft + 100 + 110 * k - 5;
          if (ringVertKs.has(k)) {
            // Lower segment 110..715mm and upper segment 815..870mm meeting the ring OD tangentially
            createBoxMm(group, barThick, 605, barDepthZ, primaryMat, {
              x: mm(xMm),
              y: mm(412.5),
              name: 'wing_vert_bar',
              label: '20×10 Vertical Bar Lower (110–715mm)',
            });
            createBoxMm(group, barThick, 55, barDepthZ, primaryMat, {
              x: mm(xMm),
              y: mm(842.5),
              name: 'wing_vert_bar',
              label: '20×10 Vertical Bar Upper (815–870mm)',
            });
          } else {
            const yTop = fullTopVertKs.has(k) ? 980 : 870;
            const hMm = yTop - 110;
            createBoxMm(group, barThick, hMm, barDepthZ, primaryMat, {
              x: mm(xMm),
              y: mm(110 + hMm / 2),
              name: 'wing_vert_bar',
              label: `20×10 Vertical Bar (110–${yTop}mm)`,
            });
          }
        }

        // 4 lower RAL 1018 Yellow flat rings at y=765mm + twin 55mm horizontal connector stubs at y=760..770mm
        for (const ox of lowerRingOffsetsX) {
          addMesh(group, ringGeo, ringMat, {
            x: mm(bayLeft + ox),
            y: mm(765),
            name: 'ornamental_ring',
            label: 'Yellow Flat Circular Ring (RAL 1018 · H2293)',
            dimsMm: 'Ø100 OD × Ø80 ID × 20mm thk',
          });
          for (const s of [-1, 1]) {
            createBoxMm(group, 55, barThick, barDepthZ, primaryMat, {
              x: mm(bayLeft + ox + s * 77.5),
              y: mm(765),
              name: 'ring_horiz_stub',
              label: '20×10 Ring Connector Stub (55mm · y=760–770mm)',
            });
          }
        }

        // 1 center upper frieze RAL 1018 Yellow flat ring at (865, 930mm), tangent to y=880 & y=980 rails
        addMesh(group, ringGeo, ringMat, {
          x: mm(bayLeft + 865),
          y: mm(930),
          name: 'ornamental_ring_top',
          label: 'Upper Center Yellow Flat Ring (RAL 1018 · H2293)',
          dimsMm: 'Ø100 OD × Ø80 ID × 20mm thk',
        });
      }

      return {
        group,
        dimensionsMm: { length: totalL + 80, width: 80, height: 1000 },
        summary: `${bays} × 1730mm bay(s) · Type 11 (RAL 9017 Black + 5 × RAL 1018 Yellow rings/bay · H 2293/2294)`,
      };
    },
  },

  {
    id: 'h2295',
    drawingNo: 'H 2295 / H 2296',
    title: 'Type 12 Railing & End Panel',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2295.pdf',
    description: 'Architectural control railing (H 2295 / H 2296) with Ø35×3mm mill-finish S.S. top handrail, RAL 9017 black twin-flange 80×20 GMS posts, 40×15 perimeter frames, and full-height Ø16 black vertical bars wearing staggered 200/300mm Ø25 RAL 1036 gold/yellow sleeves.',
    specs: {
      steel: 'GMS Flats (80×20, 50×20, 40×15), Ø16 Rounds w/ Ø25 Sleeves, Ø35×3 SS Rail',
      concrete: 'Grade 20/20 (350×350×450mm footing, 250×250×10 plate)',
      finish: 'HDG + Powdercoat RAL 9017 Black & RAL 1036 Gold/Yellow; SS Mill Finish',
      notes: '1100mm height; 1620mm standard panel (H2295: 10 × Ø16 bars @ 110mm clr, dual-wave 5-high/5-low Ø25 sleeves) + optional 990mm End Panel (H2296: 5 × Ø16 bars @ 110mm clr, 5-high Ø25 sleeves).',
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

      // Circular-hole post-top plate per H 2295 Elevation & Section B-B:
      //   100W × 110H × 5mm thk plate inside twin-flange window (y=970..1080mm) with Ø85mm circular through-hole centered at y=1017.4mm
      const postHolePlateShape = new THREE.Shape();
      postHolePlateShape.moveTo(mm(-50), mm(970));
      postHolePlateShape.lineTo(mm(50), mm(970));
      postHolePlateShape.lineTo(mm(50), mm(1080));
      postHolePlateShape.lineTo(mm(-50), mm(1080));
      postHolePlateShape.closePath();
      const postTopHole = new THREE.Path();
      postTopHole.absarc(0, mm(1017.4), mm(42.5), 0, Math.PI * 2, true);
      postHolePlateShape.holes.push(postTopHole);
      const postHolePlateGeo = new THREE.ExtrudeGeometry(postHolePlateShape, {
        depth: mm(5),
        bevelEnabled: false,
        curveSegments: 36,
      });
      postHolePlateGeo.translate(0, 0, -mm(2.5));

      // Twin-flange GMS Posts per H 2295 Section A-A & B-B:
      //   Two 80×20 vertical flats (20X × 80Z) at x=±60mm (±50..±70), rising from -390mm (plate top) to 1100mm (1490mm tall)
      //   Top head has 50×20 bottom tie (950–970), 5mm Ø85-hole plate (970–1080), 80×20 top tie (1080–1100), and 150×90 crowned cap
      let curX = startX;
      for (let i = 0; i <= panelLens.length; i++) {
        const px = mm(curX);
        for (const s of [-1, 1]) {
          createBoxMm(group, 20, 1490, 80, mats.paintedBlack, {
            x: px + mm(s * 60),
            y: mm((-390 + 1100) / 2),
            name: 'post_flange',
            label: '80×20 GMS Twin Post Flange (H2295)',
          });
        }
        // Lower & mid 80×20 tie stiffeners
        for (const wy of [-320, 120, 545]) {
          createBoxMm(group, 100, 20, 80, mats.paintedBlack, {
            x: px,
            y: mm(wy),
            name: 'post_tie_plate',
            label: '80×20 GMS Post Tie Plate',
          });
        }
        // Post top window framing bars (H 2295 Section B-B): 50×20 bottom (950–970) & 80×20 top (1080–1100)
        createBoxMm(group, 100, 20, 50, mats.paintedBlack, {
          x: px,
          y: mm(960),
          name: 'post_head_bot_tie',
          label: '50×20 GMS Post Head Lower Tie (950–970mm)',
        });
        createBoxMm(group, 100, 20, 80, mats.paintedBlack, {
          x: px,
          y: mm(1090),
          name: 'post_head_top_tie',
          label: '80×20 GMS Post Head Upper Tie (1080–1100mm)',
        });
        // 5mm steel plate with Ø85mm circular through-hole
        addMesh(group, postHolePlateGeo, mats.paintedBlack, {
          x: px,
          y: 0,
          name: 'post_top_hole_plate',
          label: '5mm Post Head Plate w/ Ø85mm Circular Hole (H2295)',
          dimsMm: '100 × 110 × 5 mm · Ø85 mm hole at y=1017 mm',
        });
        // Crowned post top cap (150W × 90Z lip + pitched ridge peaking at ~1110mm)
        const capShape = new THREE.Shape();
        capShape.moveTo(mm(-75), mm(1100));
        capShape.lineTo(mm(75), mm(1100));
        capShape.lineTo(mm(75), mm(1105));
        capShape.lineTo(0, mm(1110));
        capShape.lineTo(mm(-75), mm(1105));
        capShape.closePath();
        const capGeo = new THREE.ExtrudeGeometry(capShape, { depth: mm(90), bevelEnabled: false });
        capGeo.translate(0, 0, -mm(45));
        addMesh(group, capGeo, mats.paintedBlack, {
          x: px,
          y: 0,
          name: 'post_top_cap',
          label: '150×90 Crowned Post Top Cap (H2295)',
        });
        // Panel side mounting lugs (40×40×15) connecting post outer face (±70) to panel side stile (±110)
        if (i > 0) {
          for (const ly of [120, 545, 970]) {
            createBoxMm(group, 40, 40, 15, mats.paintedBlack, {
              x: px - mm(90),
              y: mm(ly),
              name: 'panel_mount_lug',
              label: '40×40×15 Panel-to-Post Lug',
            });
          }
        }
        if (i < panelLens.length) {
          for (const ly of [120, 545, 970]) {
            createBoxMm(group, 40, 40, 15, mats.paintedBlack, {
              x: px + mm(90),
              y: mm(ly),
              name: 'panel_mount_lug',
              label: '40×40×15 Panel-to-Post Lug',
            });
          }
        }
        createConcreteFootingMm(group, 350, 350, 450, { w: 250, h: 10, d: 250, yOffsetFromBottom: 50 }, mats, { x: px, z: 0 });
        if (i < panelLens.length) curX += panelLens[i];
      }

      // Coaxial Ø25 RAL 1036 Gold/Yellow sleeve bands [bottomY, topY] above G.L. (exact H 2295 / H 2296 CAD vectors)
      // Bars 1..5 measured down from top rail y=950mm (gaps 150, 170, 40, 170, 240; lengths 300, 200, 300, 300, 200)
      const highWaveSleeves = [
        [500, 800], // k=1: top gap 150, len 300
        [580, 780], // k=2: top gap 170, len 200
        [610, 910], // k=3: top gap  40, len 300
        [480, 780], // k=4: top gap 170, len 300
        [510, 710], // k=5: top gap 240, len 200
      ];
      // Bars 6..10 measured up from bottom rail y=115mm (gaps 150, 170, 40, 170, 270; lengths 300, 200, 300, 300, 200)
      const lowWaveSleeves = [
        [265, 565], // k=6:  bot gap 150, len 300
        [285, 485], // k=7:  bot gap 170, len 200
        [155, 455], // k=8:  bot gap  40, len 300
        [285, 585], // k=9:  bot gap 170, len 300
        [385, 585], // k=10: bot gap 270, len 200
      ];

      // Build panels: H 2295 standard 1620mm panels + optional H 2296 990mm end panel
      curX = startX;
      for (let i = 0; i < panelLens.length; i++) {
        const len = panelLens[i];
        const isEndPanel = hasEnd && i === panelLens.length - 1;
        // Clear inner span between 40×15 vertical side stiles (stiles sit at 110..125 from each post CL)
        const innerLen = len - 250; // 1370mm (11×110 + 10×16) for H2295; 740mm (6×110 + 5×16) for H2296
        const cx = mm(curX + len / 2);

        // Per-panel Ø35×3 S.S. Top Handrail (y = 1065–1100mm, center = 1082.5mm) — stops at the 40×15 side stiles, does NOT extend into posts
        createCylMm(group, 17.5, 17.5, innerLen, mats.stainlessSteel, {
          x: cx,
          y: mm(1100 - 17.5),
          rz: Math.PI / 2,
          name: 'ss_handrail',
          label: 'Ø35×3 S.S. Top Handrail (Panel Span Only · H2295)',
          materialName: 'Stainless Steel Hollow Section (Mill Finish)',
        }, 20);

        // Panel perimeter 40×15 flats (Section C-C):
        //   Bottom flat: y = 100..115mm (15H × 40Z)
        //   Upper flat:  y = 950..965mm (15H × 40Z)
        createBoxMm(group, len - 220, 15, 40, mats.paintedBlack, {
          x: cx,
          y: mm(107.5),
          name: 'type12_bot_flat',
          label: '40×15 Bottom Panel Flat (100–115mm)',
        });
        createBoxMm(group, len - 220, 15, 40, mats.paintedBlack, {
          x: cx,
          y: mm(957.5),
          name: 'type12_top_flat',
          label: '40×15 Upper Panel Flat (950–965mm)',
        });

        // Side vertical 40×15 stiles (15X × 40Z) spanning 100..1100mm (H=1000mm) at ±(len/2 - 117.5)
        for (const s of [-1, 1]) {
          createBoxMm(group, 15, 1000, 40, mats.paintedBlack, {
            x: cx + s * mm(len / 2 - 117.5),
            y: mm(600),
            name: 'type12_side_stile',
            label: '40×15 Panel Side Stile (100–1100mm)',
          });
        }

        const sleeves = isEndPanel ? highWaveSleeves : [...highWaveSleeves, ...lowWaveSleeves];
        const innerLeft = curX + 125;

        sleeves.forEach(([yBot, yTop], idx) => {
          // 110mm clear spacing + 16mm bar diameter = 126mm c/c; first bar center = innerLeft + 110 + 8 = innerLeft + 118
          const bx = mm(innerLeft + 118 + idx * 126);

          // Continuous Ø16mm Black GMS vertical bar spanning inner height (115..950mm = 835mm)
          createCylMm(group, 8, 8, 835, mats.paintedBlack, {
            x: bx,
            y: mm((115 + 950) / 2),
            name: 'black_round_16',
            label: 'Ø16mm GMS Vertical Bar (RAL 9017 Black)',
          }, 12);

          // Coaxial Ø25mm RAL 1036 Gold/Yellow sleeve per DETAIL 'X' & SECTION D-D
          const sleeveLen = yTop - yBot;
          createCylMm(group, 12.5, 12.5, sleeveLen, mats.paintedYellow, {
            x: bx,
            y: mm((yBot + yTop) / 2),
            name: 'gold_sleeve_25',
            label: `Ø25mm GMS Sleeve (RAL 1036 · ${sleeveLen}mm)`,
            dimsMm: `Ø25 OD × ${sleeveLen} mm (y=${yBot}–${yTop}mm)`,
          }, 16);
        });

        curX += len;
      }

      return {
        group,
        dimensionsMm: { length: totalL + 150, width: 80, height: 1100 },
        summary: `${bays}×1620mm${hasEnd ? ' + 1×990mm end' : ''} · Ø35 SS handrail + Ø16/Ø25 staggered sleeves (H 2295/2296)`,
      };
    },
  },

  {
    id: 'h2297',
    drawingNo: 'H 2297 / H 2298 / H 2299',
    title: 'Type 13 Railing (High Visibility Panel)',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2297.pdf',
    description: 'High-visibility pedestrian control railing (H 2297 / H 2298 / H 2299) featuring twin-flange 80×20 GMS posts (140mm overall width) with Ø85mm circular void head plate and 150×90 crowned cap (RAL 9017 black), U-bracket M12 bolt connections, 4 horizontal 40×15 GMS flats (no vertical pickets for clear sightlines, RAL 1036 gold/yellow), and panel-span Ø35×3 mill-finish S.S. top handrail w/ neoprene sleeves.',
    specs: {
      steel: 'Twin 80×20 GMS Post Flanges + 50×20/80×20 Ties + 5mm Ø85-Hole Plate + 40×15 Panel Frame & 4 Rails + Ø35×3 S.S. Handrail',
      concrete: 'Grade 20/20 (350×350×450mm footing, 250×250×10 base plate @ 50mm above bottom)',
      finish: 'HDG + Powdercoat RAL 9017 Black (posts) / RAL 1036 Gold-Yellow (panels); S.S. Mill Finish; Neoprene Sleeves',
      notes: '1100mm height; 1500mm intermediate panel (1280mm outer panel width, 110mm to post CL) + optional 600mm end panel (380mm outer width). Vertical clear gaps: 100 | 15 | 270 | 15 | 265 | 15 | 270 | 15 | 100 | 35.',
    },
    params: [
      { key: 'bays', label: 'Intermediate Panels (1500mm)', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'panels' },
      { key: 'includeEndPanel', label: 'Include 600mm End Panel', type: 'toggle', default: true },
      { key: 'railColor', label: 'Panel Colour', type: 'select', options: [{ value: 'yellow', label: 'RAL 1036 Gold/Yellow (Standard)' }, { value: 'black', label: 'RAL 9017 Black' }], default: 'yellow' },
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
      const neopreneMat = new THREE.MeshStandardMaterial({
        color: 0x1a1d22,
        roughness: 0.85,
        metalness: 0.05,
        userData: { materialLabel: 'Neoprene Sleeve (H 2299 Detail Z)' },
      });

      // Shared Ø85mm circular-void post-top plate (H 2298 Detail 'Y' / H 2297 Section B-B):
      //   100W × 110H × 5mm thk plate inside twin-flange head window (y=970..1080mm) with Ø85mm circular void centered at y=1025mm
      const postHolePlateShape = new THREE.Shape();
      postHolePlateShape.moveTo(mm(-50), mm(970));
      postHolePlateShape.lineTo(mm(50), mm(970));
      postHolePlateShape.lineTo(mm(50), mm(1080));
      postHolePlateShape.lineTo(mm(-50), mm(1080));
      postHolePlateShape.closePath();
      const postTopHole = new THREE.Path();
      postTopHole.absarc(0, mm(1025), mm(42.5), 0, Math.PI * 2, true);
      postHolePlateShape.holes.push(postTopHole);
      const postHolePlateGeo = new THREE.ExtrudeGeometry(postHolePlateShape, {
        depth: mm(5),
        bevelEnabled: false,
        curveSegments: 36,
      });
      postHolePlateGeo.translate(0, 0, -mm(2.5));

      // Crowned 150×90 GMS cover cap (H 2298 Detail 'Y' & H 2299 Section E-E: 5mm lip, 5mm edge + 5mm crown peaking at 1110mm)
      const capShape = new THREE.Shape();
      capShape.moveTo(mm(-75), mm(1100));
      capShape.lineTo(mm(75), mm(1100));
      capShape.lineTo(mm(75), mm(1105));
      capShape.lineTo(0, mm(1110));
      capShape.lineTo(mm(-75), mm(1105));
      capShape.closePath();
      const capGeo = new THREE.ExtrudeGeometry(capShape, { depth: mm(90), bevelEnabled: false });
      capGeo.translate(0, 0, -mm(45));

      // Twin-flange GMS Posts per H 2297 Sections A-A, B-B & H 2298 Detail 'Y' (140mm overall: 20 + 100 + 20)
      let curX = startX;
      for (let i = 0; i <= panelLens.length; i++) {
        const px = mm(curX);
        // Twin 80×20 vertical outer flats (20X × 80Z) at x=±60mm, running -390..1100mm (1490mm tall)
        for (const s of [-1, 1]) {
          createBoxMm(group, 20, 1490, 80, mats.paintedBlack, {
            x: px + mm(s * 60),
            y: mm((-390 + 1100) / 2),
            name: 'post_flange',
            label: '80×20 GMS Twin Post Flange (H 2297/2298)',
          });
        }
        // Buried & lower/mid cross ties (H 2297 Section B-B: 50×20 @ 100..120, 80×20 @ 540..560, lower @ -320)
        createBoxMm(group, 100, 20, 80, mats.paintedBlack, {
          x: px,
          y: mm(-320),
          name: 'post_tie_buried',
          label: '80×20 GMS Post Base Tie Plate',
        });
        createBoxMm(group, 100, 20, 50, mats.paintedBlack, {
          x: px,
          y: mm(110),
          name: 'post_tie_bot',
          label: '50×20 GMS Post Lower Tie (100–120mm, H 2297)',
        });
        createBoxMm(group, 100, 20, 80, mats.paintedBlack, {
          x: px,
          y: mm(550),
          name: 'post_tie_mid',
          label: '80×20 GMS Post Mid Tie (540–560mm, H 2297)',
        });
        // Post head framing (H 2298 Detail 'Y', 150mm window y=950..1100mm)
        createBoxMm(group, 100, 20, 50, mats.paintedBlack, {
          x: px,
          y: mm(960),
          name: 'post_head_bot_tie',
          label: '50×20 GMS Post Head Lower Tie (950–970mm)',
        });
        createBoxMm(group, 100, 20, 80, mats.paintedBlack, {
          x: px,
          y: mm(1090),
          name: 'post_head_top_tie',
          label: '80×20 GMS Post Head Upper Tie (1080–1100mm)',
        });
        // 5mm steel plate w/ Ø85mm circular void through-hole
        addMesh(group, postHolePlateGeo, mats.paintedBlack, {
          x: px,
          y: 0,
          name: 'post_top_hole_plate',
          label: '5mm Post Head Plate w/ Ø85mm Circular Void (H 2298)',
          dimsMm: '100 × 110 × 5 mm · Ø85 mm void at y=1025 mm',
        });
        // 150×90 crowned GMS cover cap
        addMesh(group, capGeo, mats.paintedBlack, {
          x: px,
          y: 0,
          name: 'post_top_cap',
          label: '150×90 Crowned GMS Cover Cap (H 2298/2299)',
        });

        // H 2298 Detail 'Y' U-bracket + M12 bolt connections (spanning 40mm gap ±70..±110mm to panel side stiles)
        for (const sideDir of [-1, 1]) {
          if (sideDir === -1 && i === 0) continue;
          if (sideDir === 1 && i === panelLens.length) continue;
          const bx = px + mm(sideDir * 90);
          // View '1' lower U-bracket (35H × 80Z, 5mm thk) @ y=117.5mm
          createBoxMm(group, 40, 35, 5, mats.paintedBlack, { x: bx, y: mm(117.5), z: mm(37.5), name: 'u_bracket_low_f', label: "5mm U-Shape Bracket (View '1', H 2298)" });
          createBoxMm(group, 40, 35, 5, mats.paintedBlack, { x: bx, y: mm(117.5), z: mm(-37.5), name: 'u_bracket_low_b', label: "5mm U-Shape Bracket (View '1', H 2298)" });
          // View '2' upper & mid U-brackets (40H × 40Z, 3mm thk) @ y=550mm & y=970mm
          for (const by of [550, 970]) {
            createBoxMm(group, 40, 40, 3, mats.paintedBlack, { x: bx, y: mm(by), z: mm(21.5), name: 'u_bracket_f', label: "3mm U-Shape Bracket (View '2', H 2298)" });
            createBoxMm(group, 40, 40, 3, mats.paintedBlack, { x: bx, y: mm(by), z: mm(-21.5), name: 'u_bracket_b', label: "3mm U-Shape Bracket (View '2', H 2298)" });
            // M12 hex bolt (20mm from post flange face)
            createCylMm(group, 6, 6, 56, mats.galvanizedSteel, {
              x: px + mm(sideDir * 90),
              y: mm(by),
              rx: Math.PI / 2,
              name: 'm12_bolt',
              label: 'M12 Bolt (H 2298 Detail Y)',
            }, 6);
          }
          createCylMm(group, 6, 6, 88, mats.galvanizedSteel, {
            x: px + mm(sideDir * 90),
            y: mm(117.5),
            rx: Math.PI / 2,
            name: 'm12_bolt',
            label: 'M12 Bolt (H 2298 Detail Y)',
          }, 6);
        }

        createConcreteFootingMm(group, 350, 350, 450, { w: 250, h: 10, d: 250, yOffsetFromBottom: 50 }, mats, { x: px, z: 0 });
        if (i < panelLens.length) curX += panelLens[i];
      }

      // Panels per H 2297 Plan (1280mm outer width for 1500mm bay; 380mm outer width for 600mm end panel)
      // Vertical chain: 100 | 15 | 270 | 15 | 265 | 15 | 270 | 15 | 100 | 35 = 1100mm (NO vertical infill pickets!)
      curX = startX;
      for (let i = 0; i < panelLens.length; i++) {
        const len = panelLens[i];
        const outerPanelW = len - 220; // 1280mm (intermediate) or 380mm (end panel) per H 2297 Plan
        const innerSpan = outerPanelW - 30; // 1250mm or 350mm clear between 15mm-thick side stiles
        const cx = mm(curX + len / 2);

        // Panel-span Ø35×3 S.S. Top Handrail (y=1065..1100mm) — stops at side stiles, does NOT extend into post!
        createCylMm(group, 17.5, 17.5, innerSpan, mats.stainlessSteel, {
          x: cx,
          y: mm(1100 - 17.5),
          rz: Math.PI / 2,
          name: 'ss_handrail',
          label: 'Ø35×3 S.S. Top Handrail (Panel Span Only · H 2297/2299)',
          materialName: 'Stainless Steel Hollow Section (Mill Finish)',
        }, 20);

        // Neoprene sleeve collars at both handrail-to-stile ends (H 2299 Detail 'Z' / Section G-G)
        for (const s of [-1, 1]) {
          createCylMm(group, 20, 20, 12, neopreneMat, {
            x: cx + s * mm(innerSpan / 2 - 6),
            y: mm(1100 - 17.5),
            rz: Math.PI / 2,
            name: 'neoprene_sleeve',
            label: "Neoprene Sleeve (H 2299 Detail 'Z')",
          }, 18);
        }

        // 4 × 40×15 GMS horizontal flat rails (exact H 2297 heights: 100–115, 385–400, 665–680, 950–965)
        for (const [ry, lbl] of [
          [107.5, '40×15 Bottom Rail (100–115mm, H 2297)'],
          [392.5, '40×15 Lower-Mid Rail (385–400mm, H 2297)'],
          [672.5, '40×15 Upper-Mid Rail (665–680mm, H 2297)'],
          [957.5, '40×15 Top Rail (950–965mm, H 2297)'],
        ]) {
          createBoxMm(group, innerSpan, 15, 40, railMat, {
            x: cx,
            y: mm(ry),
            name: 'horiz_rail',
            label: lbl,
            dimsMm: `${innerSpan} × 40 × 15 mm`,
          });
        }

        // 2 × 40×15 vertical end stiles (15X × 40Z, spanning 100..1100mm = 1000mm tall per H 2297)
        for (const s of [-1, 1]) {
          createBoxMm(group, 15, 1000, 40, railMat, {
            x: cx + s * mm(outerPanelW / 2 - 7.5),
            y: mm(600),
            name: 'panel_stile',
            label: '40×15 Panel Side Stile (100–1100mm, H 2297)',
            dimsMm: '15 × 40 × 1000 mm',
          });
        }

        curX += len;
      }

      return {
        group,
        dimensionsMm: { length: totalL + 150, width: 90, height: 1110 },
        summary: `${bays}×1500mm${hasEnd ? ' + 1×600mm end' : ''} · Twin-flange Ø85 void posts + 4×40×15 rails + Ø35 SS rail`,
      };
    },
  },

  {
    id: 'h2310',
    drawingNo: 'H 2310',
    title: 'Type 14 Railing — For Guidance Purpose',
    category: 'Pedestrian & Control Railings',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2310.pdf',
    description: 'Cycle-track pedestrian guidance railing (H 2310) built from Ø76.1mm (DN 70) hot-dip galvanized J-bent tubes (1000mm high, R126 outer / R50 inner bends, 190mm drop beaks) paired with two dome-capped short posts per 798mm module (580mm directly under each beak + 654mm intermediate) on a continuous 300×300 strip footing.',
    specs: {
      steel: 'Grade S275 DN 70 G.I. Tube (Ø76.1×3mm), 50R M.S. Caps',
      concrete: 'Grade 20/20 (300×300 continuous strip footing + 798×150×5 plate)',
      finish: 'Hot-dip galvanized to GS Section 18 (Ground smooth)',
      notes: 'Per 798mm module: 76 (H=580 under beak) | 230 | 76 (H=654) | 230 | 76 (H=1000 tall leg) | 110 clr; 190mm beak (230mm clr to 580mm post), 270mm clr above 654mm post; 798×150×5 plate centered on 654mm post at -200mm.',
    },
    params: [
      { key: 'bays', label: 'Number of Modules (798mm)', type: 'range', min: 2, max: 5, step: 1, default: 3, unit: 'modules' },
      { key: 'trafficDir', label: 'Cycle Traffic Direction', type: 'select', options: [{ value: 'right', label: 'Left → Right' }, { value: 'left', label: 'Right → Left (H 2310 Elevation)' }], default: 'right' },
      { key: 'footpathType', label: 'Footpath Paving Allowance', type: 'select', options: [{ value: 0, label: 'Concrete Footpath (0 mm)' }, { value: -90, label: 'Block-Paved (-90 mm Footing)' }], default: 0 },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const mat = mats.galvanizedSteel;
      const bays = Number(params.bays);
      const dir = params.trafficDir === 'left' ? -1 : 1; // dir=-1 matches H 2310 drawing (beak points left)
      const pitch = 798; // 110 + 76 + 230 + 76 + 230 + 76 = 798mm
      const tubeOD = 76; // nominal DN 70 (76.1mm OD drawn as 76 in H 2310 chain dims)
      const tubeR = 38.05; // actual Ø76.1mm / 2
      const bendR = 88; // Outer R126 - 38mm = 88mm centerline bend radius (inner R50)
      const capRadius = 50;
      const capCosOff = Math.sqrt(capRadius * capRadius - tubeR * tubeR); // ~32.44mm
      const domeH = capRadius - capCosOff; // ~17.56mm dome protrusion
      const footOffsetMm = Number(params.footpathType || 0);
      const footTopY = mm(footOffsetMm);
      const plateBotMm = footOffsetMm - 200;
      const plateTopMm = plateBotMm + 5; // 5mm thk strip plate resting at -200mm below G.L.
      const topCenterY = 1000 - tubeR; // 961.95mm
      const beakTipY = 810 + domeH; // 827.56mm rim so downward 50R cap apex sits at 810mm (190mm drop)

      // Module array centered horizontally around x = 0 based on outer post faces
      // Within each 798mm module (local s = 0..798 along -dir from tall leg outer edge toward beak):
      //   Tall leg outer edge = 0, center = 38
      //   Short post #2 (H=654) center = 76 + 230 + 38 = 344
      //   Short post #1 (H=580, under beak) center = 76 + 230 + 76 + 230 + 38 = 650 (outer face = 688)
      //   Clear gap to next module tall leg = 110mm (688..798)
      // Base plate (798×150×5) extends 55mm past tall leg & short post #1 outer faces => centered on short post #2 (s=344)
      const steelSpanMm = (bays - 1) * pitch + 688; // outer post face to outer post face
      const footingLen = steelSpanMm + 300; // 150mm concrete margin at each end per H 2310

      // Continuous 300×300 Grade 20/20 concrete strip footing (3mm below surface to prevent z-fighting)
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

      // For dir = +1 (Left -> Right): tall leg is at module left edge, beak & 580 post point right (+x)
      // For dir = -1 (Right -> Left, H 2310 drawing): tall leg is at module right edge, beak & 580 post point left (-x)
      const outerStartX = -dir * (steelSpanMm / 2);

      for (let i = 0; i < bays; i++) {
        const modStart = outerStartX + dir * i * pitch;
        const xTall = modStart + dir * (tubeOD / 2); // 38mm from outer face
        const xShort654 = modStart + dir * 344; // 76 + 230 + 38
        const xShort580 = modStart + dir * 650; // 76 + 230 + 76 + 230 + 38 (aligned directly under beak)

        // Base strip M.S. plate (798 × 150 × 5) centered directly on middle 654mm short post (55mm overhang both ends)
        createBoxMm(group, pitch, 5, 150, mat, {
          x: mm(xShort654),
          y: mm(plateBotMm + 2.5),
          isFooting: true,
          name: 'strip_ms_plate',
          label: '798×150×5 Mild Steel Strip Plate (at -200mm)',
        });

        // J-bent DN 70 guidance rail (R126 outer / R50 inner, 190mm beak drop above 580mm short post)
        const railPath = makeRoundedBentTubePath(
          [
            [xTall, plateTopMm, 0],
            [xTall, topCenterY, 0],
            [xShort580, topCenterY, 0],
            [xShort580, beakTipY, 0],
          ],
          bendR
        );
        const railGeo = new THREE.TubeGeometry(railPath, 180, mm(tubeR), 18, false);
        addMesh(group, railGeo, mat, {
          name: `guidance_j_rail_${i}`,
          label: 'DN 70 J-Bent Guidance Rail (R126 / R50)',
          dimsMm: `Ø76.1 × 3 mm · H 1000 mm, Beak 190 mm`,
        });

        // Welded 50R cap seated flush on hanging beak tip (apex at 810mm, 230mm clear above 580mm post)
        createDomeCapMm(group, capRadius, tubeR, mat, {
          x: mm(xShort580),
          y: mm(beakTipY + 2 * capCosOff),
          rx: Math.PI,
          name: `beak_cap_${i}`,
          label: '50R Welded End Cap (apex at 810mm)',
        });

        // Two dome-capped DN 70 short posts per 798mm module per H 2310:
        //   1. 654mm middle short post (270mm clear below underside of top rail at 924mm)
        //   2. 580mm short post directly beneath hanging beak (230mm clear below beak apex at 810mm)
        for (const [xPost, topH, name, lbl] of [
          [xShort654, 654, `guidance_short_post_654_${i}`, 'DN 70 Short Guidance Post (654mm)'],
          [xShort580, 580, `guidance_short_post_580_${i}`, 'DN 70 Short Guidance Post (580mm under beak)'],
        ]) {
          const shaftTop = topH - domeH;
          createCylMm(group, tubeR, tubeR, shaftTop - plateTopMm, mat, {
            x: mm(xPost),
            y: mm((shaftTop + plateTopMm) / 2),
            name,
            label: lbl,
            dimsMm: `Ø76.1 × 3 mm · ${topH} mm above G.L.`,
          }, 18);
          createDomeCapMm(group, capRadius, tubeR, mat, {
            x: mm(xPost),
            y: mm(shaftTop),
            name: `${name}_dome`,
            label: '50R Dome-Shape Mild Steel Cap',
          });
        }
      }

      return {
        group,
        dimensionsMm: { length: footingLen, width: 300, height: 1000 },
        summary: `${bays} × 798mm module(s) · DN 70 J-rails + 654mm & 580mm dome posts (H 2310)`,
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
