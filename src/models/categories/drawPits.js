import * as THREE from 'three';
import { mm, addMesh, createBoxMm, createCylMm } from '../geometryHelpers.js';
import { createPitCoverLabelTexture } from '../materials.js';

/**
 * Helper: Rectangular hollow frame / wall ring centered at (x, y, z) in mm.
 */
function createHollowRingMm(parent, outerW, outerD, innerW, innerD, h, material, opts = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(mm(-outerW / 2), mm(-outerD / 2));
  shape.lineTo(mm(outerW / 2), mm(-outerD / 2));
  shape.lineTo(mm(outerW / 2), mm(outerD / 2));
  shape.lineTo(mm(-outerW / 2), mm(outerD / 2));
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(mm(-innerW / 2), mm(-innerD / 2));
  hole.lineTo(mm(innerW / 2), mm(-innerD / 2));
  hole.lineTo(mm(innerW / 2), mm(innerD / 2));
  hole.lineTo(mm(-innerW / 2), mm(innerD / 2));
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, { depth: mm(h), bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -mm(h / 2), 0);
  const mesh = addMesh(parent, geo, material, {
    ...opts,
    dimsMm: opts.dimsMm || `${outerW}×${outerD} (in ${innerW}×${innerD}) × ${h} mm`,
  });
  return mesh;
}

/**
 * Helper: Rectangular wall collar with a rounded-corner square recess pocket (for H 2162A frames).
 */
function createRoundedRecessRingMm(parent, outerW, outerD, recessSize, recessRad, h, material, opts = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(mm(-outerW / 2), mm(-outerD / 2));
  shape.lineTo(mm(outerW / 2), mm(-outerD / 2));
  shape.lineTo(mm(outerW / 2), mm(outerD / 2));
  shape.lineTo(mm(-outerW / 2), mm(outerD / 2));
  shape.closePath();

  shape.holes.push(createRoundedSquarePathMm(recessSize, recessRad, true));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: mm(h), bevelEnabled: false, curveSegments: 20 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -mm(h / 2), 0);
  return addMesh(parent, geo, material, {
    ...opts,
    dimsMm: opts.dimsMm || `${outerW}×${outerD} (recess ${recessSize}×${recessSize} R${recessRad}) × ${h} mm`,
  });
}

/**
 * Helper: Concrete slab with circular drain hole centered at (holeX, holeZ).
 */
function createSlabWithHoleMm(parent, w, d, h, holeDia, material, opts = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(mm(-w / 2), mm(-d / 2));
  shape.lineTo(mm(w / 2), mm(-d / 2));
  shape.lineTo(mm(w / 2), mm(d / 2));
  shape.lineTo(mm(-w / 2), mm(d / 2));
  shape.closePath();

  if (holeDia > 0) {
    const hole = new THREE.Path();
    hole.absarc(mm(opts.holeX || 0), mm(-(opts.holeZ || 0)), mm(holeDia / 2), 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, { depth: mm(h), bevelEnabled: false, curveSegments: 24 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -mm(h / 2), 0);
  const mesh = addMesh(parent, geo, material, {
    ...opts,
    dimsMm: opts.dimsMm || `${w}×${d}×${h} mm (Ø${holeDia} drain hole)`,
  });
  return mesh;
}

/**
 * Helper: Hollow UPVC or G.I. cable duct cylinder aligned along X or Z.
 */
function createHollowPipeMm(parent, idMm, odMm, lengthMm, material, opts = {}) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, mm(odMm / 2), 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, mm(idMm / 2), 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, { depth: mm(lengthMm), bevelEnabled: false, curveSegments: 24 });
  geo.translate(0, 0, -mm(lengthMm / 2));
  return addMesh(parent, geo, material, {
    ...opts,
    dimsMm: opts.dimsMm || `Ø${idMm} I.D. / Ø${odMm} O.D. × ${lengthMm} mm`,
  });
}

/**
 * Helper: Extruded R.S.J. I-beam (127×76×13.36 kg/m per H 2160A / H 2161A).
 */
function createRsjBeamMm(parent, lengthMm, material, opts = {}) {
  const h = 127;
  const w = 76;
  const tf = 7.6;
  const tw = 4.5;
  const s = new THREE.Shape();
  s.moveTo(mm(-w / 2), mm(-h / 2));
  s.lineTo(mm(w / 2), mm(-h / 2));
  s.lineTo(mm(w / 2), mm(-h / 2 + tf));
  s.lineTo(mm(tw / 2), mm(-h / 2 + tf));
  s.lineTo(mm(tw / 2), mm(h / 2 - tf));
  s.lineTo(mm(w / 2), mm(h / 2 - tf));
  s.lineTo(mm(w / 2), mm(h / 2));
  s.lineTo(mm(-w / 2), mm(h / 2));
  s.lineTo(mm(-w / 2), mm(h / 2 - tf));
  s.lineTo(mm(-tw / 2), mm(h / 2 - tf));
  s.lineTo(mm(-tw / 2), mm(-h / 2 + tf));
  s.lineTo(mm(-w / 2), mm(-h / 2 + tf));
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, { depth: mm(lengthMm), bevelEnabled: false });
  geo.translate(0, 0, -mm(lengthMm / 2));
  return addMesh(parent, geo, material, {
    ...opts,
    dimsMm: opts.dimsMm || `127×76×13.36 kg/m R.S.J. × ${lengthMm} mm`,
    materialName: 'Grade S275 Rolled Steel Joist (R.S.J.)',
  });
}

/**
 * Helper: Steel wire mesh grid (B385 / C283) embedded inside concrete-filled covers.
 */
function createMeshGridMm(parent, w, d, yCenterMm, pitchMm, wireDiaMm, material, name = 'cover_mesh') {
  const g = new THREE.Group();
  const nx = Math.max(2, Math.floor(w / pitchMm));
  const nz = Math.max(2, Math.floor(d / pitchMm));
  for (let i = 0; i <= nx; i++) {
    const x = -w / 2 + (w * i) / nx;
    createCylMm(g, wireDiaMm / 2, wireDiaMm / 2, d, material, {
      x: mm(x),
      y: mm(yCenterMm),
      rx: Math.PI / 2,
      name,
      label: 'B.S. 4483 Reinforcing Steel Mesh',
    }, 6);
  }
  for (let j = 0; j <= nz; j++) {
    const z = -d / 2 + (d * j) / nz;
    createCylMm(g, wireDiaMm / 2, wireDiaMm / 2, w, material, {
      y: mm(yCenterMm),
      z: mm(z),
      rz: Math.PI / 2,
      name,
      label: 'B.S. 4483 Reinforcing Steel Mesh',
    }, 6);
  }
  parent.add(g);
  return g;
}

/**
 * Helper: Thin horizontal label plate (e.g., "ATC" or "E&M") seated on top of a pit cover.
 */
function createLabelPlateMm(parent, text, w, d, yTopMm, { x = 0, z = 0, bgHex = '#2c3034', fgHex = '#e4e8ec', borderHex = '#484f57', matFallback } = {}) {
  const tex = createPitCoverLabelTexture({ text, bgHex, fgHex, borderHex, aspect: w / d });
  const mat = tex
    ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.25 })
    : matFallback;
  const geo = new THREE.PlaneGeometry(mm(w), mm(d));
  geo.rotateX(-Math.PI / 2);
  return addMesh(parent, geo, mat, {
    x: mm(x),
    y: mm(yTopMm + 0.6),
    z: mm(z),
    name: 'cover_label_panel',
    label: `Engraved / Cast Cover Label ("${text}")`,
    dimsMm: `${w} × ${d} mm`,
  });
}

/**
 * Helper: Rounded corner square shape for Heavy Duty C.I. Frame (H 2162A).
 */
function createRoundedSquarePathMm(sizeMm, radMm, isHole = false) {
  const hs = mm(sizeMm / 2);
  const r = Math.min(mm(radMm), hs * 0.9);
  const p = isHole ? new THREE.Path() : new THREE.Shape();
  p.moveTo(-hs + r, -hs);
  p.lineTo(hs - r, -hs);
  p.quadraticCurveTo(hs, -hs, hs, -hs + r);
  p.lineTo(hs, hs - r);
  p.quadraticCurveTo(hs, hs, hs - r, hs);
  p.lineTo(-hs + r, hs);
  p.quadraticCurveTo(-hs, hs, -hs, hs - r);
  p.lineTo(-hs, -hs + r);
  p.quadraticCurveTo(-hs, -hs, -hs + r, -hs);
  return p;
}

/**
 * Helper: "UFO / ringed-planet" keyhole void path centered at (cxMm, cyMm) in 2D shape coords.
 * Consists of a central circular bore (boreDia) crossed by a horizontal keyway slot (slotLen × slotW).
 * Wound clockwise (hole winding) so Shape.holes punches a clean void.
 */
function createUfoKeyholePathMm(cxMm, cyMm, boreDia = 20, slotLen = 45, slotW = 12, isHole = true, rotRad = 0) {
  const r = mm(boreDia / 2);
  const hl = mm(slotLen / 2);
  const hw = mm(Math.min(slotW / 2, boreDia / 2 - 0.5));
  const dx = Math.sqrt(Math.max(0, r * r - hw * hw));
  const theta = Math.asin(hw / r);
  const segs = 16;

  // Build CCW points first, then reverse for clockwise hole winding
  const pts = [];
  // Right slot end cap
  pts.push([hl, -hw], [hl, hw]);
  // Top-right intersection -> top arc -> top-left intersection
  for (let i = 0; i <= segs; i++) {
    const a = theta + ((Math.PI - 2 * theta) * i) / segs;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  // Left slot end cap
  pts.push([-hl, hw], [-hl, -hw]);
  // Bottom-left intersection -> bottom arc -> bottom-right intersection
  for (let i = 0; i <= segs; i++) {
    const a = Math.PI + theta + ((Math.PI - 2 * theta) * i) / segs;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }

  // Apply optional 2D rotation + translation
  const cos = Math.cos(rotRad);
  const sin = Math.sin(rotRad);
  const cx = mm(cxMm);
  const cy = mm(cyMm);
  const xform = ([px, py]) => [cx + px * cos - py * sin, cy + px * sin + py * cos];
  const ordered = isHole ? pts.slice().reverse() : pts;

  const p = isHole ? new THREE.Path() : new THREE.Shape();
  ordered.forEach((pt, idx) => {
    const [tx, ty] = xform(pt);
    if (idx === 0) p.moveTo(tx, ty);
    else p.lineTo(tx, ty);
  });
  p.closePath();
  return p;
}

/**
 * Helper: Stadium oval keyhole slot path (e.g. 45×22 R11 per H 2169B).
 */
function createOvalKeyholePathMm(cxMm, cyMm, slotLen = 45, slotW = 22, isHole = true) {
  const r = mm(slotW / 2);
  const flat = mm(Math.max(0, slotLen / 2 - slotW / 2));
  const segs = 12;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / segs;
    pts.push([flat + r * Math.cos(a), r * Math.sin(a)]);
  }
  for (let i = 0; i <= segs; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / segs;
    pts.push([-flat + r * Math.cos(a), r * Math.sin(a)]);
  }
  const cx = mm(cxMm);
  const cy = mm(cyMm);
  const ordered = isHole ? pts.slice().reverse() : pts;
  const p = isHole ? new THREE.Path() : new THREE.Shape();
  ordered.forEach(([px, py], idx) => {
    if (idx === 0) p.moveTo(cx + px, cy + py);
    else p.lineTo(cx + px, cy + py);
  });
  p.closePath();
  return p;
}

/**
 * Helper: Recessed UFO keyhole bezel plate (punched 3D hole + dark interior void backing) seated horizontally at yTopMm.
 */
function createKeyholeAssemblyMm(parent, material, mats, {
  xMm = 0,
  yTopMm = 0,
  zMm = 0,
  outerW = 70,
  outerD = 70,
  outerRound = true,
  boreDia = 20,
  slotLen = 45,
  slotW = 12,
  bezelH = 6,
  oval = false,
  rotRad = 0,
  name = 'keyhole_bezel',
  label = 'UFO Keyhole Lifting Void (Ø20 + 12mm slide slot)',
} = {}) {
  const g = new THREE.Group();
  g.position.set(mm(xMm), mm(yTopMm), mm(zMm));

  // Matte pitch-dark cavity floor just above cover surface so the punched void always reads deep & hollow
  const voidMat = new THREE.MeshStandardMaterial({
    color: 0x090b0d,
    roughness: 0.98,
    metalness: 0.0,
  });
  const voidShape = oval
    ? createOvalKeyholePathMm(0, 0, slotLen, slotW, false)
    : createUfoKeyholePathMm(0, 0, boreDia, slotLen, slotW, false, rotRad);
  const voidGeo = new THREE.ShapeGeometry(voidShape);
  voidGeo.rotateX(-Math.PI / 2);
  addMesh(g, voidGeo, voidMat, {
    y: mm(0.4),
    name: `${name}_void`,
    label: `${label} (Hollow Void)`,
    dimsMm: oval ? `${slotLen} × ${slotW} mm oval` : `Ø${boreDia} bore + ${slotLen} × ${slotW} mm slot`,
  });

  // Outer bezel plate with punched keyhole void rising bezelH above the void floor
  const outer = new THREE.Shape();
  if (outerRound) {
    outer.absarc(0, 0, mm(outerW / 2), 0, Math.PI * 2, false);
  } else {
    outer.moveTo(mm(-outerW / 2), mm(-outerD / 2));
    outer.lineTo(mm(outerW / 2), mm(-outerD / 2));
    outer.lineTo(mm(outerW / 2), mm(outerD / 2));
    outer.lineTo(mm(-outerW / 2), mm(outerD / 2));
    outer.closePath();
  }
  outer.holes.push(
    oval
      ? createOvalKeyholePathMm(0, 0, slotLen, slotW, true)
      : createUfoKeyholePathMm(0, 0, boreDia, slotLen, slotW, true, rotRad)
  );
  const bezelGeo = new THREE.ExtrudeGeometry(outer, { depth: mm(bezelH), bevelEnabled: false, curveSegments: 24 });
  bezelGeo.rotateX(-Math.PI / 2);
  addMesh(g, bezelGeo, material, {
    y: mm(0.2),
    name,
    label,
    dimsMm: oval ? `${slotLen} × ${slotW} mm oval slot` : `Ø${boreDia} + ${slotLen} × ${slotW} mm UFO slot`,
  });

  parent.add(g);
  return g;
}

