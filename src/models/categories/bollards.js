import * as THREE from 'three';
import {
  mm,
  addMesh,
  createBoxMm,
  createCylMm,
  createDomeCapMm,
  createConcreteFootingMm,
  createCatenaryRopeMm,
  createVisibilityBandMm,
  getFinishMat,
} from '../geometryHelpers.js';
import { createKeepLeftSignTexture } from '../materials.js';

export const BOLLARD_MODELS = [
  {
    id: 'h2179c',
    drawingNo: 'H 2179C',
    title: 'G.I. Bollard (Ø150 NB)',
    category: 'Bollards & Roadside Markers',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2179c.pdf',
    description: 'Heavy-duty 150mm nominal bore (165.1mm OD) G.I. tubular bollard, 1000mm above ground with 150R welded dome cap and black-white-black visibility bands.',
    specs: {
      steel: '150 NB Medium Series G.I. Post (BS EN 10255)',
      concrete: 'Grade 30/20 (400×400×400mm footing + 300×300×5 plate)',
      finish: 'Paint System I (Grey) + 2× 120mm Black/White/Black bands',
      notes: '150R dome-shape metal cap welded at top; visibility bands 30mm black / 60mm white / 30mm black.',
    },
    params: [
      { key: 'count', label: 'Bollards in Row', type: 'range', min: 1, max: 5, step: 1, default: 3, unit: 'units' },
      { key: 'spacing', label: 'Center-to-Center Spacing', type: 'range', min: 900, max: 1800, step: 100, default: 1200, unit: 'mm' },
      { key: 'showBands', label: 'Visibility Bands (120mm)', type: 'toggle', default: true },
      { key: 'finish', label: 'Body Colour', type: 'select', options: [{ value: 'grey', label: 'Standard Grey (Paint Sys I)' }, { value: 'galv', label: 'Hot-Dip Galvanized' }, { value: 'yellow', label: 'Traffic Yellow' }], default: 'grey' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const mat = getFinishMat(mats, params.finish);
      const count = Number(params.count);
      const spacing = Number(params.spacing);
      const totalSpan = (count - 1) * spacing;
      const startX = -totalSpan / 2;
      const od = 165.1;

      for (let i = 0; i < count; i++) {
        const bx = mm(startX + i * spacing);
        const unit = new THREE.Group();
        unit.position.set(bx, 0, 0);

        createCylMm(unit, od / 2, od / 2, 1300, mat, {
          y: mm((1000 - 300) / 2),
          name: 'gi_bollard_shaft',
          label: '150 NB G.I. Bollard Shaft',
          dimsMm: 'Ø165.1 × 1300 mm (1000 mm exposed)',
        }, 32);
        createDomeCapMm(unit, 150, od / 2, mat, { y: mm(1000), label: '150R Welded Dome Cap' });

        if (params.showBands) {
          createVisibilityBandMm(unit, od / 2 + 0.8, 120, mm(910), mats, true);
          createVisibilityBandMm(unit, od / 2 + 0.8, 120, mm(70), mats, true);
        }

        createConcreteFootingMm(unit, 400, 400, 400, { w: 300, h: 5, d: 300, yOffsetFromBottom: 100 }, mats, {
          concreteGrade: 'Grade 30/20 Concrete Footing',
        });
        group.add(unit);
      }

      return {
        group,
        dimensionsMm: { length: totalSpan + od, width: od, height: 1025 },
        summary: `${count} × Ø165.1mm G.I. bollard(s) @ ${spacing}mm c/c · 150R dome cap`,
      };
    },
  },

  {
    id: 'h2247',
    drawingNo: 'H 2247',
    title: 'Short Precast Concrete Bollard',
    category: 'Bollards & Roadside Markers',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2247.pdf',
    description: 'Low-profile precast Grade 20/20 concrete bollard (450mm exposed, 300mm or 250mm diameter) with smooth granolithic finish and R200 dome top.',
    specs: {
      steel: '4T10 vertical rebars + 8mm dia. helical binding',
      concrete: 'Grade 20/20 Precast + 500×500mm concrete footing',
      finish: 'Coloured smooth granolithic finishing + optional 100mm visibility band',
      notes: '450mm height above ground; 300mm embedment into 500×500mm footing.',
    },
    params: [
      { key: 'diameter', label: 'Bollard Diameter', type: 'select', options: [{ value: 300, label: '300 mm (Standard)' }, { value: 250, label: '250 mm (Optional Note 6)' }], default: 300 },
      { key: 'count', label: 'Bollards in Row', type: 'range', min: 1, max: 5, step: 1, default: 3, unit: 'units' },
      { key: 'spacing', label: 'Spacing', type: 'range', min: 800, max: 1600, step: 100, default: 1100, unit: 'mm' },
      { key: 'showBand', label: '100mm Visibility Band', type: 'toggle', default: true },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const dia = Number(params.diameter);
      const count = Number(params.count);
      const spacing = Number(params.spacing);
      const totalSpan = (count - 1) * spacing;
      const startX = -totalSpan / 2;

      for (let i = 0; i < count; i++) {
        const unit = new THREE.Group();
        unit.position.set(mm(startX + i * spacing), 0, 0);

        createCylMm(unit, dia / 2, dia / 2, 615, mats.concreteExposed, {
          y: mm((415 - 200) / 2),
          label: 'Precast Concrete Bollard Shaft',
          materialName: 'Grade 20/20 Precast Concrete · Granolithic Finish (4T10 + 8mm Helix)',
        }, 32);
        createDomeCapMm(unit, 200, dia / 2, mats.concreteExposed, {
          y: mm(415),
          label: 'R200 Dome-Shape Top',
          materialName: 'Grade 20/20 Precast Concrete · Smooth Granolithic',
        });

        if (params.showBand) {
          createCylMm(unit, dia / 2 + 1, dia / 2 + 1, 100, mats.whiteBand, {
            y: mm(265),
            label: '100mm Visibility Band',
          }, 32);
        }

        createConcreteFootingMm(unit, 500, 500, 300, null, mats);
        group.add(unit);
      }

      return {
        group,
        dimensionsMm: { length: totalSpan + dia, width: dia, height: 475 },
        summary: `${count} × Ø${dia}mm precast bollard(s) · 450mm H · R200 dome top`,
      };
    },
  },

  {
    id: 'h2309a',
    drawingNo: 'H 2309A',
    title: 'Type 3 Bollard with Synthetic Fibre Rope',
    category: 'Bollards & Roadside Markers',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2309a.pdf',
    description: '900mm GMS guidance bollard (Ø100mm, 130R dome cap) linked by twin Ø24mm 12-strand braided synthetic fibre ropes at 620mm and 410mm.',
    specs: {
      steel: 'Grade S275 (Ø100×6mm GMS Bollard, 150×150×6 Base Plate)',
      concrete: 'Grade 20/20 (300×300×300mm footing)',
      finish: 'Paint finish + 24mm dia. 12-strand braided polyamide rope (ASTM D3801 V-0)',
      notes: '1500mm standard bay spacing; curved 40×5mm GMS rope collars with M8 S.S. bolts.',
    },
    params: [
      { key: 'bays', label: 'Rope Spans', type: 'range', min: 1, max: 4, step: 1, default: 2, unit: 'spans' },
      { key: 'spacing', label: 'Bollard Spacing', type: 'range', min: 1200, max: 1800, step: 100, default: 1500, unit: 'mm' },
      { key: 'ropeColor', label: 'Synthetic Rope Colour', type: 'select', options: [{ value: 'yellow', label: 'Safety Yellow / Gold' }, { value: 'navy', label: 'Marine Navy' }], default: 'yellow' },
      { key: 'bollardColor', label: 'Bollard Paint', type: 'select', options: [{ value: 'black', label: 'Black (RAL 9017)' }, { value: 'grey', label: 'Grey (BS 18B19)' }, { value: 'galv', label: 'Galvanized' }], default: 'black' },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const bays = Number(params.bays);
      const spacing = Number(params.spacing);
      const totalSpan = bays * spacing;
      const startX = -totalSpan / 2;
      const postMat = getFinishMat(mats, params.bollardColor);
      const ropeMat = params.ropeColor === 'navy' ? mats.ropeNavy : mats.ropeYellow;

      for (let i = 0; i <= bays; i++) {
        const px = mm(startX + i * spacing);
        const unit = new THREE.Group();
        unit.position.set(px, 0, 0);

        createCylMm(unit, 50, 50, 1100, postMat, {
          y: mm((900 - 200) / 2),
          label: 'Type 3 GMS Bollard Shaft',
          dimsMm: 'Ø100 × 6 thk · 1100 mm (900 mm exposed)',
        }, 24);
        createDomeCapMm(unit, 130, 50, postMat, { y: mm(900), label: '130R Dome Metal Cap' });
        createCylMm(unit, 56, 56, 10, postMat, {
          y: mm(824),
          label: '10mm GMS Flat Ring',
        }, 24);
        for (const cy of [620, 410]) {
          createCylMm(unit, 56, 56, 40, postMat, {
            y: mm(cy),
            label: 'Curved GMS Rope Collar',
            dimsMm: '40 × 5 thk Curved GMS Plate',
          }, 24);
        }
        createConcreteFootingMm(unit, 300, 300, 300, { w: 150, h: 6, d: 150, yOffsetFromBottom: 100 }, mats);
        group.add(unit);
      }

      for (let b = 0; b < bays; b++) {
        const x1 = mm(startX + b * spacing + 52);
        const x2 = mm(startX + (b + 1) * spacing - 52);
        createCatenaryRopeMm(group, x1, mm(620), 0, x2, mm(620), 0, 70, 24, ropeMat);
        createCatenaryRopeMm(group, x1, mm(410), 0, x2, mm(410), 0, 70, 24, ropeMat);
      }

      return {
        group,
        dimensionsMm: { length: totalSpan + 100, width: 112, height: 910 },
        summary: `${bays} span(s) @ ${spacing}mm · Twin Ø24mm braided fibre ropes`,
      };
    },
  },

  {
    id: 'h2312',
    drawingNo: 'H 2312',
    title: 'Non-Illuminated Retro-Reflective Traffic Bollard',
    category: 'Bollards & Roadside Markers',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/doc/section_2/pdf/h2312.pdf',
    description: 'Flexible plastic traffic island bollard with 300mm Ø retro-reflective directional sign face and BS EN 12899-1 fluorescent yellow conspicuity panels.',
    specs: {
      steel: '4 × M10 Stainless Steel Rag Bolts (BS 6105 Grade A4)',
      concrete: 'Grade 20/20 Plinth (400×350mm, 75mm above island)',
      finish: 'BS EN 12899-1 Class R3B-UK Fluorescent Yellow + Blue/White Arrow',
      notes: 'Front/rear conspicuity panel ≥150,000 mm²; side panels ≥20,000 mm²; 300mm Ø sign face.',
    },
    params: [
      { key: 'direction', label: 'Keep Sign Direction', type: 'select', options: [{ value: 'left', label: 'Keep Left (靠左駛)' }, { value: 'right', label: 'Keep Right (靠右駛)' }], default: 'left' },
    ],
    build(params, mats) {
      const group = new THREE.Group();

      createBoxMm(group, 400, 255, 350, mats.concreteExposed, {
        y: mm((75 - 180) / 2),
        name: 'island_plinth',
        label: 'Traffic Island Concrete Plinth',
        materialName: 'Grade 20/20 Concrete Plinth',
      });
      for (const sx of [-115, 115]) {
        for (const sz of [-76, 76]) {
          createCylMm(group, 6, 6, 30, mats.stainlessSteel, {
            x: mm(sx),
            y: mm(82),
            z: mm(sz),
            label: 'M10 Stainless Steel Rag Bolt',
            dimsMm: 'M10 · BS 6105 Grade A4',
          }, 8);
        }
      }

      createBoxMm(group, 360, 40, 210, mats.darkSteel, {
        y: mm(95),
        label: 'Flexible Bollard Base Flange',
        materialName: 'Flexible Impact Polymer Base',
      });

      const bodyGeo = new THREE.CylinderGeometry(mm(160), mm(170), mm(570), 28);
      bodyGeo.scale(1, 1, 0.56);
      addMesh(group, bodyGeo, mats.darkSteel, {
        y: mm(400),
        name: 'flexible_body',
        label: 'Flexible Tapered Bollard Body',
        dimsMm: '320–340 × 180–190 × 570 mm',
        materialName: 'Flexible Plastic Polymer Body',
      });

      const headGeo = new THREE.CylinderGeometry(mm(170), mm(170), mm(130), 36);
      headGeo.rotateX(Math.PI / 2);
      addMesh(group, headGeo, mats.darkSteel, {
        y: mm(855),
        name: 'sign_head',
        label: 'Circular Sign Housing',
        dimsMm: 'Ø340 × 130 mm',
        materialName: 'Flexible Plastic Sign Housing',
      });

      const signTex = createKeepLeftSignTexture(params.direction);
      const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.25, metalness: 0.05 });
      for (const side of [-1, 1]) {
        const faceGeo = new THREE.CircleGeometry(mm(150), 36);
        addMesh(group, faceGeo, signMat, {
          y: mm(855),
          z: side * mm(66.5),
          ry: side === -1 ? Math.PI : 0,
          label: `Keep ${params.direction === 'left' ? 'Left' : 'Right'} Sign Face`,
          dimsMm: 'Ø300 mm (700 cm²)',
          materialName: 'BS EN 12899-1 High-Intensity Prismatic Retro-Reflective',
        });
      }

      for (const side of [-1, 1]) {
        createBoxMm(group, 275, 540, 8, mats.fluorescentYellow, {
          y: mm(400),
          z: side * mm(93),
          rx: side * -0.01,
          name: 'front_conspicuity_panel',
          label: 'Front/Rear Conspicuity Panel',
          dimsMm: '275 × 540 mm (~148,500 mm²)',
        });
      }
      for (const side of [-1, 1]) {
        createBoxMm(group, 8, 420, 50, mats.fluorescentYellow, {
          x: side * mm(164),
          y: mm(400),
          rz: side * 0.0175,
          name: 'side_conspicuity_panel',
          label: 'Side Conspicuity Panel',
          dimsMm: '50 × 420 mm (21,000 mm²)',
        });
      }

      return {
        group,
        dimensionsMm: { length: 400, width: 350, height: 1025 },
        summary: `300mm Ø Keep ${params.direction === 'left' ? 'Left' : 'Right'} sign · Grade 20/20 plinth`,
      };
    },
  },
];
