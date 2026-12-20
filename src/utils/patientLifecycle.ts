import type { PatientInfo, RegimenItem, SavedPatientRecord } from '../types/pharmacy';

export interface DecodedAgeAndStatus {
  ageYears: string;
  ageMonths: string;
  ageDays: string;
  dischargedAt: string | null;
}

/**
 * Decodes `age_value` storing `Y:M:D` and optional `|DC:YYYY-MM-DD` discharge marker.
 */
export function decodePatientAgeAndStatus(
  rawAgeValue?: string | number | null
): DecodedAgeAndStatus {
  const raw = String(rawAgeValue ?? '').trim();
  const [agePart, dcPart] = raw.split('|DC:');
  const dischargedAt = dcPart ? dcPart.trim() || null : null;

  if (agePart.includes(':')) {
    const [y = '', m = '', d = ''] = agePart.split(':');
    return { ageYears: y, ageMonths: m, ageDays: d, dischargedAt };
  }

  return {
    ageYears: agePart,
    ageMonths: '',
    ageDays: '',
    dischargedAt,
  };
}

/**
 * Encodes `ageYears`, `ageMonths`, `ageDays` and optional discharge date into `age_value`.
 */
export function encodePatientAgeAndStatus(
  patient: Pick<PatientInfo, 'ageYears' | 'ageMonths' | 'ageDays' | 'ageValue'>,
  dischargedAt?: string | null
): string {
  const hasSplit =
    patient.ageYears !== undefined ||
    patient.ageMonths !== undefined ||
    patient.ageDays !== undefined;
  const agePart = hasSplit
    ? `${patient.ageYears ?? ''}:${patient.ageMonths ?? ''}:${patient.ageDays ?? ''}`
    : String(patient.ageValue ?? '');

  return dischargedAt ? `${agePart}|DC:${dischargedAt}` : agePart;
}

export function isPatientDischarged(
  rec: Pick<SavedPatientRecord, 'age_value'>
): boolean {
  return decodePatientAgeAndStatus(rec.age_value).dischargedAt !== null;
}

export function getPatientDischargeDate(
  rec: Pick<SavedPatientRecord, 'age_value'>
): string | null {
  return decodePatientAgeAndStatus(rec.age_value).dischargedAt;
}

/**
 * Shifts an ISO YYYY-MM-DD date string by `deltaDays` without local timezone drift.
 */
export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return new Date().toISOString().slice(0, 10);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/**
 * Returns today's local calendar date as YYYY-MM-DD (avoids UTC drift late at night).
 */
export function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Determines if a regimen order is active on `targetDate`.
 * Recurring orders (q4h-q24h) repeat automatically across future shifts until explicitly stopped.
 * STAT orders only apply on the patient's admission/order base date unless stopped.
 */
export function isMedicationActiveOnDate(
  item: Pick<RegimenItem, 'frequency' | 'isStopped' | 'stoppedAt'>,
  patientBaseDate: string,
  targetDate: string
): boolean {
  const baseDay = (patientBaseDate || '').trim().slice(0, 10);
  const targetDay = (targetDate || '').trim().slice(0, 10);

  if (item.frequency === 'Stat') {
    return !item.isStopped && (!baseDay || targetDay === baseDay);
  }

  if (baseDay && targetDay && targetDay < baseDay) {
    return false;
  }

  if (item.isStopped) {
    const stoppedDay = (item.stoppedAt || '').trim().slice(0, 10);
    return Boolean(stoppedDay && targetDay < stoppedDay);
  }

  return true;
}

export function hasActiveMedicationsOnDate(
  rec: SavedPatientRecord,
  targetDate: string
): boolean {
  if (isPatientDischarged(rec)) return false;
  if (!rec.regimen || rec.regimen.length === 0) {
    return rec.base_date === targetDate;
  }
  return rec.regimen.some((item) =>
    isMedicationActiveOnDate(item, rec.base_date, targetDate)
  );
}
