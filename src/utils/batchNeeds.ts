import type { FormularyDrug, PatientInfo, SavedPatientRecord } from '../types/pharmacy';
import { computePatientRegimen, formatCleanNumber } from './calculations';
import {
  hasActiveMedicationsOnDate,
  isMedicationActiveOnDate,
  isPatientDischarged,
} from './patientLifecycle';

export type DiluentBucket = 'NS' | 'D5W' | 'SWFI' | 'Undiluted' | 'Other';
export type SyringeSizeBucket = '5mL' | '10mL' | '20mL' | '50mL';

export interface DiluentAggregate {
  doses: number;
  volumeMl: number;
  bottles100Ml: number;
}

export interface BatchMedicationSummary {
  drugId: string;
  genericName: string;
  doseUnit: string;
  totalDoses: number;
  totalDoseAmount: number;
  totalVolumeMl: number;
  diluentBucket: DiluentBucket;
  patientsCount: number;
}

export interface BatchNeedsSummary {
  totalPatients: number;
  totalDoses: number;
  totalVolumeMl: number;
  syringes: Record<SyringeSizeBucket, number>;
  diluents: Record<DiluentBucket, DiluentAggregate>;
  medications: BatchMedicationSummary[];
}

/**
 * Classifies diluent accurately. Checks D5W ONLY / primary D5W first so D5W-only
 * medications are never miscounted as Normal Saline.
 */
export function classifyDiluent(
  diluent: string,
  prepInstructions = ''
): DiluentBucket {
  const dil = (diluent || '').toLowerCase().trim();
  const prep = (prepInstructions || '').toLowerCase().trim();

  if (
    prep.includes('d5w only') ||
    dil.startsWith('d5') ||
    dil.includes('d5w') ||
    dil.includes('dextrose')
  ) {
    return 'D5W';
  }

  if (
    dil.includes('0.9% ns') ||
    dil.includes('normal saline') ||
    /\bns\b/.test(dil)
  ) {
    return 'NS';
  }

  if (
    dil.includes('swfi') ||
    dil.includes('wfi') ||
    dil.includes('sterile water')
  ) {
    return 'SWFI';
  }

  if (
    dil.includes('undiluted') ||
    dil.includes('ready') ||
    dil.includes('neat') ||
    dil === 'none'
  ) {
    return 'Undiluted';
  }

  if (prep.includes('d5w') && !/\bns\b/.test(prep)) {
    return 'D5W';
  }
  if (/\bns\b/.test(prep) || prep.includes('normal saline')) {
    return 'NS';
  }

  return 'Other';
}

export function classifySyringeSize(volumeMl: number): SyringeSizeBucket {
  if (volumeMl <= 5) return '5mL';
  if (volumeMl <= 10) return '10mL';
  if (volumeMl <= 20) return '20mL';
  return '50mL';
}

export function computeBatchNeeds(
  patients: SavedPatientRecord[],
  formulary: FormularyDrug[],
  options?: { ward?: string; shiftDateOnly?: string }
): BatchNeedsSummary {
  const syringes: Record<SyringeSizeBucket, number> = {
    '5mL': 0,
    '10mL': 0,
    '20mL': 0,
    '50mL': 0,
  };

  const diluents: Record<DiluentBucket, DiluentAggregate> = {
    NS: { doses: 0, volumeMl: 0, bottles100Ml: 0 },
    D5W: { doses: 0, volumeMl: 0, bottles100Ml: 0 },
    SWFI: { doses: 0, volumeMl: 0, bottles100Ml: 0 },
    Undiluted: { doses: 0, volumeMl: 0, bottles100Ml: 0 },
    Other: { doses: 0, volumeMl: 0, bottles100Ml: 0 },
  };

  const medMap = new Map<
    string,
    BatchMedicationSummary & { patientIds: Set<string> }
  >();

  let totalPatients = 0;
  let totalDoses = 0;
  let totalVolumeMl = 0;

  for (const rec of patients) {
    if (isPatientDischarged(rec)) continue;
    if (
      options?.ward &&
      options.ward !== 'All' &&
      (rec.ward || '').toLowerCase() !== options.ward.toLowerCase()
    ) {
      continue;
    }
    if (
      options?.shiftDateOnly &&
      !hasActiveMedicationsOnDate(rec, options.shiftDateOnly)
    ) {
      continue;
    }

    const activeRegimen = (rec.regimen || []).filter((item) =>
      options?.shiftDateOnly
        ? isMedicationActiveOnDate(item, rec.base_date, options.shiftDateOnly)
        : !item.isStopped
    );
    if ((rec.regimen || []).length > 0 && activeRegimen.length === 0) {
      continue;
    }

    totalPatients += 1;
    const pInfo: PatientInfo = {
      fullName: rec.patient_name,
      mrn: rec.mrn,
      ward: rec.ward,
      weightKg: rec.weight_kg,
      baseDate: options?.shiftDateOnly || rec.base_date,
      defaultStartTime: rec.default_start_time,
    };

    const computed = computePatientRegimen(activeRegimen, formulary, pInfo);
    for (const item of computed) {
      const dosesCount = item.scheduleSlots.length;
      const batchVol = item.finalVolumeMl * dosesCount;
      const batchDose = item.finalDoseMg * dosesCount;
      const bucket = classifyDiluent(item.diluent, item.prepInstructions);
      const syringeBucket = classifySyringeSize(item.finalVolumeMl);

      totalDoses += dosesCount;
      totalVolumeMl += batchVol;
      syringes[syringeBucket] += dosesCount;

      diluents[bucket].doses += dosesCount;
      diluents[bucket].volumeMl = formatCleanNumber(
        diluents[bucket].volumeMl + batchVol
      );

      const existing = medMap.get(item.drugId);
      if (existing) {
        existing.totalDoses += dosesCount;
        existing.totalDoseAmount = formatCleanNumber(
          existing.totalDoseAmount + batchDose
        );
        existing.totalVolumeMl = formatCleanNumber(
          existing.totalVolumeMl + batchVol
        );
        existing.patientIds.add(rec.id);
        existing.patientsCount = existing.patientIds.size;
      } else {
        medMap.set(item.drugId, {
          drugId: item.drugId,
          genericName: item.genericName,
          doseUnit: item.doseUnit,
          totalDoses: dosesCount,
          totalDoseAmount: formatCleanNumber(batchDose),
          totalVolumeMl: formatCleanNumber(batchVol),
          diluentBucket: bucket,
          patientsCount: 1,
          patientIds: new Set([rec.id]),
        });
      }
    }
  }

  for (const key of Object.keys(diluents) as DiluentBucket[]) {
    if (key === 'Undiluted') {
      diluents[key].bottles100Ml = 0;
    } else {
      diluents[key].bottles100Ml = Math.ceil(diluents[key].volumeMl / 100);
    }
  }

  const medications = Array.from(medMap.values())
    .map(({ patientIds: _ignored, ...rest }) => rest)
    .sort((a, b) => b.totalDoses - a.totalDoses);

  return {
    totalPatients,
    totalDoses,
    totalVolumeMl: formatCleanNumber(totalVolumeMl),
    syringes,
    diluents,
    medications,
  };
}
