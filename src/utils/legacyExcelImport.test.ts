import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { FormularyDrug } from '../types/pharmacy';
import {
  convertParsedLegacyPatientToRegimen,
  parseLegacyExcelArrayBuffer,
} from './legacyExcelImport';

const MINI_FORMULARY: FormularyDrug[] = [
  {
    id: 'unasyn',
    tradeName: 'Unasyn',
    genericName: 'Ampicillin/Sulbactam',
    arabicName: 'Ampicillin/Sulbactam',
    category: 'Antimicrobials',
    diluent: '0.9% NS',
    prepInstructions: 'Dilute to 30 mg/mL in NS',
    finalConcMgMl: 30,
    doseUnit: 'mg',
    route: 'Over 30 min',
    stability: '8h RT',
    reference: 'Lexidrug',
    presets: [
      { id: 'std', label: '50 mg/kg', doseMgPerKg: 50, maxSingleMg: 3000, frequency: 'q8h' },
    ],
  },
  {
    id: 'gentamicin',
    tradeName: 'Garamycin',
    genericName: 'Gentamicin',
    arabicName: 'Gentamicin',
    category: 'Antimicrobials',
    diluent: '0.9% NS',
    prepInstructions: 'Dilute to 2 mg/mL',
    finalConcMgMl: 2,
    doseUnit: 'mg',
    route: 'Over 1 hr',
    stability: '24h RT',
    reference: 'Lexidrug',
    presets: [
      { id: 'std', label: '4 mg/kg', doseMgPerKg: 4, maxSingleMg: 320, frequency: 'q24h' },
    ],
  },
  {
    id: 'fentanyl',
    tradeName: 'Fentanyl',
    genericName: 'Fentanyl',
    arabicName: 'Fentanyl',
    category: 'Sedation',
    diluent: '0.9% NS',
    prepInstructions: '10 mcg/mL',
    finalConcMgMl: 10,
    doseUnit: 'mcg',
    highAlert: true,
    route: 'IV shot',
    stability: '24h RT',
    reference: 'Lexidrug',
    presets: [
      { id: 'std', label: '0.25 mcg/kg', doseMgPerKg: 0.25, maxSingleMg: 100, frequency: 'q8h' },
    ],
  },
];

describe('Legacy Excel (.xlsx) Importer', () => {
  it('accurately parses old system example.xlsx into patient info and IV regimen', async () => {
    const filePath = path.resolve('d:/pharma/old system example.xlsx');
    const fileBuf = fs.readFileSync(filePath);
    const arrayBuffer = fileBuf.buffer.slice(
      fileBuf.byteOffset,
      fileBuf.byteOffset + fileBuf.byteLength
    );

    const parsed = await parseLegacyExcelArrayBuffer(
      arrayBuffer,
      'old system example.xlsx',
      MINI_FORMULARY
    );

    expect(parsed.fullName).toBe('بنت اسماء عيد عوض ايوب');
    expect(parsed.mrn).toBe('20268032');
    expect(parsed.ward).toBe('NICU');
    expect(parsed.weightKg).toBe(2.54);

    const ampSulbactam = parsed.meds.find((m) =>
      m.drugName.includes('Ampicillin/Sulbactam')
    );
    expect(ampSulbactam).toBeDefined();
    expect(ampSulbactam?.frequency).toBe('q8h');
    expect(ampSulbactam?.doseMgPerKg).toBe(50);
    expect(ampSulbactam?.finalConcMgMl).toBe(30);
    expect(ampSulbactam?.route).toBe('Over 30 min');
    expect(ampSulbactam?.matchedDrugId).toBe('unasyn');
    expect(ampSulbactam?.selected).toBe(true);

    const gentamicin = parsed.meds.find((m) => m.drugName === 'Gentamicin');
    expect(gentamicin?.doseMgPerKg).toBe(4);
    expect(gentamicin?.route).toBe('Over 1 hr');
    expect(gentamicin?.selected).toBe(true);

    const fentanylShot = parsed.meds.find(
      (m) => m.drugName === 'Fentanyl' && m.route === 'IV shot'
    );
    expect(fentanylShot?.doseMgPerKg).toBe(0.25);
    expect(fentanylShot?.doseUnit).toBe('mcg');
    expect(fentanylShot?.selected).toBe(true);

    const cream = parsed.meds.find((m) =>
      m.drugName.toLowerCase().includes('extrauma')
    );
    expect(cream?.selected).toBe(false);

    const converted = convertParsedLegacyPatientToRegimen(
      parsed,
      MINI_FORMULARY,
      'Dr. Test'
    );
    expect(converted.patient.weightKg).toBe(2.54);
    expect(converted.regimen.length).toBeGreaterThanOrEqual(5);
    expect(converted.regimen.every((r) => r.lastModifiedBy === 'Dr. Test')).toBe(
      true
    );
  });
});
