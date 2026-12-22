import * as THREE from 'three';

function makeConcreteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b4b8b5';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 145 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgba(${v},${v},${v - 2},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAsphaltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2d3136';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 30 + Math.floor(Math.random() * 45);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.5)`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBlockPavingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8b8e90';
  ctx.fillRect(0, 0, 256, 256);
  const bw = 64;
  const bh = 32;
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * (bw / 2);
    for (let col = -1; col < 5; col++) {
      const shade = 148 + ((row * 7 + col * 13) % 24);
      ctx.fillStyle = `rgb(${shade},${shade - 2},${shade - 5})`;
      ctx.fillRect(col * bw + offset + 2, row * bh + 2, bw - 3, bh - 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStreetNamePlateTexture({
  enName = 'Des Voeux Road Central',
  zhName = '德輔道中',
  leftNums = '317 ◆ 287',
  rightNums = '285 ◆ 85',
  arrowMode = 'double',
  lengthMm = 1400,
}) {
  const w = 1024;
  const h = Math.round((324 / lengthMm) * w);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = Math.max(180, h);
  const ctx = canvas.getContext('2d');
  const cw = canvas.width;
  const ch = canvas.height;

  // White reflective background with black 12mm border (scaled)
  ctx.fillStyle = '#f4f6f8';
  ctx.fillRect(0, 0, cw, ch);

  const border = Math.max(6, Math.round((12 / 324) * ch));
  ctx.strokeStyle = '#111315';
  ctx.lineWidth = border;
  ctx.strokeRect(border / 2, border / 2, cw - border, ch - border);

  // Left and/or right directional arrows per H2206D
  ctx.fillStyle = '#111315';
  const arrowW = Math.round(cw * 0.065);
  const midY = ch / 2;
  const tipPad = border * 1.4;

  const drawArrow = (isLeft) => {
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(tipPad, midY);
      ctx.lineTo(tipPad + arrowW, border);
      ctx.lineTo(tipPad + arrowW, ch - border);
    } else {
      ctx.moveTo(cw - tipPad, midY);
      ctx.lineTo(cw - tipPad - arrowW, border);
      ctx.lineTo(cw - tipPad - arrowW, ch - border);
    }
    ctx.closePath();
    ctx.fill();
  };

  if (arrowMode === 'double' || arrowMode === 'left') drawArrow(true);
  if (arrowMode === 'double' || arrowMode === 'right') drawArrow(false);

  // English street name (top half)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const enSize = Math.round(ch * 0.25);
  ctx.font = `700 ${enSize}px "Arial", "Helvetica Neue", sans-serif`;
  ctx.fillText(enName, cw / 2, ch * 0.31, cw * 0.78);

  // Chinese street name (bottom half center)
  const zhSize = Math.round(ch * 0.28);
  ctx.font = `700 ${zhSize}px "Microsoft JhengHei", "PingFang HK", "Noto Sans TC", sans-serif`;
  ctx.fillText(zhName, cw / 2, ch * 0.71, cw * 0.42);

  // Building numbers flanking Chinese name
  const numSize = Math.round(ch * 0.16);
  ctx.font = `700 ${numSize}px "Arial", sans-serif`;
  if (leftNums && (arrowMode === 'double' || arrowMode === 'left')) {
    ctx.textAlign = 'left';
    ctx.fillText(leftNums, tipPad + arrowW + 10, ch * 0.72, cw * 0.22);
  }
  if (rightNums && (arrowMode === 'double' || arrowMode === 'right')) {
    ctx.textAlign = 'right';
    ctx.fillText(rightNums, cw - tipPad - arrowW - 10, ch * 0.72, cw * 0.22);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createKeepLeftSignTexture(direction = 'left') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0055a5';
  ctx.fillRect(0, 0, 512, 512);

  // White outer ring
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(256, 256, 232, 0, Math.PI * 2);
  ctx.stroke();

  // White arrow pointing bottom-left or bottom-right (45 deg)
  ctx.save();
  ctx.translate(256, 256);
  ctx.rotate(direction === 'left' ? Math.PI * 0.75 : Math.PI * 0.25);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-130, -24, 180, 48);
  ctx.beginPath();
  ctx.moveTo(145, 0);
  ctx.lineTo(35, -88);
  ctx.lineTo(35, 88);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTrafficSignTexture(signType = 'stop') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  if (signType === 'no_entry') {
    ctx.fillStyle = '#d3212c';
    ctx.beginPath();
    ctx.arc(256, 256, 240, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(76, 212, 360, 88);
  } else if (signType === 'give_way') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(256, 476);
    ctx.lineTo(30, 56);
    ctx.lineTo(482, 56);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 44;
    ctx.strokeStyle = '#d3212c';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.font = 'bold 54px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('GIVE', 256, 175);
    ctx.fillText('WAY', 256, 235);
    ctx.font = 'bold 50px "Microsoft JhengHei", sans-serif';
    ctx.fillText('讓路', 256, 305);
  } else {
    // 50 km/h speed limit
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(256, 256, 240, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 42;
    ctx.strokeStyle = '#d3212c';
    ctx.stroke();
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 215px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('50', 256, 265);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPitCoverLabelTexture({
  text = 'ATC',
  bgHex = '#2c3034',
  fgHex = '#d8dde2',
  borderHex = '#40464d',
  aspect = 1.6,
} = {}) {
  if (typeof document === 'undefined') return null;
  const w = 512;
  const h = Math.max(128, Math.round(w / aspect));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = Math.max(8, Math.round(Math.min(w, h) * 0.05));
  ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth);
  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = Math.round(Math.min(h * 0.56, (w * 0.78) / Math.max(2, text.length * 0.58)));
  ctx.font = `700 ${fontSize}px "Arial", "Helvetica Neue", sans-serif`;
  ctx.fillText(text, w / 2, h / 2, w * 0.86);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createMaterialLibrary() {
  const concreteTex = makeConcreteTexture();
  const asphaltTex = makeAsphaltTexture();
  const pavingTex = makeBlockPavingTexture();

  return {
    galvanizedSteel: new THREE.MeshStandardMaterial({
      color: 0xb9c2c9,
      metalness: 0.72,
      roughness: 0.34,
      userData: { materialLabel: 'Grade S275 Steel · Hot-Dip Galvanized (BS EN ISO 1461)' },
    }),
    paintedGrey: new THREE.MeshStandardMaterial({
      // BS 5252F 18B19 grey (standard HyD Paint System 1)
      color: 0x7b8287,
      metalness: 0.25,
      roughness: 0.48,
      userData: { materialLabel: 'Galvanized Steel · Paint System I Grey (BS 5252F 18B19)' },
    }),
    paintedBlack: new THREE.MeshStandardMaterial({
      // RAL 9017 Traffic Black (Type 13 railing posts)
      color: 0x1e2022,
      metalness: 0.2,
      roughness: 0.45,
      userData: { materialLabel: 'Galvanized Steel · Powdercoat Black (RAL 9017)' },
    }),
    paintedYellow: new THREE.MeshStandardMaterial({
      // RAL 1036 / BS 381C No.355 Traffic Gold/Yellow
      color: 0xdca316,
      metalness: 0.2,
      roughness: 0.4,
      userData: { materialLabel: 'Galvanized Steel · Powdercoat / Paint Yellow (RAL 1036 / BS 381C)' },
    }),
    paintedGreen: new THREE.MeshStandardMaterial({
      // BS 381C No.262 / RAL 6000 Patina Green
      color: 0x246b45,
      metalness: 0.2,
      roughness: 0.45,
      userData: { materialLabel: 'Galvanized Steel · Green (BS 381C No.262 / RAL 6000)' },
    }),
    paintedCharcoal: new THREE.MeshStandardMaterial({
      // RAL 7021 Charcoal Grey (Type 7 & 8 Railings)
      color: 0x2f3439,
      metalness: 0.22,
      roughness: 0.52,
      userData: { materialLabel: 'Galvanized Steel · Powdercoat Charcoal Grey (RAL 7021)' },
    }),
    paintedBlue: new THREE.MeshStandardMaterial({
      // NCS 1548-R89B Blue (Type 9 Railing)
      color: 0x2f74b5,
      metalness: 0.2,
      roughness: 0.45,
      userData: { materialLabel: 'Galvanized Steel · Blue Powdercoat (NCS 1548-R89B)' },
    }),
    paintedLightGrey: new THREE.MeshStandardMaterial({
      // NCS 2010-R90B Cool Light Grey (Type 9 Railing)
      color: 0xaab2ba,
      metalness: 0.25,
      roughness: 0.48,
      userData: { materialLabel: 'Galvanized Steel · Cool Grey Powdercoat (NCS 2010-R90B)' },
    }),
    paintedRed: new THREE.MeshStandardMaterial({
      // BS 381C No.537 Restricted Zone Red
      color: 0xc22b26,
      metalness: 0.2,
      roughness: 0.45,
      userData: { materialLabel: 'Galvanized Steel · Restricted Zone Red (BS 381C No.537)' },
    }),
    stainlessSteel: new THREE.MeshStandardMaterial({
      // SS Grade 1.4401 mill finish
      color: 0xd9dee3,
      metalness: 0.9,
      roughness: 0.2,
      userData: { materialLabel: 'Stainless Steel Grade 1.4401 (Mill Finish)' },
    }),
    concreteExposed: new THREE.MeshStandardMaterial({
      map: concreteTex,
      color: 0xd2d5d1,
      metalness: 0.02,
      roughness: 0.85,
      userData: { materialLabel: 'Grade 30/20 Precast Concrete (Class F5 Exposed)' },
    }),
    rebarSteel: new THREE.MeshStandardMaterial({
      color: 0x3b424c,
      metalness: 0.72,
      roughness: 0.35,
      userData: { materialLabel: 'Welded Steel Fabric to BS 4483 Type A393' },
    }),
    concreteFooting: new THREE.MeshStandardMaterial({
      map: concreteTex,
      color: 0x9fa39e,
      metalness: 0.02,
      roughness: 0.92,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      userData: { materialLabel: 'Grade 20/20 Concrete Footing' },
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      color: 0x2c3035,
      metalness: 0.55,
      roughness: 0.5,
      userData: { materialLabel: 'Coated Mild Steel / Moulded Polymer' },
    }),
    whiteBand: new THREE.MeshStandardMaterial({
      color: 0xf2f4f7,
      metalness: 0.05,
      roughness: 0.35,
      userData: { materialLabel: 'Painted / Retro-Reflective White Band' },
    }),
    fluorescentYellow: new THREE.MeshStandardMaterial({
      color: 0xd8f01e,
      emissive: 0x292f00,
      metalness: 0.05,
      roughness: 0.3,
      userData: { materialLabel: 'BS EN 12899-1 Class R3B-UK Fluorescent Yellow Sheeting' },
    }),
    ropeYellow: new THREE.MeshStandardMaterial({
      color: 0xd89f1d,
      metalness: 0.02,
      roughness: 0.88,
      userData: { materialLabel: '12-Strand Braided Polyamide Fibre Rope (Yellow, ASTM D3801 V-0)' },
    }),
    ropeNavy: new THREE.MeshStandardMaterial({
      color: 0x1d3f6e,
      metalness: 0.02,
      roughness: 0.88,
      userData: { materialLabel: '12-Strand Braided Polyamide Fibre Rope (Navy, ASTM D3801 V-0)' },
    }),
    castIron: new THREE.MeshStandardMaterial({
      color: 0x33383e,
      metalness: 0.62,
      roughness: 0.56,
      userData: { materialLabel: 'Cast Iron (BS EN 124 / BS 1452 Grade EN-GJL)' },
    }),
    pvcDuct: new THREE.MeshStandardMaterial({
      color: 0x545d66,
      metalness: 0.06,
      roughness: 0.44,
      userData: { materialLabel: 'UPVC Cable Duct (Class B / BS EN 1401)' },
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xb87042,
      metalness: 0.85,
      roughness: 0.28,
      userData: { materialLabel: 'Copper Earth Electrode / Rod (Ø16 mm)' },
    }),
    mortarBed: new THREE.MeshStandardMaterial({
      color: 0x8e908a,
      metalness: 0.02,
      roughness: 0.94,
      userData: { materialLabel: 'Grade 20/20 Concrete Foundation & Backing' },
    }),
    sandCementMortar: new THREE.MeshStandardMaterial({
      color: 0xc4a977,
      metalness: 0.0,
      roughness: 0.97,
      userData: { materialLabel: '1:3 Sand-Cement Mortar Bedding & Joint' },
    }),
    foamSeal: new THREE.MeshStandardMaterial({
      color: 0xc9b47e,
      metalness: 0.02,
      roughness: 0.9,
      userData: { materialLabel: 'Expandable Resin Foam / Denso Gas-Sealing Material' },
    }),
    polyProp: new THREE.MeshStandardMaterial({
      color: 0x2d537a,
      metalness: 0.05,
      roughness: 0.42,
      userData: { materialLabel: 'Moulded Polypropylene Single-Piece Duct Plug' },
    }),
    asphalt: new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.9,
      metalness: 0.05,
    }),
    blockPaving: new THREE.MeshStandardMaterial({
      map: pavingTex,
      roughness: 0.88,
      metalness: 0.02,
    }),
  };
}
