import * as THREE from 'three';
import {
  mm,
  addMesh,
  createBoxMm,
  createCylMm,
  createDomeCapMm,
  createConcreteFootingMm,
} from '../geometryHelpers.js';

// High-res circular Fresnel-style LED lens texture for HK standing Red Man / walking Green Man
function createPedAspectTexture(isGreen, isLit) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.arc) return null;

  const cx = 256;
  const cy = 256;
  ctx.fillStyle = '#0e1114';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle circular radial glow
  const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 240);
  if (isLit) {
    grad.addColorStop(0, isGreen ? '#0b6e3c' : '#6e0d0d');
    grad.addColorStop(1, isGreen ? '#042615' : '#240505');
  } else {
    grad.addColorStop(0, '#1e2328');
    grad.addColorStop(1, '#0c0f12');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 246, 0, Math.PI * 2);
  ctx.fill();

  // Concentric Fresnel optical rings
  ctx.strokeStyle = isLit ? (isGreen ? 'rgba(60,255,150,0.16)' : 'rgba(255,80,70,0.16)') : 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 3;
  for (let r = 60; r <= 230; r += 26) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const fg = isLit ? (isGreen ? '#25ff8c' : '#ff3b30') : (isGreen ? '#1b4731' : '#4a1b1b');
  ctx.fillStyle = fg;
  ctx.strokeStyle = fg;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Head
  ctx.beginPath();
  ctx.arc(isGreen ? 266 : 256, 128, 34, 0, Math.PI * 2);
  ctx.fill();

  if (!isGreen) {
    // Standing Red Man
    ctx.beginPath();
    ctx.roundRect(208, 174, 96, 130, 22);
    ctx.fill();
    ctx.lineWidth = 32;
    ctx.beginPath();
    ctx.moveTo(234, 298);
    ctx.lineTo(234, 412);
    ctx.moveTo(278, 298);
    ctx.lineTo(278, 412);
    ctx.stroke();
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(212, 198);
    ctx.lineTo(182, 292);
    ctx.moveTo(300, 198);
    ctx.lineTo(330, 292);
    ctx.stroke();
  } else {
    // Walking Green Man (stride right)
    ctx.beginPath();
    ctx.moveTo(240, 178);
    ctx.lineTo(292, 178);
    ctx.lineTo(274, 298);
    ctx.lineTo(218, 298);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 32;
    ctx.beginPath();
    ctx.moveTo(240, 292);
    ctx.lineTo(176, 408);
    ctx.moveTo(268, 292);
    ctx.lineTo(336, 404);
    ctx.stroke();
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(266, 196);
    ctx.lineTo(342, 266);
    ctx.moveTo(236, 196);
    ctx.lineTo(164, 274);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Solid thick-walled circular Fresnel-style LED texture for vehicular aspects
function createVehLensTexture(rgbHex, dimHex, isLit) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.arc) return null;

  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  if (isLit) {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.22, rgbHex);
    grad.addColorStop(1, dimHex);
  } else {
    grad.addColorStop(0, dimHex);
    grad.addColorStop(1, '#101316');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle honeycomb / LED array dots
  ctx.fillStyle = isLit ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.05)';
  for (let y = 24; y < 236; y += 22) {
    for (let x = 24; x < 236; x += 22) {
      if (Math.hypot(x - 128, y - 128) < 112) {
        ctx.beginPath();
        ctx.arc(x, y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Outer bevel ring
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Helper: Extrude a rounded-chamfer triangular/trapezoidal rear signal housing (matches CEDD PLAN & 3D!)
function createChamferedHousingGeo(frontW, rearW, depthMm, heightMm, cornerR = 16, bevel = 6) {
  // Plan profile in XY (X = width, Y = Z depth from back=0 to front=depthMm)
  // After rotateX(-PI/2): local (x, y) -> (x, 0, -y), so draw with front at y = 0 and rear at y = depthMm
  const fw = mm(frontW / 2);
  const rw = mm(rearW / 2);
  const d = mm(depthMm);
  const cr = mm(Math.min(cornerR, frontW * 0.12));
  const fShoulder = mm(Math.min(48, depthMm * 0.28)); // straight front bezel lip before angled rear chamfer!

  const shape = new THREE.Shape();
  shape.moveTo(-fw + cr, 0);
  shape.lineTo(fw - cr, 0);
  shape.quadraticCurveTo(fw, 0, fw, cr);
  shape.lineTo(fw, fShoulder);
  // Swept triangular/chamfered side tapering cleanly to narrow rear spine
  shape.lineTo(rw, d - cr * 0.7);
  shape.quadraticCurveTo(rw * 0.85, d, rw * 0.45, d);
  shape.lineTo(-rw * 0.45, d);
  shape.quadraticCurveTo(-rw * 0.85, d, -rw, d - cr * 0.7);
  shape.lineTo(-fw, fShoulder);
  shape.lineTo(-fw, cr);
  shape.quadraticCurveTo(-fw, 0, -fw + cr, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: mm(heightMm),
    bevelEnabled: true,
    bevelThickness: mm(bevel),
    bevelSize: mm(bevel),
    bevelSegments: 2,
    curveSegments: 10,
  });
  // Rotate so height runs along Y (centered at y = 0) and front face sits at z = 0 pointing toward +Z
  geo.rotateX(Math.PI / 2);
  geo.translate(0, mm(heightMm / 2), 0);
  // Flip Z so front bezel face (originally y=0) sits at z = +depthMm and tapered rear sits at z = 0
  geo.rotateY(Math.PI);
  geo.translate(0, 0, mm(depthMm));
  geo.computeVertexNormals();
  return geo;
}

// Helper: Solid thick-walled TOP-mounted cutaway signal visor (cowl/hood) — guaranteed symmetric on +Y (TOP)!
function addTopSignalVisorMm(parent, lensRadiusMm, depthMm, zFrontMm, mat, yMm, name, label) {
  const innerR = mm(lensRadiusMm + 3);
  const wallT = mm(5);
  const outerR = innerR + wallT;
  // Angle measured from +Y (top = 0 rad): spans -110° to +110° (220° hood wrapping TOP & upper sides, open at BOTTOM!)
  const halfArc = (110 * Math.PI) / 180;
  const startA = Math.PI / 2 - halfArc; // right side (lower-right end of arch)
  const endA = Math.PI / 2 + halfArc;   // left side (lower-left end of arch)

  const arch = new THREE.Shape();
  arch.absarc(0, 0, outerR, startA, endA, false);
  arch.absarc(0, 0, innerR, endA, startA, true);
  arch.closePath();

  const geo = new THREE.ExtrudeGeometry(arch, {
    depth: mm(depthMm),
    bevelEnabled: false,
    curveSegments: 28,
  });
  // Cutaway side slope: pull front vertices (z = depth) smoothly back as y goes downward from top (+outerR)
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    if (z > mm(depthMm * 0.5)) {
      const y = pos.getY(i);
      // t = 0 at very top (+outerR), t = 1 at bottom tips (-outerR * 0.34)
      const t = Math.max(0, Math.min(1, (outerR - y) / (outerR * 1.45)));
      pos.setZ(i, z * (1 - 0.62 * t));
    }
  }
  geo.computeVertexNormals();

  addMesh(parent, geo, mat, {
    y: mm(yMm),
    z: mm(zFrontMm),
    name,
    label,
    dimsMm: `Ø${Math.round((lensRadiusMm + 8) * 2)} × ${Math.round(depthMm)} mm thick-walled hood`,
  });

  // Molded chamfered circular bezel ring framing each lens pocket
  const bezShape = new THREE.Shape();
  bezShape.absarc(0, 0, outerR + mm(6), 0, Math.PI * 2, false);
  const bezHole = new THREE.Path();
  bezHole.absarc(0, 0, mm(lensRadiusMm - 1), 0, Math.PI * 2, true);
  bezShape.holes.push(bezHole);
  const bezGeo = new THREE.ExtrudeGeometry(bezShape, {
    depth: mm(16),
    bevelEnabled: true,
    bevelThickness: mm(4),
    bevelSize: mm(3),
    bevelSegments: 2,
    curveSegments: 28,
  });
  addMesh(parent, bezGeo, mat, {
    y: mm(yMm),
    z: mm(zFrontMm - 4),
    name: `${name}_bezel`,
    label: 'Chamfered Circular Aspect Bezel Pod',
  });
}

// Bolted split-clamp collar + triangular mounting bracket bridging Ø114.3 pole cleanly into tapered housing back
function addPoleCollarMm(parent, poleDiaMm, yMm, collarH, ry, armLenMm, mat, boltMat, namePrefix) {
  const g = new THREE.Group();
  g.position.y = mm(yMm);
  g.rotation.y = ry;
  const r = poleDiaMm / 2 + 5;
  createCylMm(g, r, r, collarH, mat, {
    name: `${namePrefix}_collar`,
    label: `Signal Mounting Collar (Ø${poleDiaMm} post)`,
  }, 24);
  // Pinch ears + M10 S.S. bolt opposite the mounting arm
  for (const sx of [-1, 1]) {
    createBoxMm(g, 5, collarH, 24, mat, {
      x: mm(sx * 6.5),
      z: mm(-(r + 10)),
      name: `${namePrefix}_ear`,
      label: 'Collar Pinch Ear',
    });
  }
  createCylMm(g, 5, 5, 34, boltMat, {
    z: mm(-(r + 12)),
    rz: Math.PI / 2,
    name: `${namePrefix}_m10_bolt`,
    label: 'M10 A2-70 S.S. Clamp Bolt & Nut',
  }, 6);
  for (const sx of [-1, 1]) {
    createCylMm(g, 8.5, 8.5, 6, boltMat, {
      x: mm(sx * 12),
      z: mm(-(r + 12)),
      rz: Math.PI / 2,
      name: `${namePrefix}_m10_head`,
      label: sx === 1 ? 'M10 S.S. Bolt Head' : 'M10 S.S. Hex Nut',
    }, 6);
  }
  if (armLenMm > 0) {
    // Tapered triangular gusset bracket arm matching CEDD PLAN silhouette
    const aShape = new THREE.Shape();
    aShape.moveTo(-mm(26), 0);
    aShape.lineTo(mm(26), 0);
    aShape.lineTo(mm(44), mm(armLenMm));
    aShape.lineTo(-mm(44), mm(armLenMm));
    aShape.closePath();
    const aGeo = new THREE.ExtrudeGeometry(aShape, { depth: mm(Math.min(44, collarH)), bevelEnabled: false });
    aGeo.rotateX(Math.PI / 2);
    aGeo.translate(0, mm(Math.min(44, collarH) / 2), mm(r - 6));
    addMesh(g, aGeo, mat, {
      name: `${namePrefix}_arm`,
      label: 'Tapered Mounting Bracket Arm',
    });
  }
  parent.add(g);
}

// Sculpted 3-aspect vehicular signal head (chamfered triangular rear body + 3 round pods + thick top visors)
function addVehicularSignalHead(group, poleDiaMm, headBottomY, lensDiaMm, phase, showBackingBoard, mats) {
  const is300 = lensDiaMm === 300;
  const pad = is300 ? 46 : 40;
  const pitch = is300 ? 355 : 265;
  const headW = lensDiaMm + pad * 2;
  const rearW = Math.round(headW * 0.42);
  const headH = pitch * 2 + lensDiaMm + pad * 2;
  const headD = is300 ? 225 : 195;
  const visorD = is300 ? 235 : 195;
  const poleR = poleDiaMm / 2;
  const armLen = 48;
  const headBackZ = poleR + armLen;
  const headFrontZ = headBackZ + headD;
  const headCenterY = headBottomY + headH / 2;

  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x2a2e33,
    roughness: 0.52,
    metalness: 0.22,
    userData: { materialLabel: 'Cast Aluminium / Polycarbonate Chamfered Signal Housing' },
  });
  const podMat = new THREE.MeshStandardMaterial({
    color: 0x1f2327,
    roughness: 0.48,
    metalness: 0.18,
    userData: { materialLabel: 'Signal Aspect Pod & Visor Cowl' },
  });
  const bracketMat = new THREE.MeshStandardMaterial({
    color: 0x626b63,
    roughness: 0.48,
    metalness: 0.36,
    userData: { materialLabel: 'Signal Pole Mounting Bracket (Olive-Grey)' },
  });

  // Twin bolted Ø114.3 collars + tapered mounting arms bridging pole to chamfered housing back
  for (const by of [headBottomY + headH * 0.23, headBottomY + headH * 0.77]) {
    addPoleCollarMm(group, poleDiaMm, by, 44, 0, armLen + 18, bracketMat, mats.stainlessSteel, 'veh_mount');
  }

  // Optional black contrast backing board with white border (clean layered separation — zero rear z-fighting)
  if (showBackingBoard) {
    const bbW = headW + 170;
    const bbH = headH + 170;
    const bbZ = headBackZ + headD - 42;
    createBoxMm(group, bbW, bbH, 6, mats.whiteBand, {
      y: mm(headCenterY),
      z: mm(bbZ),
      name: 'veh_backing_border',
      label: 'Backing Board White Border (TPDM Vol. 4)',
    });
    createBoxMm(group, bbW - 44, bbH - 44, 4, mats.paintedBlack, {
      y: mm(headCenterY),
      z: mm(bbZ + 5),
      name: 'veh_backing_board',
      label: 'Contrast Signal Backing Board',
    });
  }

  // Sculpted chamfered triangular-rear housing body
  const headGroup = new THREE.Group();
  headGroup.position.set(0, mm(headCenterY), 0);
  const bodyGeo = createChamferedHousingGeo(headW, rearW, headD, headH - 12, 22, 7);
  addMesh(headGroup, bodyGeo, housingMat, {
    z: mm(headBackZ),
    name: 'veh_signal_housing',
    label: `3-Aspect Vehicular Signal Head (Ø${lensDiaMm} mm, Chamfered Body)`,
    dimsMm: `${headW} × ${headD} × ${headH} mm`,
  });

  // Subtle horizontal division grooves separating the 3 stacked signal modules
  for (const gy of [pitch / 2, -pitch / 2]) {
    createBoxMm(headGroup, headW - 8, 6, 56, podMat, {
      y: mm(gy),
      z: mm(headFrontZ - 26),
      name: 'veh_module_seam',
      label: 'Aspect Module Seam Groove',
    });
  }

  // 3 circular cylindrical aspect pods (Red top, Amber middle, Green bottom) + thick TOP visors
  const lensSpecs = [
    { key: 'red', y: pitch, hex: '#ff2b1c', dim: '#4d100e', emissive: 0xff2b1c, label: `Red Aspect (Ø${lensDiaMm} mm)` },
    { key: 'amber', y: 0, hex: '#ffad00', dim: '#523508', emissive: 0xffaa00, label: `Amber Aspect (Ø${lensDiaMm} mm)` },
    { key: 'green', y: -pitch, hex: '#14e874', dim: '#0c3d22', emissive: 0x10dc6c, label: `Green Aspect (Ø${lensDiaMm} mm)` },
  ];
  for (const sp of lensSpecs) {
    const isLit = phase === sp.key;
    // Slight forward cylindrical pod shoulder
    createCylMm(headGroup, lensDiaMm / 2 + 18, lensDiaMm / 2 + 24, 24, housingMat, {
      y: mm(sp.y),
      z: mm(headFrontZ + 4),
      rx: Math.PI / 2,
      name: `veh_pod_${sp.key}`,
      label: `${sp.key.toUpperCase()} Aspect Pod`,
    }, 28);
    // Circular Fresnel LED lens
    const tex = createVehLensTexture(sp.hex, sp.dim, isLit);
    const lensMat = new THREE.MeshStandardMaterial({
      map: tex || undefined,
      color: tex ? 0xffffff : (isLit ? sp.emissive : 0x22262b),
      emissive: isLit ? sp.emissive : 0x000000,
      emissiveIntensity: isLit ? 1.1 : 0,
      roughness: 0.2,
      metalness: 0.08,
      userData: { materialLabel: `LED Signal Lens — ${sp.label}` },
    });
    createCylMm(headGroup, lensDiaMm / 2, lensDiaMm / 2, 10, lensMat, {
      y: mm(sp.y),
      z: mm(headFrontZ + 12),
      rx: Math.PI / 2,
      name: `veh_lens_${sp.key}`,
      label: sp.label,
    }, 28);
    // Thick-walled TOP-mounted cutaway visor hood
    addTopSignalVisorMm(headGroup, lensDiaMm / 2, visorD, headFrontZ + 14, podMat, sp.y, `veh_visor_${sp.key}`, `${sp.key.toUpperCase()} Signal Visor Hood`);
  }

  group.add(headGroup);
  return { headW, headH, headD, headTopY: headBottomY + headH };
}

