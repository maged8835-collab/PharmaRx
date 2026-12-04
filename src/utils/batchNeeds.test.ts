import { describe, expect, it } from 'vitest';
import type { FormularyDrug, SavedPatientRecord } from '../types/pharmacy';
import {
  classifyDiluent,
  classifySyringeSize,
  computeBatchNeeds,
} from './batchNeeds';

const SAMPLE_FORMULARY: FormularyDrug[] = [
  {
    id: 'amiodarone',
    tradeName: 'Cordarone',
    genericName: 'Amiodarone',
    arabicName: 'Amiodarone',
    category: 'Cardiac',
    diluent: 'D5W',
    prepInstructions: 'Dilute 150 mg in 97 mL D5W ONLY',
    finalConcMgMl: 1.5,
    doseUnit: 'mg',
    highAlert: true,
    route: 'IV Infusion',
    stability: '24h RT',
    reference: 'PALS',
    presets: [
      { id: 'std', label: 'Load', doseMgPerKg: 5, maxSingleMg: 300, frequency: 'q12h' },
    ],
  },
  {
    id: 'meronem',
    tradeName: 'Meronem',
    genericName: 'Meropenem',
    arabicName: 'Meropenem',
    category: 'Antimicrobials',
    diluent: '0.9% NS',
    prepInstructions: 'Dilute in 0.9% NS',
    finalConcMgMl: 20,
    doseUnit: 'mg',
    route: 'IV Infusion',
    stability: '4h RT',
    reference: 'Lexidrug',
    presets: [
      { id: 'std', label: '20 mg/kg', doseMgPerKg: 20, maxSingleMg: 1000, frequency: 'q8h' },
    ],
  },
];

describe('batchNeeds aggregation & diluent classification', () => {
  it('classifies D5W ONLY drugs as D5W and never as NS', () => {
    expect(classifyDiluent('D5W', 'Dilute in D5W ONLY')).toBe('D5W');
    expect(classifyDiluent('D5W / NS', 'Infuse in D5W ONLY')).toBe('D5W');
    expect(classifyDiluent('0.9% NS', 'Dilute in NS')).toBe('NS');
    expect(classifyDiluent('SWFI', '')).toBe('SWFI');
    expect(classifyDiluent('Undiluted (Ready)', '')).toBe('Undiluted');
  });

  it('classifies syringe sizes accurately', () => {
    expect(classifySyringeSize(3)).toBe('5mL');
    expect(classifySyringeSize(8.5)).toBe('10mL');
    expect(classifySyringeSize(15)).toBe('20mL');
    expect(classifySyringeSize(35)).toBe('50mL');
  });

  it('aggregates 24h doses, syringes, and diluents across active patients only', () => {
    const patients: SavedPatientRecord[] = [
      {
        id: 'p1',
        patient_name: 'Patient 1',
        mrn: '101',
        ward: 'PICU',
        weight_kg: 10,
        age_value: '2:0:0',
        base_date: '2026-12-04',
        default_start_time: '08:00',
        updated_at: '2026-12-04T08:00:00Z',
        regimen: [
          {
            regimenId: 'r1',
            drugId: 'amiodarone',
            tradeName: 'Cordarone',
            genericName: 'Amiodarone',
            doseMgPerKg: 5,
            maxSingleMg: 300,
            finalConcMgMl: 1.5,
            doseUnit: 'mg',
            route: 'IV Infusion',
            diluent: 'D5W',
            prepInstructions: 'Dilute in D5W ONLY',
            frequency: 'q12h',
            startTime: '08:00',
            stability: '24h RT',
            reference: 'PALS',
          },
          {
            regimenId: 'r2',
            drugId: 'meronem',
            tradeName: 'Meronem',
            genericName: 'Meropenem',
            doseMgPerKg: 20,
            maxSingleMg: 1000,
            finalConcMgMl: 20,
            doseUnit: 'mg',
            route: 'IV Infusion',
            diluent: '0.9% NS',
            prepInstructions: 'Dilute in 0.9% NS',
            frequency: 'q8h',
            startTime: '08:00',
            stability: '4h RT',
            reference: 'Lexidrug',
          },
        ],
      },
      {
        id: 'p2_dc',
        patient_name: 'Discharged',
        mrn: '102',
        ward: 'PICU',
        weight_kg: 10,
        age_value: '2:0:0|DC:2026-12-03',
        base_date: '2026-12-03',
        default_start_time: '08:00',
        updated_at: '2026-12-03T08:00:00Z',
        regimen: [
          {
            regimenId: 'r3',
            drugId: 'meronem',
            tradeName: 'Meronem',
            genericName: 'Meropenem',
            doseMgPerKg: 20,
            maxSingleMg: 1000,
            finalConcMgMl: 20,
            doseUnit: 'mg',
            route: 'IV Infusion',
            diluent: '0.9% NS',
            prepInstructions: '',
            frequency: 'q8h',
            startTime: '08:00',
            stability: '4h RT',
            reference: 'Lexidrug',
          },
        ],
      },
    ];

    const summary = computeBatchNeeds(patients, SAMPLE_FORMULARY, { ward: 'PICU' });
    expect(summary.totalPatients).toBe(1);
    expect(summary.totalDoses).toBe(5); // 2 amiodarone + 3 meropenem
    expect(summary.diluents.D5W.doses).toBe(2);
    expect(summary.diluents.NS.doses).toBe(3);
    expect(summary.syringes['10mL']).toBe(3); // 200mg/20 = 10mL -> 3 doses
    expect(summary.syringes['50mL']).toBe(2); // 50mg/1.5 = 33.3mL -> 2 doses
  });
});
