import type {
  ClinicalGuardrailAlert,
  CompatibilityAlert,
  PatientInfo,
  RegimenItem,
} from '../types/pharmacy';
import { formatCleanNumber, sanitizeWeightKg } from './calculations';

interface IncompatibilityRule {
  id: string;
  groupA: string[];
  groupB: string[];
  severity: 'critical' | 'warning';
  message: string;
}

const IV_INCOMPATIBILITY_RULES: IncompatibilityRule[] = [
  {
    id: 'ceftriaxone_calcium',
    groupA: ['rocephin', 'ceftriaxone'],
    groupB: ['ca_gluconate', 'ca_chloride', 'calcium'],
    severity: 'critical',
    message:
      'خطر ترسب قاتل (Calcium-Ceftriaxone Precipitate)! يمنع خلطهما أو حقنهما في نفس اللاين — استخدم لاين منفصل تماماً.',
  },
  {
    id: 'nahco3_catecholamines_ca',
    groupA: ['nahco3', 'bicarbonate'],
    groupB: [
      'ca_gluconate',
      'ca_chloride',
      'calcium',
      'adrenaline',
      'epinephrine',
      'levophed',
      'norepinephrine',
      'dopamine',
      'dobutamine',
      'dormicum',
      'midazolam',
      'amiodarone',
      'cordarone',
    ],
    severity: 'critical',
    message:
      'بيكربونات الصوديوم (NaHCO3) غير متوافق كيميائياً: يسبب ترسب الكالسيوم أو إبطال مفعول الكاتيكولامينات. افصل اللاين واغسله جيداً.',
  },
  {
    id: 'lasix_y_site',
    groupA: ['lasix', 'furosemide'],
    groupB: [
      'dormicum',
      'midazolam',
      'gentamicin',
      'vancocin',
      'vancomycin',
      'dopamine',
      'dobutamine',
      'milrinone',
    ],
    severity: 'warning',
    message:
      'عدم توافق وريدي (Y-site Incompatibility) مع Furosemide — اغسل الكانيولا بـ 0.9% NS قبل وبعد الحقن.',
  },
  {
    id: 'heparin_y_site',
    groupA: ['heparin'],
    groupB: ['vancocin', 'vancomycin', 'gentamicin', 'amikacin', 'dormicum', 'midazolam', 'ciprofloxacin'],
    severity: 'warning',
    message:
      'احتمال تعكر أو ترسب عند الالتقاء مع Heparin في نفس الوصلة (Y-site) — يفضل فصل اللاين أو الغسل بـ NS.',
  },
  {
    id: 'phenytoin_y_site',
    groupA: ['phenytoin', 'epanutin'],
    groupB: ['kcl', 'potassium chloride', 'heparin', 'insulin', 'dobutamine', 'dormicum', 'midazolam'],
    severity: 'warning',
    message:
      'الفينيتوين حساس جداً للـ pH ويترسب بسهولة — يجب إعطاؤه في لاين مخصص بـ 0.9% NS فقط مع فلتر.',
  },
];

export function checkRegimenCompatibility(
  regimen: RegimenItem[]
): CompatibilityAlert[] {
  const alerts: CompatibilityAlert[] = [];
  const seenPairs = new Set<string>();

  for (let i = 0; i < regimen.length; i++) {
    for (let j = i + 1; j < regimen.length; j++) {
      const a = regimen[i];
      const b = regimen[j];
      const idA = a.drugId.toLowerCase();
      const idB = b.drugId.toLowerCase();
      if (idA === idB) continue;

      for (const rule of IV_INCOMPATIBILITY_RULES) {
        const matchAB =
          rule.groupA.some((g) => idA.includes(g)) &&
          rule.groupB.some((g) => idB.includes(g));
        const matchBA =
          rule.groupA.some((g) => idB.includes(g)) &&
          rule.groupB.some((g) => idA.includes(g));

        if (matchAB || matchBA) {
          const pairKey = [rule.id, [idA, idB].sort().join('_')].join(':');
          if (!seenPairs.has(pairKey)) {
            seenPairs.add(pairKey);
            alerts.push({
              id: pairKey,
              severity: rule.severity,
              drugA: a.genericName,
              drugB: b.genericName,
              message: rule.message,
            });
          }
        }
      }
    }
  }

  return alerts;
}