/**
 * Reusable Assembly: H 2162A Heavy Duty Cast Iron Cover & Frame (746×746×100mm, 600×600 clear opening).
 * Detailed per SECTION G-G, SECTION H-H, DETAIL 'Y', and SECTION J-J:
 *   - 40 | 20 | 40 stepped frame profile with undercut web, exterior stiffening ribs & 100×100×30 corner fixing pads
 *   - Raised machined inner bearing ledge (y = -40..-35mm) + chamfered mouth
 *   - 676×676 ribbed cover with 9×9 exact 25×25 raised stud grid, 160×160×50 central box, cross & diagonal ribs
 * Top surface sits at y = 0mm (plus lidOffsetMm for the cover).
 */
function buildHeavyDutyCoverH2162(parent, mats, { topY = 0, lidOffsetMm = 0, labelText = 'ATC', x = 0, z = 0 } = {}) {
  const root = new THREE.Group();
  root.position.set(x, topY, z);

  // Subtle machined-steel tone for machined bearing seats & fixing pads (contrasts with sand-cast body)
  const machinedMat = mats.galvanizedSteel;

  // 1. Lower outer flange rim (y = -100..-80mm, 20mm thk): 746×746 R143 outer, 676×676 R108 inner
  const botFlangeShape = createRoundedSquarePathMm(746, 143, false);
  botFlangeShape.holes.push(createRoundedSquarePathMm(676, 108, true));
  const botFlangeGeo = new THREE.ExtrudeGeometry(botFlangeShape, { depth: mm(20), bevelEnabled: false, curveSegments: 24 });
  botFlangeGeo.rotateX(-Math.PI / 2);
  botFlangeGeo.translate(0, -mm(100), 0);
  addMesh(root, botFlangeGeo, mats.castIron, {
    name: 'hd_ci_frame_base_flange',
    label: 'H 2162A Lower Cast-Iron Base Flange (746×746)',
    dimsMm: '746 × 746 × 20 thk mm',
  });

  // 2. Inner lower vertical skirt wall defining 600×600 R100 clear opening (y = -100..-60mm, 40mm H)
  const innerSkirtShape = createRoundedSquarePathMm(626, 113, false);
  innerSkirtShape.holes.push(createRoundedSquarePathMm(600, 100, true));
  const innerSkirtGeo = new THREE.ExtrudeGeometry(innerSkirtShape, { depth: mm(40), bevelEnabled: false, curveSegments: 24 });
  innerSkirtGeo.rotateX(-Math.PI / 2);
  innerSkirtGeo.translate(0, -mm(100), 0);
  addMesh(root, innerSkirtGeo, mats.castIron, {
    name: 'hd_ci_frame_inner_skirt',
    label: 'H 2162A Inner Throat Wall (600×600 R100)',
    dimsMm: '626 / 600 opening × 40 mm H',
  });

  // 3. Recessed horizontal web / seating shelf (y = -60..-40mm, 20mm thk per DETAIL 'Y' 40|20|40)
  const shelfShape = createRoundedSquarePathMm(746, 143, false);
  shelfShape.holes.push(createRoundedSquarePathMm(600, 100, true));
  const shelfGeo = new THREE.ExtrudeGeometry(shelfShape, { depth: mm(20), bevelEnabled: false, curveSegments: 24 });
  shelfGeo.rotateX(-Math.PI / 2);
  shelfGeo.translate(0, -mm(60), 0);
  addMesh(root, shelfGeo, mats.castIron, {
    name: 'hd_ci_frame_shelf',
    label: 'H 2162A Frame Mid Web & Seating Shelf (20mm)',
    dimsMm: '746 × 746 (600 opening) × 20 mm thk',
  });

  // 4. Machined bearing seat ring (y = -40..-35mm, 5mm raised close-contact ledge per SECTION H-H)
  const seatShape = createRoundedSquarePathMm(686, 113, false);
  seatShape.holes.push(createRoundedSquarePathMm(616, 104, true));
  const seatGeo = new THREE.ExtrudeGeometry(seatShape, { depth: mm(5), bevelEnabled: false, curveSegments: 24 });
  seatGeo.rotateX(-Math.PI / 2);
  seatGeo.translate(0, -mm(40), 0);
  addMesh(root, seatGeo, machinedMat, {
    name: 'hd_ci_machined_seat',
    label: 'Machined Cover Bearing Face (H 2162A Sec. H-H)',
    dimsMm: '686 / 616 × 5 mm machined ledge',
  });

  // 5. Upper outer collar wall (y = -40..0mm, 30mm wide: 746×746 R143 outer, 686×686 R113 inner)
  const wallShape = createRoundedSquarePathMm(746, 143, false);
  wallShape.holes.push(createRoundedSquarePathMm(686, 113, true));
  const wallGeo = new THREE.ExtrudeGeometry(wallShape, { depth: mm(35), bevelEnabled: false, curveSegments: 24 });
  wallGeo.rotateX(-Math.PI / 2);
  wallGeo.translate(0, -mm(40), 0);
  addMesh(root, wallGeo, mats.castIron, {
    name: 'hd_ci_frame_wall',
    label: 'H 2162A Upper Outer Frame Collar (30mm wall)',
    dimsMm: '746 × 746 (686 pocket) × 40 mm H',
  });

  // Top chamfered lip (y = -5..0mm, 5mm wider inner bevel per SECTION H-H)
  const lipShape = createRoundedSquarePathMm(746, 143, false);
  lipShape.holes.push(createRoundedSquarePathMm(696, 118, true));
  const lipGeo = new THREE.ExtrudeGeometry(lipShape, { depth: mm(5), bevelEnabled: false, curveSegments: 24 });
  lipGeo.rotateX(-Math.PI / 2);
  lipGeo.translate(0, -mm(5), 0);
  addMesh(root, lipGeo, mats.castIron, {
    name: 'hd_ci_frame_top_lip',
    label: 'H 2162A Chamfered Top Frame Rim (5mm lip)',
  });

  // 6. Exterior & underside stiffening gusset ribs between base flange & upper collar (4 per side)
  const ribPositions = [-200, -70, 70, 200];
  for (const offset of ribPositions) {
    for (const s of [-1, 1]) {
      // Along X walls (±325mm)
      createBoxMm(root, 44, 24, 14, mats.castIron, {
        x: mm(s * 340),
        y: -mm(70),
        z: mm(offset),
        name: 'hd_ci_frame_rib',
        label: 'Cast-Iron Frame Web Gusset Rib',
      });
      // Along Z walls (±325mm)
      createBoxMm(root, 14, 24, 44, mats.castIron, {
        x: mm(offset),
        y: -mm(70),
        z: mm(s * 340),
        name: 'hd_ci_frame_rib',
        label: 'Cast-Iron Frame Web Gusset Rib',
      });
    }
  }

  // 7. Four thickened 100×100×30mm corner fixing pads at bottom of frame (machined flat per H 2162A PLAN)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      createBoxMm(root, 96, 30, 96, mats.castIron, {
        x: mm(sx * 320),
        y: -mm(85),
        z: mm(sz * 320),
        name: 'hd_ci_corner_pad',
        label: '100×100×30 Thick Corner Fixing Pad',
      });
      createBoxMm(root, 96, 2, 96, machinedMat, {
        x: mm(sx * 320),
        y: -mm(99),
        z: mm(sz * 320),
        name: 'hd_ci_corner_pad_face',
        label: 'Machined Corner Fixing Pad Face',
      });
    }
  }

  // 8. Twin inner frame keyhole reinforcement pockets (x = ±310mm, z = 0)
  for (const s of [-1, 1]) {
    createBoxMm(root, 32, 32, 125, mats.castIron, {
      x: mm(s * 326),
      y: -mm(68),
      name: 'hd_ci_key_pocket_rib',
      label: 'Keyhole Frame Reinforcement Pocket (125mm)',
    });
  }

  // Cover group (removable/explodable) — rests flush on machined seat at y = -35mm
  const lid = new THREE.Group();
  lid.position.y = mm(lidOffsetMm);

  // Main cover body plate: 676×676 R108 (y = -35..-5mm, 30mm thk) with real punched UFO keyhole voids at x=±270, z=0
  // Note: slot aligned along Z (rotRad=PI/2) or X (rotRad=0) matching PLAN OF KEY HOLE (horizontal key slide)
  const covBase = createRoundedSquarePathMm(676, 108, false);
  for (const s of [-1, 1]) {
    covBase.holes.push(createUfoKeyholePathMm(s * 270, 0, 20, 45, 12, true, 0));
  }
  const covGeo = new THREE.ExtrudeGeometry(covBase, { depth: mm(30), bevelEnabled: false, curveSegments: 24 });
  covGeo.rotateX(-Math.PI / 2);
  covGeo.translate(0, -mm(35), 0);
  addMesh(lid, covGeo, mats.castIron, {
    name: 'hd_ci_cover_plate',
    label: 'H 2162A Heavy Duty C.I. Cover Plate (676×676)',
    dimsMm: '676 × 676 × 30 mm thk',
  });

  // Machined underside bearing contact strip around outer perimeter of cover (y = -35.5..-33.5mm)
  const covSeatShape = createRoundedSquarePathMm(674, 107, false);
  covSeatShape.holes.push(createRoundedSquarePathMm(622, 102, true));
  const covSeatGeo = new THREE.ExtrudeGeometry(covSeatShape, { depth: mm(2), bevelEnabled: false, curveSegments: 24 });
  covSeatGeo.rotateX(-Math.PI / 2);
  covSeatGeo.translate(0, -mm(35.5), 0);
  addMesh(lid, covSeatGeo, machinedMat, {
    name: 'hd_ci_cover_machined_seat',
    label: 'Machined Cover Underside Bearing Face',
  });

  // Underside stiffening ribs inside 600×600 clear opening (SECTION G-G: 160mm central box 50mm deep + ribs)
  createHollowRingMm(lid, 550, 550, 510, 510, 35, mats.castIron, {
    y: -mm(52.5),
    name: 'hd_ci_cover_rib',
    label: 'C.I. Cover Outer Underside Rib (35mm deep)',
  });
  createHollowRingMm(lid, 160, 160, 120, 120, 50, mats.castIron, {
    y: -mm(60),
    name: 'hd_ci_cover_center_box',
    label: '160×160×50 Central Stiffening Box (Sec. G-G)',
  });
  createBoxMm(lid, 550, 35, 25, mats.castIron, {
    y: -mm(52.5),
    name: 'hd_ci_cover_rib_cross',
    label: 'C.I. Cover Cross Rib (25mm)',
  });
  createBoxMm(lid, 25, 35, 550, mats.castIron, {
    y: -mm(52.5),
    name: 'hd_ci_cover_rib_cross',
    label: 'C.I. Cover Cross Rib (25mm)',
  });
  for (const ang of [Math.PI / 4, -Math.PI / 4]) {
    createBoxMm(lid, 640, 28, 20, mats.castIron, {
      y: -mm(49),
      ry: ang,
      name: 'hd_ci_cover_rib_diag',
      label: 'C.I. Cover Diagonal Rib',
    });
  }

  // Exact 9×9 grid of 25×25×5mm raised anti-skid studs (45+25=70mm pitch, R108 rounded corner crop)
  const pitch = 70;
  for (let gx = -4; gx <= 4; gx++) {
    for (let gz = -4; gz <= 4; gz++) {
      const sx = gx * pitch;
      const sz = gz * pitch;
      // Crop corners cleanly inside R108 rounded boundary (inner square center at ±230mm)
      const cx = Math.max(0, Math.abs(sx) - 210);
      const cz = Math.max(0, Math.abs(sz) - 210);
      if (Math.hypot(cx, cz) > 98) continue;
      // Leave clean zones for twin 160×90 label panels at z=±210, x=0
      if (Math.abs(sx) <= 85 && (Math.abs(sz + 210) <= 50 || Math.abs(sz - 210) <= 50)) continue;
      // Leave keyholes at x=±270, z=0
      if (Math.abs(Math.abs(sx) - 270) < 42 && Math.abs(sz) < 35) continue;
      createBoxMm(lid, 25, 5, 25, mats.castIron, {
        x: mm(sx),
        y: -mm(2.5),
        z: mm(sz),
        name: 'hd_ci_stud',
        label: '25×25 Raised Anti-Skid Stud',
      });
    }
  }

  // Twin 160×90 label panels ('ATC' on one side, contract plaque on opposite)
  createLabelPlateMm(lid, labelText, 160, 90, -5, { z: -210, bgHex: '#2e3338', fgHex: '#e2e6ea', matFallback: mats.darkSteel });
  createLabelPlateMm(lid, 'HyD 2162A', 160, 90, -5, { z: 210, bgHex: '#2e3338', fgHex: '#cfd5dc', matFallback: mats.darkSteel });

  // Twin Ø20 + 12×45mm UFO keyhole through-voids & underside lifting chambers (Section J-J)
  for (const s of [-1, 1]) {
    // Hollow underside chamber box (65×125 outer, Ø45 internal bore per Section J-J)
    const chShape = new THREE.Shape();
    chShape.moveTo(mm(-32.5), mm(-62.5));
    chShape.lineTo(mm(32.5), mm(-62.5));
    chShape.lineTo(mm(32.5), mm(62.5));
    chShape.lineTo(mm(-32.5), mm(62.5));
    chShape.closePath();
    const chHole = new THREE.Path();
    chHole.absarc(0, 0, mm(22.5), 0, Math.PI * 2, true);
    chShape.holes.push(chHole);
    const chGeo = new THREE.ExtrudeGeometry(chShape, { depth: mm(28), bevelEnabled: false, curveSegments: 20 });
    chGeo.rotateX(-Math.PI / 2);
    chGeo.translate(0, -mm(63), 0);
    addMesh(lid, chGeo, mats.castIron, {
      x: mm(s * 270),
      name: 'keyhole_under_boss',
      label: 'Keyhole Underside Ø45 Chamber (Sec. J-J)',
    });
    // Subtle raised cast collar rim framing the real through-void on the top face (y = -5..0mm)
    const rimShape = new THREE.Shape();
    rimShape.absarc(0, 0, mm(30), 0, Math.PI * 2, false);
    rimShape.holes.push(createUfoKeyholePathMm(0, 0, 20, 45, 12, true, 0));
    const rimGeo = new THREE.ExtrudeGeometry(rimShape, { depth: mm(3), bevelEnabled: false, curveSegments: 24 });
    rimGeo.rotateX(-Math.PI / 2);
    addMesh(lid, rimGeo, mats.darkSteel, {
      x: mm(s * 270),
      y: -mm(5),
      name: 'keyhole_ufo_rim',
      label: 'H 2162A UFO Keyhole Collar (Ø20 + 12×45mm slot)',
      dimsMm: 'Ø20 bore + 45 × 12 mm horizontal slide slot',
    });
  }

  root.add(lid);
  parent.add(root);
  return root;
}

