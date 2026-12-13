import * as THREE from 'three';
import {
  mm,
  addMesh,
  createBoxMm,
  createCylMm,
  createDomeCapMm,
  createConcreteFootingMm,
  createRoundedRectShapeMm,
  getFinishMat,
} from '../geometryHelpers.js';
import {
  createStreetNamePlateTexture,
  createTrafficSignTexture,
} from '../materials.js';

export const TRAFFIC_SIGN_MODELS = [
  {
    id: 'h2208f',
    drawingNo: 'H 2208F / H 2206D',
    title: 'Double Street Name Plates on New Support',
    category: 'Traffic Signs & Street Name Plates',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2208f.pdf',
    description: 'Iconic Hong Kong back-to-back street name plates (324mm H, R25 rounded corners) with English, Chinese & building numbers on a Ø76.1×5 CHS post.',
    specs: {
      steel: 'Ø76.1×5 CHS S275J2H Tube + 40×40×800 Solid Internal Bar',
      concrete: 'Grade 20/20 Footing (per L≤1400 or L>1400 table)',
      finish: 'Paint System I Grey BS 5252F 18B19; 3mm AW-1200 Aluminium Plate',
      notes: 'Height ≥2300mm clearance; plate length 750–2000mm in 50mm increments; H2300A dome cap.',
    },
    params: [
      { key: 'enName', label: 'English Street Name', type: 'text', default: 'Des Voeux Road Central' },
      { key: 'zhName', label: 'Chinese Street Name', type: 'text', default: '德輔道中' },
      { key: 'leftNums', label: 'Left Building Nos.', type: 'text', default: '317 ◆ 287' },
      { key: 'rightNums', label: 'Right Building Nos.', type: 'text', default: '285 ◆ 85' },
      { key: 'arrowMode', label: 'Arrow Mode (Note 2)', type: 'select', options: [{ value: 'double', label: 'Double Arrows (Mid-street)' }, { value: 'left', label: 'Left Arrow Only' }, { value: 'right', label: 'Right Arrow Only' }], default: 'double' },
      { key: 'plateLength', label: 'Plate Length (L)', type: 'range', min: 750, max: 2000, step: 50, default: 1450, unit: 'mm' },
      { key: 'clearanceH', label: 'Clear Height Below Plate', type: 'range', min: 2300, max: 2700, step: 100, default: 2300, unit: 'mm' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const L = Number(params.plateLength);
      const clearH = Number(params.clearanceH);
      const plateH = 324;
      const totalH = clearH + plateH + 35;

      createCylMm(group, 38.05, 38.05, totalH + 600, mats.paintedGrey, {
        y: mm((totalH - 600) / 2),
        name: 'chs_76_post',
        label: 'Ø76.1×5 CHS Support Post',
        materialName: 'Grade S275J2H CHS Tube · Galvanized + Paint Sys I Grey',
      }, 24);
      createDomeCapMm(group, 52, 41, mats.paintedGrey, {
        y: mm(totalH),
        label: 'Detachable Dome Cap (H2300A)',
      });

      const chanLen = L <= 1400 ? 800 : 1400;
      const plateCenterY = clearH + plateH / 2;
      for (const cyOffset of [-81, 81]) {
        for (const zSide of [-1, 1]) {
          createBoxMm(group, chanLen, 24, 16, mats.stainlessSteel, {
            y: mm(plateCenterY + cyOffset),
            z: zSide * mm(46),
            label: 'Aluminium Mounting Channel (H2211D)',
            materialName: 'Extruded Aluminium Channel + M10 S.S. Bolts',
          });
        }
      }

      const tex = createStreetNamePlateTexture({
        enName: params.enName || 'Des Voeux Road Central',
        zhName: params.zhName || '德輔道中',
        leftNums: params.leftNums || '',
        rightNums: params.rightNums || '',
        arrowMode: params.arrowMode,
        lengthMm: L,
      });

      const plateShape = createRoundedRectShapeMm(L, plateH, 25);
      const plateGeo = new THREE.ExtrudeGeometry(plateShape, { depth: mm(3), bevelEnabled: false });
      const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, metalness: 0.1 });
      const edgeMat = mats.stainlessSteel;

      for (const side of [-1, 1]) {
        addMesh(group, plateGeo, edgeMat, {
          y: mm(plateCenterY),
          z: side * mm(55),
          ry: side === -1 ? Math.PI : 0,
          name: `street_plate_body_${side}`,
          label: 'Street Name Plate Backing (H2206D)',
          dimsMm: `${L} × 324 × 3 thk mm (R25 corners)`,
          materialName: '3mm AW-1200 Temper H14 Aluminium Plate',
        });
        const facePlane = new THREE.ShapeGeometry(plateShape);
        const pos = facePlane.attributes.position;
        const uvs = new Float32Array(pos.count * 2);
        const halfW = mm(L / 2);
        const halfH = mm(plateH / 2);
        for (let idx = 0; idx < pos.count; idx++) {
          uvs[idx * 2] = (pos.getX(idx) + halfW) / (2 * halfW);
          uvs[idx * 2 + 1] = (pos.getY(idx) + halfH) / (2 * halfH);
        }
        facePlane.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        addMesh(group, facePlane, faceMat, {
          y: mm(plateCenterY),
          z: side * mm(58.5),
          ry: side === -1 ? Math.PI : 0,
          name: `street_plate_face_${side}`,
          label: 'Street Name Plate Face (H2206D)',
          dimsMm: `${L} × 324 mm`,
          materialName: 'Class CR2 / RA1 Retro-Reflective Sheeting',
        });
      }

      const footW = L <= 1400 ? 525 : 650;
      createConcreteFootingMm(group, footW, footW, 700, { w: 200, h: 6, d: 200, yOffsetFromBottom: 100 }, mats);

      return {
        group,
        dimensionsMm: { length: L, width: 120, height: totalH + 15 },
        summary: `Plate ${L}×324mm · Clear height ${clearH}mm · Ø76.1×5 CHS`,
      };
    },
  },

  {
    id: 'h2147g',
    drawingNo: 'H 2147G',
    title: 'Single Post Traffic Sign Support',
    category: 'Traffic Signs & Street Name Plates',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2147g.pdf',
    description: 'Standard Ø76.1×3.6 CHS traffic sign post (3m / 3.5m / 4m) with BS 5252F grey or Restricted-Zone green/yellow/red colour coding.',
    specs: {
      steel: 'Ø76.1×3.6 Medium Series CHS (BS EN 10255) + 40×40×800 internal bar',
      concrete: 'Grade 20/20 (300×300×450 or 400×400×450 footing)',
      finish: 'Paint System I: BS 5252F 18B19 Grey or BS 381C Restricted Zone colours',
      notes: 'Note 7: Green (262) 8am–10am & 5pm–7pm; Yellow (355) 7am–7pm; Red (537) 7am–12pm.',
    },
    params: [
      { key: 'postLength', label: 'Manufactured Post Length', type: 'select', options: [{ value: 3000, label: '3000 mm' }, { value: 3500, label: '3500 mm' }, { value: 4000, label: '4000 mm' }], default: 3000 },
      { key: 'postColor', label: 'Post Colour (Note 7)', type: 'select', options: [{ value: 'grey', label: 'Standard Grey (BS 18B19)' }, { value: 'yellow', label: '7am–7pm Restricted (Yellow 355)' }, { value: 'red', label: '7am–12pm Restricted (Red 537)' }, { value: 'green', label: 'Peak Hours Restricted (Green 262)' }], default: 'grey' },
      { key: 'signFace', label: 'Sign Face', type: 'select', options: [{ value: 'speed50', label: '50 km/h Speed Limit (Ø600)' }, { value: 'no_entry', label: 'No Entry (Ø600)' }, { value: 'give_way', label: 'Give Way 讓路 (600mm)' }], default: 'speed50' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const postLen = Number(params.postLength);
      const embed = 450;
      const aboveH = postLen - embed;
      const postMat = getFinishMat(mats, params.postColor);

      createCylMm(group, 38.05, 38.05, postLen, postMat, {
        y: mm((aboveH - embed) / 2),
        name: 'sign_post',
        label: 'Ø76.1×3.6 CHS Traffic Sign Post',
        materialName: 'Medium Series CHS (BS EN 10255) · Galvanized + Paint Sys I',
      }, 24);
      createDomeCapMm(group, 52, 41, postMat, {
        y: mm(aboveH),
        label: 'Detachable Dome Cap (H2300A)',
      });

      const tex = createTrafficSignTexture(params.signFace);
      const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, metalness: 0.05 });

      const signY = aboveH - 340;
      if (params.signFace === 'give_way') {
        const triShape = new THREE.Shape();
        triShape.moveTo(0, -mm(260));
        triShape.lineTo(mm(300), mm(260));
        triShape.lineTo(-mm(300), mm(260));
        triShape.closePath();
        const geo = new THREE.ExtrudeGeometry(triShape, { depth: mm(3), bevelEnabled: false });
        addMesh(group, geo, mats.paintedGrey, {
          y: mm(signY),
          z: mm(42),
          label: 'Aluminium Sign Plate (Triangle)',
          dimsMm: '600 × 520 × 3 thk mm',
          materialName: '3mm AW-1200 Aluminium Plate',
        });
        const plane = new THREE.PlaneGeometry(mm(600), mm(600));
        addMesh(group, plane, new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.2, roughness: 0.25 }), {
          y: mm(signY),
          z: mm(46),
          label: 'Give Way Sign Face',
          dimsMm: '600 mm Triangle',
          materialName: 'BS EN 12899-1 Retro-Reflective Sheeting',
        });
      } else {
        createCylMm(group, 300, 300, 3, mats.paintedGrey, {
          y: mm(signY),
          z: mm(42),
          rx: Math.PI / 2,
          label: 'Aluminium Sign Backing Plate',
          materialName: '3mm AW-1200 Aluminium Plate',
        }, 36);
        const circle = new THREE.CircleGeometry(mm(298), 36);
        addMesh(group, circle, faceMat, {
          y: mm(signY),
          z: mm(44.5),
          label: params.signFace === 'no_entry' ? 'No Entry Sign Face' : '50 km/h Speed Limit Face',
          dimsMm: 'Ø600 mm',
          materialName: 'BS EN 12899-1 Retro-Reflective Sheeting',
        });
      }

      createBoxMm(group, 110, 40, 20, mats.galvanizedSteel, {
        y: mm(signY + 110),
        z: mm(34),
        label: 'Upper Sign Fixing Bracket',
      });
      createBoxMm(group, 110, 40, 20, mats.galvanizedSteel, {
        y: mm(signY - 110),
        z: mm(34),
        label: 'Lower Sign Fixing Bracket',
      });

      createConcreteFootingMm(group, 300, 300, embed, { w: 150, h: 6, d: 150, yOffsetFromBottom: 50 }, mats);

      return {
        group,
        dimensionsMm: { length: 600, width: 100, height: aboveH + 15 },
        summary: `Post ${postLen}mm (${aboveH}mm above ground) · Ø76.1×3.6 CHS`,
      };
    },
  },
];