const RENALLY_CLEARED_IDS = new Set([
  'vancocin',
  'meronem',
  'tienam',
  'tazocin',
  'maxipime',
  'fortum',
  'amikacin',
  'gentamicin',
  'colistin',
  'zovirax',
  'acyclovir',
  'ketolac',
  'kcl',
  'mgso4',
  'digoxin',
  'lanoxin',
]);

export function isRenallyClearedDrug(drugId: string): boolean {
  const lower = drugId.toLowerCase();
  return Array.from(RENALLY_CLEARED_IDS).some((id) => lower.includes(id));
}

export function isNeonatePatient(patient: PatientInfo): boolean {
  const yrs = Number(patient.ageYears) || 0;
  const mos = Number(patient.ageMonths) || 0;
  const days = Number(patient.ageDays) || 0;
  if (yrs === 0 && mos === 0 && days > 0 && days <= 28) {
    return true;
  }
  const ageVal = Number(patient.ageValue);
  if (!Number.isFinite(ageVal) || ageVal <= 0) return false;
  return patient.ageUnit === 'days' && ageVal <= 28;
}

export function getPatientClinicalAlerts(
  patient: PatientInfo,
  regimen: RegimenItem[]
): ClinicalGuardrailAlert[] {
  const alerts: ClinicalGuardrailAlert[] = [];
  const neonate = isNeonatePatient(patient);

  if (neonate) {
    for (const item of regimen) {
      const id = item.drugId.toLowerCase();
      if (id.includes('rocephin')) {
        alerts.push({
          id: `nicu_ceftriaxone_${item.regimenId}`,
          severity: 'critical',
          drugName: item.genericName,
          title: 'تنبيه حديثي الولادة (NICU Contraindication)',
          message:
            'يُمنع استخدام Ceftriaxone في حديثي الولادة (≤ 28 يوم) لخطر اليرقان النووي والترسب مع الكالسيوم — البديل الموصى به: Cefotaxime.',
        });
      }
      if (id.includes('ketolac')) {
        alerts.push({
          id: `nicu_ketolac_${item.regimenId}`,
          severity: 'critical',
          drugName: item.genericName,
          title: 'تنبيه حديثي الولادة (NICU)',
          message:
            'Ketorolac غير معتمد في حديثي الولادة والأطفال أقل من سنتين لخطر النزيف والقصور الكلوي.',
        });
      }
    }
  }

  if (patient.renalImpairment) {
    for (const item of regimen) {
      if (isRenallyClearedDrug(item.drugId)) {
        alerts.push({
          id: `renal_${item.regimenId}`,
          severity: 'warning',
          drugName: item.genericName,
          title: 'تعديل جرعة القصور الكلوي (Renal Adjustment)',
          message: `${item.genericName} يُطرح كلوياً — يجب مراجعة تمديد الفترة الزمنية أو تقليل الجرعة حسب CrCl / eGFR.`,
        });
      }
    }
  }

  return alerts;
}

export type PumpRateUnit = 'mcg/kg/min' | 'mcg/kg/hr' | 'mg/kg/hr' | 'Units/kg/hr';

export interface PumpCalculationResult {
  syringeConcPerMl: number;
  concUnitLabel: string;
  rateMlPerHr: number;
  dosePerHour: number;
  dailyVolumeMl: number;
  syringeDurationHrs: number;
}

