import * as THREE from 'three';
import {
  mm,
  addMesh,
  createBoxMm,
  createCylMm,
} from '../geometryHelpers.js';

// Shared local material helpers so Section 1 cutaway layers read clearly in 3D
function makeLayerMats(mats) {
  return {
    concreteSlab: new THREE.MeshStandardMaterial({
      color: 0xc2c6c9,
      roughness: 0.9,
      userData: { materialLabel: 'Pavement Concrete Slab' },
    }),
    concretePatch: new THREE.MeshStandardMaterial({
      color: 0xd9dde0,
      roughness: 0.85,
      userData: { materialLabel: 'Grade 40/20 Reinstated / Patch Concrete' },
    }),
    subBase: new THREE.MeshStandardMaterial({
      color: 0x8b7e6a,
      roughness: 0.96,
      userData: { materialLabel: 'Granular / Lean Concrete Sub-Base' },
    }),
    subgrade: new THREE.MeshStandardMaterial({
      color: 0x5c4a3a,
      roughness: 0.98,
      userData: { materialLabel: 'Compacted Backfill / Subgrade' },
    }),
    roadBase: new THREE.MeshStandardMaterial({
      color: 0x3b3f45,
      roughness: 0.92,
      userData: { materialLabel: 'Bituminous Road-Base (AC37.5)' },
    }),
    baseCourse: new THREE.MeshStandardMaterial({
      color: 0x2c3036,
      roughness: 0.9,
      userData: { materialLabel: 'Bituminous Base Course (AC28/37.5)' },
    }),
    wearingCourse: new THREE.MeshStandardMaterial({
      color: 0x1f2328,
      roughness: 0.88,
      userData: { materialLabel: 'Bituminous Wearing Course (AC10/20)' },
    }),
    hmfc: new THREE.MeshStandardMaterial({
      color: 0x191d22,
      roughness: 0.94,
      userData: { materialLabel: '30mm Highly Modified Friction Course (H 1135)' },
    }),
    cushion: new THREE.MeshStandardMaterial({
      color: 0x52565c,
      roughness: 0.88,
      userData: { materialLabel: '20mm Cushion Course Material (H 1135)' },
    }),
    polythene: new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      roughness: 0.4,
      side: THREE.DoubleSide,
      userData: { materialLabel: '0.125mm Polythene Sheeting' },
    }),
    filler: new THREE.MeshStandardMaterial({
      color: 0x6b4f3a,
      roughness: 0.92,
      userData: { materialLabel: 'Compressible Joint Filler Board' },
    }),
    sealant: new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.55,
      userData: { materialLabel: 'Approved Joint Sealant / Sealing Strip' },
    }),
    bondBreaker: new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      roughness: 0.6,
      userData: { materialLabel: 'Bond Breaker Tape' },
    }),
    pvcSleeve: new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.45,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      userData: { materialLabel: 'Tight-Fitting PVC Anti-Corrosive Sleeve' },
    }),
    geogrid: new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.7,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      userData: { materialLabel: 'GLASGRID SAMI Geogrid (200/100 kN/m, H 1110B)' },
    }),
    epoxyGrout: new THREE.MeshStandardMaterial({
      color: 0x0f766e,
      roughness: 0.55,
      userData: { materialLabel: 'Approved Epoxy Resin Grout' },
    }),
    membrane: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.5,
      userData: { materialLabel: 'Waterproofing Membrane (Optional, RD/GN/033)' },
    }),
    brickwork: new THREE.MeshStandardMaterial({
      color: 0x9b4b38,
      roughness: 0.9,
      userData: { materialLabel: 'Brickwork (≥20.5 MPa, 1:3 Mortar, H 1112)' },
    }),
    mortar: mats.sandCementMortar || mats.mortarBed || mats.concreteExposed,
    rebar: mats.rebarSteel || mats.darkSteel,
    timber: new THREE.MeshStandardMaterial({
      color: 0xb68a52,
      roughness: 0.82,
      userData: { materialLabel: 'Structural Timber Planking / Joists (H 1133C)' },
    }),
    paverRelaid: new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.85,
      userData: { materialLabel: 'Paving Blocks Taken Up & Relaid (Zone W, H 1131B)' },
    }),
    paverTrench: new THREE.MeshStandardMaterial({
      color: 0xca8a04,
      roughness: 0.85,
      userData: { materialLabel: 'Paving Blocks Removed for Trench Opening (H 1131B)' },
    }),
    paverExist: new THREE.MeshStandardMaterial({
      color: 0x737373,
      roughness: 0.88,
      userData: { materialLabel: 'Existing Undisturbed Paving Blocks (H 1131B)' },
    }),
  };
}

// Helper: steel fabric mesh grid (C503 / C636 / C283) in XZ plane
function addFabricMeshMm(group, x0, x1, z0, z1, yMm, pitchX, pitchZ, barDiaMm, mat, name, label) {
  const lenX = Math.max(20, x1 - x0);
  const lenZ = Math.max(20, z1 - z0);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const r = barDiaMm / 2;
  const nX = Math.max(2, Math.floor(lenX / pitchX) + 1);
  for (let i = 0; i < nX; i++) {
    const x = x0 + (lenX * i) / (nX - 1);
    createCylMm(group, r, r, lenZ, mat, { x: mm(x), y: mm(yMm), z: mm(cz), rx: Math.PI / 2, name, label }, 6);
  }
  const nZ = Math.max(2, Math.floor(lenZ / pitchZ) + 1);
  for (let j = 0; j < nZ; j++) {
    const z = z0 + (lenZ * j) / (nZ - 1);
    createCylMm(group, r, r, lenX, mat, { x: mm(cx), y: mm(yMm + barDiaMm), z: mm(z), rz: Math.PI / 2, name, label }, 6);
  }
}

// Helper: simple wedge/ramp slab along X from x0..x1
function addXSlopePrismMm(group, x0, x1, yBot0, yTop0, yBot1, yTop1, zDepthMm, mat, name, label) {
  const shape = new THREE.Shape();
  shape.moveTo(mm(x0), mm(yBot0));
  shape.lineTo(mm(x1), mm(yBot1));
  shape.lineTo(mm(x1), mm(yTop1));
  shape.lineTo(mm(x0), mm(yTop0));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: mm(zDepthMm), bevelEnabled: false });
  geo.translate(0, 0, -mm(zDepthMm / 2));
  addMesh(group, geo, mat, { name, label });
}

