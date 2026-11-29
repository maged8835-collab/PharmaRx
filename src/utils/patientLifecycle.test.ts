import { describe, expect, it } from 'vitest';
import {
  decodePatientAgeAndStatus,
  encodePatientAgeAndStatus,
  getPatientDischargeDate,
  isPatientDischarged,
  shiftIsoDate,
} from './patientLifecycle';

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
});
