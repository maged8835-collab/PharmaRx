import { describe, expect, it } from 'vitest';
import {
  decodePatientAgeAndStatus,
  encodePatientAgeAndStatus,
  getPatientDischargeDate,
  hasActiveMedicationsOnDate,
  isMedicationActiveOnDate,
  isPatientDischarged,
  shiftIsoDate,
} from './patientLifecycle';
import type { SavedPatientRecord } from '../types/pharmacy';

describe('patientLifecycle helpers', () => {
  it('encodes and decodes Y:M:D with discharge date', () => {
    const encoded = encodePatientAgeAndStatus(
      { ageYears: '2', ageMonths: '5', ageDays: '0' },
      '2026-11-29'
    );
    expect(encoded).toBe('2:5:0|DC:2026-11-29');

    const decoded = decodePatientAgeAndStatus(encoded);
    expect(decoded).toEqual({
      ageYears: '2',
      ageMonths: '5',
      ageDays: '0',
      dischargedAt: '2026-11-29',
    });
    expect(isPatientDischarged({ age_value: encoded })).toBe(true);
    expect(getPatientDischargeDate({ age_value: encoded })).toBe('2026-11-29');
  });

  it('handles active patients without discharge marker', () => {
    expect(isPatientDischarged({ age_value: '1:3:0' })).toBe(false);
    expect(getPatientDischargeDate({ age_value: '1:3:0' })).toBeNull();
  });

  it('shifts ISO dates accurately across month boundaries', () => {
    expect(shiftIsoDate('2026-11-30', 1)).toBe('2026-12-01');
    expect(shiftIsoDate('2026-12-01', -1)).toBe('2026-11-30');
  });

  it('keeps recurring orders active across future shifts until explicitly stopped', () => {
    const recurring = { frequency: 'q8h' as const, isStopped: false };
    expect(isMedicationActiveOnDate(recurring, '2026-12-01', '2026-11-30')).toBe(false);
    expect(isMedicationActiveOnDate(recurring, '2026-12-01', '2026-12-01')).toBe(true);
    expect(isMedicationActiveOnDate(recurring, '2026-12-01', '2026-12-05')).toBe(true);

    const stopped = {
      frequency: 'q8h' as const,
      isStopped: true,
      stoppedAt: '2026-12-03',
    };
    expect(isMedicationActiveOnDate(stopped, '2026-12-01', '2026-12-02')).toBe(true);
    expect(isMedicationActiveOnDate(stopped, '2026-12-01', '2026-12-03')).toBe(false);
    expect(isMedicationActiveOnDate(stopped, '2026-12-01', '2026-12-04')).toBe(false);

    const statOrder = { frequency: 'Stat' as const, isStopped: false };
    expect(isMedicationActiveOnDate(statOrder, '2026-12-01', '2026-12-01')).toBe(true);
    expect(isMedicationActiveOnDate(statOrder, '2026-12-01', '2026-12-02')).toBe(false);
  });

  it('evaluates patient activity on future shifts for recurring orders', () => {
    const rec: SavedPatientRecord = {
      id: 'p1',
      patient_name: 'Baby',
      mrn: '1',
      ward: 'PICU',
      weight_kg: 5,
      base_date: '2026-12-01',
      default_start_time: '08:00',
      updated_at: '2026-12-01T08:00:00Z',
      regimen: [
        {
          regimenId: 'r1',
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
    };
    expect(hasActiveMedicationsOnDate(rec, '2026-12-04')).toBe(true);
    rec.regimen[0].isStopped = true;
    rec.regimen[0].stoppedAt = '2026-12-03';
    expect(hasActiveMedicationsOnDate(rec, '2026-12-04')).toBe(false);
  });
});
