import * as THREE from 'three';
import { RAILING_MODELS } from './railings.js';
import { CONCRETE_BARRIER_MODELS } from './concreteBarriers.js';
import { BOLLARD_MODELS } from './bollards.js';
import { TRAFFIC_SIGN_MODELS } from './trafficSigns.js';

export const STREETSCAPE_ASSEMBLY_MODELS = [
  {
    id: 'streetscape_combo',
    drawingNo: 'H 2130I + H 2179C + H 2208F + H 2104/1C',
    title: 'HK Roadside Streetscape Assembly',
    category: 'Multi-Item Assembly',
    pdfUrl: 'https://www.hyd.gov.hk/en/technical_references/standard_drawings/hyd_standard_drawings/section2.html',
    description: 'Integrated Hong Kong footpath & kerbside demonstration combining Type 2 Railing, G.I. Bollards, Double Street Name Plate, and Concrete Profile Barrier.',
    specs: {
      steel: 'S275 GMS Galvanized + Ø76.1 CHS + Ø165.1 G.I. Bollard',
      concrete: 'Grade 30/20 Profile Barrier + Grade 20/20 Footings',
      finish: 'Mixed HyD Standard Finishes',
      notes: 'Demonstrates spatial clearance and street furniture coordination along a standard HK carriageway edge.',
    },
    params: [
      { key: 'enName', label: 'Street Name (EN)', type: 'text', default: 'Nathan Road' },
      { key: 'zhName', label: 'Street Name (ZH)', type: 'text', default: '彌敦道' },
      { key: 'includeBarrier', label: 'Show Median Profile Barrier', type: 'toggle', default: true },
    ],
    build(params, mats) {
      const group = new THREE.Group();
      const railDef = RAILING_MODELS.find((m) => m.id === 'h2130i');
      const mRail = railDef.build({ bays: 2, bayLength: 1500, includeEndPanel: false, height: 1000, finish: 'galv' }, mats);
      mRail.group.position.set(-0.9, 0, -0.45);
      group.add(mRail.group);

      const bollardDef = BOLLARD_MODELS.find((m) => m.id === 'h2179c');
      const mBollard = bollardDef.build({ count: 2, spacing: 1100, showBands: true, finish: 'grey' }, mats);
      mBollard.group.position.set(1.6, 0, -0.45);
      group.add(mBollard.group);

      const signDef = TRAFFIC_SIGN_MODELS.find((m) => m.id === 'h2208f');
      const mSign = signDef.build({
        enName: params.enName || 'Nathan Road',
        zhName: params.zhName || '彌敦道',
        leftNums: '219 ◆ 181',
        rightNums: '179 ◆ 123',
        arrowMode: 'double',
        plateLength: 1350,
        clearanceH: 2300,
      }, mats);
      mSign.group.position.set(-1.6, 0, -0.95);
      group.add(mSign.group);

      if (params.includeBarrier) {
        const barrierDef = CONCRETE_BARRIER_MODELS.find((m) => m.id === 'h2104');
        const mBarrier = barrierDef.build({ barrierVariant: 'single', units: 4, jointGap: 15 }, mats);
        // Align barrier vertical rear face (-0.1925m) flush against kerb front face (+0.41m) at road level (-0.125m)
        mBarrier.group.position.set(0, -0.125, 0.6025);
        group.add(mBarrier.group);
      }

      return {
        group,
        dimensionsMm: { length: 5000, width: 2500, height: 2660 },
        summary: 'Combined HK footpath & carriageway assembly (4 HyD drawings)',
      };
    },
  },
];