export function calculateSyringePumpRate(params: {
  weightKg: number | string;
  drugAmountInSyringe: number;
  drugAmountUnit: 'mg' | 'mcg' | 'Units';
  syringeTotalMl: number;
  desiredDoseRate: number;
  rateUnit: PumpRateUnit;
}): PumpCalculationResult {
  const w = sanitizeWeightKg(params.weightKg);
  const totalVol = Math.max(0.1, Number(params.syringeTotalMl) || 50);
  const amount = Math.max(0, Number(params.drugAmountInSyringe) || 0);
  const rate = Math.max(0, Number(params.desiredDoseRate) || 0);

  // Convert syringe amount into base unit matching rateUnit (mcg, mg, or Units)
  let amountInRateBase = amount;
  let concUnitLabel = `${params.drugAmountUnit}/mL`;

  if (params.rateUnit === 'mcg/kg/min' || params.rateUnit === 'mcg/kg/hr') {
    if (params.drugAmountUnit === 'mg') {
      amountInRateBase = amount * 1000;
    }
    concUnitLabel = 'mcg/mL';
  } else if (params.rateUnit === 'mg/kg/hr') {
    if (params.drugAmountUnit === 'mcg') {
      amountInRateBase = amount / 1000;
    }
    concUnitLabel = 'mg/mL';
  } else {
    concUnitLabel = 'Units/mL';
  }

  const syringeConcPerMl = amountInRateBase / totalVol;

  let dosePerHour = 0;
  if (params.rateUnit === 'mcg/kg/min') {
    dosePerHour = rate * w * 60;
  } else {
    dosePerHour = rate * w;
  }

  const rateMlPerHr = syringeConcPerMl > 0 ? dosePerHour / syringeConcPerMl : 0;
  const dailyVolumeMl = rateMlPerHr * 24;
  const syringeDurationHrs = rateMlPerHr > 0 ? totalVol / rateMlPerHr : 0;

  return {
    syringeConcPerMl: formatCleanNumber(syringeConcPerMl),
    concUnitLabel,
    rateMlPerHr: formatCleanNumber(rateMlPerHr),
    dosePerHour: formatCleanNumber(dosePerHour),
    dailyVolumeMl: formatCleanNumber(dailyVolumeMl),
    syringeDurationHrs: formatCleanNumber(syringeDurationHrs),
  };
}

export function calculateDrawUpVolume(
  orderedDose: number,
  stockConcPerMl: number,
  targetFinalVolumeMl: number
): {
  drawDrugMl: number;
  diluentToAddMl: number;
  isStockInsufficient: boolean;
} {
  const safeStock = Math.max(0.001, Number(stockConcPerMl) || 1);
  const drawDrugMl = orderedDose / safeStock;
  const diluentToAddMl = Math.max(0, targetFinalVolumeMl - drawDrugMl);
  return {
    drawDrugMl: formatCleanNumber(drawDrugMl),
    diluentToAddMl: formatCleanNumber(diluentToAddMl),
    isStockInsufficient: drawDrugMl > targetFinalVolumeMl && targetFinalVolumeMl > 0,
  };
}

export interface PairwiseYSiteResult {
  status: 'incompatible' | 'caution' | 'compatible';
  messageAr: string;
  messageEn: string;
}

const RULE_ENGLISH_MESSAGES: Record<string, string> = {
  ceftriaxone_calcium:
    'Fatal Calcium-Ceftriaxone precipitate risk! Contraindicated in the same line — use completely separate IV lines.',
  nahco3_catecholamines_ca:
    'Sodium Bicarbonate is chemically incompatible: precipitates calcium or inactivates catecholamines. Use separate line and flush thoroughly.',
  lasix_y_site:
    'Y-site incompatibility with Furosemide — flush cannula with 0.9% NS before and after administration.',
  heparin_y_site:
    'Potential turbidity/precipitation with Heparin at Y-site — prefer separate line or NS flush.',
  phenytoin_y_site:
    'Phenytoin is pH-sensitive and precipitates easily — infuse in a dedicated 0.9% NS line with inline filter.',
};