/**
 * Reusable Assembly: H 2180A Light Duty C.I. Cover with Concrete Filling & Frame (724×724×139mm, 612×612 opening).
 */
function buildLightDutyCoverH2180(parent, mats, { topY = 0, lidOffsetMm = 0, labelText = 'ATC', x = 0, z = 0 } = {}) {
  const root = new THREE.Group();
  root.position.set(x, topY, z);

  // Frame base seating flange: 724×724 outer, 612×612 opening, 25mm base + 114mm upper collar (139mm total H per DETAIL 'Z')
  createHollowRingMm(root, 724, 724, 612, 612, 25, mats.castIron, {
    y: -mm(139 - 12.5),
    name: 'ld_ci_frame_base',
    label: 'H 2180A Light Duty C.I. Frame Seating Flange',
  });
  createHollowRingMm(root, 724, 724, 692, 692, 114, mats.castIron, {
    y: -mm(57),
    name: 'ld_ci_frame_wall',
    label: 'H 2180A Light Duty C.I. Frame Collar (139mm H)',
  });

  // Cover group (683×683×82mm concrete-filled cast-iron tray)
  const lid = new THREE.Group();
  lid.position.y = mm(lidOffsetMm);

  // Outer C.I. tray walls (683×683 outer, 587×587 inner recess = 48mm cast edge)
  createHollowRingMm(lid, 683, 683, 587, 587, 82, mats.castIron, {
    y: -mm(41),
    name: 'ld_ci_cover_rim',
    label: 'H 2180A Cast-Iron Tray Cover Rim (683×683×82)',
  });
  // Bottom cast iron floor plate (17mm thk)
  createBoxMm(lid, 620, 17, 620, mats.castIron, {
    y: -mm(73.5),
    name: 'ld_ci_cover_base',
    label: 'H 2180A Cover Base Plate',
  });
  // Grade 30/20 concrete filling (587×587×65mm) — semi-transparent via concrete slider to show B385 mesh!
  const concFill = createBoxMm(lid, 587, 65, 587, mats.concreteExposed, {
    y: -mm(32.5),
    name: 'ld_cover_concrete_fill',
    label: 'Grade 30/20 Concrete Cover Filling',
    materialName: 'Grade 30/20 Concrete Filling',
  });

  // B.S. 4483 Ref. B385 steel mesh at mid depth
  createMeshGridMm(lid, 540, 540, -32, 100, 6, mats.rebarSteel, 'b385_mesh');

  // Twin Ø77 cast-iron keyhole bezels with Ø20 + 12×45mm UFO keyhole void (H 2180A DETAILS OF KEY HOLE)
  for (const s of [-1, 1]) {
    createKeyholeAssemblyMm(lid, mats.castIron, mats, {
      xMm: s * 240,
      yTopMm: 0,
      zMm: 0,
      outerW: 77,
      outerRound: true,
      boreDia: 20,
      slotLen: 45,
      slotW: 12,
      bezelH: 4,
      name: 'ld_keyhole_ufo',
      label: 'H 2180A UFO Keyhole (Ø77 boss · Ø20 + 12×45mm slot)',
    });
  }

  // Embossed 'ATC' label
  createLabelPlateMm(lid, labelText, 180, 72, 0, { z: -215, bgHex: '#929692', fgHex: '#25292d', borderHex: '#6c706c', matFallback: mats.concreteExposed });

  root.add(lid);
  parent.add(root);
  return root;
}

/**
 * Reusable Assembly: Pressed-angle M.S. Frame (78×53×3mm) + Concrete-filled tapered Cover (H 2166B / H 2183B / H 2168A-2169B).
 */
function buildPressedAngleCoverAssembly(parent, mats, {
  clearW,
  clearD,
  frameH = 78,
  coverH = 75,
  labelText = 'E&M',
  topY = 0,
  lidOffsetMm = 0,
  meshLabel = 'B.S. 4483 Ref. No. B385 Mesh',
  tripleKeyhole = false,
  x = 0,
  z = 0,
} = {}) {
  const root = new THREE.Group();
  root.position.set(x, topY, z);
  const flange = 53;
  const outerW = clearW + 2 * flange;
  const outerD = clearD + 2 * flange;
  const innerRimW = clearW + 2 * 50;
  const innerRimD = clearD + 2 * 50;

  // Pressed angle frame base flange (3mm thk resting at -frameH) + 3mm upright wall
  createHollowRingMm(root, outerW, outerD, clearW, clearD, 3, mats.galvanizedSteel, {
    y: -mm(frameH - 1.5),
    name: 'ms_angle_frame_flange',
    label: `78×53×3 M.S. Pressed Angle Frame Base (${outerW}×${outerD})`,
  });
  createHollowRingMm(root, outerW, outerD, innerRimW, innerRimD, frameH, mats.galvanizedSteel, {
    y: -mm(frameH / 2),
    name: 'ms_angle_frame_wall',
    label: '78×53×3 M.S. Pressed Angle Frame Wall',
  });

  // Cover tray (5mm smaller than frame pocket on each side for clean fit)
  const covW = innerRimW - 11;
  const covD = innerRimD - 11;
  const lid = new THREE.Group();
  lid.position.y = mm(lidOffsetMm);

  createHollowRingMm(lid, covW, covD, covW - 6, covD - 6, coverH, mats.galvanizedSteel, {
    y: -mm(coverH / 2),
    name: 'ms_cover_rim',
    label: `3mm M.S. Pressed Tray Cover Rim (${covW}×${covD}×${coverH})`,
  });
  createBoxMm(lid, covW - 6, 3, covD - 6, mats.galvanizedSteel, {
    y: -mm(coverH - 1.5),
    name: 'ms_cover_bottom',
    label: '3mm M.S. Cover Bottom Plate',
  });

  const concFill = createBoxMm(lid, covW - 8, coverH - 3, covD - 8, mats.concreteExposed, {
    y: -mm((coverH - 3) / 2),
    name: 'cover_concrete_fill',
    label: 'Grade 30/20 Concrete Cover Filling',
    materialName: 'Grade 30/20 Concrete Filling',
  });

  createMeshGridMm(lid, covW - 40, covD - 40, -coverH / 2, 100, 6, mats.rebarSteel, 'b385_mesh');
  // Update mesh metadata label
  lid.traverse((o) => {
    if (o.name === 'b385_mesh') o.userData.label = meshLabel;
  });

  // Keyhole plate(s) per Detail 'X' (H 2165B UFO keyhole) or triple oval keyholes (H 2169B)
  if (tripleKeyhole) {
    for (const [kx, kz] of [[0, -covD / 2 + 55], [0, covD / 2 - 55], [covW / 2 - 55, 0]]) {
      createKeyholeAssemblyMm(lid, mats.galvanizedSteel, mats, {
        xMm: kx,
        yTopMm: 0,
        zMm: kz,
        outerW: 66,
        outerD: 46,
        outerRound: false,
        slotLen: 45,
        slotW: 22,
        bezelH: 4,
        oval: true,
        name: 'keyhole_oval',
        label: 'H 2169B Oval Keyhole Slot (45×22 R11)',
      });
    }
  } else {
    createKeyholeAssemblyMm(lid, mats.galvanizedSteel, mats, {
      xMm: 0,
      yTopMm: 0,
      zMm: Math.min(covD * 0.16, 40),
      outerW: 100,
      outerD: 100,
      outerRound: false,
      boreDia: 20,
      slotLen: 45,
      slotW: 12,
      bezelH: 4,
      name: 'keyhole_ufo_plate',
      label: "100×100×6 M.S. Plate w/ UFO Keyhole (H 2165 Detail 'X')",
    });
  }

  createLabelPlateMm(
    lid,
    labelText,
    Math.min(covW * 0.52, 180),
    Math.min(covD * 0.28, 72),
    0,
    { z: -covD * 0.22, bgHex: '#929692', fgHex: '#25292d', borderHex: '#6c706c', matFallback: mats.concreteExposed }
  );

  root.add(lid);
  parent.add(root);
  return root;
}