// Helper: pedestrian diversion sign ("PEDESTRIANS 行人") canvas texture
function createPedestrianSignTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (!ctx || !ctx.fillText) return null;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 18;
  ctx.strokeRect(12, 12, 488, 360);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PEDESTRIANS', 256, 105);
  // Right arrow
  ctx.fillRect(106, 165, 220, 42);
  ctx.beginPath();
  ctx.moveTo(310, 130);
  ctx.lineTo(410, 186);
  ctx.lineTo(310, 242);
  ctx.closePath();
  ctx.fill();
  ctx.font = 'bold 88px sans-serif';
  ctx.fillText('行  人', 256, 330);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const SECTION1_EXTENDED_MODELS = [
  // ---------------------------------------------------------------------------
  // 1. Concrete Carriageway Joints & Grooves (H 1105 – H 1109A)
  // ---------------------------------------------------------------------------
  {
    id: 'h1105',
    drawingNo: 'H 1105 / H 1106A / H 1107 / H 1108 / H 1109A',
    hasOwnPavement: true,
    title: 'Concrete Carriageway Joints & Sealing Grooves',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1105.pdf',
    description: 'Federated concrete carriageway joint assembly covering Expansion (H 1105 / Detail C), Contraction (H 1106A / Details A & B), Longitudinal (H 1107), Isolation (H 1107 / Detail D), and Construction Joints Options 1 & 2 (H 1108) with exact mild steel dowels, PVC sleeves, Ø6 cradles on 1:3 mortar bed, 0.125mm polythene, and sealant grooves.',
    specs: {
      steel: 'Ø20/25×650 Dowels @ 300 c/c (H 1105/1106A); Ø12×1000 Tie Bars @ 600 c/c (H 1107/1108); Ø6 Cradles',
      concrete: 'Grade 40/20 Concrete Slab (150–300mm) on 0.125mm Polythene Sheeting',
      finish: 'Approved Joint Sealant + Bond Breaker Tape + 10/20mm Compressible Filler (H 1109A)',
      notes: 'Dowel bars not recommended for slabs <150mm. Cover 60±10mm. 400mm sleeve (transverse) / 150mm sleeve (tie bar).',
    },
    params: [
      {
        key: 'jointType',
        label: 'Joint Type',
        type: 'select',
        options: [
          { value: 'expansion', label: 'Expansion Joint (H 1105 / Detail C)' },
          { value: 'contraction_a', label: 'Contraction Joint — Sealed (H 1106A / Detail A)' },
          { value: 'contraction_b', label: 'Contraction Joint — Unreinforced (H 1106A / Detail B)' },
          { value: 'longitudinal', label: 'Longitudinal Joint (H 1107)' },
          { value: 'isolation', label: 'Isolation Joint (H 1107 / Detail D)' },
          { value: 'construction_1', label: 'Construction Joint — Opt 1 Cast-In (H 1108)' },
          { value: 'construction_2', label: 'Construction Joint — Opt 2 Epoxy Drill (H 1108)' },
        ],
        default: 'expansion',
      },
      { key: 'slabThk', label: 'Slab Thickness', type: 'range', min: 150, max: 300, step: 25, default: 250, unit: 'mm' },
      {
        key: 'jointSpacing',
        label: 'Joint Spacing (Detail A Width)',
        type: 'select',
        options: [
          { value: 10, label: '≤10 m (W = 10 mm)' },
          { value: 15, label: '10–15 m (W = 20 mm)' },
          { value: 20, label: '15–20 m (W = 25 mm)' },
        ],
        default: 15,
        showWhen: (p) => p.jointType === 'contraction_a',
      },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const m = makeLayerMats(mats);
      const jt = params.jointType || 'expansion';
      const slabH = Number(params.slabThk) || 250;
      const halfL = 650;
      const widthZ = jt === 'longitudinal' || jt.startsWith('construction') ? 1300 : 1200;
      const subH = 150;
      const gap = jt === 'expansion' ? 20 : jt === 'isolation' ? 10 : 3;
      const polyH = 3; // visual 0.125mm polythene layer (separated below slabs to prevent z-fighting)

      // Determine exact H 1109A recessed top groove dimensions (carved cleanly out of both concrete slab halves!)
      let grooveW = gap;
      let grooveD = 0;
      let sealantH = 0;
      let bondH = 0;
      if (jt === 'expansion') {
        grooveW = 25;
        grooveD = 28;
        bondH = 4;
        sealantH = 24;
      } else if (jt === 'isolation') {
        grooveW = 20;
        grooveD = 28;
        bondH = 4;
        sealantH = 24;
      } else if (jt === 'contraction_a') {
        const sp = Number(params.jointSpacing) || 15;
        grooveW = sp <= 10 ? 10 : sp <= 15 ? 20 : 25;
        grooveD = 23;
        bondH = 3;
        sealantH = 20;
      } else if (jt === 'contraction_b') {
        grooveW = 4;
        grooveD = Math.round(slabH / 3.5);
      } else {
        // Longitudinal / Construction joint: nominal 5×25mm approved sealing strip
        grooveW = 5;
        grooveD = 25;
        sealantH = 25;
      }
      const notchSide = Math.max(0, (grooveW - gap) / 2);

      // Concrete slabs solid opaque via mats.concreteExposed (HyDStudio defaults Concrete slider to 35% for h1105)
      const slabMat = mats.concreteExposed || m.concreteSlab;

      // 150mm granular sub-base strictly below polythene sheet (y = -subH-polyH .. -polyH)
      createBoxMm(group, halfL * 2 + gap, subH, widthZ, m.subBase, {
        y: mm(-polyH - subH / 2),
        name: 'joint_subbase',
        label: '150mm Granular Sub-Base',
      });
      // 0.125mm polythene sheeting strictly between sub-base and concrete slabs (y = -polyH .. 0)
      createBoxMm(group, halfL * 2 + gap, polyH, widthZ, m.polythene, {
        y: mm(-polyH / 2),
        name: 'polythene_sheeting',
        label: '0.125mm Polythene Sheeting',
      });

      // Left & right slab halves with actual H 1109A top groove recess (ZERO overlap with sealant/filler!)
      for (const s of [-1, 1]) {
        const xInner = s * (gap / 2);
        const xNotch = s * (gap / 2 + notchSide);
        const xOuter = s * (gap / 2 + halfL);
        const shape = new THREE.Shape();
        if (s === -1) {
          shape.moveTo(mm(xOuter), 0);
          shape.lineTo(mm(xInner), 0);
          if (notchSide > 0 && grooveD > 0) {
            shape.lineTo(mm(xInner), mm(slabH - grooveD));
            shape.lineTo(mm(xNotch), mm(slabH - grooveD));
            shape.lineTo(mm(xNotch), mm(slabH));
          } else {
            shape.lineTo(mm(xInner), mm(slabH));
          }
          shape.lineTo(mm(xOuter), mm(slabH));
        } else {
          shape.moveTo(mm(xInner), 0);
          shape.lineTo(mm(xOuter), 0);
          shape.lineTo(mm(xOuter), mm(slabH));
          if (notchSide > 0 && grooveD > 0) {
            shape.lineTo(mm(xNotch), mm(slabH));
            shape.lineTo(mm(xNotch), mm(slabH - grooveD));
          }
          shape.lineTo(mm(xInner), mm(slabH - (notchSide > 0 ? grooveD : 0)));
        }
        shape.closePath();
        const sGeo = new THREE.ExtrudeGeometry(shape, { depth: mm(widthZ), bevelEnabled: false });
        sGeo.translate(0, 0, -mm(widthZ / 2));
        addMesh(group, sGeo, slabMat, {
          name: s === -1 ? 'concrete_slab_left' : 'concrete_slab_right',
          label: `${slabH}mm Concrete Carriageway Slab`,
        });
      }

      // Top groove & sealant / compressible filler seated cleanly inside the carved recess (no overlap!)
      if (jt === 'expansion' || jt === 'isolation') {
        createBoxMm(group, gap, slabH - grooveD, widthZ - 4, m.filler, {
          y: mm((slabH - grooveD) / 2),
          name: 'compressible_filler',
          label: `${gap}mm Compressible Joint Filler (H 1105/1107)`,
        });
        createBoxMm(group, grooveW, bondH, widthZ - 2, m.bondBreaker, {
          y: mm(slabH - grooveD + bondH / 2),
          name: 'bond_breaker_tape',
          label: 'Bond Breaker Tape (H 1109A Detail C/D)',
        });
        createBoxMm(group, grooveW, sealantH - 1, widthZ + 0.5, m.sealant, {
          y: mm(slabH - sealantH / 2 - 0.5),
          name: 'joint_sealant',
          label: `${grooveW}mm Joint Sealant (H 1109A Detail ${jt === 'expansion' ? 'C' : 'D'})`,
        });
      } else if (jt === 'contraction_a') {
        const cutD = Math.round(slabH / 4);
        createBoxMm(group, gap, cutD, widthZ, m.sealant, {
          y: mm(slabH - grooveD - cutD / 2),
          name: 'initial_saw_cut',
          label: 'Initial 3mm Saw Cut (1/4–1/3 Depth, H 1109A)',
        });
        createBoxMm(group, grooveW, bondH, widthZ - 2, m.bondBreaker, {
          y: mm(slabH - grooveD + bondH / 2),
          name: 'bond_breaker_tape',
          label: 'Bond Breaker Tape (Detail A)',
        });
        createBoxMm(group, grooveW, sealantH - 1, widthZ + 0.5, m.sealant, {
          y: mm(slabH - sealantH / 2 - 0.5),
          name: 'joint_sealant',
          label: `${grooveW}mm Joint Sealant (H 1109A Detail A)`,
        });
      } else if (jt === 'contraction_b') {
        // Detail B unreinforced joint: 3mm saw-cut void (dark backing recess strictly inside carved gap)
        createBoxMm(group, grooveW, grooveD, widthZ - 2, m.sealant, {
          y: mm(slabH - grooveD / 2 - 0.5),
          name: 'saw_cut_void',
          label: '3mm Saw Cut Groove (Void, H 1109A Detail B)',
        });
      } else {
        // Longitudinal / Construction joint: nominal 5×25mm approved sealing strip inside carved top recess
        createBoxMm(group, grooveW, sealantH - 1, widthZ + 0.5, m.sealant, {
          y: mm(slabH - sealantH / 2 - 0.5),
          name: 'sealing_strip',
          label: '5×25mm Approved Sealing Strip (H 1107/1108)',
        });
      }

      // Dowels / tie bars & PVC sleeves
      const midY = slabH / 2;
      if (jt === 'expansion' || jt === 'contraction_a' || jt === 'contraction_b') {
        const dia = jt === 'contraction_a' || jt === 'contraction_b' ? (slabH >= 230 ? 25 : 20) : 25;
        const barLen = 650;
        const sleeveLen = 400;
        const zs = [-450, -150, 150, 450];
        for (const z of zs) {
          createCylMm(group, dia / 2, dia / 2, barLen, m.rebar, {
            y: mm(midY),
            z: mm(z),
            rz: Math.PI / 2,
            name: 'dowel_bar',
            label: `Ø${dia}×650 Mild Steel Dowel Bar @ 300 c/c`,
          }, 12);
          const sleeveEndX = jt === 'expansion' ? barLen / 2 + 20 : barLen / 2;
          createCylMm(group, dia / 2 + 2.5, dia / 2 + 2.5, sleeveLen, m.pvcSleeve, {
            x: mm(sleeveEndX - sleeveLen / 2),
            y: mm(midY),
            z: mm(z),
            rz: Math.PI / 2,
            name: 'pvc_dowel_sleeve',
            label: '400mm Preformed PVC Tight-Fitting Sleeve',
          }, 16);
          if (jt === 'expansion') {
            // Rounded closed PVC sleeve tip enclosing the 20mm cylindrical compressible filler plug inside
            const tipGeo = new THREE.SphereGeometry(mm(dia / 2 + 2.5), 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
            tipGeo.rotateZ(-Math.PI / 2);
            addMesh(group, tipGeo, m.pvcSleeve, {
              x: mm(sleeveEndX),
              y: mm(midY),
              z: mm(z),
              name: 'pvc_dowel_sleeve_cap',
              label: 'Preformed PVC Sleeve Closed Rounded End',
            });
            // 20mm cylindrical compressible filler plug seated strictly INSIDE the PVC sleeve beyond the dowel tip
            createCylMm(group, dia / 2 - 0.3, dia / 2 - 0.3, 20, m.filler, {
              x: mm(barLen / 2 + 10),
              y: mm(midY),
              z: mm(z),
              rz: Math.PI / 2,
              name: 'sleeve_filler_cap',
              label: '20mm Cylindrical Compressible Filler (Inside Sleeve, H 1105)',
              dimsMm: `Ø${dia} × 20 mm`,
            }, 14);
          }
        }

        // Exact H 1105 / H 1106A Cradle Assembly:
        //  • Continuous full-width 1:3 cement-sand mortar bed strips (left & right of joint)
        //  • Rounded trapezoidal U-shaped Ø6 bent cradles @ 300 c/c (two legs + flat bottom on mortar bed)
        //  • Continuous Ø6 longitudinal tie bars (lower base pair + upper dowel-bearing pair per side)
        //  • Diagonal wire ties fastening each dowel/sleeve onto the cradle legs
        const dowelR = dia / 2;
        const sleeveR = dowelR + 2.5;
        const innerBotX = gap / 2 + 62;
        const outerBotX = 252;
        const innerTopX = gap / 2 + 42;
        const outerTopX = 274;
        const botY = 11; // cradle centreline resting flush on top of 8mm mortar bed (y = 0..8, bar r=3 → bottom = 8)
        const topY = midY + dowelR + 22;
        const tieMat = new THREE.MeshStandardMaterial({
          color: 0x334155,
          metalness: 0.55,
          roughness: 0.45,
          userData: { materialLabel: 'Annealed Wire Ties (H 1105/1106A)' },
        });
        const tieLen = widthZ - 80;
        const bedLen = outerBotX - innerBotX + 60;
        const bedCx = (innerBotX + outerBotX) / 2;

        // 1. Two full-width 1:3 cement-sand mortar bed strips on polythene sheeting (y = 0..8)
        for (const sx of [-1, 1]) {
          createBoxMm(group, bedLen, 8, widthZ - 20, m.mortar, {
            x: mm(sx * bedCx),
            y: mm(4),
            name: 'cradle_mortar_bed',
            label: '1:3 Cement-Sand Mortar Bed (Full Width, H 1105/1106A)',
          });
        }

        // 2. U-shaped Ø6 bent cradles @ 300 c/c (left & right sides of each dowel/sleeve)
        const makeCradleGeo = (sx, supportR) => {
          const pts = [
            new THREE.Vector3(mm(sx * innerTopX), mm(topY), 0),
            new THREE.Vector3(mm(sx * (innerBotX - 4)), mm(botY + 26), 0),
            new THREE.Vector3(mm(sx * innerBotX), mm(botY + 8), 0),
            new THREE.Vector3(mm(sx * (innerBotX + 16)), mm(botY), 0),
            new THREE.Vector3(mm(sx * (outerBotX - 16)), mm(botY), 0),
            new THREE.Vector3(mm(sx * outerBotX), mm(botY + 8), 0),
            new THREE.Vector3(mm(sx * (outerBotX + 4)), mm(botY + 26), 0),
            new THREE.Vector3(mm(sx * outerTopX), mm(topY), 0),
          ];
          // Round bottom corners smoothly with CatmullRomCurve3 (centripetal avoids overshoot)
          const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.35);
          return new THREE.TubeGeometry(curve, 32, mm(3), 8, false);
        };
        const cradleGeoL = makeCradleGeo(-1, dowelR);
        const cradleGeoR = makeCradleGeo(1, sleeveR);

        // Interpolated leg X at dowel elevation (midY) for wire ties & upper tie bars
        const tMid = Math.max(0, Math.min(1, (midY - botY) / (topY - botY)));
        const legInnerMidX = innerBotX + (innerTopX - innerBotX) * tMid;
        const legOuterMidX = outerBotX + (outerTopX - outerBotX) * tMid;

        for (const z of zs) {
          for (const sx of [-1, 1]) {
            const effR = sx === 1 ? sleeveR : dowelR;
            // Offset cradle cleanly beside the dowel/sleeve so it wraps outside without clipping through steel
            const zCradle = z + sx * (effR + 3.2);
            addMesh(group, sx === -1 ? cradleGeoL : cradleGeoR, m.rebar, {
              z: mm(zCradle),
              name: 'dowel_cradle_bent',
              label: 'Ø6 Cradle Bent @ 300 c/c (H 1105/1106A)',
              dimsMm: 'Ø6 mm bent U-cradle',
            });
            // Small diagonal wire ties lashing dowel/sleeve to both cradle legs
            for (const lx of [legInnerMidX, legOuterMidX]) {
              createCylMm(group, 1.4, 1.4, effR * 2 + 20, tieMat, {
                x: mm(sx * lx),
                y: mm(midY),
                z: mm(z + sx * 1.5),
                rx: 0.45 * sx,
                rz: 0.55 * sx,
                name: 'cradle_wire_tie',
                label: 'Wire Tie (H 1105/1106A)',
              }, 6);
            }
          }
        }

        // 3. Continuous Ø6 tie bars along Z (lower pair at bottom bends + upper pair bearing the dowels/sleeves)
        for (const sx of [-1, 1]) {
          const effR = sx === 1 ? sleeveR : dowelR;
          // Lower tie bars tying the base of all U-cradles together right above the mortar bed
          for (const tx of [innerBotX + 18, outerBotX - 18]) {
            createCylMm(group, 3, 3, tieLen, m.rebar, {
              x: mm(sx * tx),
              y: mm(botY + 6),
              rx: Math.PI / 2,
              name: 'cradle_tie_bar_lower',
              label: 'Ø6 Lower Cradle Tie Bar (H 1105/1106A)',
            }, 8);
          }
          // Upper tie bars directly beneath the dowel bars / PVC sleeves
          const upperTieY = midY - effR - 3.2;
          for (const tx of [legInnerMidX, legOuterMidX]) {
            createCylMm(group, 3, 3, tieLen, m.rebar, {
              x: mm(sx * tx),
              y: mm(upperTieY),
              rx: Math.PI / 2,
              name: 'cradle_tie_bar_upper',
              label: 'Ø6 Upper Cradle Tie Bar (H 1105/1106A)',
            }, 8);
          }
        }
      } else if (jt === 'longitudinal' || jt.startsWith('construction')) {
        const zs = [-300, 300];
        for (const z of zs) {
          createCylMm(group, 6, 6, 1000, m.rebar, {
            y: mm(midY),
            z: mm(z),
            rz: Math.PI / 2,
            name: 'tie_bar_12',
            label: 'Ø12×1000 Saw-Cut Tie Bar @ 600 c/c',
          }, 10);
          createCylMm(group, 8.5, 8.5, 150, m.pvcSleeve, {
            y: mm(midY),
            z: mm(z),
            rz: Math.PI / 2,
            name: 'tie_bar_pvc_sleeve',
            label: '150mm PVC Anti-Corrosive Sleeve',
          }, 10);
          if (jt === 'construction_2') {
            // Drilled pocket + epoxy resin grout on existing left slab
            createCylMm(group, 11, 11, 440, m.epoxyGrout, {
              x: mm(-290),
              y: mm(midY),
              z: mm(z),
              rz: Math.PI / 2,
              name: 'epoxy_grout_pocket',
              label: 'Drilled Hole Filled w/ Epoxy Grout (H 1108 Opt 2)',
            }, 10);
          }
        }
      }

      // Top slab reinforcement indicator (60±10mm cover)
      if (jt !== 'contraction_b') {
        const coverY = slabH - 60;
        addFabricMeshMm(group, -halfL + 40, -100, -widthZ / 2 + 60, widthZ / 2 - 60, coverY, 200, 200, 6, m.rebar, 'top_reinforcement', 'Reinforcement (where specified, 60±10 cover)');
        addFabricMeshMm(group, 100, halfL - 40, -widthZ / 2 + 60, widthZ / 2 - 60, coverY, 200, 200, 6, m.rebar, 'top_reinforcement', 'Reinforcement (where specified, 60±10 cover)');
      }

      group.position.y = mm(subH + polyH);
      return {
        group,
        dimensionsMm: { length: halfL * 2 + gap, width: widthZ, height: slabH + subH + polyH },
        summary: `H 1105–1109A · ${jt.replace('_', ' ')} · ${slabH}mm slab · Cutaway view`,
      };
    },
  },

  // ---------------------------------------------------------------------------
  // 2. Concrete–Flexible Pavement Transition (H 1110B)
  // ---------------------------------------------------------------------------
  {
    id: 'h1110b',
    drawingNo: 'H 1110B',
    hasOwnPavement: true,
    title: 'Concrete–Flexible Pavement Transition',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1110b.pdf',
    description: 'Typical transition slab tying concrete carriageway to flexible bituminous pavement (H 1110B): 2000–6000mm thickened concrete ramp, Ø20×600 dowels @ 300 c/c w/ 150mm PVC sleeve, 2000mm buried transition slab beneath 40mm wearing + 65mm base course, and 750+750mm GLASGRID SAMI geogrid interlayer.',
    specs: {
      steel: 'Ø20×600 Dowels @ 300 c/c w/ 150mm PVC Sleeve; GLASGRID Geogrid (200/100 kN/m, E ≥ 69 GPa)',
      concrete: 'Grade 40/20 Concrete Slab + 2000mm Buried Transition Slab',
      finish: '40mm Wearing Course + 65mm Base Course + Bituminous Road-Base & Sub-Base',
      notes: 'Thickened concrete zone 2000mm min to 6000mm max; 150mm min step thickenings (H 1110B).',
    },
    params: [
      { key: 'taperLen', label: 'Transition Ramp Length', type: 'range', min: 2000, max: 6000, step: 500, default: 2500, unit: 'mm' },
      { key: 'slabThk', label: 'Concrete Slab Thickness', type: 'range', min: 200, max: 300, step: 25, default: 250, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const m = makeLayerMats(mats);
      const taperLen = Number(params.taperLen) || 2500;
      const slabH = Number(params.slabThk) || 250;
      const thickH = slabH + 150; // 150mm min thickening at transition edge
      const widthZ = 1800;
      const subH = 150;
      const leftLen = 1400;
      const transSlabLen = 2000;
      const flexLen = 1600;
      const totalL = leftLen + taperLen + transSlabLen + flexLen;
      const xStart = -totalL / 2;
      const xTaper0 = xStart + leftLen;
      const xJoint = xTaper0 + taperLen;
      const xFlex0 = xJoint + transSlabLen;
      const xEnd = totalL / 2;

      // Left standard concrete slab + thickened taper slab (10mm recess each side at xTaper0 for contraction joint)
      addXSlopePrismMm(group, xStart, xTaper0 - 10, -slabH, 0, -slabH, 0, widthZ, m.concreteSlab, 'conc_slab_std', `${slabH}mm Concrete Slab`);
      addXSlopePrismMm(group, xTaper0 + 10, xJoint, -slabH, 0, -thickH, 0, widthZ, m.concreteSlab, 'conc_slab_taper', `Thickened Concrete Slab (${taperLen}mm ramp, 150 min drop)`);

      // Buried 2000mm transition concrete slab (below 40+65=105mm bituminous courses + 6mm GLASGRID slot)
      addXSlopePrismMm(group, xJoint, xFlex0, -thickH, -111, -thickH, -111, widthZ, m.concretePatch, 'transition_slab', '2000mm Concrete Transition Slab (H 1110B)');

      // Flexible pavement layers over transition slab & right side
      createBoxMm(group, flexLen, thickH - 111, widthZ, m.roadBase, {
        x: mm((xFlex0 + xEnd) / 2),
        y: mm(-111 - (thickH - 111) / 2),
        name: 'flexible_roadbase',
        label: 'Bituminous Road-Base',
      });
      createBoxMm(group, transSlabLen + flexLen, 65, widthZ, m.baseCourse, {
        x: mm((xJoint + xEnd) / 2),
        y: mm(-40 - 32.5),
        name: 'base_course_65',
        label: '65mm Thick Base Course (H 1110B)',
      });
      createBoxMm(group, transSlabLen + flexLen, 40, widthZ, m.wearingCourse, {
        x: mm((xJoint + xEnd) / 2),
        y: mm(-20),
        name: 'wearing_course_40',
        label: '40mm Thick Wearing Course (H 1110B)',
      });

      // 750+750mm GLASGRID SAMI geogrid cleanly in y = -111..-105 slot across transition-to-flexible interface
      createBoxMm(group, 1500, 6, widthZ - 4, m.geogrid, {
        x: mm(xFlex0),
        y: mm(-108),
        name: 'glasgrid_sami',
        label: 'GLASGRID Geogrid (750+750mm, 200/100 kN/m, H 1110B)',
      });

      // Sub-base following stepped/tapered soffit cleanly
      addXSlopePrismMm(group, xStart, xTaper0, -slabH - subH, -slabH, -slabH - subH, -slabH, widthZ, m.subBase, 'subbase_left', '150mm Granular Sub-Base');
      addXSlopePrismMm(group, xTaper0, xJoint, -slabH - subH, -slabH, -thickH - subH, -thickH, widthZ, m.subBase, 'subbase_taper', '150mm Granular Sub-Base');
      addXSlopePrismMm(group, xJoint, xEnd, -thickH - subH, -thickH, -thickH - subH, -thickH, widthZ, m.subBase, 'subbase_right', '150mm Granular Sub-Base');

      // Ø20×600 dowels @ 300 c/c across the concrete–transition slab interface + 150mm PVC sleeve
      for (const z of [-600, -300, 0, 300, 600]) {
        createCylMm(group, 10, 10, 600, m.rebar, {
          x: mm(xJoint),
          y: mm(-(thickH + 105) / 2),
          z: mm(z),
          rz: Math.PI / 2,
          name: 'transition_dowel',
          label: 'Ø20×600 Dowel @ 300 c/c (H 1110B)',
        }, 10);
        createCylMm(group, 12.5, 12.5, 150, m.pvcSleeve, {
          x: mm(xJoint),
          y: mm(-(thickH + 105) / 2),
          z: mm(z),
          rz: Math.PI / 2,
          name: 'transition_dowel_sleeve',
          label: '150mm Tight-Fit PVC Sleeve',
        }, 10);
      }

      // Contraction joint cleanly seated in the 20mm slot at xTaper0 (lower concrete web below -24mm)
      addXSlopePrismMm(group, xTaper0 - 10, xTaper0 + 10, -slabH, -24, -slabH, -24, widthZ, m.concreteSlab, 'conc_slab_joint_web', 'Concrete Slab Below Contraction Groove');
      createBoxMm(group, 20, 23, widthZ + 0.5, m.sealant, {
        x: mm(xTaper0),
        y: mm(-12.5),
        name: 'contraction_joint_marker',
        label: 'Contraction Joint (H 1106A)',
      });

      group.position.y = mm(thickH + subH);
      return {
        group,
        dimensionsMm: { length: totalL, width: widthZ, height: thickH + subH },
        summary: `H 1110B Transition · ${taperLen}mm ramp · 2000mm slab · 1500mm GLASGRID`,
      };
    },
  },

  // ---------------------------------------------------------------------------
  // 3. Concrete Road Slab Around Manhole / Utility Pit (H 1111 – H 1112)
  // ---------------------------------------------------------------------------
  {
    id: 'h1111',
    drawingNo: 'H 1111 / H 1112',
    hasOwnPavement: true,
    title: 'Concrete Road Slab Around Manhole / Utility Pit',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1112.pdf',
    description: 'Box-out concrete road slab around manhole or utility pit (H 1111–H 1112): four-sided H 1107/1109D isolation joint, max 3 brickwork courses (≥20.5 MPa, 1:3 mortar), ductile iron frame & cover, 8× Ø20 diagonal Shape 33 corner trimmer bars (60±10mm cover), and optional C636 top fabric mesh for non-orthogonal layouts.',
    specs: {
      steel: '8× Ø20 Trimmer Bars (BS 4466 Shape 33) + C636 Top Fabric Mesh (Non-Orthogonal only)',
      concrete: 'Grade 40/20 Box-Out Slab + Brickwork Necking (≥20.5 MPa, max 3 courses, 1:3 mortar)',
      finish: '10mm Isolation Joint on 4 Sides (H 1107/1109D); Cast Iron Frame & Cover',
      notes: 'Case 1: Xmin = 500mm from shaft; Case 2: Xmin = 300mm beyond underground chamber (H 1112).',
    },
    params: [
      {
        key: 'layout',
        label: 'Box-Out Layout (H 1111)',
        type: 'select',
        options: [
          { value: 'orthogonal', label: 'Orthogonal (Detail A, Case 1)' },
          { value: 'non_orthogonal', label: 'Non-Orthogonal (Detail B/C w/ C636)' },
        ],
        default: 'non_orthogonal',
      },
      { key: 'slabThk', label: 'Slab Thickness', type: 'range', min: 200, max: 300, step: 25, default: 250, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const m = makeLayerMats(mats);
      const isNonOrtho = params.layout !== 'orthogonal';
      const slabH = Number(params.slabThk) || 250;
      const boxW = 1900;
      const outerPad = 550;
      const totalW = boxW + outerPad * 2;
      const shaftW = 700;
      const subH = 150;
      const rotY = isNonOrtho ? Math.PI / 5 : 0;

      // Sub-base & surrounding slab edge frame
      createBoxMm(group, totalW, subH, totalW, m.subBase, { y: mm(-subH / 2), name: 'subbase', label: '150mm Granular Sub-Base' });
      const surroundMat = new THREE.MeshStandardMaterial({ color: 0xaab0b5, roughness: 0.92, userData: { materialLabel: 'Adjacent Concrete Road Slab' } });
      for (const s of [-1, 1]) {
        // 20mm clean perimeter slot around box_out_slab (zero overlap with 10mm filler or 20mm Detail D sealant!)
        createBoxMm(group, outerPad - 20, slabH, totalW, surroundMat, { x: mm(s * (boxW / 2 + 20 + (outerPad - 20) / 2)), y: mm(slabH / 2), name: 'adjacent_slab', label: 'Adjacent Concrete Road Slab' });
        createBoxMm(group, boxW + 40, slabH, outerPad - 20, surroundMat, { z: mm(s * (boxW / 2 + 20 + (outerPad - 20) / 2)), y: mm(slabH / 2), name: 'adjacent_slab', label: 'Adjacent Concrete Road Slab' });
        // Four-sided H 1107 / 1109D 10mm isolation joint filler (below top 14mm sealant)
        createBoxMm(group, 10, slabH - 14, boxW + 40, m.filler, { x: mm(s * (boxW / 2 + 10)), y: mm((slabH - 14) / 2), name: 'isolation_joint', label: '10mm Isolation Joint (H 1107/1109D)' });
        createBoxMm(group, boxW, slabH - 14, 10, m.filler, { z: mm(s * (boxW / 2 + 10)), y: mm((slabH - 14) / 2), name: 'isolation_joint', label: '10mm Isolation Joint (H 1107/1109D)' });
        // 20mm Detail D sealant strip filling exact 20mm slot at top of all 4 sides (zero corner double-overlap!)
        createBoxMm(group, 20, 14, boxW + 40, m.sealant, { x: mm(s * (boxW / 2 + 10)), y: mm(slabH - 7.2), name: 'isolation_sealant', label: '20mm Detail D Joint Sealant' });
        createBoxMm(group, boxW, 14, 20, m.sealant, { z: mm(s * (boxW / 2 + 10)), y: mm(slabH - 7.2), name: 'isolation_sealant', label: '20mm Detail D Joint Sealant' });
      }

      // Solid opaque box-out slab by default (use Concrete opacity slider to reveal Ø20 bars & C636 mesh)
      const boxSlabMat = mats.concreteExposed || m.concretePatch;
      const boxShape = new THREE.Shape();
      boxShape.moveTo(-mm(boxW / 2), -mm(boxW / 2));
      boxShape.lineTo(mm(boxW / 2), -mm(boxW / 2));
      boxShape.lineTo(mm(boxW / 2), mm(boxW / 2));
      boxShape.lineTo(-mm(boxW / 2), mm(boxW / 2));
      boxShape.closePath();
      const hole = new THREE.Path();
      const coverW = shaftW + 20; // exact match to mh_cover_frame, mortar bed & brick necking
      const hr = mm(coverW / 2);
      // Use +rotY in Shape XY so after rotateX(-PI/2) it matches mhGroup.rotation.y = rotY identically!
      for (let i = 0; i < 4; i++) {
        const cx = [-hr, hr, hr, -hr][i];
        const cy = [-hr, -hr, hr, hr][i];
        const rx = cx * Math.cos(rotY) - cy * Math.sin(rotY);
        const ry = cx * Math.sin(rotY) + cy * Math.cos(rotY);
        if (i === 0) hole.moveTo(rx, ry);
        else hole.lineTo(rx, ry);
      }
      hole.closePath();
      boxShape.holes.push(hole);
      const boxGeo = new THREE.ExtrudeGeometry(boxShape, { depth: mm(slabH), bevelEnabled: false });
      boxGeo.rotateX(-Math.PI / 2);
      addMesh(group, boxGeo, boxSlabMat, { name: 'box_out_slab', label: 'Box-Out Concrete Slab (Xmin = 500mm)' });

      // Underground manhole chamber stub + max 3 brickwork courses + frame & cover (exact flush fit in opening)
      const mhGroup = new THREE.Group();
      mhGroup.rotation.y = rotY;
      createBoxMm(mhGroup, shaftW + 300, 320, shaftW + 300, m.subgrade, { y: mm(-subH - 160), name: 'mh_chamber', label: 'Manhole Chamber Top (Ref. CED Std. Drg.)' });
      createBoxMm(mhGroup, coverW - 2, slabH - 105, coverW - 2, m.brickwork, { y: mm((slabH - 105) / 2), name: 'brick_necking', label: 'Max 3 Courses Brickwork (≥20.5 MPa, 1:3 Mortar)' });
      createBoxMm(mhGroup, coverW - 2, 20, coverW - 2, m.mortar, { y: mm(slabH - 95), name: 'frame_mortar_bed', label: '1:3 Cement Mortar Frame Bed' });
      createBoxMm(mhGroup, coverW - 2, 85, coverW - 2, mats.castIron || mats.paintedBlack, { y: mm(slabH - 42.5), name: 'mh_cover_frame', label: 'Cast Iron Manhole Cover & Frame' });

      // 8× Ø20 corner trimmer bars (BS 4466 Shape 33) at 60±10mm below top surface
      for (let i = 0; i < 4; i++) {
        const corner = new THREE.Group();
        corner.rotation.y = (i * Math.PI) / 2;
        for (const off of [-45, 45]) {
          createCylMm(corner, 10, 10, 820, m.rebar, {
            x: mm(shaftW / 2 + 45 + off * 0.65),
            y: mm(slabH - 60),
            z: mm(shaftW / 2 + 45 + off * 0.65),
            ry: -Math.PI / 4,
            rz: Math.PI / 2,
            name: 'corner_trimmer_bar_20',
            label: '2 Nos. Ø20 Corner Bar (Shape 33, 60±10 cover)',
          }, 8);
        }
        mhGroup.add(corner);
      }
      group.add(mhGroup);

      // Top C636 fabric mesh layer (non-orthogonal layout per H 1112 Note 2)
      if (isNonOrtho) {
        addFabricMeshMm(group, -boxW / 2 + 60, boxW / 2 - 60, -boxW / 2 + 60, boxW / 2 - 60, slabH - 42, 200, 200, 8, m.rebar, 'c636_fabric_mesh', 'Top Layer C636 Fabric Mesh (H 1112 Note 2)');
      }

      group.position.y = mm(subH + 320);
      return {
        group,
        dimensionsMm: { length: totalW, width: totalW, height: slabH + subH + 320 },
        summary: `H 1111/1112 · ${isNonOrtho ? 'Non-Orthogonal w/ C636' : 'Orthogonal'} · 8× Ø20 bars · ${slabH}mm slab`,
      };
    },
  },

  // ---------------------------------------------------------------------------
  // 4. Concrete Slab Joint & Crack Repair (H 1121A / H 1122C)
  // ---------------------------------------------------------------------------
  {
    id: 'h1121a',
    drawingNo: 'H 1121A / H 1122C',
    hasOwnPavement: true,
    title: 'Concrete Slab Joint & Transverse Crack Repair',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1121a.pdf',
    description: 'Concrete pavement rehabilitation details: Transverse Joint Spall Repair (H 1121A — Grade 40/20 patch concrete or resin mortar, ≤1/3 slab depth above dowel, collapsible groove former) and Full-Depth Transverse Crack Repair >1.5mm (H 1122C — 75mm saw cut, epoxy-grouted Ø25×650 dowels @ 300 c/c, C503 fabric mesh, 40mm Detail B groove).',
    specs: {
      steel: 'Ø25×650 Dowels @ 300 c/c w/ 75mm PVC Sleeve + C503 Mesh (H 1122C)',
      concrete: 'Grade 40/20 Concrete (w/ bonding agent) or Approved Resin Mortar',
      finish: 'Compatible Joint Sealant (H 1121A) / 40mm Deep Saw-Cut Groove (H 1122C)',
      notes: 'H 1121A min width 150mm (conc.) / 100mm (resin); H 1122C cover 60±10mm.',
    },
    params: [
      {
        key: 'repairType',
        label: 'Repair Detail',
        type: 'select',
        options: [
          { value: 'joint_repair', label: 'Transverse Joint Spall Repair (H 1121A)' },
          { value: 'crack_repair', label: 'Full-Depth Crack Repair >1.5mm (H 1122C)' },
        ],
        default: 'crack_repair',
      },
      { key: 'slabThk', label: 'Existing Slab Thickness', type: 'range', min: 200, max: 300, step: 25, default: 250, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const m = makeLayerMats(mats);
      const isCrack = params.repairType !== 'joint_repair';
      const slabH = Number(params.slabThk) || 250;
      const widthZ = 1400;
      const subH = 150;

      const polyH = 3;
      createBoxMm(group, 2200, subH, widthZ, m.subBase, { y: mm(-polyH - subH / 2), name: 'repair_subbase', label: 'Reinstated Sub-Base' });
      createBoxMm(group, 2200, polyH, widthZ, m.polythene, { y: mm(-polyH / 2), name: 'polythene_sheet', label: '0.125mm Polythene Sheeting' });

      if (!isCrack) {
        // H 1121A Stage III Transverse Joint Spall Repair (clean 20mm filler/sealant slot, zero overlap)
        const patchW = 360;
        const patchD = Math.min(Math.round(slabH / 3), Math.round(slabH / 2 - 20)); // ≤1/3 depth, above dowel
        for (const s of [-1, 1]) {
          createBoxMm(group, 1080, slabH - patchD, widthZ, m.concreteSlab, { x: mm(s * 550), y: mm((slabH - patchD) / 2), name: 'existing_slab', label: 'Existing Concrete Slab' });
          createBoxMm(group, 1080 - patchW / 2, patchD, widthZ, m.concreteSlab, { x: mm(s * (patchW / 2 + 10 + (1080 - patchW / 2) / 2)), y: mm(slabH - patchD / 2), name: 'existing_slab_top', label: 'Existing Concrete Slab' });
          createBoxMm(group, patchW / 2, patchD, widthZ, m.concretePatch, { x: mm(s * (10 + patchW / 4)), y: mm(slabH - patchD / 2), name: 'patch_concrete', label: 'Grade 40/20 Repair Concrete (≥150mm wide)' });
        }
        createBoxMm(group, 20, slabH - 25, widthZ - 2, m.filler, { y: mm((slabH - 25) / 2), name: 'existing_filler', label: 'Existing Joint Filler' });
        createBoxMm(group, 20, 24, widthZ + 0.5, m.sealant, { y: mm(slabH - 12.5), name: 'new_sealant', label: 'Compatible New Joint Sealant (H 1121A)' });
        for (const z of [-450, -150, 150, 450]) {
          createCylMm(group, 12.5, 12.5, 650, m.rebar, { y: mm(slabH / 2), z: mm(z), rz: Math.PI / 2, name: 'existing_dowel', label: 'Existing Dowel Bar (protected)' }, 10);
        }
      } else {
        // H 1122C Stage 3 Full-Depth Crack Repair (>1.5mm) — clean 6mm saw-cut slots & 4mm groove slot
        const bayW = 900;
        const sideW = 647; // leaves exact 6mm saw-cut slot between existing_slab and crack_repair_bay
        const patchMat = mats.concreteExposed || m.concretePatch;

        for (const s of [-1, 1]) {
          createBoxMm(group, sideW, slabH, widthZ, m.concreteSlab, { x: mm(s * (bayW / 2 + 3 + sideW / 2)), y: mm(slabH / 2), name: 'existing_slab', label: 'Existing Concrete Slab (75mm saw cut)' });
          createBoxMm(group, 6, 75, widthZ + 0.5, m.sealant, { x: mm(s * (bayW / 2)), y: mm(slabH - 37.5), name: 'saw_cut_75', label: '75mm Deep Saw Cut (H 1122C)' });
        }
        // Split crack_repair_bay cleanly around 4mm central 40mm-deep Detail B groove (zero overlap!)
        const halfBay = (bayW - 6 - 4) / 2;
        for (const s of [-1, 1]) {
          createBoxMm(group, halfBay, slabH, widthZ, patchMat, { x: mm(s * (2 + halfBay / 2)), y: mm(slabH / 2), name: 'crack_repair_bay', label: 'Full-Depth Repair Slab (C503 Mesh)' });
        }
        createBoxMm(group, 4, slabH - 40, widthZ, patchMat, { y: mm((slabH - 40) / 2), name: 'crack_repair_bay_web', label: 'Repair Slab Below 40mm Groove' });
        createBoxMm(group, 4, 39, widthZ + 0.5, m.sealant, { y: mm(slabH - 20.5), name: 'groove_40', label: '40mm Deep Joint Groove (H 1122C Note 9)' });

        // Epoxy-grouted Ø25×650 dowels @ 300 c/c on both faces w/ 75mm PVC sleeve
        for (const s of [-1, 1]) {
          for (const z of [-450, -150, 150, 450]) {
            createCylMm(group, 12.5, 12.5, 650, m.rebar, { x: mm(s * (bayW / 2)), y: mm(slabH / 2), z: mm(z), rz: Math.PI / 2, name: 'dowel_25', label: 'Ø25×650 Dowel @ 300 c/c (Epoxy Grouted)' }, 10);
            createCylMm(group, 15, 15, 75, m.pvcSleeve, { x: mm(s * (bayW / 2 - 37.5)), y: mm(slabH / 2), z: mm(z), rz: Math.PI / 2, name: 'pvc_sleeve_75', label: '75mm PVC Anti-Corrosive Sleeve (Note 3)' }, 10);
            createCylMm(group, 16, 16, 325, m.epoxyGrout, { x: mm(s * (bayW / 2 + 162.5)), y: mm(slabH / 2), z: mm(z), rz: Math.PI / 2, name: 'epoxy_grout', label: 'Epoxy Resin Fixed Pocket' }, 10);
          }
        }
        addFabricMeshMm(group, -bayW / 2 + 40, bayW / 2 - 40, -widthZ / 2 + 50, widthZ / 2 - 50, slabH - 60, 200, 200, 7, m.rebar, 'c503_mesh', 'C503 Fabric Mesh (60±10 cover, Note 6)');
      }

      group.position.y = mm(subH + polyH);
      return {
        group,
        dimensionsMm: { length: 2200, width: widthZ, height: slabH + subH + polyH },
        summary: `${isCrack ? 'H 1122C Full-Depth Crack Repair' : 'H 1121A Joint Spall Repair'} · ${slabH}mm slab`,
      };
    },
  },

  // ---------------------------------------------------------------------------
  // 5. Trench Reinstatement — Temporary & Permanent (H 1123D – H 1131B)
  // ---------------------------------------------------------------------------
  {
    id: 'h1123d',
    drawingNo: 'H 1123D – H 1131B',
    hasOwnPavement: true,
    title: 'Trench Reinstatement — Temporary & Permanent',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1124c.pdf',
    description: 'Federated utility trench reinstatement catalogue covering Temporary (H 1123D) and Permanent Reinstatement for Concrete Carriageway (H 1124C/1125/1126B), Concrete Footway & Run-In (H 1127B/1128A), Bituminous Carriageway & Footway (H 1129A/1130), and Paving Units (H 1131B).',
    specs: {
      steel: 'Ø25×650 Dowels @ 600 c/c + C503 Mesh (H 1124C); C283 Mesh (H 1127B Run-In)',
      concrete: 'Grade 40/20 (Carriageway & Run-In) / Grade 30/20 (Footway) / Granular Sub-Base',
      finish: 'Stepped Saw Cuts, 150mm/75mm Benching Shelves, Sand Course 20–30mm (H 1131B)',
      notes: 'Min 900mm width (H 1124C); W ≥ 300mm or 2× largest unit lifted & relaid (H 1131B).',
    },
    params: [
      {
        key: 'reinstatementType',
        label: 'Reinstatement Type',
        type: 'select',
        options: [
          { value: 'perm_conc_cw', label: 'Permanent — Concrete Carriageway (H 1124C–1126B)' },
          { value: 'perm_conc_fw', label: 'Permanent — Concrete Footway (H 1127B)' },
          { value: 'perm_conc_ri', label: 'Permanent — Concrete Run-In (H 1127B)' },
          { value: 'perm_bit_cw', label: 'Permanent — Bituminous Carriageway (H 1129A)' },
          { value: 'perm_bit_fw', label: 'Permanent — Bituminous Footway / Cycleway (H 1129A)' },
          { value: 'perm_paving', label: 'Permanent — Paving Units (H 1131B)' },
          { value: 'temp_bit_cw', label: 'Temporary — Bituminous Carriageway (H 1123D)' },
          { value: 'temp_conc_cw', label: 'Temporary — Concrete Carriageway (H 1123D)' },
          { value: 'temp_footway', label: 'Temporary — Footway (20mm Mortar, H 1123D)' },
        ],
        default: 'perm_conc_cw',
      },
      { key: 'trenchW', label: 'Trench Width', type: 'range', min: 600, max: 1400, step: 100, default: 900, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const m = makeLayerMats(mats);
      const rt = params.reinstatementType || 'perm_conc_cw';
      const trenchW = Number(params.trenchW) || 900;
      const sideW = 650;
      const widthZ = 1400;
      const depthBelow = 350;

      // Helper for left/right undisturbed pavement flanks + compacted trench backfill
      const buildFlanksAndBackfill = (paveH, totalH, benchMm, topLayersFn, backFillH) => {
        const totalL = trenchW + benchMm * 2 + sideW * 2;
        createBoxMm(group, trenchW, backFillH, widthZ, m.subgrade, {
          y: mm(-totalH + backFillH / 2),
          name: 'compacted_backfill',
          label: 'Compacted Trench Backfill',
        });
        for (const s of [-1, 1]) {
          // Undisturbed subgrade beneath flank
          createBoxMm(group, sideW + benchMm, totalH - paveH, widthZ, m.subgrade, {
            x: mm(s * (trenchW / 2 + (sideW + benchMm) / 2)),
            y: mm(-paveH - (totalH - paveH) / 2),
            name: 'existing_subgrade',
            label: 'Existing Subgrade',
          });
        }
        topLayersFn(totalL);
        group.position.y = mm(totalH);
        return { length: totalL, width: widthZ, height: totalH };
      };

      let dims = { length: 2500, width: widthZ, height: 700 };

      if (rt === 'perm_conc_cw') {
        const slabH = 250;
        const subH = 150;
        const bench = 150;
        const totalH = slabH + subH + depthBelow;
        // Solid opaque reinstated concrete by default (controlled by Concrete opacity slider)
        const slabMat = mats.concreteExposed || m.concretePatch;
        dims = buildFlanksAndBackfill(slabH + subH, totalH, bench, () => {
          for (const s of [-1, 1]) {
            createBoxMm(group, sideW + bench, subH - 3, widthZ, m.subBase, { x: mm(s * (trenchW / 2 + (sideW + bench) / 2)), y: mm(-slabH - 3 - (subH - 3) / 2), name: 'exist_subbase', label: 'Existing Granular Sub-Base' });
            createBoxMm(group, sideW - 3, slabH, widthZ, m.concreteSlab, { x: mm(s * (trenchW / 2 + bench + 3 + (sideW - 3) / 2)), y: mm(-slabH / 2), name: 'exist_slab', label: 'Existing Concrete Slab' });
            createBoxMm(group, 5, 24, widthZ + 0.5, m.sealant, { x: mm(s * (trenchW / 2 + bench)), y: mm(-12.5), name: 'sealing_strip', label: '5×25mm Sealing Strip (H 1124C)' });
          }
          createBoxMm(group, trenchW, subH - 3, widthZ, m.subBase, { y: mm(-slabH - 3 - (subH - 3) / 2), name: 'reinst_subbase', label: '150mm Granular/Lean Conc. Sub-Base' });
          createBoxMm(group, trenchW + bench * 2, 3, widthZ, m.polythene, { y: mm(-slabH - 1.5), name: 'polythene', label: '0.125mm Polythene Sheeting' });
          createBoxMm(group, trenchW + bench * 2 - 6, slabH, widthZ, slabMat, { y: mm(-slabH / 2), name: 'reinst_slab', label: 'Grade 40/20 Reinstated Slab (H 1124C)' });
          addFabricMeshMm(group, -(trenchW / 2 + bench) + 40, trenchW / 2 + bench - 40, -widthZ / 2 + 50, widthZ / 2 - 50, -60, 200, 200, 7, m.rebar, 'c503_mesh', 'C503 Fabric Mesh (60±10 cover)');
          for (const s of [-1, 1]) {
            for (const z of [-300, 300]) {
              createCylMm(group, 12.5, 12.5, 650, m.rebar, { x: mm(s * (trenchW / 2 + bench)), y: mm(-slabH / 2), z: mm(z), rz: Math.PI / 2, name: 'dowel_25', label: 'Ø25×650 Dowel @ 600 c/c (H 1124C)' }, 10);
              createCylMm(group, 15, 15, 75, m.pvcSleeve, { x: mm(s * (trenchW / 2 + bench - 37.5)), y: mm(-slabH / 2), z: mm(z), rz: Math.PI / 2, name: 'pvc_sleeve', label: '75mm PVC Sleeve' }, 10);
              createCylMm(group, 16, 16, 325, m.epoxyGrout, { x: mm(s * (trenchW / 2 + bench + 162.5)), y: mm(-slabH / 2), z: mm(z), rz: Math.PI / 2, name: 'epoxy_resin', label: 'Epoxy Resin Grout' }, 10);
            }
          }
        }, depthBelow);
      } else if (rt === 'perm_conc_fw' || rt === 'perm_conc_ri') {
        const isRi = rt === 'perm_conc_ri';
        const slabH = isRi ? 150 : 75;
        const subH = isRi ? 150 : 75;
        const bench = 75;
        const totalH = slabH + subH + depthBelow;
        const slabMat = isRi ? (mats.concreteExposed || m.concretePatch) : m.concretePatch;
        dims = buildFlanksAndBackfill(slabH + subH, totalH, bench, () => {
          for (const s of [-1, 1]) {
            createBoxMm(group, sideW + bench, subH - 3, widthZ, m.subBase, { x: mm(s * (trenchW / 2 + (sideW + bench) / 2)), y: mm(-slabH - 3 - (subH - 3) / 2), name: 'exist_subbase', label: `${subH}mm Sub-Base` });
            createBoxMm(group, sideW - 2, slabH, widthZ, m.concreteSlab, { x: mm(s * (trenchW / 2 + bench + 2 + (sideW - 2) / 2)), y: mm(-slabH / 2), name: 'exist_slab', label: `Existing ${slabH}mm Concrete Slab` });
            createBoxMm(group, 4, isRi ? 75 : 20, widthZ + 0.5, m.sealant, { x: mm(s * (trenchW / 2 + bench)), y: mm(isRi ? -37.5 : -10), name: 'edge_saw_cut', label: `Edge Saw Cut (${isRi ? 75 : 20}mm, H 1127B)` });
          }
          createBoxMm(group, trenchW, subH - 3, widthZ, m.subBase, { y: mm(-slabH - 3 - (subH - 3) / 2), name: 'reinst_subbase', label: `${subH}mm Granular Sub-Base` });
          createBoxMm(group, trenchW + bench * 2, 3, widthZ, m.polythene, { y: mm(-slabH - 1.5), name: 'polythene', label: '0.125mm Polythene Sheeting' });
          createBoxMm(group, trenchW + bench * 2 - 4, slabH, widthZ, slabMat, { y: mm(-slabH / 2), name: 'reinst_slab', label: `${isRi ? '150mm Grade 40/20 Run-In' : '75mm Grade 30/20 Footway'} Slab` });
          if (isRi) {
            addFabricMeshMm(group, -(trenchW / 2 + bench) + 40, trenchW / 2 + bench - 40, -widthZ / 2 + 50, widthZ / 2 - 50, -60, 200, 200, 6, m.rebar, 'c283_mesh', 'C283 Long Mesh (60±10 cover, H 1127B)');
          }
        }, depthBelow);
      } else if (rt === 'perm_bit_cw') {
        const surfH = 105; // 40 wearing + 65 base
        const rbH = 200;
        const subH = 150;
        const bench = 150;
        const totalH = surfH + rbH + subH + depthBelow;
        dims = buildFlanksAndBackfill(surfH + rbH + subH, totalH, bench, () => {
          for (const s of [-1, 1]) {
            createBoxMm(group, sideW + bench, subH, widthZ, m.subBase, { x: mm(s * (trenchW / 2 + (sideW + bench) / 2)), y: mm(-surfH - rbH - subH / 2), name: 'exist_subbase', label: 'Existing Granular Sub-Base' });
            createBoxMm(group, sideW + bench, rbH, widthZ, m.roadBase, { x: mm(s * (trenchW / 2 + (sideW + bench) / 2)), y: mm(-surfH - rbH / 2), name: 'exist_roadbase', label: 'Existing Bituminous Road-Base' });
            createBoxMm(group, sideW, 65, widthZ, m.baseCourse, { x: mm(s * (trenchW / 2 + bench + sideW / 2)), y: mm(-40 - 32.5), name: 'exist_basecourse', label: 'Existing Base Course (65mm)' });
            createBoxMm(group, sideW - 2, 40, widthZ, m.wearingCourse, { x: mm(s * (trenchW / 2 + bench + 2 + (sideW - 2) / 2)), y: mm(-20), name: 'exist_wearing', label: 'Existing Wearing Course (40mm)' });
            createBoxMm(group, 4, 40, widthZ + 0.5, m.sealant, { x: mm(s * (trenchW / 2 + bench)), y: mm(-20), name: 'saw_cut_40', label: 'Edge Saw Cut (40mm depth, H 1129A)' });
          }
          createBoxMm(group, trenchW, subH, widthZ, m.subBase, { y: mm(-surfH - rbH - subH / 2), name: 'reinst_subbase', label: '150mm min Granular Sub-Base' });
          createBoxMm(group, trenchW, rbH, widthZ, m.roadBase, { y: mm(-surfH - rbH / 2), name: 'reinst_roadbase', label: '200mm min Bituminous Road-Base' });
          createBoxMm(group, trenchW + bench * 2 - 4, 65, widthZ, m.baseCourse, { y: mm(-40 - 32.5), name: 'reinst_basecourse', label: '65mm Base Course (H 1129A)' });
          createBoxMm(group, trenchW + bench * 2 - 4, 40, widthZ, m.wearingCourse, { y: mm(-20), name: 'reinst_wearing', label: '40mm Wearing Course (H 1129A)' });
        }, depthBelow);
      } else if (rt === 'perm_bit_fw') {
        const surfH = 25;
        const subH = 75;
        const bench = 150;
        const totalH = surfH + subH + depthBelow;
        dims = buildFlanksAndBackfill(surfH + subH, totalH, bench, () => {
          for (const s of [-1, 1]) {
            createBoxMm(group, sideW + bench, subH, widthZ, m.subBase, { x: mm(s * (trenchW / 2 + (sideW + bench) / 2)), y: mm(-surfH - subH / 2), name: 'exist_subbase', label: '75mm min Sub-Base' });
            createBoxMm(group, sideW - 2, surfH, widthZ, m.wearingCourse, { x: mm(s * (trenchW / 2 + bench + 2 + (sideW - 2) / 2)), y: mm(-surfH / 2), name: 'exist_wearing', label: '25mm Bituminous Surfacing' });
            createBoxMm(group, 4, 20, widthZ + 0.5, m.sealant, { x: mm(s * (trenchW / 2 + bench)), y: mm(-10), name: 'saw_cut_20', label: 'Edge Saw Cut (20mm depth, H 1129A)' });
          }
          createBoxMm(group, trenchW, subH, widthZ, m.subBase, { y: mm(-surfH - subH / 2), name: 'reinst_subbase', label: '75mm min Sub-Base' });
          createBoxMm(group, trenchW + bench * 2 - 4, surfH, widthZ, m.wearingCourse, { y: mm(-surfH / 2), name: 'reinst_wearing', label: '25mm min AC10 Surfacing (H 1129A)' });
        }, depthBelow);
      } else if (rt === 'perm_paving') {
        // H 1131B Laying Paving Units (Zone W ≥ 300mm taken up & relaid each side)
        const paverH = 60;
        const sandH = 25;
        const subH = 100;
        const zoneW = 300;
        const totalH = paverH + sandH + subH + depthBelow;
        dims = buildFlanksAndBackfill(paverH + sandH + subH, totalH, zoneW, () => {
          createBoxMm(group, trenchW, subH, widthZ, m.subBase, { y: mm(-paverH - sandH - subH / 2), name: 'reinst_subbase', label: 'Granular Sub-Base (75 fw / 150 cw)' });
          for (const s of [-1, 1]) {
            createBoxMm(group, sideW + zoneW, subH, widthZ, m.subBase, { x: mm(s * (trenchW / 2 + (sideW + zoneW) / 2)), y: mm(-paverH - sandH - subH / 2), name: 'exist_subbase', label: 'Existing Granular Sub-Base' });
          }
          createBoxMm(group, trenchW + zoneW * 2 + sideW * 2, sandH, widthZ, m.mortar, { y: mm(-paverH - sandH / 2), name: 'sand_course', label: '25mm Sand Course (20–30mm, H 1131B)' });
          // Individual paving blocks color-coded per H 1131B Legend (trench vs relaid W vs existing)
          const unitX = 100;
          const unitZ = 200;
          const halfAll = trenchW / 2 + zoneW + sideW;
          for (let x = -halfAll + unitX / 2; x < halfAll; x += unitX) {
            const absX = Math.abs(x);
            const mat = absX <= trenchW / 2 ? m.paverTrench : absX <= trenchW / 2 + zoneW ? m.paverRelaid : m.paverExist;
            const lbl = absX <= trenchW / 2 ? 'Removed for Trench Opening (H 1131B)' : absX <= trenchW / 2 + zoneW ? 'Taken Up & Relaid (Zone W ≥ 300mm)' : 'Existing Undisturbed Paving Unit';
            for (let z = -widthZ / 2 + unitZ / 2; z < widthZ / 2; z += unitZ) {
              createBoxMm(group, unitX - 4, paverH, unitZ - 4, mat, { x: mm(x), y: mm(-paverH / 2), z: mm(z), name: 'paving_unit', label: lbl });
            }
          }
        }, depthBelow);
      } else {
        // Temporary Reinstatement (H 1123D): 100mm bit. (cw) or 20mm mortar (fw)
        const isFw = rt === 'temp_footway';
        const capH = isFw ? 20 : 100;
        const existH = isFw ? 150 : 350;
        const totalH = existH + depthBelow;
        dims = buildFlanksAndBackfill(existH, totalH, 0, () => {
          for (const s of [-1, 1]) {
            createBoxMm(group, sideW, existH, widthZ, rt === 'temp_conc_cw' || isFw ? m.concreteSlab : m.roadBase, {
              x: mm(s * (trenchW / 2 + sideW / 2)),
              y: mm(-existH / 2),
              name: 'existing_pavement',
              label: 'Existing Pavement',
            });
          }
          createBoxMm(group, trenchW - 2, capH, widthZ, isFw ? m.mortar : m.wearingCourse, {
            y: mm(-capH / 2),
            name: 'temp_cap',
            label: isFw ? '20mm Cement-Sand Mortar Cap (H 1123D)' : '100mm Temporary Bituminous Cap (H 1123D)',
          });
        }, totalH - capH);
      }

      return {
        group,
        dimensionsMm: dims,
        summary: `H 1123D–1131B · ${rt.replace(/_/g, ' ')} · Trench ${trenchW}W`,
      };
    },
  },

  // ---------------------------------------------------------------------------
  // 6. Temporary Footway Diversion (H 1133C)
  // ---------------------------------------------------------------------------
  {
    id: 'h1133c',
    drawingNo: 'H 1133C',
    hidden: true,
    hasOwnPavement: true,
    title: 'Temporary Footway Diversion',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1133c.pdf',
    description: 'Typical Section A-A & Plan arrangement for temporary pedestrian diversion onto carriageway (H 1133C): 1200mm wide timber platform (20mm planking on 50mm joists @ 400 c/c), 300mm clear drainage void along kerb channel, 150mm toe boards, 1:6 max access ramps, plastic tubular barriers, PEDESTRIANS sign, and traffic cones.',
    specs: {
      steel: 'Plastic Temporary Tubular Barriers (Carriageway & Footway, H 1133C Note 3)',
      concrete: 'Timber Platform: 20mm Planking + 50mm Joists @ 400 c/c; 150mm Toe Board',
      finish: '300mm Unobstructed Kerb Water-Passage Void; Max 1:6 End Ramps; Cones @ 45° Taper',
      notes: 'Diversion width 1200mm preferably (1000mm min); approach taper per CoP Road Works.',
    },
    params: [
      { key: 'platformW', label: 'Diversion Width (1000–1500)', type: 'range', min: 1000, max: 1500, step: 100, default: 1200, unit: 'mm' },
      { key: 'worksLen', label: 'Works Zone Length', type: 'range', min: 2800, max: 5200, step: 400, default: 3600, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const m = makeLayerMats(mats);
      const pW = Number(params.platformW) || 1200;
      const wLen = Number(params.worksLen) || 3600;
      const rampLen = 750; // 125mm / 750mm = 1:6 max gradient!
      const kerbH = 125;
      const fwD = 1800;
      const cwD = 2600;
      const totalL = wLen + rampLen * 2 + 1800;

      // Ground: carriageway (y=0) & footway (y=125)
      createBoxMm(group, totalL, 120, cwD, m.wearingCourse, { y: mm(-60), z: mm(cwD / 2), name: 'carriageway_surface', label: 'Existing Carriageway' });
      createBoxMm(group, totalL, kerbH + 120, fwD, m.concreteSlab, { y: mm(kerbH - (kerbH + 120) / 2), z: mm(-fwD / 2), name: 'footway_surface', label: 'Existing Footway' });

      // Hatched works area on footway enclosed by 150mm timber toe boards
      const worksMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.85, userData: { materialLabel: 'Works Area (H 1133C)' } });
      createBoxMm(group, wLen, 6, fwD - 200, worksMat, { y: mm(kerbH + 3), z: mm(-fwD / 2), name: 'works_area', label: 'Works Area' });
      createBoxMm(group, wLen, 150, 30, m.timber, { y: mm(kerbH + 75), z: mm(-15), name: 'toe_board_front', label: '150mm Height Timber Toe Board (H 1133C)' });
      for (const s of [-1, 1]) {
        createBoxMm(group, 30, 150, fwD - 200, m.timber, { x: mm(s * (wLen / 2)), y: mm(kerbH + 75), z: mm(-fwD / 2), name: 'toe_board_side', label: '150mm Height Timber Toe Board' });
      }

      // 300mm clear kerb drainage void → timber platform spans z = 300 .. 300 + pW!
      const platZ0 = 300;
      const platZCenter = platZ0 + pW / 2;
      const joistH = 105; // 105 joist + 20 planking = 125mm flush with footway!
      // 50mm wide wooden joists @ 400 c/c max (spanning z = platZ0..platZ0+pW)
      const nJoists = Math.max(4, Math.ceil(wLen / 400) + 1);
      for (let i = 0; i < nJoists; i++) {
        const jx = -wLen / 2 + (wLen * i) / (nJoists - 1);
        createBoxMm(group, 50, joistH, pW, m.timber, {
          x: mm(jx),
          y: mm(joistH / 2),
          z: mm(platZCenter),
          name: 'wooden_joist',
          label: '50mm Wide Wooden Joist @ ≤400 c/c (300mm void left clear)',
        });
      }
      // 50mm wide inner stringer right next to the 300mm drainage void
      createBoxMm(group, wLen, joistH, 50, m.timber, { x: 0, y: mm(joistH / 2), z: mm(25 + 275), name: 'void_joist', label: '50mm Joist beside 300mm Water-Passage Void' });
      // 20mm nominal planking across top of platform (bridging kerb edge at z=0..300 too!)
      createBoxMm(group, wLen, 20, pW + 300, m.timber, {
        y: mm(joistH + 10),
        z: mm((pW + 300) / 2),
        name: 'timber_planking',
        label: '20mm Nominal Thk. Planking (H 1133C)',
      });
      // 1:6 max access ramps at both ends
      for (const s of [-1, 1]) {
        const x0 = s === -1 ? -wLen / 2 - rampLen : wLen / 2;
        const x1 = s === -1 ? -wLen / 2 : wLen / 2 + rampLen;
        const rampGeo = new THREE.Shape();
        rampGeo.moveTo(mm(x0), s === -1 ? 0 : mm(kerbH));
        rampGeo.lineTo(mm(x1), s === -1 ? mm(kerbH) : 0);
        rampGeo.lineTo(mm(x1), 0);
        rampGeo.lineTo(mm(x0), 0);
        rampGeo.closePath();
        const rGeo = new THREE.ExtrudeGeometry(rampGeo, { depth: mm(pW), bevelEnabled: false });
        rGeo.translate(0, 0, -mm(pW / 2));
        addMesh(group, rGeo, m.timber, { z: mm(platZCenter), name: 'access_ramp', label: 'Ramped Area (Max Gradient 1:6, H 1133C)' });
      }

      // Plastic temporary tubular barriers along outer edge of platform (red/white carriageway side)
      const barrierMat = mats.paintedRed || new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
      const barZ = platZ0 + pW + 40;
      const nBar = Math.max(2, Math.floor(wLen / 1200));
      for (let i = 0; i < nBar; i++) {
        const bx = -wLen / 2 + (wLen * (i + 0.5)) / nBar;
        const bw = wLen / nBar - 80;
        createBoxMm(group, bw, 60, 40, barrierMat, { x: mm(bx), y: mm(920), z: mm(barZ), name: 'plastic_barrier_top', label: 'Plastic Temporary Tubular Barrier (Note 3)' });
        createBoxMm(group, bw, 110, 26, mats.whiteBand, { x: mm(bx), y: mm(660), z: mm(barZ), name: 'plastic_barrier_mid', label: 'Plastic Barrier Reflective Panel' });
        for (const sx of [-1, 1]) {
          createCylMm(group, 22, 22, 920, barrierMat, { x: mm(bx + sx * (bw / 2)), y: mm(460), z: mm(barZ), name: 'barrier_leg', label: 'Plastic Barrier Post' }, 8);
          createBoxMm(group, 140, 60, 320, mats.paintedBlack, { x: mm(bx + sx * (bw / 2)), y: mm(30), z: mm(barZ), name: 'barrier_foot', label: 'Ballasted Barrier Foot' });
        }
      }

      // "PEDESTRIANS 行人" sign facing approaching footway users
      const signTex = createPedestrianSignTexture();
      const signMat = signTex ? new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }) : mats.whiteBand;
      createCylMm(group, 20, 20, 1400, mats.galvanizedSteel, { x: mm(-wLen / 2 - 200), y: mm(kerbH + 700), z: mm(-80), name: 'ped_sign_post', label: 'Temporary Sign Post' }, 8);
      createBoxMm(group, 460, 345, 16, signMat, { x: mm(-wLen / 2 - 200), y: mm(kerbH + 1250), z: mm(-80), ry: Math.PI / 2, name: 'ped_sign_face', label: 'PEDESTRIANS 行人 Sign (H 1133C)' });

      // Traffic cones forming 45° approach tapers on carriageway
      const coneCoords = [
        [-wLen / 2 - rampLen - 500, 500],
        [-wLen / 2 - rampLen - 200, 1000],
        [-wLen / 2 - 500, platZ0 + pW + 300],
        [wLen / 2 + 500, platZ0 + pW + 300],
        [wLen / 2 + rampLen + 200, 1000],
        [wLen / 2 + rampLen + 500, 500],
      ];
      for (const [cx, cz] of coneCoords) {
        createBoxMm(group, 340, 36, 340, mats.paintedBlack, { x: mm(cx), y: mm(18), z: mm(cz), name: 'cone_base', label: 'Traffic Cone Base' });
        createCylMm(group, 38, 125, 680, barrierMat, { x: mm(cx), y: mm(376), z: mm(cz), name: 'traffic_cone', label: 'Traffic Cone (45° Taper, H 1133C)' }, 14);
        createCylMm(group, 65, 92, 160, mats.whiteBand, { x: mm(cx), y: mm(470), z: mm(cz), name: 'cone_sleeve', label: 'Reflective Cone Sleeve' }, 14);
      }

      group.position.y = mm(120);
      return {
        group,
        dimensionsMm: { length: totalL, width: fwD + cwD, height: 1580 },
        summary: `H 1133C Diversion · ${pW}mm wide · 300mm drain void · 1:6 ramps`,
      };
    },
  },

  // ---------------------------------------------------------------------------
  // 7. Highly Modified Friction Course — Transition Details (H 1135)
  // ---------------------------------------------------------------------------
  {
    id: 'h1135',
    drawingNo: 'H 1135',
    hasOwnPavement: true,
    title: 'Highly Modified Friction Course (HMFC) Transitions',
    category: 'Section 1 : Roads',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_1/pdf/h1135.pdf',
    description: 'Four transition details from HyD H 1135 (Feb 2023, Ref. RD/GN/032): Retrofitting on existing concrete bridge deck (5000mm cushion course ramp + 20mm cushion + 30mm HMFC), Retrofitting on flexible carriageway, New concrete bridge deck (w/ movement joint & optional waterproofing membrane), and New flexible carriageway.',
    specs: {
      steel: 'Bridge Deck Movement Joint (New Construction Case)',
      concrete: 'Existing / New Concrete Bridge Deck (50mm Allowable Thickness for Retrofit)',
      finish: '30mm Highly Modified Friction Course + 20mm Cushion Course / Base Course',
      notes: 'Refer to RD/GN/032 (drainage), H 1101 (bituminous), and RD/GN/033 (waterproofing).',
    },
    params: [
      {
        key: 'caseType',
        label: 'Transition Detail (H 1135)',
        type: 'select',
        options: [
          { value: 'retrofit_deck', label: 'Retrofit — Concrete Bridge Deck (5000mm Ramp)' },
          { value: 'retrofit_flex', label: 'Retrofit — Existing Flexible Carriageway' },
          { value: 'new_deck', label: 'New — Concrete Bridge Deck w/ Joint' },
          { value: 'new_flex', label: 'New — Flexible Carriageway' },
        ],
        default: 'retrofit_deck',
      },
      {
        key: 'showMembrane',
        label: 'Waterproofing Membrane (RD/GN/033)',
        type: 'toggle',
        default: true,
        showWhen: (p) => p.caseType === 'new_deck',
      },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const m = makeLayerMats(mats);
      const ct = params.caseType || 'retrofit_deck';
      const widthZ = 1800;

      if (ct === 'retrofit_deck') {
        // Existing concrete bridge deck + 5000mm tapered cushion ramp + 20mm cushion + 30mm HMFC
        const rampL = 5000;
        const hmfcL = 2200;
        const deckH = 180;
        const totalL = rampL + hmfcL;
        const xJ = -totalL / 2 + rampL;
        createBoxMm(group, totalL, deckH, widthZ, m.concreteSlab, { y: mm(-deckH / 2), name: 'bridge_deck', label: 'Existing Concrete Bridge Deck' });
        // 5000mm tapered cushion ramp rising from 0 to 50mm flush with top of 30mm HMFC!
        addXSlopePrismMm(group, -totalL / 2, xJ, 0, 0, 0, 50, widthZ, m.cushion, 'cushion_ramp_5000', '5000mm Cushion Course Ramp (H 1135)');
        createBoxMm(group, hmfcL, 20, widthZ, m.cushion, { x: mm(xJ + hmfcL / 2), y: mm(10), name: 'cushion_20', label: '20mm Cushion Course Material' });
        createBoxMm(group, hmfcL, 30, widthZ, m.hmfc, { x: mm(xJ + hmfcL / 2), y: mm(35), name: 'hmfc_30', label: '30mm Highly Modified Friction Course' });
        group.position.y = mm(deckH);
        return {
          group,
          dimensionsMm: { length: totalL, width: widthZ, height: deckH + 50 },
          summary: 'H 1135 Retrofit Deck · 5000mm ramp · 20mm cushion + 30mm HMFC',
        };
      }

      if (ct === 'new_deck') {
        const flexL = 1600;
        const deckL = 1800;
        const totalL = flexL + deckL;
        const xJ = -totalL / 2 + flexL;
        createBoxMm(group, flexL - 20, 200, widthZ, m.roadBase, { x: mm(xJ - 20 - (flexL - 20) / 2), y: mm(-100), name: 'flex_cw', label: 'Flexible Carriageway' });
        createBoxMm(group, deckL - 20, 124, widthZ, m.concreteSlab, { x: mm(xJ + 20 + (deckL - 20) / 2), y: mm(-138), name: 'new_bridge_deck', label: 'New Concrete Bridge Deck' });
        if (params.showMembrane !== false) {
          createBoxMm(group, deckL - 20, 6, widthZ - 4, m.membrane, { x: mm(xJ + 20 + (deckL - 20) / 2), y: mm(-73), name: 'waterproof_membrane', label: 'Waterproofing Membrane (Optional, RD/GN/033)' });
        }
        createBoxMm(group, deckL - 20, 40, widthZ, m.baseCourse, { x: mm(xJ + 20 + (deckL - 20) / 2), y: mm(-50), name: 'base_wearing_course', label: 'Base / Wearing Course Material' });
        createBoxMm(group, deckL - 20, 30, widthZ, m.hmfc, { x: mm(xJ + 20 + (deckL - 20) / 2), y: mm(-15), name: 'hmfc_30', label: '30mm Highly Modified Friction Course' });
        createBoxMm(group, 40, 200, widthZ + 2, mats.darkSteel || mats.paintedBlack, { x: mm(xJ), y: mm(-100), name: 'movement_joint', label: 'Bridge Deck Movement Joint (H 1135)' });
        group.position.y = mm(200);
        return {
          group,
          dimensionsMm: { length: totalL, width: widthZ, height: 200 },
          summary: 'H 1135 New Bridge Deck · 30mm HMFC + Movement Joint',
        };
      }

      // retrofit_flex or new_flex
      const flexL = 1600;
      const hmfcL = 1800;
      const totalL = flexL + hmfcL;
      const xJ = -totalL / 2 + flexL;
      createBoxMm(group, flexL - 7, 180, widthZ, m.roadBase, { x: mm(xJ - 7 - (flexL - 7) / 2), y: mm(-90), name: 'flex_cw', label: ct === 'retrofit_flex' ? 'Existing Flexible Carriageway' : 'Flexible Carriageway' });
      createBoxMm(group, hmfcL + 7, 110, widthZ, m.roadBase, { x: mm(xJ - 7 + (hmfcL + 7) / 2), y: mm(-125), name: 'sub_roadbase', label: 'Road-Base' });
      createBoxMm(group, hmfcL - 7, 40, widthZ, m.baseCourse, { x: mm(xJ + 7 + (hmfcL - 7) / 2), y: mm(-50), name: 'base_course', label: ct === 'retrofit_flex' ? 'Base Course or Wearing Course' : 'Base Course Material' });
      createBoxMm(group, hmfcL - 7, 30, widthZ, m.hmfc, { x: mm(xJ + 7 + (hmfcL - 7) / 2), y: mm(-15), name: 'hmfc_30', label: '30mm Highly Modified Friction Course' });
      createBoxMm(group, 14, 70, widthZ + 1, m.sealant, { x: mm(xJ), y: mm(-35), name: 'transition_line', label: 'Milled Transition Interface (H 1135)' });
      group.position.y = mm(180);
      return {
        group,
        dimensionsMm: { length: totalL, width: widthZ, height: 180 },
        summary: `H 1135 ${ct === 'retrofit_flex' ? 'Retrofit Flexible' : 'New Flexible'} · 30mm HMFC`,
      };
    },
  },
];
