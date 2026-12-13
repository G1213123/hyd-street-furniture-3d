import * as THREE from 'three';
import {
  mm,
  addMesh,
  createBoxMm,
  createCylMm,
  createConcreteFootingMm,
} from '../geometryHelpers.js';

export const BEAM_BARRIER_MODELS = [
  {
    id: 'h2112c',
    drawingNo: 'H 2112C / H 2123A',
    title: 'Corrugated W-Beam Barrier & Posts',
    category: 'Vehicular Beam & Steel Barriers',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2112c.pdf',
    description: 'Untensioned hot-dip galvanized corrugated W-beam guardrail (312×85mm profile, 4000mm post spacing) with RHS/CHS posts and blockouts.',
    specs: {
      steel: '3.0–3.5mm Corrugated W-Beam + RHS/CHS Posts (BS EN 10025)',
      concrete: 'Grade 20/20 Concrete Footings (H2117D)',
      finish: 'Hot-dip galvanized to BS EN ISO 1461:2022',
      notes: '4300mm overall beam unit (4000mm post c/c); M16 splice bolts; optional blocked-out cleat.',
    },
    params: [
      { key: 'spans', label: '4000mm Post Spans', type: 'range', min: 1, max: 3, step: 1, default: 1, unit: 'spans' },
      { key: 'blockedOut', label: 'Blocked-Out Mounting', type: 'toggle', default: true },
      { key: 'beamHeight', label: 'Beam Center Height', type: 'range', min: 550, max: 700, step: 25, default: 610, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const spans = Number(params.spans);
      const postSpacing = 4000;
      const totalL = spans * postSpacing + 300;
      const startX = -totalL / 2;
      const beamCenterY = Number(params.beamHeight);
      const blocked = Boolean(params.blockedOut);

      const outerPts = [
        [-20, -156],
        [0, -128],
        [-85, -80],
        [-25, 0],
        [-85, 80],
        [0, 128],
        [-20, 156],
      ];
      const wShape = new THREE.Shape();
      wShape.moveTo(mm(outerPts[0][0]), mm(outerPts[0][1]));
      for (let i = 1; i < outerPts.length; i++) {
        wShape.lineTo(mm(outerPts[i][0]), mm(outerPts[i][1]));
      }
      for (let i = outerPts.length - 1; i >= 0; i--) {
        wShape.lineTo(mm(outerPts[i][0] - 4), mm(outerPts[i][1]));
      }
      wShape.closePath();

      const beamGeo = new THREE.ExtrudeGeometry(wShape, { depth: mm(totalL), bevelEnabled: false });
      beamGeo.rotateY(Math.PI / 2);
      const zBeam = blocked ? mm(160) : mm(60);
      addMesh(group, beamGeo, mats.galvanizedSteel, {
        x: mm(startX),
        y: mm(beamCenterY),
        z: zBeam,
        name: 'w_beam_rail',
        label: 'Corrugated W-Beam Guardrail',
        dimsMm: `${totalL} × 85 × 312 mm (3.5 mm thk)`,
        materialName: 'Corrugated Steel Beam · Hot-Dip Galvanized (BS EN ISO 1461)',
      });

      const postTopY = beamCenterY + 180;
      for (let i = 0; i <= spans; i++) {
        const px = mm(startX + 150 + i * postSpacing);
        createBoxMm(group, 80, postTopY + 450, 120, mats.galvanizedSteel, {
          x: px,
          y: mm((postTopY - 450) / 2),
          z: 0,
          name: `barrier_post_${i}`,
          label: 'RHS Barrier Post',
        });
        createBoxMm(group, 86, 10, 126, mats.darkSteel, {
          x: px,
          y: mm(postTopY + 5),
          label: 'Water-Proof Post Cap',
        });

        if (blocked) {
          createBoxMm(group, 80, 220, 100, mats.galvanizedSteel, {
            x: px,
            y: mm(beamCenterY),
            z: mm(110),
            name: 'blockout_cleat',
            label: 'Beam Barrier Blockout / Cleat',
          });
        }
        createCylMm(group, 9, 9, 40, mats.stainlessSteel, {
          x: px,
          y: mm(beamCenterY),
          z: zBeam + mm(35),
          rx: Math.PI / 2,
          label: 'M16 Splice / Mounting Bolt',
          dimsMm: 'M16 × 40 mm',
        }, 8);

        createConcreteFootingMm(group, 450, 450, 500, null, mats, { x: px, z: 0 });
      }

      return {
        group,
        dimensionsMm: { length: totalL, width: blocked ? 305 : 205, height: postTopY },
        summary: `${spans} × 4000mm span(s) · 312×85mm W-beam · ${blocked ? 'Blocked-out' : 'Direct mount'}`,
      };
    },
  },
];