export const DRAW_PIT_MODELS = [
  {
    id: 'h2159b',
    drawingNo: 'H 2159B / H 2158A',
    title: 'ATC Single Concrete Draw/Jointing Chamber',
    category: 'Roadside Infrastructure & Pits',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2159b.pdf',
    description: 'Standard single concrete draw/jointing chamber (600×600 internal, 900×900 outer, depth ≤850mm) with 1:3 mortar bedding, Ø100 I.D. cable ducts, Ø50 floor drain hole, selectable H 2180A light-duty or H 2162A heavy-duty C.I. cover, and optional H 2158A spur duct assembly.',
    specs: {
      steel: 'UPVC/G.I. Ø100 I.D. Cable Ducts (max 8 Nos.) + C.I. Cover & Frame',
      concrete: 'Grade 20/20 Walls (150mm) & Base (200mm, 10mm fall); 1:3 Mortar Bedding',
      finish: 'Heavy Duty C.I. (H 2162A) or Concrete-Filled Light Duty C.I. (H 2180A)',
      notes: 'Use the Concrete transparency slider to inspect inside ducts, floor drain hole, and mortar collar.',
    },
    params: [
      { key: 'chamberDepth', label: 'Internal Chamber Depth', type: 'range', min: 450, max: 850, step: 50, default: 750, unit: 'mm' },
      { key: 'coverType', label: 'Cover & Location', type: 'select', options: [{ value: 'footway', label: 'Footway — Light Duty C.I. (H 2180A)' }, { value: 'carriageway', label: 'Carriageway — Heavy Duty C.I. (H 2162A)' }], default: 'footway' },
      { key: 'ductCount', label: 'Ø100 Ducts per Side', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'ducts' },
      { key: 'includeSpur', label: 'Include H 2158A Spur Duct', type: 'toggle', default: true },
      { key: 'lidOffset', label: 'Lift Cover (Inspect Inside)', type: 'range', min: 0, max: 450, step: 50, default: 0, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const depth = Number(params.chamberDepth);
      const isHeavy = params.coverType === 'carriageway';
      const collarH = isHeavy ? 120 : 150;
      const wallTopY = -collarH;
      const floorTopY = wallTopY - depth;
      const baseBotY = floorTopY - 200;
      const ducts = Number(params.ductCount);
      const lidOffset = Number(params.lidOffset || 0);

      // Top recessed wall collar (flush with road/footway level y=0) + 1:3 mortar bedding seat below frame
      const frameH = isHeavy ? 100 : 139;
      const bedH = collarH - frameH;
      if (isHeavy) {
        createRoundedRecessRingMm(group, 900, 900, 748, 144, frameH, mats.mortarBed, {
          y: mm(-frameH / 2),
          name: 'wall_recess_collar',
          label: 'Recessed Mortar Collar (flush at y=0 for H 2162A)',
        });
      } else {
        createHollowRingMm(group, 900, 900, 726, 726, frameH, mats.mortarBed, {
          y: mm(-frameH / 2),
          name: 'wall_recess_collar',
          label: 'Recessed Mortar Collar (flush at y=0 for H 2180A)',
        });
      }
      if (bedH > 0) {
        createHollowRingMm(group, 900, 900, 600, 600, bedH, mats.mortarBed, {
          y: mm(-frameH - bedH / 2),
          name: 'mortar_bedding',
          label: `1:3 Cement Mortar Bedding Seat (${bedH}mm)`,
        });
      }

      // Concrete chamber walls: 900×900 outer, 600×600 internal (150mm thk)
      createHollowRingMm(group, 900, 900, 600, 600, depth, mats.concreteExposed, {
        y: mm((wallTopY + floorTopY) / 2),
        name: 'pit_walls',
        label: 'Concrete Draw Pit Walls (150mm thk)',
        materialName: 'Grade 20/20 Concrete Chamber',
      });

      // 200mm concrete base slab with Ø50 central drain hole (10mm fall toward center)
      createSlabWithHoleMm(group, 900, 900, 200, 50, mats.concreteExposed, {
        y: mm(floorTopY - 100),
        name: 'pit_base_slab',
        label: '200mm Concrete Base Slab (10mm fall to Ø50 drain)',
        materialName: 'Grade 20/20 Concrete Chamber',
      });

      // Ø50 vertical drain stub inside base slab
      createHollowPipeMm(group, 44, 50, 190, mats.pvcDuct, {
        y: mm(floorTopY - 100),
        rx: Math.PI / 2,
        name: 'drain_pipe',
        label: 'Ø50 Floor Drain Hole Liner',
      });

      // Ø100 I.D. (Ø110 O.D.) UPVC cable ducts protruding 200mm past ±450mm walls along X & Z
      const ductSpan = 400; // 150 wall + 50 inset + 200 protrusion
      const spacing = ducts === 1 ? 0 : Math.min(130, 420 / (ducts - 1));
      const ductY = floorTopY + 100; // 50mm min invert clearance above floor
      for (let i = 0; i < ducts; i++) {
        const offset = (i - (ducts - 1) / 2) * spacing;
        for (const s of [-1, 1]) {
          createHollowPipeMm(group, 100, 110, ductSpan, mats.pvcDuct, {
            x: mm(s * 500),
            y: mm(ductY),
            z: mm(offset),
            ry: Math.PI / 2,
            name: 'cable_duct_100',
            label: 'Ø100 I.D. UPVC/G.I. Cable Duct',
          });
        }
      }

      // Optional H 2158A Spur Duct assembly extending along +Z from inner wall face (z=300mm) toward kerb
      if (params.includeSpur) {
        const spurLen = 700;
        const zTee = 1000;
        createHollowPipeMm(group, 100, 110, spurLen, mats.pvcDuct, {
          y: mm(ductY),
          z: mm(zTee - spurLen / 2),
          name: 'spur_duct_horiz',
          label: 'H 2158A Ø100 UPVC Spur Duct',
        });
        // Vertical riser with 88° tee junctions, bottom access cap, weathering apron & Ø132 C.I. plug at G.L.
        const riserH = Math.abs(ductY) + 80;
        createHollowPipeMm(group, 100, 110, riserH, mats.pvcDuct, {
          y: mm((ductY - 80) / 2),
          z: mm(zTee),
          rx: Math.PI / 2,
          name: 'spur_duct_riser',
          label: 'H 2158A Vertical Spur Riser (88° Tees)',
        });
        createCylMm(group, 60, 60, 30, mats.pvcDuct, {
          y: mm(ductY - 85),
          z: mm(zTee),
          name: 'spur_access_cap',
          label: 'Spur Duct Access Cap',
        }, 16);
        createCylMm(group, 86, 86, 35, mats.pvcDuct, {
          y: mm(-20),
          z: mm(zTee),
          name: 'spur_weather_apron',
          label: 'UPVC Weathering Apron',
        }, 18);
        createCylMm(group, 66, 65, 39, mats.castIron, {
          y: mm(-19.5),
          z: mm(zTee),
          name: 'spur_ci_plug',
          label: "H 2158A Ø132 C.I. Plug (Detail 'A')",
        }, 18);
        createLabelPlateMm(group, 'ATC', 68, 34, 0, {
          z: zTee,
          bgHex: '#2f343a',
          fgHex: '#e2e6ea',
          matFallback: mats.castIron,
        });
      }

      // Cover & Frame
      if (isHeavy) {
        buildHeavyDutyCoverH2162(group, mats, { topY: 0, lidOffsetMm: lidOffset });
      } else {
        buildLightDutyCoverH2180(group, mats, { topY: 0, lidOffsetMm: lidOffset });
      }

      return {
        group,
        dimensionsMm: {
          length: 1400,
          width: params.includeSpur ? 1650 : 900,
          height: Math.abs(baseBotY) + lidOffset,
        },
        summary: `Single pit 900×900 · Depth ${depth}mm · ${isHeavy ? 'H 2162A Heavy Duty' : 'H 2180A Light Duty'}${params.includeSpur ? ' + H 2158A spur' : ''}`,
      };
    },
  },

  {
    id: 'h2160a',
    drawingNo: 'H 2160A / H 2161A',
    title: 'ATC Twin Concrete Draw/Jointing Chamber (Type A & B)',
    category: 'Roadside Infrastructure & Pits',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2160a.pdf',
    description: 'Deep twin concrete draw/jointing chamber (depth 850–1800mm) with twin 600×600 openings: Type A (H 2160A, 1780×1000 internal, single 127×76 R.S.J.) or Type B (H 2161A, 1870×1000 internal, twin 127×76 R.S.J.s in 270mm central beam).',
    specs: {
      steel: '127×76×13.36 kg/m R.S.J. Beam(s) + Twin C.I. Covers & Frames',
      concrete: 'Grade 20/20 Walls (200mm) & Base (200mm, 12mm fall); 1:3 Mortar Collar',
      finish: 'Heavy Duty C.I. (H 2162A) or Light Duty C.I. (H 2180A)',
      notes: 'Depth >850mm up to 1800mm max; minimum 450mm clearance below underside of central beam.',
    },
    params: [
      { key: 'variant', label: 'Chamber Type', type: 'select', options: [{ value: 'typeA', label: 'Type A — H 2160A (1780×1000, 1× R.S.J.)' }, { value: 'typeB', label: 'Type B — H 2161A (1870×1000, 2× R.S.J.)' }], default: 'typeA' },
      { key: 'chamberDepth', label: 'Internal Chamber Depth', type: 'range', min: 900, max: 1800, step: 100, default: 1300, unit: 'mm' },
      { key: 'coverType', label: 'Cover Type', type: 'select', options: [{ value: 'footway', label: 'Footway — Light Duty (H 2180A)' }, { value: 'carriageway', label: 'Carriageway — Heavy Duty (H 2162A)' }], default: 'footway' },
      { key: 'lidOffset', label: 'Lift Covers (Inspect Inside)', type: 'range', min: 0, max: 450, step: 50, default: 0, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const isTypeB = params.variant === 'typeB';
      const isHeavy = params.coverType === 'carriageway';
      const innerL = isTypeB ? 1870 : 1780;
      const innerW = 1000;
      const wallT = 200;
      const outerL = innerL + 2 * wallT;
      const outerW = innerW + 2 * wallT;
      const collarH = isHeavy ? 120 : 150;
      const depth = Number(params.chamberDepth);
      const wallTopY = -collarH;
      const floorTopY = wallTopY - depth;
      const baseBotY = floorTopY - 200;
      const lidOffset = Number(params.lidOffset || 0);
      const openOffsetX = isTypeB ? 435 : 390; // twin 600×600 openings with 270mm (Type B) or 180mm (Type A) central nib

      // Main concrete walls
      createHollowRingMm(group, outerL, outerW, innerL, innerW, depth, mats.concreteExposed, {
        y: mm((wallTopY + floorTopY) / 2),
        name: 'twin_pit_walls',
        label: `Concrete Twin Chamber Walls (${wallT}mm thk)`,
      });

      // 200mm base slab with Ø100 floor drain hole
      createSlabWithHoleMm(group, outerL, outerW, 200, 100, mats.concreteExposed, {
        y: mm(floorTopY - 100),
        name: 'twin_pit_base',
        label: '200mm Concrete Base Slab (12mm fall to Ø100 drain)',
      });

      // Upper roof slab with recessed frame pockets (flush with road/footway level y=0) + lower mortar seat ledge
      const frameH = isHeavy ? 100 : 139;
      const bedH = collarH - frameH;

      const recessShape = new THREE.Shape();
      recessShape.moveTo(mm(-outerL / 2), mm(-outerW / 2));
      recessShape.lineTo(mm(outerL / 2), mm(-outerW / 2));
      recessShape.lineTo(mm(outerL / 2), mm(outerW / 2));
      recessShape.lineTo(mm(-outerL / 2), mm(outerW / 2));
      recessShape.closePath();
      for (const s of [-1, 1]) {
        const cxMm = s * openOffsetX;
        if (isHeavy) {
          const hs = mm(748 / 2);
          const r = mm(144);
          const cx = mm(cxMm);
          const h = new THREE.Path();
          h.moveTo(cx - hs + r, -hs);
          h.lineTo(cx + hs - r, -hs);
          h.quadraticCurveTo(cx + hs, -hs, cx + hs, -hs + r);
          h.lineTo(cx + hs, hs - r);
          h.quadraticCurveTo(cx + hs, hs, cx + hs - r, hs);
          h.lineTo(cx - hs + r, hs);
          h.quadraticCurveTo(cx - hs, hs, cx - hs, hs - r);
          h.lineTo(cx - hs, -hs + r);
          h.quadraticCurveTo(cx - hs, -hs, cx - hs + r, -hs);
          recessShape.holes.push(h);
        } else {
          const hs = mm(726 / 2);
          const cx = mm(cxMm);
          const h = new THREE.Path();
          h.moveTo(cx - hs, -hs);
          h.lineTo(cx + hs, -hs);
          h.lineTo(cx + hs, hs);
          h.lineTo(cx - hs, hs);
          h.closePath();
          recessShape.holes.push(h);
        }
      }
      const recessGeo = new THREE.ExtrudeGeometry(recessShape, { depth: mm(frameH), bevelEnabled: false, curveSegments: 20 });
      recessGeo.rotateX(-Math.PI / 2);
      recessGeo.translate(0, -mm(frameH), 0);
      addMesh(group, recessGeo, mats.mortarBed, {
        name: 'twin_pit_roof_recess',
        label: `Twin Chamber Recessed Collar (flush at y=0, ${frameH}mm)`,
      });

      if (bedH > 0) {
        const roofShape = new THREE.Shape();
        roofShape.moveTo(mm(-outerL / 2), mm(-outerW / 2));
        roofShape.lineTo(mm(outerL / 2), mm(-outerW / 2));
        roofShape.lineTo(mm(outerL / 2), mm(outerW / 2));
        roofShape.lineTo(mm(-outerL / 2), mm(outerW / 2));
        roofShape.closePath();
        for (const s of [-1, 1]) {
          const cx = s * openOffsetX;
          const h = new THREE.Path();
          h.moveTo(mm(cx - 300), mm(-300));
          h.lineTo(mm(cx + 300), mm(-300));
          h.lineTo(mm(cx + 300), mm(300));
          h.lineTo(mm(cx - 300), mm(300));
          h.closePath();
          roofShape.holes.push(h);
        }
        const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: mm(bedH), bevelEnabled: false });
        roofGeo.rotateX(-Math.PI / 2);
        roofGeo.translate(0, -mm(frameH + bedH), 0);
        addMesh(group, roofGeo, mats.mortarBed, {
          name: 'twin_pit_roof',
          label: `Twin Chamber Mortar Seat Ledge (${bedH}mm)`,
        });
      }

      // Central 127×76×13.36 kg/m R.S.J. beam(s) spanning along Z across the 1000mm width
      const rsjY = wallTopY - 63.5 - 50;
      if (isTypeB) {
        for (const s of [-1, 1]) {
          createRsjBeamMm(group, outerW - 100, mats.galvanizedSteel, {
            x: mm(s * 65),
            y: mm(rsjY),
            name: 'rsj_beam',
            label: '127×76×13.36 kg/m R.S.J. (2 Nos. · H 2161A)',
          });
        }
        // Central concrete nib encasing twin R.S.J.s (270mm wide)
        const nib = createBoxMm(group, 270, 227, innerW, mats.concreteExposed, {
          y: mm(rsjY),
          name: 'central_concrete_nib',
          label: '270mm Central Encased Divider Beam (25×25 chamfer)',
        });
      } else {
        createRsjBeamMm(group, outerW - 100, mats.galvanizedSteel, {
          x: 0,
          y: mm(rsjY),
          name: 'rsj_beam',
          label: '127×76×13.36 kg/m R.S.J. (H 2160A)',
        });
      }

      // Ø100 I.D. cable duct banks (2 pairs on each end wall + 2 pairs on side)
      const ductY = floorTopY + 200;
      for (const s of [-1, 1]) {
        for (const dz of [-180, 180]) {
          createHollowPipeMm(group, 100, 110, 450, mats.pvcDuct, {
            x: mm(s * (innerL / 2 + wallT + 25)),
            y: mm(ductY),
            z: mm(dz),
            ry: Math.PI / 2,
            name: 'cable_duct_100',
            label: 'Ø100 I.D. UPVC/G.I. Cable Duct',
          });
        }
        for (const dx of [-380, 380]) {
          createHollowPipeMm(group, 100, 110, 450, mats.pvcDuct, {
            x: mm(dx),
            y: mm(ductY),
            z: mm(s * (innerW / 2 + wallT + 25)),
            name: 'cable_duct_100',
            label: 'Ø100 I.D. UPVC/G.I. Cable Duct',
          });
        }
      }

      // Twin covers seated over the 600×600 openings
      for (const s of [-1, 1]) {
        const cx = mm(s * openOffsetX);
        if (isHeavy) {
          buildHeavyDutyCoverH2162(group, mats, { topY: 0, lidOffsetMm: lidOffset, x: cx });
        } else {
          buildLightDutyCoverH2180(group, mats, { topY: 0, lidOffsetMm: lidOffset, x: cx });
        }
      }

      return {
        group,
        dimensionsMm: { length: outerL + 400, width: outerW + 400, height: Math.abs(baseBotY) + lidOffset },
        summary: `${isTypeB ? 'Type B (H 2161A)' : 'Type A (H 2160A)'} · ${innerL}×${innerW} in · Depth ${depth}mm · ${isTypeB ? '2×' : '1×'} R.S.J.`,
      };
    },
  },

  {
    id: 'h2162a',
    drawingNo: 'H 2162A',
    title: 'Heavy Duty C.I. Cover & Frame (Carriageway)',
    category: 'Roadside Infrastructure & Pits',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2162a.pdf',
    description: 'Standalone H 2162A heavy-duty cast-iron cover and frame (746×746×100mm outer, 600×600 clear opening, R143/R100 rounded corners) with 25×25 raised anti-skid studs, twin 160×90 label panels, Ø20 keyhole pockets, and underside stiffening ribs.',
    specs: {
      steel: 'Cast Iron EN-GJL / BS 1452; machined bearing seats',
      concrete: 'Optional 1:3 mortar bedding on concrete pit',
      finish: 'Bitumen-coated / untreated cast iron',
      notes: 'For carriageway draw pits; twin Ø20 keyholes fitted with plastic plugs (Rev A May 2016).',
    },
    params: [
      { key: 'labelText', label: 'Cover Label Panel', type: 'select', options: [{ value: 'ATC', label: 'ATC' }, { value: 'TCS', label: 'TCS' }, { value: 'E&M', label: 'E&M' }], default: 'ATC' },
      { key: 'lidOffset', label: 'Explode Cover Height', type: 'range', min: 0, max: 400, step: 25, default: 100, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const lidOffset = Number(params.lidOffset || 0);
      buildHeavyDutyCoverH2162(group, mats, { topY: mm(100), lidOffsetMm: lidOffset, labelText: params.labelText || 'ATC' });
      return {
        group,
        dimensionsMm: { length: 746, width: 746, height: 100 + lidOffset },
        summary: `746×746×100mm Heavy Duty C.I. Frame & 676×676 Cover (${params.labelText || 'ATC'})`,
      };
    },
  },

  {
    id: 'h2180a',
    drawingNo: 'H 2180A',
    title: 'Light Duty C.I. Cover & Frame (Footway)',
    category: 'Roadside Infrastructure & Pits',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2180a.pdf',
    description: 'Standalone H 2180A footway light-duty cast-iron cover with Grade 30/20 concrete filling and B 385 steel mesh (683×683×82mm tray in 724×724×139mm stepped C.I. frame, 612×612 clear opening).',
    specs: {
      steel: 'Cast Iron Frame & Tray + B.S. 4483 Ref. B 385 Reinforcing Mesh',
      concrete: 'Grade 30/20 Concrete Filling inside cover tray',
      finish: 'Cast Iron + Exposed Concrete Top w/ "ATC" lettering',
      notes: 'Use Concrete slider to reveal embedded B 385 mesh inside cover tray.',
    },
    params: [
      { key: 'labelText', label: 'Engraved Label', type: 'select', options: [{ value: 'ATC', label: 'ATC' }, { value: 'E&M', label: 'E&M' }], default: 'ATC' },
      { key: 'lidOffset', label: 'Explode Cover Height', type: 'range', min: 0, max: 350, step: 25, default: 80, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const lidOffset = Number(params.lidOffset || 0);
      buildLightDutyCoverH2180(group, mats, { topY: mm(139), lidOffsetMm: lidOffset, labelText: params.labelText || 'ATC' });
      return {
        group,
        dimensionsMm: { length: 724, width: 724, height: 139 + lidOffset },
        summary: `724×724×139mm C.I. Frame & 683×683 Concrete-Filled Cover (${params.labelText || 'ATC'})`,
      };
    },
  },

  {
    id: 'h2165b',
    drawingNo: 'H 2165B / H 2166B',
    title: 'ATC Concrete Earth Pit & Cover',
    category: 'Roadside Infrastructure & Pits',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2165b.pdf',
    description: 'Concrete earthing pit (400×400 outer, 300×200 internal, 300mm chamber + 100mm base + 78mm frame) with Ø16 copper earth electrode (or plate), Ø50 UPVC controller duct, Ø50 drain hole, and H 2166B pressed-angle "E&M" cover.',
    specs: {
      steel: '78×53×3 M.S. Pressed Angle Frame & Tray + B385 Mesh + Ø16 Copper Rod',
      concrete: 'Grade 20/20 Pit Body + Grade 30/20 Cover Fill',
      finish: 'HDG Frame/Cover + Engraved "E&M" Label',
      notes: 'Excavated 1500mm deep (up to 2500mm if required) for EMSD earth electrode installation.',
    },
    params: [
      { key: 'earthType', label: 'EMSD Earthing Element', type: 'select', options: [{ value: 'rod', label: 'Ø16 Copper Earth Rod' }, { value: 'plate', label: 'Copper Earth Plate (600×600)' }], default: 'rod' },
      { key: 'lidOffset', label: 'Lift Cover (Inspect Inside)', type: 'range', min: 0, max: 300, step: 25, default: 0, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const lidOffset = Number(params.lidOffset || 0);

      // Top recessed wall collar (flush at road level y=0) housing 406×306×78mm H 2166B frame
      createHollowRingMm(group, 500, 400, 408, 308, 78, mats.concreteExposed, {
        y: mm(-39),
        name: 'earth_pit_wall_recess',
        label: 'Concrete Earth Pit Recessed Collar (flush at y=0)',
      });
      // Concrete walls: 400×400 outer, 300×200 internal, 300mm tall below 78mm frame
      createHollowRingMm(group, 400, 400, 300, 200, 300, mats.concreteExposed, {
        y: mm(-78 - 150),
        name: 'earth_pit_walls',
        label: 'Concrete Earth Pit Walls (400×400 outer)',
      });
      createSlabWithHoleMm(group, 400, 400, 100, 50, mats.concreteExposed, {
        y: mm(-78 - 300 - 50),
        name: 'earth_pit_base',
        label: '100mm Earth Pit Base Slab (10mm fall, Ø50 hole)',
      });

      // Ø50 UPVC duct heading to controller plinth (-Z)
      createHollowPipeMm(group, 46, 50, 350, mats.pvcDuct, {
        y: mm(-240),
        z: mm(-275),
        name: 'earth_upvc_duct',
        label: 'Ø50 UPVC Duct to Controller Plinth',
      });

      // Earth rod or copper plate
      if (params.earthType === 'plate') {
        createBoxMm(group, 600, 6, 600, mats.copper, {
          y: mm(-1050),
          name: 'copper_earth_plate',
          label: 'Copper Earth Plate (EMSD)',
        });
        createCylMm(group, 8, 8, 760, mats.copper, {
          y: mm(-670),
          name: 'copper_riser',
          label: 'Ø16 Copper Earth Riser',
        }, 14);
      } else {
        createCylMm(group, 8, 8, 1250, mats.copper, {
          y: mm(-900),
          name: 'copper_earth_rod',
          label: 'Ø16 Copper Earth Electrode (EMSD)',
        }, 16);
      }
      // Earth clamp inside pit
      createBoxMm(group, 36, 26, 36, mats.copper, {
        y: mm(-300),
        name: 'earth_clamp',
        label: 'Brass/Copper Earthing Clamp',
      });

      // H 2166B Cover & Frame (300×200 clear opening, 406×306 outer frame, 395×295 cover)
      buildPressedAngleCoverAssembly(group, mats, {
        clearW: 300,
        clearD: 200,
        frameH: 78,
        coverH: 75,
        labelText: 'E&M',
        topY: 0,
        lidOffsetMm: lidOffset,
      });

      return {
        group,
        dimensionsMm: { length: 500, width: 650, height: 1500 },
        summary: `Earth pit 400×400 (in 300×200) · H 2166B cover · ${params.earthType === 'plate' ? 'Copper plate' : 'Ø16 earth rod'}`,
      };
    },
  },

  {
    id: 'h2168a',
    drawingNo: 'H 2168A / H 2169B',
    title: 'ATC Cable Draw-In Pit & Cover',
    category: 'Roadside Infrastructure & Pits',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2168a.pdf',
    description: 'Concrete cable draw-in pit (600×500 internal, 700×600 outer, 450–1000mm depth) with Ø100 I.D. cable duct entries, Ø50 floor drain hole, 78×53×3 pressed-angle frame (607×507), and concrete-filled "E&M" cover with C 283 mesh and triple oval keyholes.',
    specs: {
      steel: '78×53×3 M.S. Pressed Angle Frame (607×507) + C 283 Mesh',
      concrete: 'Grade 20/20 Pit (50mm wall/base); Grade 30/20 Cover Fill',
      finish: 'HDG Frame/Cover (BS EN ISO 1461) + Engraved "E&M" (100mm H)',
      notes: 'Includes 3 oval keyholes w/ Ø15 drain holes per H 2169B.',
    },
    params: [
      { key: 'chamberDepth', label: 'Pit Depth', type: 'range', min: 450, max: 1000, step: 50, default: 650, unit: 'mm' },
      { key: 'lidOffset', label: 'Lift Cover (Inspect Inside)', type: 'range', min: 0, max: 350, step: 25, default: 0, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const depth = Number(params.chamberDepth);
      const lidOffset = Number(params.lidOffset || 0);
      const floorTopY = -depth;

      // Top recessed wall collar (flush at road level y=0) housing 607×507×78mm H 2169B frame
      createHollowRingMm(group, 700, 600, 609, 509, 78, mats.concreteExposed, {
        y: mm(-39),
        name: 'drawin_pit_wall_recess',
        label: 'Cable Draw-In Pit Recessed Collar (flush at y=0)',
      });
      createHollowRingMm(group, 700, 600, 600, 500, depth - 78, mats.concreteExposed, {
        y: mm((-78 + floorTopY) / 2),
        name: 'drawin_pit_walls',
        label: 'Cable Draw-In Pit Walls (50mm thk)',
      });
      createSlabWithHoleMm(group, 700, 600, 50, 50, mats.concreteExposed, {
        y: mm(floorTopY - 25),
        name: 'drawin_pit_base',
        label: '50mm Pit Base Slab (Ø50 drain hole)',
      });

      // Ø100 I.D. cable ducts on all 4 sides
      const ductY = floorTopY + 100;
      for (const s of [-1, 1]) {
        createHollowPipeMm(group, 100, 110, 260, mats.pvcDuct, {
          x: mm(s * 430),
          y: mm(ductY),
          ry: Math.PI / 2,
          name: 'cable_duct_100',
          label: 'Ø100 I.D. Cable Duct',
        });
        createHollowPipeMm(group, 100, 110, 260, mats.pvcDuct, {
          y: mm(ductY),
          z: mm(s * 380),
          name: 'cable_duct_100',
          label: 'Ø100 I.D. Cable Duct',
        });
      }

      // H 2168A / H 2169B Cover & Frame (501×401 inner + 53 flange => 607×507 frame)
      buildPressedAngleCoverAssembly(group, mats, {
        clearW: 501,
        clearD: 401,
        frameH: 78,
        coverH: 75,
        labelText: 'E&M',
        topY: 0,
        lidOffsetMm: lidOffset,
        meshLabel: 'B.S. 4483 Ref. No. C283 Mesh',
        tripleKeyhole: true,
      });

      return {
        group,
        dimensionsMm: { length: 1120, width: 1020, height: depth + 50 + lidOffset },
        summary: `Cable draw-in pit 700×600 (in 600×500) · Depth ${depth}mm · H 2169B cover`,
      };
    },
  },

  {
    id: 'h2170a',
    drawingNo: 'H 2170A / H 2171',
    title: 'Concentrator Pit & Earthing Pit Assembly',
    category: 'Roadside Infrastructure & Pits',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2170a.pdf',
    description: 'Complete three-pit underground assembly per H 2170A / H 2171: Earthing Pit (500×500×450 w/ Ø16 copper electrode), Central Telephone Concentrator Pit (raised 300mm collar w/ bracket & panel), and Main Draw Pit (1000×1000×1000), linked by twin Ø100 PVC ducts.',
    specs: {
      steel: 'Ø16 Copper Earth Electrode + 4× Ø100 PVC Interconnecting Ducts',
      concrete: '100mm Grade 20/20 Walls & Slabs + Raised 300mm Concentrator Collar',
      finish: 'Pressed Angle Covers + Painted Concentrator Enclosure Ghost',
      notes: 'Slope duct drops from 200mm below G.L. at concentrator pit to 550mm below G.L. at main draw pit.',
    },
    params: [
      { key: 'concWidth', label: 'Concentrator Pit Inner X', type: 'range', min: 450, max: 750, step: 50, default: 550, unit: 'mm' },
      { key: 'showPanel', label: 'Show Concentrator Panel Stub', type: 'toggle', default: true },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const concX = Number(params.concWidth);
      const xEarth = -900 - concX / 2;
      const xConc = 0;
      const xMain = concX / 2 + 100 + 500 + 500;

      // 1. Earthing Pit (500×500 outer, 400×400 internal, 450mm deep; cover recessed flush at y=0)
      createHollowRingMm(group, 500, 500, 408, 408, 50, mats.concreteExposed, {
        x: mm(xEarth),
        y: mm(-25),
        name: 'earth_pit_wall_recess',
        label: 'Earthing Pit Recessed Collar (flush at y=0)',
      });
      createHollowRingMm(group, 500, 500, 400, 400, 300, mats.concreteExposed, {
        x: mm(xEarth),
        y: mm(-200),
        name: 'earth_pit_walls',
        label: 'Earthing Pit Walls (500×500 outer)',
      });
      createSlabWithHoleMm(group, 500, 500, 100, 50, mats.concreteExposed, {
        x: mm(xEarth),
        y: mm(-400),
        name: 'earth_pit_base',
        label: 'Earthing Pit Base Slab (Ø50 drain)',
      });
      createCylMm(group, 8, 8, 900, mats.copper, {
        x: mm(xEarth),
        y: mm(-700),
        name: 'earth_electrode',
        label: 'Ø16mm Earthing Electrode (≤1 ohm)',
      }, 14);
      buildPressedAngleCoverAssembly(group, mats, {
        clearW: 300, clearD: 300, frameH: 50, coverH: 48, labelText: 'E&M', x: mm(xEarth),
      });

      // 2. Central Concentrator Pit (100mm walls, 300mm below G.L. + 300mm raised plinth collar)
      createHollowRingMm(group, concX + 200, 600, concX, 400, 300, mats.concreteExposed, {
        x: mm(xConc),
        y: mm(-150),
        name: 'conc_pit_walls',
        label: 'Concentrator Pit Lower Chamber',
      });
      createSlabWithHoleMm(group, concX + 200, 600, 100, 50, mats.concreteExposed, {
        x: mm(xConc),
        y: mm(-350),
        name: 'conc_pit_base',
        label: 'Concentrator Pit Base Slab',
      });
      createHollowRingMm(group, concX + 200, 600, concX, 400, 300, mats.concreteExposed, {
        x: mm(xConc),
        y: mm(150),
        name: 'conc_pit_collar',
        label: 'Raised 300mm Concentrator Collar',
      });
      if (params.showPanel) {
        createBoxMm(group, concX - 60, 750, 320, mats.paintedGrey, {
          x: mm(xConc),
          y: mm(675),
          name: 'telephone_concentrator_panel',
          label: 'Telephone Concentrator Panel (by E&M)',
        });
      }

      // 3. Main Draw Pit (1000×1000 outer, 900×900 internal, 1000mm deep; H 2180A cover recessed flush at y=0)
      createHollowRingMm(group, 1000, 1000, 726, 726, 139, mats.concreteExposed, {
        x: mm(xMain),
        y: mm(-69.5),
        name: 'main_draw_pit_wall_recess',
        label: 'Main Draw Pit Recessed Collar (flush at y=0)',
      });
      createHollowRingMm(group, 1000, 1000, 612, 612, 21, mats.mortarBed, {
        x: mm(xMain),
        y: mm(-149.5),
        name: 'main_draw_pit_seat_ledge',
        label: 'Main Draw Pit Cover Seat Ledge',
      });
      createHollowRingMm(group, 1000, 1000, 900, 900, 740, mats.concreteExposed, {
        x: mm(xMain),
        y: mm(-530),
        name: 'main_draw_pit_walls',
        label: 'Main Draw Pit Walls (1000×1000 outer)',
      });
      createSlabWithHoleMm(group, 1000, 1000, 100, 50, mats.concreteExposed, {
        x: mm(xMain),
        y: mm(-950),
        name: 'main_draw_pit_base',
        label: 'Main Draw Pit Base Slab (Ø50 drain)',
      });
      buildLightDutyCoverH2180(group, mats, { topY: 0, x: mm(xMain), labelText: 'ATC' });

      // Twin Ø100 PVC Ducts: Earth <-> Concentrator (horizontal at y=-200mm)
      const earthConcSpan = Math.abs(xConc - xEarth) - 100;
      for (const dz of [-110, 110]) {
        createHollowPipeMm(group, 100, 110, earthConcSpan, mats.pvcDuct, {
          x: mm((xEarth + xConc) / 2),
          y: mm(-200),
          z: mm(dz),
          ry: Math.PI / 2,
          name: 'duct_earth_conc',
          label: 'Ø100 PVC Duct (Earth ↔ Concentrator)',
        });
      }

      // Twin Ø100 PVC Ducts: Concentrator -> Main Pit (sloping from y=-200mm to y=-550mm)
      const dxCM = (xMain - 450) - (xConc + concX / 2);
      const dyCM = -550 - (-200);
      const lenCM = Math.hypot(dxCM, dyCM) + 120;
      const slopeAng = Math.atan2(dyCM, dxCM);
      for (const dz of [-110, 110]) {
        createHollowPipeMm(group, 100, 110, lenCM, mats.pvcDuct, {
          x: mm((xConc + concX / 2 + xMain - 450) / 2),
          y: mm((-200 - 550) / 2),
          z: mm(dz),
          ry: Math.PI / 2,
          rz: slopeAng,
          name: 'duct_conc_main',
          label: 'Ø100 Sloped PVC Duct (200→550mm fall)',
        });
      }

      // Outgoing twin Ø100 ducts from main draw pit (+X at y=-800mm)
      for (const dz of [-110, 110]) {
        createHollowPipeMm(group, 100, 110, 500, mats.pvcDuct, {
          x: mm(xMain + 650),
          y: mm(-800),
          z: mm(dz),
          ry: Math.PI / 2,
          name: 'duct_main_out',
          label: 'Ø100 Outgoing PVC Duct',
        });
      }

      return {
        group,
        dimensionsMm: { length: (xMain + 900) - (xEarth - 250), width: 1000, height: 2100 },
        summary: `3-pit assembly: Earth (500×500) + Concentrator (${concX}×400) + Main Draw Pit (1000×1000)`,
      };
    },
  },

  {
    id: 'h2182a',
    drawingNo: 'H 2182A / H 2183B',
    title: 'Mini Drawpit for Detector Loop & Cover',
    category: 'Roadside Infrastructure & Pits',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2182a.pdf',
    description: 'Compact detector-loop mini drawpit (500×500 outer, 300×300 internal, 100mm walls, 200mm base, Ø50 drain hole) with Ø100 exit duct to main ATC drawpit, Ø50 feeder pipe through kerb stone (Detail X), and H 2183B "ATC" cover & frame.',
    specs: {
      steel: '78×53×3 M.S. Pressed Angle Frame (406×406) + B385 Mesh',
      concrete: 'Grade 20/20 Pit Body (100mm walls, 200mm base); Grade 30/20 Cover Fill',
      finish: 'HDG Frame/Cover + 50mm Engraved "ATC" Lettering',
      notes: 'Includes kerb stone reinstatement block (500mm min setback) with Ø50 UPVC detector loop pipe.',
    },
    params: [
      { key: 'showKerb', label: 'Show Kerb & Ø50 Loop Duct', type: 'toggle', default: true },
      { key: 'lidOffset', label: 'Lift Cover (Inspect Inside)', type: 'range', min: 0, max: 300, step: 25, default: 0, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const lidOffset = Number(params.lidOffset || 0);

      // Top recessed wall collar (flush at road level y=0) housing 406×406×78mm H 2183B frame
      createHollowRingMm(group, 500, 500, 408, 408, 78, mats.concreteExposed, {
        y: mm(-39),
        name: 'mini_pit_wall_recess',
        label: '500×500 Mini Drawpit Recessed Collar (flush at y=0)',
      });
      createHollowRingMm(group, 500, 500, 300, 300, 300, mats.concreteExposed, {
        y: mm(-78 - 150),
        name: 'mini_pit_walls',
        label: '500×500 Mini Drawpit Walls (300×300 internal)',
      });
      createSlabWithHoleMm(group, 500, 500, 200, 50, mats.concreteExposed, {
        y: mm(-78 - 300 - 100),
        name: 'mini_pit_base',
        label: '200mm Base Slab (Ø50 drain hole)',
      });

      // Ø100 UPVC pipe connecting to main ATC drawpit (-Z side)
      createHollowPipeMm(group, 100, 110, 350, mats.pvcDuct, {
        y: mm(-328),
        z: mm(-325),
        name: 'mini_pit_exit_100',
        label: 'Ø100 UPVC Duct to Main ATC Drawpit',
      });

      // Ø50 UPVC detector-loop feeder pipe extending through kerb stone (+Z side)
      if (params.showKerb) {
        createHollowPipeMm(group, 44, 50, 720, mats.pvcDuct, {
          y: mm(-175),
          z: mm(510),
          name: 'loop_feeder_50',
          label: 'Ø50 UPVC Detector Loop Feeder Pipe',
        });
        // Kerb stone section reinstated w/ concrete (Detail 'X')
        for (const s of [-1, 1]) {
          createBoxMm(group, 280, 250, 150, mats.concreteExposed, {
            x: mm(s * 190),
            y: mm(-125),
            z: mm(750),
            name: 'kerb_stone',
            label: 'Existing Kerb Stone',
          });
        }
        createBoxMm(group, 100, 250, 150, mats.mortarBed, {
          y: mm(-125),
          z: mm(750),
          name: 'kerb_reinstatement',
          label: "Concrete Kerb Reinstatement (H 2182A Detail 'X')",
        });
      }

      // H 2183B Cover & Frame (300×300 clear opening, 406×406 outer frame, 395×395 cover)
      buildPressedAngleCoverAssembly(group, mats, {
        clearW: 300,
        clearD: 300,
        frameH: 78,
        coverH: 75,
        labelText: 'ATC',
        topY: 0,
        lidOffsetMm: lidOffset,
      });

      return {
        group,
        dimensionsMm: { length: 660, width: params.showKerb ? 1325 : 850, height: 578 + lidOffset },
        summary: `Mini drawpit 500×500 (in 300×300) · H 2183B "ATC" cover${params.showKerb ? ' + kerb duct' : ''}`,
      };
    },
  },

  {
    id: 'h2184b',
    drawingNo: 'H 2184B / H 2185B / H 2186C',
    title: 'Fabricated Steel Recessed Cover & Frame',
    category: 'Roadside Infrastructure & Pits',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2184b.pdf',
    description: 'Hot-dip galvanized fabricated steel recessed cover and frame for ATC/E&M drawpits (400×400 to 600×600 clear opening), BS EN 124 Class B125 or A15, with 90mm base flange, diagonal underside stiffeners, corner triangular keyhole chambers, and block-paving or bituminous cycle-track infill.',
    specs: {
      steel: 'Grade 43 (BS 4360) Steel Plates — B125 (5mm, H=75) or A15 (4mm, H=50)',
      concrete: '80mm Max Paving Block w/ Mortar Bed or 10mm Bituminous Wearing Course',
      finish: 'Hot-Dip Galvanized (BS EN ISO 1461) + Engraved "ATC" / "E&M" Mark',
      notes: 'Non-setting grease joint per Note 6; corner Ø10 drain holes & Ø25/Ø50 keyhole plugs (H 2186C).',
    },
    params: [
      { key: 'opening', label: 'Clear Opening Size', type: 'select', options: [{ value: 400, label: '400 × 400 mm' }, { value: 450, label: '450 × 450 mm' }, { value: 500, label: '500 × 500 mm' }, { value: 600, label: '600 × 600 mm' }], default: 600 },
      { key: 'loadClass', label: 'BS EN 124 Load Class', type: 'select', options: [{ value: 'B125', label: 'Class B125 (5mm, H=75mm)' }, { value: 'A15', label: 'Class A15 (4mm, H=50mm)' }], default: 'B125' },
      { key: 'infill', label: 'Recess Infill Type', type: 'select', options: [{ value: 'paving', label: 'Block Paving Units (Footway)' }, { value: 'bituminous', label: 'Bituminous Wearing Course (Cycle Track)' }], default: 'paving' },
      { key: 'mark', label: 'Identification Mark', type: 'select', options: [{ value: 'ATC', label: 'ATC' }, { value: 'E&M', label: 'E&M' }], default: 'ATC' },
      { key: 'lidOffset', label: 'Explode Cover Height', type: 'range', min: 0, max: 350, step: 25, default: 100, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const open = Number(params.opening);
      const isB125 = params.loadClass !== 'A15';
      const t = isB125 ? 5 : 4;
      const trayH = 100;
      const baseH = isB125 ? 75 : 50;
      const frameOuter = open + 2 * 90;
      const covW = open + 2 * 10 - 6; // 3mm grease gap around perimeter per Detail 'Y'
      const lidOffset = Number(params.lidOffset || 0);
      const topY = mm(trayH + t);

      // Frame horizontal 90mm flange
      createHollowRingMm(group, frameOuter, frameOuter, open, open, t, mats.galvanizedSteel, {
        y: mm(t / 2),
        name: 'recess_frame_flange',
        label: `90mm Steel Frame Base Flange (${frameOuter}×${frameOuter})`,
      });
      // Frame upright collar wall (100mm tall)
      createHollowRingMm(group, open + 2 * (10 + t), open + 2 * (10 + t), open + 2 * 10, open + 2 * 10, trayH, mats.galvanizedSteel, {
        y: mm(t + trayH / 2),
        name: 'recess_frame_wall',
        label: `Fabricated Steel Frame Collar (${trayH}mm H, ${params.loadClass})`,
      });

      // Cover tray group (explodable)
      const lid = new THREE.Group();
      lid.position.y = mm(t + lidOffset);

      // Bottom plate
      createBoxMm(lid, covW, t, covW, mats.galvanizedSteel, {
        y: mm(t / 2),
        name: 'recess_cover_bottom',
        label: `${t}mm Steel Tray Bottom Plate`,
      });
      // Side walls (trayH tall)
      createHollowRingMm(lid, covW, covW, covW - 2 * t, covW - 2 * t, trayH, mats.galvanizedSteel, {
        y: mm(trayH / 2),
        name: 'recess_cover_wall',
        label: `Fabricated Steel Recessed Tray Wall (${covW}×${covW}×${trayH})`,
      });

      // Underside diagonal X-stiffeners (View from bottom of cover, H 2184B)
      const stiffLen = Math.hypot(open - 40, open - 40);
      for (const ang of [Math.PI / 4, -Math.PI / 4]) {
        createBoxMm(lid, stiffLen, baseH * 0.55, t, mats.galvanizedSteel, {
          y: -mm(baseH * 0.275),
          ry: ang,
          name: 'cover_x_stiffener',
          label: `${t}mm Diagonal Underside Stiffener`,
        });
      }

      // Recessed infill (paving blocks + mortar OR bituminous cycle track wearing course)
      const infillMat = params.infill === 'bituminous' ? mats.asphalt : mats.blockPaving;
      const infillLbl = params.infill === 'bituminous' ? 'Bituminous Wearing Course (10mm agg.)' : 'Block Paving Units + Cement Mortar';
      createBoxMm(lid, covW - 2 * t - 4, trayH - 12, covW - 2 * t - 4, infillMat, {
        y: mm((trayH - 12) / 2 + t),
        name: 'recess_infill',
        label: infillLbl,
      });

      // Corner triangular identification / keyhole pockets (H 2186C Detail 'X')
      for (const s of [-1, 1]) {
        const tri = new THREE.Shape();
        const k = mm(100);
        tri.moveTo(0, 0);
        tri.lineTo(k, 0);
        tri.lineTo(0, k);
        tri.closePath();
        const tg = new THREE.ExtrudeGeometry(tri, { depth: mm(trayH - 2), bevelEnabled: false });
        tg.rotateX(-Math.PI / 2);
        const cornerX = mm(s * (covW / 2 - t));
        const cornerZ = mm(-s * (covW / 2 - t));
        addMesh(lid, tg, mats.galvanizedSteel, {
          x: cornerX,
          y: mm(t),
          z: cornerZ,
          ry: s === 1 ? Math.PI : 0,
          name: 'corner_keyhole_pocket',
          label: `Corner Keyhole Chamber & "${params.mark}" Mark (H 2186C)`,
        });
        createKeyholeAssemblyMm(lid, mats.galvanizedSteel, mats, {
          xMm: s * (covW / 2 - 42),
          yTopMm: trayH - 1,
          zMm: -s * (covW / 2 - 42),
          outerW: 66,
          outerRound: true,
          boreDia: 25,
          slotLen: 50,
          slotW: 12,
          bezelH: 4,
          rotRad: Math.PI / 4,
          name: 'recess_keyhole_ufo',
          label: 'H 2186C UFO Keyhole (Ø25 + 12×50mm slide slot)',
        });
      }

      createLabelPlateMm(lid, params.mark || 'ATC', 110, 42, trayH + t - 4, {
        x: covW / 2 - 80,
        z: -covW / 2 + 80,
        bgHex: '#9da5ad',
        fgHex: '#1f2328',
        borderHex: '#6c737a',
        matFallback: mats.galvanizedSteel,
      });

      group.add(lid);
      return {
        group,
        dimensionsMm: { length: frameOuter, width: frameOuter, height: topY * 1000 + lidOffset },
        summary: `${open}×${open} opening · Class ${params.loadClass} · ${params.infill === 'bituminous' ? 'Cycle track asphalt' : 'Block paving'} infill`,
      };
    },
  },

  {
    id: 'h2146c',
    drawingNo: 'H 2146C',
    title: 'Traffic Signal Pole Foundation & Mini-Drawpit',
    category: 'Roadside Infrastructure & Pits',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2146c.pdf',
    description: 'Concrete foundation block (600×600×1200mm Grade 20/20) for 100mm NB (Ø114.3) traffic signal pole with 180×80 cable entry slot and adjacent 400×400 (300×200 internal) mini-drawpit with H 2166B cover.',
    specs: {
      steel: '100 NB (Ø114.3) G.I. Signal Pole Stub + H 2166B Pressed Angle Cover',
      concrete: 'Grade 20/20 (600×600×1200mm block + 400×400×350mm mini-drawpit)',
      finish: 'HDG Cover & Pole; Ø100 UPVC Outgoing Signal Duct',
      notes: '180×80mm cable entry slot faces directly into the 300×100 opening of the mini-drawpit.',
    },
    params: [
      { key: 'includeMiniPit', label: 'Include Adjacent Mini-Drawpit', type: 'toggle', default: true },
      { key: 'lidOffset', label: 'Lift Cover (Inspect Inside)', type: 'range', min: 0, max: 300, step: 25, default: 0, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const showPit = Boolean(params.includeMiniPit);
      const lidOffset = Number(params.lidOffset || 0);
      const xBlock = showPit ? -200 : 0;

      // 600×600×1200mm Grade 20/20 foundation block
      const block = createBoxMm(group, 600, 1197, 600, mats.concreteExposed, {
        x: mm(xBlock),
        y: mm(-601.5),
        name: 'signal_pole_foundation',
        label: '600×600×1200mm Signal Pole Foundation Block',
      });

      // 100 NB (Ø114.3) G.I. signal pole stub (120mm above G.L. + 1200mm embedded)
      createHollowPipeMm(group, 102, 114.3, 1320, mats.galvanizedSteel, {
        x: mm(xBlock),
        y: mm(-540),
        rx: Math.PI / 2,
        name: 'signal_pole_stub',
        label: '100 NB (Ø114.3) G.I. Traffic Signal Pole',
      });

      // Cable entry slot visual (180×80) facing mini-drawpit (+X)
      createBoxMm(group, 80, 180, 80, mats.darkSteel, {
        x: mm(xBlock + 75),
        y: mm(-210),
        name: 'cable_entry_slot',
        label: '180×80 Cable Entry Slot',
      });

      if (showPit) {
        const xPit = xBlock + 300 + 250; // 500mm wide outer collar abutting right face of 600mm block (50|400|50)
        // Top recessed wall collar (flush at road level y=0) housing 406×306×78mm H 2166B frame
        createHollowRingMm(group, 500, 400, 408, 308, 78, mats.concreteExposed, {
          x: mm(xPit),
          y: mm(-39),
          name: 'mini_pit_wall_recess',
          label: 'Mini-Drawpit Recessed Collar (flush at y=0)',
        });
        createHollowRingMm(group, 500, 400, 300, 200, 300, mats.concreteExposed, {
          x: mm(xPit),
          y: mm(-78 - 150),
          name: 'mini_pit_walls',
          label: 'Mini-Drawpit Walls (500×400 outer, 300×200 in)',
        });
        createSlabWithHoleMm(group, 500, 400, 50, 50, mats.concreteExposed, {
          x: mm(xPit),
          y: mm(-78 - 300 - 25),
          name: 'mini_pit_base',
          label: '50mm Base Slab (10mm fall, Ø50 drain)',
        });
        createHollowPipeMm(group, 100, 110, 400, mats.pvcDuct, {
          x: mm(xPit + 350),
          y: mm(-328),
          ry: Math.PI / 2,
          name: 'signal_duct_100',
          label: 'Ø100 UPVC Signal Cable Duct',
        });
        buildPressedAngleCoverAssembly(group, mats, {
          clearW: 300,
          clearD: 200,
          frameH: 78,
          coverH: 75,
          labelText: 'E&M',
          topY: 0,
          lidOffsetMm: lidOffset,
          x: mm(xPit),
        });
      }

      return {
        group,
        dimensionsMm: { length: showPit ? 1250 : 600, width: 600, height: 1320 + lidOffset },
        summary: `600×600×1200 foundation + Ø114.3 pole${showPit ? ' + 400×400 mini-drawpit' : ''}`,
      };
    },
  },

  {
    id: 'h2243',
    drawingNo: 'H 2243 / H 2244 / H 2245',
    title: 'Duct Plugs & Cable Duct Sealing',
    category: 'Roadside Infrastructure & Pits',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2243.pdf',
    description: 'Cutaway wall assemblies showing gas-tight sealing of blank ducts (H 2243 Ø50 & H 2244 Ø100 polypropylene duct plugs with pulling/draw-wire rings) and occupied ducts (H 2245 expandable sealing resin foam & stop-end discs).',
    specs: {
      steel: 'Moulded Single-Piece Polypropylene Plugs / Expandable Resin Foam (ALH No. 7A)',
      concrete: 'Cutaway Concrete Pit Wall Section (150mm thk)',
      finish: 'Denso Tape Wrapped Plugs / Hardened Closed-Cell Foam Seal',
      notes: 'For ATC pits, emergency telephone pits, and road lighting plinths to prevent gas ingress.',
    },
    params: [
      { key: 'mode', label: 'Sealing Detail', type: 'select', options: [{ value: 'plug50', label: 'H 2243 — Ø50 Blank Duct Plug' }, { value: 'plug100', label: 'H 2244 — Ø100 Blank Duct Plug' }, { value: 'seal', label: 'H 2245 — Sealing Duct w/ Cables' }], default: 'plug100' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const mode = params.mode || 'plug100';
      const is50 = mode === 'plug50';
      const ductID = is50 ? 50 : 100;
      const ductOD = is50 ? 58 : 112;

      // Cutaway concrete pit wall (150mm thick along X, 320×320mm in YZ)
      const wallShape = new THREE.Shape();
      wallShape.moveTo(mm(-160), mm(-160));
      wallShape.lineTo(mm(160), mm(-160));
      wallShape.lineTo(mm(160), mm(160));
      wallShape.lineTo(mm(-160), mm(160));
      wallShape.closePath();
      const wallHole = new THREE.Path();
      wallHole.absarc(0, 0, mm(ductOD / 2), 0, Math.PI * 2, true);
      wallShape.holes.push(wallHole);
      const wallGeo = new THREE.ExtrudeGeometry(wallShape, { depth: mm(150), bevelEnabled: false, curveSegments: 28 });
      wallGeo.rotateY(Math.PI / 2);
      wallGeo.translate(-mm(75), 0, 0);
      const wall = addMesh(group, wallGeo, mats.concreteExposed, {
        y: mm(160),
        name: 'cutaway_pit_wall',
        label: 'Cutaway Concrete Pit Wall (150mm thk)',
      });

      // Duct pipe running through wall (-240..+75mm)
      createHollowPipeMm(group, ductID, ductOD, 315, mats.pvcDuct, {
        x: mm(-82.5),
        y: mm(160),
        ry: Math.PI / 2,
        name: 'cutaway_duct',
        label: `Ø${ductID} I.D. UPVC/G.I. Duct`,
      });

      if (mode === 'plug50' || mode === 'plug100') {
        const plugOD = is50 ? 49 : 99;
        const plugID = is50 ? 43 : 93;
        const flangeOD = is50 ? 59 : 109;
        const pullOD = is50 ? 25 : 50;
        const pullID = is50 ? 10 : 20;
        const pullLen = is50 ? 16 : 31;

        // Denso sealing tape wrap around barrel
        createHollowPipeMm(group, plugOD - 1, plugOD + 1, 30, mats.foamSeal, {
          x: mm(54),
          y: mm(160),
          ry: Math.PI / 2,
          name: 'denso_seal_tape',
          label: 'Denso Sealing Tape Wrap',
        });

        // Polypropylene hollow barrel (38mm insertion) + end plate + outer flange
        createHollowPipeMm(group, plugID, plugOD, 38, mats.polyProp, {
          x: mm(56),
          y: mm(160),
          ry: Math.PI / 2,
          name: 'duct_plug_barrel',
          label: `Polypropylene Duct Plug Barrel (Ø${plugOD} × 38mm)`,
        });
        createCylMm(group, flangeOD / 2, flangeOD / 2, 5, mats.polyProp, {
          x: mm(75),
          y: mm(160),
          rz: Math.PI / 2,
          name: 'duct_plug_flange',
          label: `Duct Plug Sealing Flange (Ø${flangeOD})`,
        }, 28);

        // Pulling ring (outside pit face, +X)
        const outerRingShape = new THREE.Shape();
        outerRingShape.absarc(0, 0, mm(pullOD / 2), 0, Math.PI * 2, false);
        const outerRingHole = new THREE.Path();
        outerRingHole.absarc(0, 0, mm(pullID / 2), 0, Math.PI * 2, true);
        outerRingShape.holes.push(outerRingHole);
        const ringGeo = new THREE.ExtrudeGeometry(outerRingShape, { depth: mm(is50 ? 6 : 10), bevelEnabled: false, curveSegments: 24 });
        ringGeo.translate(0, 0, -mm(is50 ? 3 : 5));
        addMesh(group, ringGeo, mats.polyProp, {
          x: mm(75 + pullLen / 2),
          y: mm(160),
          name: 'plug_pull_ring',
          label: `Pulling Ring (Ø${pullOD} / Ø${pullID})`,
        });

        // Inner draw-wire tying ring (-X inside duct)
        const innerRingShape = new THREE.Shape();
        innerRingShape.absarc(0, 0, mm(10), 0, Math.PI * 2, false);
        const innerRingHole = new THREE.Path();
        innerRingHole.absarc(0, 0, mm(5), 0, Math.PI * 2, true);
        innerRingShape.holes.push(innerRingHole);
        const iRingGeo = new THREE.ExtrudeGeometry(innerRingShape, { depth: mm(5), bevelEnabled: false, curveSegments: 20 });
        iRingGeo.translate(0, 0, -mm(2.5));
        addMesh(group, iRingGeo, mats.polyProp, {
          x: mm(37 - 10),
          y: mm(160),
          name: 'plug_draw_wire_ring',
          label: 'Draw-Wire Tying Ring (Ø20 / Ø10)',
        });
      } else {
        // H 2245: Expandable sealing material + twin stop-end discs + 3 power/signal cables
        const foamShape = new THREE.Shape();
        foamShape.absarc(0, 0, mm(49.5), 0, Math.PI * 2, false);
        const foamGeo = new THREE.ExtrudeGeometry(foamShape, { depth: mm(110), bevelEnabled: false, curveSegments: 24 });
        foamGeo.rotateY(Math.PI / 2);
        foamGeo.translate(-mm(55), 0, 0);
        addMesh(group, foamGeo, mats.foamSeal, {
          x: mm(15),
          y: mm(160),
          name: 'expandable_foam_seal',
          label: 'Hardened Expandable Sealing Foam (ALH No. 7A)',
        });

        // Twin stop-end retaining discs
        for (const sx of [-42, 70]) {
          createCylMm(group, 49.8, 49.8, 12, mats.darkSteel, {
            x: mm(sx),
            y: mm(160),
            rz: Math.PI / 2,
            name: 'stop_end_disc',
            label: "Stop-End Disc (H 2245 Detail 'X')",
          }, 24);
        }

        // 3 cables passing cleanly through duct & foam seal
        const cableCoords = [[0, 20, 14, mats.paintedBlack], [-22, -16, 12, mats.paintedBlue], [22, -16, 10, mats.copper]];
        for (const [cz, cy, dia, cmat] of cableCoords) {
          createCylMm(group, dia / 2, dia / 2, 520, cmat, {
            x: mm(10),
            y: mm(160 + cy),
            z: mm(cz),
            rz: Math.PI / 2,
            name: 'duct_cable',
            label: `Sealed Duct Cable (Ø${dia}mm)`,
          }, 14);
        }
      }

      return {
        group,
        dimensionsMm: { length: 520, width: 320, height: 320 },
        summary: mode === 'seal' ? 'H 2245 Ø100 duct w/ 3 cables & expandable resin seal' : `${is50 ? 'H 2243 Ø50' : 'H 2244 Ø100'} polypropylene blank duct plug`,
      };
    },
  },

  {
    id: 'h2167a',
    drawingNo: 'H 2167A',
    title: 'T125B Traffic Controller Base & Earth Pit',
    category: 'Roadside Infrastructure & Pits',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2167a.pdf',
    description: 'Construction details for T125B traffic controller base: 600×600×760mm concrete foundation block carrying a Ø168×1626mm controller pole (with 304×102 cable entry opening) abutting a 400×400 concrete earth/drawpit (H 2166B recessed cover) with Ø100 telecom, power, and aspect ducts.',
    specs: {
      steel: 'Ø168×1626mm Controller Pole (supplied by Government) + H 2166B Cover',
      concrete: 'Grade 20/20 Block (600×600×760mm) + 400×400 Earth Pit (Ø50 drain)',
      finish: 'Galvanized Steel Pole & Cover; Ø100 UPVC Cable Ducts',
      notes: 'Controller head is mounted on top of the Ø168 pole by others; use Concrete slider to inspect cable opening.',
    },
    params: [
      { key: 'lidOffset', label: 'Lift Pit Cover', type: 'range', min: 0, max: 300, step: 25, default: 0, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const lidOffset = Number(params.lidOffset || 0);
      const xBlock = -275;
      const xPit = 275;

      // 600×600×760mm Grade 20/20 foundation block
      createBoxMm(group, 600, 760, 600, mats.concreteExposed, {
        x: mm(xBlock),
        y: mm(-380),
        name: 't125b_foundation_block',
        label: '600×600×760mm Controller Foundation Block',
      });

      // Ø168 × 1626mm controller pole (760mm embedded + 866mm above G.L.)
      createHollowPipeMm(group, 154, 168, 1626, mats.galvanizedSteel, {
        x: mm(xBlock + 70),
        y: mm(-760 + 813),
        rx: Math.PI / 2,
        name: 't125b_controller_pole',
        label: 'Ø168×1626mm T125B Controller Pole',
      });
      // Cable opening collar facing earth pit
      createBoxMm(group, 80, 304, 102, mats.darkSteel, {
        x: mm(xBlock + 170),
        y: mm(-254),
        name: 't125b_cable_opening',
        label: '304×102 Cable Entry Opening',
      });

      // Abutting 500×400 outer / 300×200 internal earth & drawpit (H 2165B / H 2166B recessed flush at y=0)
      createHollowRingMm(group, 500, 400, 408, 308, 78, mats.concreteExposed, {
        x: mm(xPit),
        y: mm(-39),
        name: 'earth_pit_wall_recess',
        label: 'Concrete Earth Pit Recessed Collar (flush at y=0)',
      });
      createHollowRingMm(group, 500, 400, 300, 200, 300, mats.concreteExposed, {
        x: mm(xPit),
        y: mm(-228),
        name: 'earth_pit_walls',
        label: 'Concrete Earth Pit Walls (H 2165B)',
      });
      createSlabWithHoleMm(group, 500, 400, 50, 50, mats.concreteExposed, {
        x: mm(xPit),
        y: mm(-403),
        name: 'earth_pit_base',
        label: '50mm Base Slab (Ø50 drain hole)',
      });
      buildPressedAngleCoverAssembly(group, mats, {
        clearW: 300,
        clearD: 200,
        frameH: 78,
        coverH: 75,
        labelText: 'E&M',
        topY: 0,
        lidOffsetMm: lidOffset,
        x: mm(xPit),
      });

      // Ø100 Telecom duct (+X), twin Ø100 Power ducts (+Z), Ø100 Aspect duct (-Z)
      createHollowPipeMm(group, 100, 110, 400, mats.pvcDuct, {
        x: mm(xPit + 350),
        y: mm(-250),
        ry: Math.PI / 2,
        name: 'telecom_duct_100',
        label: 'Ø100 Telecom Duct to ATC Drawpit',
      });
      for (const px of [-60, 60]) {
        createHollowPipeMm(group, 100, 110, 360, mats.pvcDuct, {
          x: mm(xPit + px),
          y: mm(-280),
          z: mm(300),
          name: 'power_duct_100',
          label: 'Ø100 Power Cable Duct',
        });
      }
      createHollowPipeMm(group, 100, 110, 360, mats.pvcDuct, {
        x: mm(xPit),
        y: mm(-280),
        z: mm(-300),
        name: 'aspect_duct_100',
        label: 'Ø100 Aspect Cable Duct',
      });

      return {
        group,
        dimensionsMm: { length: 1400, width: 960, height: 1626 + lidOffset },
        summary: 'T125B Base (600×600×760) + Ø168×1626 pole + H 2165B/2166B earth pit',
      };
    },
  },

  {
    id: 'h2150b',
    drawingNo: 'H 2150B / H 2151A',
    title: 'Emergency Telephone Mounting (Roadside Civil & Post)',
    category: 'Roadside Infrastructure & Pits',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2150b.pdf',
    description: 'Roadside emergency telephone mounting post and drawpit per H 2150B / H 2151A: Ø50mm 6 SWG G.I. mounting tube (1350mm high, R200 bend), 800×800 concrete drawpit (600×600 internal, A393 mesh, Ø38 drain), 2× 650×325×75 precast "TCS" covers, and Ø100 ducts. Telephone set omitted ("supplied & installed by DEMS").',
    specs: {
      steel: 'Ø50 Ext. Dia. 6 SWG G.I. Tube + A393 Wall Mesh + Cover Rebars (Ø10/Ø8)',
      concrete: 'Grade 20/20 Drawpit (800×800 outer, 100mm base, 75mm blinding); Precast "TCS" Covers',
      finish: 'Galvanized Tube; Engraved "TCS" Lettering (80–100mm H)',
      notes: 'Emergency telephone set itself is by DEMS and omitted per drawing.',
    },
    params: [
      { key: 'lidOffset', label: 'Lift TCS Covers', type: 'range', min: 0, max: 350, step: 25, default: 0, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const lidOffset = Number(params.lidOffset || 0);
      const pitDepth = 550;

      // 800×800 outer, 600×600 internal concrete drawpit (100mm walls)
      createHollowRingMm(group, 800, 800, 600, 600, pitDepth, mats.concreteExposed, {
        y: mm(-75 - pitDepth / 2),
        name: 'et_pit_walls',
        label: 'Grade 20/20 Drawpit Walls (800×800 outer)',
      });
      createSlabWithHoleMm(group, 800, 800, 100, 38, mats.concreteExposed, {
        y: mm(-75 - pitDepth - 50),
        name: 'et_pit_base',
        label: '100mm Base Slab (Ø38 PVC drain)',
      });
      createBoxMm(group, 800, 75, 800, mats.mortarBed, {
        y: mm(-75 - pitDepth - 100 - 37.5),
        name: 'et_blinding',
        label: '75mm Blinding Layer',
      });

      // Twin 650×325×75 precast concrete "TCS" covers (H 2151A) recessed flush at y=0
      for (const s of [-1, 1]) {
        const g = new THREE.Group();
        g.position.set(0, mm(-37.5 + lidOffset), mm(s * 164));
        createBoxMm(g, 650, 75, 322, mats.concreteExposed, {
          name: 'tcs_precast_cover',
          label: '650×325×75 Precast Concrete "TCS" Cover (H 2151A)',
        });
        createLabelPlateMm(g, 'TCS', 220, 90, 37.5, {
          bgHex: '#b4b8b5',
          fgHex: '#25292d',
          borderHex: '#8d918e',
          matFallback: mats.concreteExposed,
        });
        group.add(g);
      }

      // Ø50 ext. dia. 6 SWG G.I. mounting tube rising 1350mm above verge, bending R200 into pit
      const curve = new THREE.CurvePath();
      curve.add(new THREE.LineCurve3(new THREE.Vector3(mm(-800), mm(1350), 0), new THREE.Vector3(mm(-800), mm(-225), 0)));
      curve.add(new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(mm(-800), mm(-225), 0),
        new THREE.Vector3(mm(-800), mm(-425), 0),
        new THREE.Vector3(mm(-600), mm(-425), 0)
      ));
      curve.add(new THREE.LineCurve3(new THREE.Vector3(mm(-600), mm(-425), 0), new THREE.Vector3(mm(-300), mm(-425), 0)));
      addMesh(group, new THREE.TubeGeometry(curve, 48, mm(25), 16, false), mats.galvanizedSteel, {
        name: 'et_mounting_tube',
        label: 'Ø50 6 SWG G.I. Mounting Tube (1350mm H, R200 bend)',
      });
      createCylMm(group, 42, 42, 18, mats.galvanizedSteel, {
        x: mm(-800),
        y: mm(-100),
        name: 'et_flange_joint',
        label: 'Provisional Flange Joint',
      }, 16);

      // Twin Ø100 cross-road G.I. pipes (-X) & twin Ø100 PVC surveillance ducts (+Z)
      for (const dz of [-140, 140]) {
        createHollowPipeMm(group, 100, 110, 500, mats.galvanizedSteel, {
          x: mm(-600),
          y: mm(-520),
          z: mm(dz),
          ry: Math.PI / 2,
          name: 'cross_road_pipe_100',
          label: 'Ø100 I.D. G.I. Cross-Road Pipe',
        });
      }
      for (const dx of [-140, 140]) {
        createHollowPipeMm(group, 100, 110, 350, mats.pvcDuct, {
          x: mm(dx),
          y: mm(-520),
          z: mm(525),
          name: 'et_pvc_duct_100',
          label: 'Ø100 I.D. PVC Telecom/Surveillance Duct',
        });
      }

      return {
        group,
        dimensionsMm: { length: 1450, width: 1100, height: 2150 + lidOffset },
        summary: 'H 2150B/2151A Roadside ET Post & Pit (DEMS telephone set omitted)',
      };
    },
  },

  {
    id: 'h2163b',
    drawingNo: 'H 2163B / H 2164C',
    title: 'Traffic Controller Plinth (Type C 2000/3000 & Delta 4)',
    category: 'Roadside Infrastructure & Pits',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2164c.pdf',
    description: 'Concrete controller plinth civil details omitting the controller cabinet ("iron root" internal dimensions approx. 610×400mm): Type C 2000/C 3000 (H 2163B, 150mm plinth) or Type Delta 4 (H 2164C, 200mm chamfered plinth), with UPVC cable/power/earth ducts and Ø50 drain holes.',
    specs: {
      steel: 'UPVC Ø100 & Ø50 Ducts (Draw wire omitted)',
      concrete: 'Grade 20/20 Plinth (810×600 or 900×600 outer, 450mm min embedment)',
      finish: 'As-cast concrete w/ 25×45° chamfer (Delta 4)',
      notes: 'Traffic controller cabinet/iron root is supplied by others and omitted per H 2163B/2164C.',
    },
    params: [
      { key: 'variant', label: 'Controller Plinth Type', type: 'select', options: [{ value: 'delta4', label: 'Type Delta 4 (H 2164C — 900×600, 200mm H)' }, { value: 'typeC', label: 'Type C 2000/3000 (H 2163B — 810×600, 150mm H)' }], default: 'delta4' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const isDelta = params.variant !== 'typeC';
      const innerW = 610;
      const innerD = 400;
      const wallT = isDelta ? 145 : 100;
      const outerW = innerW + 2 * wallT; // 900 (Delta 4) or 810 (Type C)
      const outerD = innerD + 200; // 600
      const aboveH = isDelta ? 200 : 150;
      const belowH = 450;

      createHollowRingMm(group, outerW, outerD, innerW, innerD, aboveH + belowH, mats.concreteExposed, {
        y: mm((aboveH - belowH) / 2),
        name: 'controller_plinth_walls',
        label: `Concrete Controller Plinth (${outerW}×${outerD}, +${aboveH}mm above G.L.)`,
      });
      createSlabWithHoleMm(group, outerW, outerD, 100, 50, mats.concreteExposed, {
        y: mm(-belowH - 50),
        name: 'controller_plinth_base',
        label: '100mm Base Slab (Ø50 drain hole)',
      });

      // UPVC cable ducts exiting along ±X and +Z
      const ductCount = isDelta ? 5 : 6;
      for (let i = 0; i < ductCount; i++) {
        const s = i % 2 === 0 ? 1 : -1;
        const zOff = (Math.floor(i / 2) - 1) * 110;
        createHollowPipeMm(group, 100, 110, 300, mats.pvcDuct, {
          x: mm(s * (outerW / 2 + 75)),
          y: mm(-280),
          z: mm(zOff),
          ry: Math.PI / 2,
          name: 'plinth_duct_100',
          label: 'Ø100 UPVC Cable Duct',
        });
      }
      // Power (Ø100) + earth (Ø50) ducts along +Z
      createHollowPipeMm(group, 100, 110, 300, mats.pvcDuct, {
        x: mm(110),
        y: mm(-280),
        z: mm(outerD / 2 + 75),
        name: 'plinth_power_duct',
        label: 'Ø100 UPVC Power Cable Duct',
      });
      createHollowPipeMm(group, 46, 50, 300, mats.pvcDuct, {
        x: mm(-110),
        y: mm(-280),
        z: mm(outerD / 2 + 75),
        name: 'plinth_earth_duct',
        label: 'Ø50 UPVC Earthing Duct to Earth Pit',
      });

      return {
        group,
        dimensionsMm: { length: outerW + 450, width: outerD + 300, height: aboveH + belowH + 100 },
        summary: `${isDelta ? 'Delta 4 (H 2164C)' : 'Type C (H 2163B)'} · ${outerW}×${outerD} plinth (cabinet omitted)`,
      };
    },
  },

  {
    id: 'h2145c',
    drawingNo: 'H 2145C',
    title: 'Posting Box & Second Pouch Box Foundation',
    category: 'Roadside Infrastructure & Pits',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2145c.pdf',
    description: 'Concrete foundation block (750×750mm Grade 20/20) for Hongkong Post posting boxes and second pouch boxes per H 2145C. Upper box body is omitted (refer to H 4118).',
    specs: {
      steel: 'Embedded base plate & pedestal column stub (ref.)',
      concrete: 'Grade 20/20 Concrete (750×750, L=1000mm or 900mm)',
      finish: 'Compacted soil surround; lower footing for block-paved footpaths',
      notes: 'H=350 (Large AA), H=500 (Small AA), H=430 (Second Pouch Box); box top at 1500mm.',
    },
    params: [
      { key: 'boxType', label: 'Box Type (Notes 2 & 3)', type: 'select', options: [{ value: 'large', label: 'Large AA / Large Letter Box (L=1000, H=350)' }, { value: 'small', label: 'Small AA Posting Box (L=1000, H=500)' }, { value: 'pouch', label: 'Second Pouch Box (L=900, H=430)' }], default: 'large' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const map = { large: [1000, 350], small: [1000, 500], pouch: [900, 430] };
      const [L, H] = map[params.boxType] || [1000, 350];

      createBoxMm(group, 750, L, 750, mats.concreteExposed, {
        y: mm(-L / 2),
        name: 'posting_box_footing',
        label: `750×750×${L}mm Grade 20/20 Foundation`,
      });
      createBoxMm(group, 360, 20, 360, mats.galvanizedSteel, {
        y: mm(-810),
        name: 'posting_box_base_plate',
        label: 'Embedded Steel Base Flange (-800mm)',
      });
      createCylMm(group, 110, 110, H + 800, mats.paintedGreen, {
        y: mm((H - 800) / 2),
        name: 'posting_box_pedestal',
        label: `Pedestal Column Stub (H=${H}mm above G.L.)`,
      }, 24);

      return {
        group,
        dimensionsMm: { length: 750, width: 750, height: L + H },
        summary: `H 2145C Foundation · 750×750×${L}mm · Pedestal H=${H}mm (box body omitted)`,
      };
    },
  },
];