// Sculpted 2-aspect pedestrian signal head (chamfered rear body, ROUND Ø200 Red/Green Man lenses, TOP visors)
function addPedestrianHeadAndButton(group, poleDiaMm, pedBottomY, pedPhase, pedSide, mats) {
  const dir = pedSide === 'left' ? -1 : 1; // right (+X) default per CEDD Object Sheet
  const ry = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
  const poleR = poleDiaMm / 2;
  const armLen = 88;
  const lensDia = 190;
  const pedW = 268;
  const rearW = 112;
  const pedPitch = 238;
  const pedH = 516;
  const pedD = 185;
  const visorD = 155;

  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x2a2e33,
    roughness: 0.52,
    metalness: 0.22,
    userData: { materialLabel: 'Chamfered Pedestrian Signal Housing (Matte Black)' },
  });
  const podMat = new THREE.MeshStandardMaterial({
    color: 0x1f2327,
    roughness: 0.48,
    metalness: 0.18,
    userData: { materialLabel: 'Pedestrian Aspect Pod & Visor Hood' },
  });
  const bracketMat = new THREE.MeshStandardMaterial({
    color: 0x626b63,
    roughness: 0.48,
    metalness: 0.36,
    userData: { materialLabel: 'Signal Pole Mounting Bracket (Olive-Grey)' },
  });

  // Twin bolted Ø114.3 collars + tapered side brackets connecting pole cleanly to chamfered pedestrian head back
  for (const by of [pedBottomY + pedH * 0.25, pedBottomY + pedH * 0.75]) {
    addPoleCollarMm(group, poleDiaMm, by, 40, ry, armLen + 18, bracketMat, mats.stainlessSteel, 'ped_mount');
  }

  const pedGroup = new THREE.Group();
  pedGroup.position.set(0, mm(pedBottomY + pedH / 2), 0);
  pedGroup.rotation.y = ry;
  const headBackZ = poleR + armLen;
  const headFrontZ = headBackZ + pedD;

  // Sculpted chamfered triangular-rear pedestrian head body (exact silhouette in CEDD PLAN!)
  const bodyGeo = createChamferedHousingGeo(pedW, rearW, pedD, pedH - 10, 20, 6);
  addMesh(pedGroup, bodyGeo, housingMat, {
    z: mm(headBackZ),
    name: 'ped_signal_housing',
    label: '2-Aspect Pedestrian Signal Head (Chamfered Body)',
    dimsMm: `${pedW} × ${pedD} × ${pedH} mm`,
  });
  // Horizontal seam groove between top Red Man & bottom Green Man pods
  createBoxMm(pedGroup, pedW - 8, 6, 52, podMat, {
    z: mm(headFrontZ - 24),
    name: 'ped_module_seam',
    label: 'Pedestrian Module Seam Groove',
  });

  for (const [key, yOff, isGreen] of [['red', pedPitch / 2, false], ['green', -pedPitch / 2, true]]) {
    const isLit = pedPhase === key;
    // Cylindrical pod shoulder
    createCylMm(pedGroup, lensDia / 2 + 16, lensDia / 2 + 21, 22, housingMat, {
      y: mm(yOff),
      z: mm(headFrontZ + 3),
      rx: Math.PI / 2,
      name: `ped_pod_${key}`,
      label: `${isGreen ? 'Green' : 'Red'} Man Aspect Pod`,
    }, 28);
    // CIRCULAR Red Man / Green Man Fresnel lens disc (NOT square!)
    const tex = createPedAspectTexture(isGreen, isLit);
    const lensMat = new THREE.MeshStandardMaterial({
      map: tex || undefined,
      color: tex ? 0xffffff : (isLit ? (isGreen ? 0x22ff88 : 0xff3b30) : 0x22252a),
      emissive: isLit ? (isGreen ? 0x16a34a : 0xdc2626) : 0x000000,
      emissiveIntensity: isLit ? 0.8 : 0,
      roughness: 0.22,
      userData: { materialLabel: isGreen ? 'Walking Green Man Circular Aspect' : 'Standing Red Man Circular Aspect' },
    });
    const lensDiscGeo = new THREE.CircleGeometry(mm(lensDia / 2), 32);
    addMesh(pedGroup, lensDiscGeo, lensMat, {
      y: mm(yOff),
      z: mm(headFrontZ + 16),
      name: `ped_lens_${key}`,
      label: isGreen ? 'Walking Green Man Circular Aspect' : 'Standing Red Man Circular Aspect',
      dimsMm: `Ø${lensDia} mm circular lens`,
    });
    // Thick-walled TOP-mounted cutaway visor hood
    addTopSignalVisorMm(pedGroup, lensDia / 2, visorD, headFrontZ + 14, podMat, yOff, `ped_visor_${key}`, `${isGreen ? 'Green' : 'Red'} Man Visor Hood`);
  }
  group.add(pedGroup);

  // Exact DWG curved pie-sector speaker unit (matches AutoCAD screenshot):
  // Top view: concave inner arc hugging Ø114.3 pole, straight flaring side walls, convex circular outer arc.
  // Curved front face: top ~28% solid slate-grey fascia + 3 horizontal rows of crisp vertical acoustic slots.
  const createSpeakerGrilleTexture = () => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx || !ctx.fillRect) return null;

    // Dark slate-grey curved front fascia
    ctx.fillStyle = '#484d55';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle outer bezel border blending cleanly with matching outer shell
    ctx.strokeStyle = '#535861';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 504);

    // 3 horizontal bands of vertical acoustic louver slots (lower ~72%, matching DWG render)
    const rowTops = [152, 270, 388];
    const rowH = 92;
    const slotCount = 34;
    const padX = 28;
    const usableW = 512 - padX * 2;
    const pitch = usableW / slotCount;
    const slotW = Math.max(4, pitch * 0.56);

    for (const ry0 of rowTops) {
      for (let i = 0; i < slotCount; i++) {
        const sx = padX + i * pitch + (pitch - slotW) / 2;
        ctx.fillStyle = '#14171a';
        ctx.fillRect(sx, ry0, slotW, rowH);
        // Subtle metallic inner edge highlight so slots read crisp against dark fascia
        ctx.fillStyle = 'rgba(215, 222, 232, 0.35)';
        ctx.fillRect(sx + slotW - 1.5, ry0, 1.5, rowH);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const spkBodyMat = new THREE.MeshStandardMaterial({
    color: 0x484d55,
    roughness: 0.46,
    metalness: 0.25,
    userData: { materialLabel: 'Audible Speaker Wedge Housing (Dark Slate Grey)' },
  });
  const spkGrilleTex = createSpeakerGrilleTexture();
  const spkFrontMat = new THREE.MeshStandardMaterial({
    map: spkGrilleTex || undefined,
    color: spkGrilleTex ? 0xffffff : 0x3b4046,
    roughness: 0.46,
    metalness: 0.25,
    side: THREE.DoubleSide,
    userData: { materialLabel: 'Speaker Curved Slotted Acoustic Face' },
  });

  // 1. Audible Speaker Unit (y = 1995..2235 mm, H = 240 mm, arc-tapered sector wedge on pedestrian side)
  const spkY = 2115;
  const spkH = 240;
  const rInner = poleR - 1; // snug flush seat against Ø114.3 pole cylinder
  const rOuter = 225;
  const halfAngIn = (46 * Math.PI) / 180;  // concave arc hugging pole side
  const halfAngOut = (27 * Math.PI) / 180; // convex arc width ≈ 204 mm

  const spkShape = new THREE.Shape();
  // Build in 2D XY (which maps to XZ around +X after rotateX(+PI/2))
  spkShape.absarc(0, 0, mm(rOuter), -halfAngOut, halfAngOut, false);
  spkShape.lineTo(mm(rInner * Math.cos(halfAngIn)), mm(rInner * Math.sin(halfAngIn)));
  spkShape.absarc(0, 0, mm(rInner), halfAngIn, -halfAngIn, true);
  spkShape.closePath();

  const spkGeo = new THREE.ExtrudeGeometry(spkShape, {
    depth: mm(spkH),
    bevelEnabled: false,
    curveSegments: 28,
  });
  spkGeo.rotateX(Math.PI / 2);
  spkGeo.translate(0, mm(spkH / 2), 0);
  spkGeo.computeVertexNormals();

  // Build exact curved front grille arc strip with clean 0..1 UVs (0.8 mm proud of rOuter -> zero z-fighting!)
  const arcSegs = 28;
  const gR = mm(rOuter + 0.8);
  const gHalfH = mm(spkH / 2 - 4);
  const gHalfA = halfAngOut * 0.96;
  const gPos = [];
  const gUv = [];
  const gIdx = [];
  for (let i = 0; i <= arcSegs; i++) {
    const t = i / arcSegs;
    const a = -gHalfA + gHalfA * 2 * t;
    const gx = gR * Math.cos(a);
    const gz = gR * Math.sin(a);
    // Bottom vertex (v = 0) & top vertex (v = 1)
    gPos.push(gx, -gHalfH, gz, gx, gHalfH, gz);
    gUv.push(t, 0, t, 1);
    if (i < arcSegs) {
      const k = i * 2;
      gIdx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const grilleGeo = new THREE.BufferGeometry();
  grilleGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
  grilleGeo.setAttribute('uv', new THREE.Float32BufferAttribute(gUv, 2));
  grilleGeo.setIndex(gIdx);
  grilleGeo.computeVertexNormals();

  const spkGroup = new THREE.Group();
  spkGroup.position.set(0, mm(spkY), 0);
  spkGroup.rotation.y = dir === 1 ? 0 : Math.PI; // points straight along +X (right) or -X (left)
  addMesh(spkGroup, spkGeo, spkBodyMat, {
    name: 'speaker_wedge_body',
    label: 'Audible Speaker Unit (Arc-Tapered Sector Wedge, H = 240mm)',
    dimsMm: `Ø${Math.round(rOuter * 2)} arc × ${spkH} H mm`,
    materialName: 'Weatherproof Cast Aluminium Housing · Traffic Grey',
  });
  addMesh(spkGroup, grilleGeo, spkFrontMat, {
    name: 'speaker_curved_grille',
    label: 'Speaker Curved 3-Band Acoustic Grille',
  });
  group.add(spkGroup);

  // 2. Yellow Touch Sensor / Push-Button Unit (EXACT DWG curved fin/teardrop profile — NO text, NO real button!)
  // Measured from Civil 3D Object Sheet Side Elevation:
  //   y = 994..1185 mm (H = 196 mm), max projection = 43 mm, mounted flush on vehicular (+Z) side of pole!
  //   Side profile (height above bottom : projection mm): 0:31, 6:37, 37:43, 68:43, 98:43, 129:37, 160:25, 190:6
  const btnMat = new THREE.MeshStandardMaterial({
    color: 0xeeb422,
    roughness: 0.36,
    metalness: 0.08,
    userData: { materialLabel: 'Yellow Touch Sensor Housing (BS 381C Yellow)' },
  });
  const btnBaseY = 994;
  const btnWidthMm = 88;
  const btnShape = new THREE.Shape();
  // Cross-section in XY where X = projection from pole surface (0 = flush into pole), Y = height from bottom (0..196)
  btnShape.moveTo(mm(-14), mm(0));
  btnShape.lineTo(mm(31), mm(0));
  btnShape.quadraticCurveTo(mm(40), mm(4), mm(43), mm(37));
  btnShape.lineTo(mm(43), mm(98));
  btnShape.bezierCurveTo(mm(43), mm(136), mm(24), mm(174), mm(6), mm(190));
  btnShape.quadraticCurveTo(mm(0), mm(196), mm(-14), mm(196));
  btnShape.closePath();

  const btnGeo = new THREE.ExtrudeGeometry(btnShape, {
    depth: mm(btnWidthMm),
    bevelEnabled: true,
    bevelThickness: mm(6),
    bevelSize: mm(5),
    bevelSegments: 3,
    curveSegments: 16,
  });
  // Center width along Z, then rotate so projection (+X) points straight out along +Z (vehicular head side)
  btnGeo.translate(0, 0, -mm(btnWidthMm / 2));
  btnGeo.rotateY(-Math.PI / 2);

  addMesh(group, btnGeo, btnMat, {
    y: mm(btnBaseY),
    z: mm(poleR),
    name: 'touch_sensor_unit',
    label: 'Yellow Touch Sensor Unit (y = 994–1185mm, Curved Fin Profile)',
    dimsMm: `${btnWidthMm} × 43 × 196 mm`,
    materialName: 'Moulded Polymer / Die-Cast Aluminium · Safety Yellow',
  });
}

// Common pole + chamfered collar ring + dome cap + footing matching CEDD Object Sheets
function addSignalPole(group, poleDiaMm, poleTopY, mats) {
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x7a8072, // authentic olive-grey finish from CEDD BIM Object Sheet renders
    metalness: 0.42,
    roughness: 0.46,
    userData: { materialLabel: '100mm NB G.I. Signal Pole (Olive-Grey)' },
  });
  const embed = 600;
  createCylMm(group, poleDiaMm / 2, poleDiaMm / 2, poleTopY + embed, poleMat, {
    y: mm((poleTopY - embed) / 2),
    name: 'signal_pole_chs',
    label: `Ø${poleDiaMm} mm (100 NB) Traffic Signal Pole`,
    dimsMm: `Ø${poleDiaMm} × ${poleTopY + embed} mm`,
    materialName: 'Galvanized Steel Tube · Painted Traffic Signal Grey',
  }, 28);
  // Stepped collar ring & rounded dome cap
  createCylMm(group, poleDiaMm / 2 + 5, poleDiaMm / 2 + 5, 22, poleMat, {
    y: mm(poleTopY - 11),
    name: 'signal_pole_cap_collar',
    label: 'Signal Pole Cap Collar',
  }, 28);
  createDomeCapMm(group, poleDiaMm * 0.56, poleDiaMm / 2 + 5, poleMat, {
    y: mm(poleTopY),
    name: 'signal_pole_cap',
    label: 'Signal Pole Top Dome Cap',
  });
  // Concrete foundation (500×500×600 Grade 20/20 per HyD H 2146 / EM(A1)-15348 reference)
  createConcreteFootingMm(group, 500, 500, embed, { w: 200, h: 8, d: 200, yOffsetFromBottom: 80 }, mats);
}

export const TRAFFIC_LIGHT_MODELS = [
  {
    id: 'ftl_tlp_veh',
    drawingNo: 'Vehicular',
    title: 'Vehicular Traffic Light',
    category: 'Traffic Lights',
    pdfUrl: 'https://www.td.gov.hk/en/transport_in_hong_kong/traffic_light/index.html',
    description: 'Standard Hong Kong vehicular traffic light pole (non-HyD drawing, TPDM Vol. 4 nominal dimensions): Ø114.3mm (100mm NB) olive-grey G.I. pole with sculpted chamfered 3-aspect vehicular signal head (Ø200 / Ø300mm), circular Fresnel LED lenses, thick-walled top cutaway visors, tapered bolted brackets, optional contrast backing board, and 500×500×600 Grade 20/20 foundation.',
    specs: {
      steel: 'Ø114.3mm (100mm NB) G.I. Signal Pole + Tapered Brackets & M10 S.S. Clamp Bolts',
      concrete: 'Grade 20/20 Concrete Foundation (500×500×600mm, Ref. H 2146 / EM(A1)-15348)',
      finish: 'Traffic Signal Olive-Grey Pole; Matte Black Chamfered Housing & Thick-Walled Visors',
      notes: 'Typical HK installation dimensions per TPDM Vol. 4 (Ø200/Ø300mm aspects).',
    },
    params: [
      { key: 'poleHeight', label: 'Pole Height Above Ground', type: 'range', min: 3200, max: 4200, step: 100, default: 3600, unit: 'mm' },
      {
        key: 'lensDia',
        label: 'Aspect Diameter (TPDM Vol. 4)',
        type: 'select',
        options: [
          { value: 200, label: 'Ø200 mm (Standard Urban)' },
          { value: 300, label: 'Ø300 mm (High-Conspicuity)' },
        ],
        default: 200,
      },
      {
        key: 'phase',
        label: 'Active Signal Phase',
        type: 'select',
        options: [
          { value: 'red', label: 'Red (Stop)' },
          { value: 'amber', label: 'Amber (Caution)' },
          { value: 'green', label: 'Green (Go)' },
          { value: 'off', label: 'All Off' },
        ],
        default: 'green',
      },
      { key: 'backingBoard', label: 'Contrast Backing Board', type: 'toggle', default: false },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const poleDia = 114.3;
      const poleH = Number(params.poleHeight) || 3600;
      const lensDia = Number(params.lensDia) || 200;
      const headH = (lensDia === 300 ? 355 : 265) * 2 + lensDia + (lensDia === 300 ? 92 : 80);
      const headBotY = poleH - 120 - headH;

      addSignalPole(group, poleDia, poleH, mats);
      addVehicularSignalHead(group, poleDia, headBotY, lensDia, params.phase || 'green', Boolean(params.backingBoard), mats);

      return {
        group,
        dimensionsMm: { length: lensDia + 280, width: 520, height: poleH + 60 },
        summary: `Vehicular Traffic Light · Ø114.3 pole (${poleH}mm) · 3× Ø${lensDia} aspects`,
      };
    },
  },

  {
    id: 'ftl_tlp_veh_ped',
    drawingNo: 'Veh. & Ped.',
    title: 'Vehicular & Pedestrian Traffic Light',
    category: 'Traffic Lights',
    pdfUrl: 'https://www.td.gov.hk/en/transport_in_hong_kong/traffic_light/index.html',
    description: 'Standard Hong Kong combined vehicular and pedestrian traffic light pole (non-HyD drawing, TPDM Vol. 4 / eATS guidelines): Ø114.3mm (100mm NB) pole with chamfered 3-aspect vehicular head (+Z), perpendicular 2-aspect circular Red/Green Man pedestrian head (±X), 1950mm louvered eATS audible speaker unit, and 1050mm yellow contactless touch-sensor unit with tactile layout map & vibrating cone.',
    specs: {
      steel: 'Ø114.3mm (100mm NB) G.I. Signal Pole + Tapered Bolted Brackets per Head',
      concrete: 'Grade 20/20 Concrete Foundation (500×500×600mm, Ref. H 2146 / EM(A1)-15348)',
      finish: 'Olive-Grey Pole; Matte Black Chamfered Housings; Dark Grey Speaker; BS 381C Yellow eATS Unit',
      notes: 'Speaker mounted at 1.85–2.0m (1950mm shown); touch sensor at 0.9–1.2m (1050mm shown) per TD eATS guidelines.',
    },
    params: [
      { key: 'poleHeight', label: 'Pole Height Above Ground', type: 'range', min: 3400, max: 4400, step: 100, default: 3700, unit: 'mm' },
      {
        key: 'lensDia',
        label: 'Vehicular Aspect Dia.',
        type: 'select',
        options: [
          { value: 200, label: 'Ø200 mm (Standard Urban)' },
          { value: 300, label: 'Ø300 mm (High-Conspicuity)' },
        ],
        default: 200,
      },
      {
        key: 'vehPhase',
        label: 'Vehicular Signal Phase',
        type: 'select',
        options: [
          { value: 'red', label: 'Red (Stop)' },
          { value: 'amber', label: 'Amber (Caution)' },
          { value: 'green', label: 'Green (Go)' },
          { value: 'off', label: 'All Off' },
        ],
        default: 'red',
      },
      {
        key: 'pedPhase',
        label: 'Pedestrian Signal Phase',
        type: 'select',
        options: [
          { value: 'green', label: 'Green Man (Walk)' },
          { value: 'red', label: 'Red Man (Do Not Walk)' },
          { value: 'off', label: 'All Off' },
        ],
        default: 'green',
      },
      {
        key: 'pedSide',
        label: 'Pedestrian Head Side',
        type: 'select',
        options: [
          { value: 'right', label: 'Right Side (+X, Object Sheet)' },
          { value: 'left', label: 'Left Side (-X)' },
        ],
        default: 'right',
      },
      { key: 'backingBoard', label: 'Vehicular Backing Board', type: 'toggle', default: false },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const poleDia = 114.3;
      const poleH = Number(params.poleHeight) || 3700;
      const lensDia = Number(params.lensDia) || 200;
      const headH = (lensDia === 300 ? 355 : 265) * 2 + lensDia + (lensDia === 300 ? 92 : 80);
      const vehBotY = poleH - 120 - headH;
      const pedBotY = Math.max(2050, vehBotY - 360);

      addSignalPole(group, poleDia, poleH, mats);
      addVehicularSignalHead(group, poleDia, vehBotY, lensDia, params.vehPhase || 'red', Boolean(params.backingBoard), mats);
      addPedestrianHeadAndButton(group, poleDia, pedBotY, params.pedPhase || 'green', params.pedSide || 'right', mats);

      return {
        group,
        dimensionsMm: { length: 680, width: 700, height: poleH + 60 },
        summary: `Vehicular & Pedestrian Traffic Light · Ø114.3 (${poleH}mm) · eATS speaker & touch sensor`,
      };
    },
  },
];