function matchesRuleTokens(
  drug: { id: string; genericName: string },
  tokens: string[]
): boolean {
  const hayId = drug.id.toLowerCase();
  const hayName = drug.genericName.toLowerCase();
  return tokens.some((t) => hayId.includes(t) || hayName.includes(t));
}

export function checkPairwiseYSite(
  drugA: { id: string; genericName: string },
  drugB: { id: string; genericName: string }
): PairwiseYSiteResult {
  if (
    drugA.id.toLowerCase() === drugB.id.toLowerCase() &&
    drugA.genericName.toLowerCase() === drugB.genericName.toLowerCase()
  ) {
    return {
      status: 'compatible',
      messageAr: 'نفس الدواء',
      messageEn: 'Same medication',
    };
  }

  for (const rule of IV_INCOMPATIBILITY_RULES) {
    const matchAB =
      matchesRuleTokens(drugA, rule.groupA) && matchesRuleTokens(drugB, rule.groupB);
    const matchBA =
      matchesRuleTokens(drugB, rule.groupA) && matchesRuleTokens(drugA, rule.groupB);
    if (matchAB || matchBA) {
      return {
        status: rule.severity === 'critical' ? 'incompatible' : 'caution',
        messageAr: rule.message,
        messageEn: RULE_ENGLISH_MESSAGES[rule.id] || rule.message,
      };
    }
  }

  return {
    status: 'compatible',
    messageAr: 'لا يوجد تعارض مسجل في مصفوفة المنصة — يُنصح بالتحقق من تركيز التسريب الفعلي.',
    messageEn: 'No known Y-site conflict in local matrix — verify final infusion concentration.',
  };
}

export interface SchwartzEgfrResult {
  egfr: number;
  stageCode: 'G1' | 'G2' | 'G3' | 'G4' | 'G5';
  stageLabelAr: string;
  stageLabelEn: string;
  needsRenalAdjustment: boolean;
}

export function calculateBedsideSchwartzEgfr(
  heightCm: number,
  serumCreatinineMgDl: number
): SchwartzEgfrResult | null {
  if (
    !Number.isFinite(heightCm) ||
    !Number.isFinite(serumCreatinineMgDl) ||
    heightCm <= 0 ||
    serumCreatinineMgDl <= 0
  ) {
    return null;
  }

  const egfr = formatCleanNumber((0.413 * heightCm) / serumCreatinineMgDl);

  if (egfr >= 90) {
    return {
      egfr,
      stageCode: 'G1',
      stageLabelAr: 'وظيفة كلوية طبيعية (≥ 90)',
      stageLabelEn: 'Normal / High GFR (≥ 90)',
      needsRenalAdjustment: false,
    };
  }
  if (egfr >= 60) {
    return {
      egfr,
      stageCode: 'G2',
      stageLabelAr: 'انخفاض طفيف (60–89)',
      stageLabelEn: 'Mildly Decreased (60–89)',
      needsRenalAdjustment: false,
    };
  }
  if (egfr >= 30) {
    return {
      egfr,
      stageCode: 'G3',
      stageLabelAr: 'قصور كلوي متوسط — يُنصح بتعديل الجرعة',
      stageLabelEn: 'Moderate CKD — Renal Adjustment Recommended',
      needsRenalAdjustment: true,
    };
  }
  if (egfr >= 15) {
    return {
      egfr,
      stageCode: 'G4',
      stageLabelAr: 'قصور كلوي شديد — تعديل الجرعة إلزامي',
      stageLabelEn: 'Severe CKD — Renal Adjustment Required',
      needsRenalAdjustment: true,
    };
  }
  return {
    egfr,
    stageCode: 'G5',
    stageLabelAr: 'فشل كلوي — مراجعة الجرعات والغسيل الكلوي',
    stageLabelEn: 'Kidney Failure — Critical Dosing Review',
    needsRenalAdjustment: true,
  };
}
