import {
  APPROVED_WARDS,
  type DoseUnit,
  type FormularyDrug,
  type FrequencyKey,
  type PatientInfo,
  type RegimenItem,
} from '../types/pharmacy';
import { formatCleanNumber } from './calculations';

export interface ParsedLegacyMed {
  id: string;
  drugName: string;
  doseMgPerKg: number;
  doseUnit: DoseUnit;
  finalConcMgMl: number;
  route: string;
  frequency: FrequencyKey;
  startTime: string;
  occurrences: number;
  matchedDrugId?: string;
  matchedDrugName?: string;
  selected: boolean;
  skipReason?: string;
}

export interface ParsedLegacyPatient {
  fileName: string;
  fullName: string;
  mrn: string;
  ward: string;
  weightKg: number;
  baseDate: string;
  meds: ParsedLegacyMed[];
}

function excelSerialToIsoDate(serial: number): string {
  if (!Number.isFinite(serial) || serial < 20000) {
    return new Date().toISOString().slice(0, 10);
  }
  const ms = Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

function parseExcelTimeToHHmm(raw: unknown): string {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const frac = raw - Math.floor(raw);
    const totalMinutes = Math.round(frac * 24 * 60) % (24 * 60);
    const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
    const mm = String(totalMinutes % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  const str = String(raw ?? '').trim().toUpperCase();
  const m = str.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/);
  if (m) {
    let hh = Number(m[1]);
    const mm = Number(m[2] || '0');
    if (m[3] === 'PM' && hh < 12) hh += 12;
    if (m[3] === 'AM' && hh === 12) hh = 0;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  const m24 = str.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    return `${m24[1].padStart(2, '0')}:${m24[2]}`;
  }
  return '12:00';
}

function normalizeWardName(rawWard: string): string {
  const cleaned = (rawWard || '').trim();
  const matched = APPROVED_WARDS.find(
    (w) => w.toLowerCase() === cleaned.toLowerCase()
  );
  return matched || cleaned || 'PICU';
}

function normalizeDoseUnit(rawUnit: string): DoseUnit {
  const u = rawUnit.toLowerCase();
  if (u.startsWith('mcg')) return 'mcg';
  if (u === 'meq') return 'mEq';
  if (u === 'units' || u === 'unit' || u === 'iu') return 'Units';
  if (u === 'miu') return 'MIU';
  if (u === 'g' || u === 'gm') return 'g';
  if (u === 'ml') return 'mL';
  return 'mg';
}

function inferFrequency(occurrences: number, hasLoadingFlag: boolean): FrequencyKey {
  if (hasLoadingFlag && occurrences === 1) return 'Stat';
  if (occurrences >= 5) return 'q4h';
  if (occurrences === 4) return 'q6h';
  if (occurrences === 3) return 'q8h';
  if (occurrences === 2) return 'q12h';
  return 'q24h';
}

function matchFormularyDrug(
  drugName: string,
  formulary: FormularyDrug[]
): FormularyDrug | undefined {
  const q = drugName.toLowerCase().replace(/[^a-z0-9/+ ]/g, '').trim();
  if (!q) return undefined;
  const exact = formulary.find((d) => d.genericName.toLowerCase() === q);
  if (exact) return exact;
  return formulary.find((d) => {
    const g = d.genericName.toLowerCase();
    return g.includes(q) || q.includes(g.split(' ')[0]);
  });
}

function detectSkipReason(
  colIdx: number,
  line3: string,
  line4: string,
  doseText: string
): string | undefined {
  const combined = `${line3} ${line4}`.toLowerCase();
  if (colIdx === 18 || combined.includes('total volume') || combined.includes('tpn')) {
    return 'TPN / Maintenance Fluid';
  }
  if (
    combined.includes('gel') ||
    combined.includes('cream') ||
    combined.includes('ointment')
  ) {
    return 'Topical / Cream';
  }
  if (combined.includes('smoflipid') || combined.includes('vitalipid') || combined.includes('d10%')) {
    return 'Lipid / Maintenance IV Fluid';
  }
  if (/^amp$/i.test(line4.trim()) || (!doseText && !line4.includes('('))) {
    return 'Ampoule / Non-weight-based';
  }
  return undefined;
}

function parseDrugNameAndVolume(line3: string): {
  drugName: string;
  hasLoadingFlag: boolean;
} {
  let clean = line3.trim();
  const hasLoadingFlag = /\bLD\b/i.test(clean);
  clean = clean.replace(/\bLD\b/gi, '').trim();
  // Remove trailing volume like "4.2ml" or "5 ml" or "0.06ml"
  clean = clean.replace(/\s*\d+(?:\.\d+)?\s*ml\s*$/i, '').trim();
  return { drugName: clean, hasLoadingFlag };
}

function parseRouteAndConc(line4: string): {
  route: string;
  finalConcMgMl: number;
  concUnit?: DoseUnit;
} {
  const raw = line4.trim();
  const concMatch = raw.match(/\(\s*(\d+(?:\.\d+)?)\s*(mg|mcg|mEq|Units|IU|MIU|g|gm|ml)\s*\/\s*ml\s*\)/i);
  const finalConcMgMl = concMatch ? Number(concMatch[1]) : 1;
  const concUnit = concMatch ? normalizeDoseUnit(concMatch[2]) : undefined;

  let routePart = concMatch
    ? raw.slice(0, concMatch.index).trim()
    : raw;

  if (/^rate\b/i.test(routePart) || /ml\/hr/i.test(raw)) {
    routePart = 'Continuous Infusion';
  }
  if (!routePart) routePart = 'IV Infusion';

  return { route: routePart, finalConcMgMl, concUnit };
}

function parseDosePerKgCell(doseCell: string): {
  doseMgPerKg: number;
  doseUnit: DoseUnit;
} | null {
  const m = doseCell
    .trim()
    .match(/(\d+(?:\.\d+)?)\s*(mg|mcg|mEq|Units|IU|MIU|g|gm|ml)\s*\/\s*kg/i);
  if (!m) return null;
  return {
    doseMgPerKg: Number(m[1]),
    doseUnit: normalizeDoseUnit(m[2]),
  };
}

export async function parseLegacyExcelArrayBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  formulary: FormularyDrug[]
): Promise<ParsedLegacyPatient> {
  const XLSX = await import('xlsx');
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: '',
  });

  // Extract metadata from label-value pairs in columns A..B
  let fullName = '';
  let mrn = '';
  let ward = 'NICU';
  let weightKg = 3;
  let baseDate = new Date().toISOString().slice(0, 10);

  for (let r = 0; r < Math.min(rows.length, 25); r++) {
    const row = rows[r] || [];
    const key = String(row[0] ?? '').toLowerCase().trim();
    const val = row[1];
    if (key.includes("patient's name") || key === 'patient name') {
      fullName = String(val ?? '').trim();
    } else if (key.includes("patient's id") || key.includes('mrn')) {
      mrn = String(val ?? '').trim();
    } else if (key.includes("patient's dep") || key.includes('ward')) {
      ward = normalizeWardName(String(val ?? ''));
    } else if (key.includes("patient's weight") || key.includes('weight')) {
      const wm = String(val ?? '').match(/(\d+(?:\.\d+)?)/);
      if (wm) weightKg = formatCleanNumber(Number(wm[1]));
    } else if (key.includes("today's date") && typeof val === 'number') {
      baseDate = excelSerialToIsoDate(val);
    }
  }

  // Fallback header scan if name wasn't in A..B
  if (!fullName && rows[1]?.[3]) {
    fullName = String(rows[1][3]).trim();
  }

  // Scan the 4 sticker columns: D (3), I (8), N (13), S (18)
  const STICKER_COLS = [3, 8, 13, 18];

  interface RawBlock {
    colIdx: number;
    drugName: string;
    hasLoadingFlag: boolean;
    doseMgPerKg: number;
    doseUnit: DoseUnit;
    finalConcMgMl: number;
    route: string;
    startTime: string;
    skipReason?: string;
  }

  const rawBlocks: RawBlock[] = [];

  for (let r = 0; r < rows.length - 4; r++) {
    const rowTop = rows[r] || [];
    const rowName = rows[r + 1] || [];
    const rowDrug = rows[r + 2] || [];
    const rowRoute = rows[r + 3] || [];
    const rowFooter = rows[r + 4] || [];

    for (const colIdx of STICKER_COLS) {
      const topWard = String(rowTop[colIdx] ?? '').trim();
      const patNameCell = String(rowName[colIdx] ?? '').trim();
      const line3 = String(rowDrug[colIdx] ?? '').trim();
      if (!line3) continue;

      const looksLikeBlockHeader =
        (fullName && patNameCell === fullName) ||
        (topWard && topWard.toLowerCase() === ward.toLowerCase());
      if (!looksLikeBlockHeader) continue;

      const line4 = String(rowRoute[colIdx] ?? '').trim();
      const timeRaw = rowFooter[colIdx];
      const doseCell = String(rowFooter[colIdx + 1] ?? '').trim();

      const skipReason = detectSkipReason(colIdx, line3, line4, doseCell);
      const { drugName, hasLoadingFlag } = parseDrugNameAndVolume(line3);
      if (!drugName) continue;

      const parsedRoute = parseRouteAndConc(line4);
      const parsedDose = parseDosePerKgCell(doseCell);

      // Handle continuous infusions like Fentanyl 12ml (Rate 0.48ml/hr) with conc in footer
      let finalConc = parsedRoute.finalConcMgMl;
      let doseUnit: DoseUnit = parsedDose?.doseUnit || parsedRoute.concUnit || 'mg';
      let doseMgPerKg = parsedDose?.doseMgPerKg ?? 0;

      if (!parsedDose && parsedRoute.route === 'Continuous Infusion') {
        const footerConc = doseCell.match(
          /(\d+(?:\.\d+)?)\s*(mg|mcg|mEq|Units|IU|MIU|g)\s*\/\s*ml/i
        );
        if (footerConc) {
          finalConc = Number(footerConc[1]);
          doseUnit = normalizeDoseUnit(footerConc[2]);
        }
        const rateDoseMatch = line4.match(/(\d+(?:\.\d+)?)\s*(mg|mcg)\/kg/i);
        if (rateDoseMatch) {
          doseMgPerKg = Number(rateDoseMatch[1]);
          doseUnit = normalizeDoseUnit(rateDoseMatch[2]);
        }
      }

      rawBlocks.push({
        colIdx,
        drugName,
        hasLoadingFlag,
        doseMgPerKg,
        doseUnit,
        finalConcMgMl: finalConc,
        route: parsedRoute.route,
        startTime: parseExcelTimeToHHmm(timeRaw),
        skipReason:
          skipReason || (doseMgPerKg <= 0 ? 'Missing mg/kg dose' : undefined),
      });
    }
  }

  // Group duplicate doses across the 24h sheet into single RegimenItems with inferred frequency
  const grouped = new Map<
    string,
    { block: RawBlock; occurrences: number; earliestTime: string; hasLD: boolean }
  >();

  for (const block of rawBlocks) {
    const key = [
      block.drugName.toLowerCase(),
      block.doseMgPerKg,
      block.doseUnit,
      block.route.toLowerCase(),
      block.skipReason || '',
    ].join('|');

    const existing = grouped.get(key);
    if (existing) {
      existing.occurrences += 1;
      existing.hasLD = existing.hasLD || block.hasLoadingFlag;
      if (block.startTime < existing.earliestTime) {
        existing.earliestTime = block.startTime;
      }
    } else {
      grouped.set(key, {
        block,
        occurrences: 1,
        earliestTime: block.startTime,
        hasLD: block.hasLoadingFlag,
      });
    }
  }

  const meds: ParsedLegacyMed[] = [];
  let idx = 0;
  for (const { block, occurrences, earliestTime, hasLD } of grouped.values()) {
    idx += 1;
    const matched = block.skipReason
      ? undefined
      : matchFormularyDrug(block.drugName, formulary);

    meds.push({
      id: `legacy_${idx}_${block.drugName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
      drugName: matched ? matched.genericName : block.drugName,
      doseMgPerKg: block.doseMgPerKg,
      doseUnit: block.doseUnit,
      finalConcMgMl: block.finalConcMgMl,
      route: block.route,
      frequency: inferFrequency(occurrences, hasLD),
      startTime: earliestTime,
      occurrences,
      matchedDrugId: matched?.id,
      matchedDrugName: matched?.genericName,
      selected: !block.skipReason,
      skipReason: block.skipReason,
    });
  }

  return {
    fileName,
    fullName: fullName || fileName.replace(/\.(xlsx|xls)$/i, ''),
    mrn,
    ward,
    weightKg,
    baseDate,
    meds,
  };
}

export function convertParsedLegacyPatientToRegimen(
  parsed: ParsedLegacyPatient,
  formulary: FormularyDrug[],
  actorName: string
): { patient: PatientInfo; regimen: RegimenItem[] } {
  const nowIso = new Date().toISOString();
  const patient: PatientInfo = {
    fullName: parsed.fullName,
    mrn: parsed.mrn,
    ward: parsed.ward,
    weightKg: parsed.weightKg,
    ageYears: '0',
    ageMonths: '0',
    ageDays: parsed.ward === 'NICU' ? '7' : '0',
    ageValue: parsed.ward === 'NICU' ? '0:0:7' : '0:0:0',
    ageUnit: 'years',
    renalImpairment: false,
    baseDate: parsed.baseDate,
    defaultStartTime: parsed.meds.find((m) => m.selected)?.startTime || '12:00',
  };

  const regimen: RegimenItem[] = parsed.meds
    .filter((m) => m.selected)
    .map((m, i) => {
      const master = m.matchedDrugId
        ? formulary.find((d) => d.id === m.matchedDrugId)
        : undefined;
      const defaultMax = master?.presets[0]?.maxSingleMg ?? 2000;

      return {
        regimenId: `${master?.id || m.id}_${Date.now()}_${i}`,
        drugId: master?.id || m.id,
        tradeName: m.drugName,
        genericName: m.drugName,
        doseMgPerKg: m.doseMgPerKg,
        maxSingleMg: defaultMax,
        finalConcMgMl: m.finalConcMgMl,
        doseUnit: m.doseUnit,
        highAlert: master?.highAlert,
        customConcOverride:
          master && master.finalConcMgMl !== m.finalConcMgMl
            ? m.finalConcMgMl
            : undefined,
        route: m.route,
        diluent: master?.diluent || '0.9% NS',
        prepInstructions:
          master?.prepInstructions || `${m.route} (${m.finalConcMgMl}${m.doseUnit}/mL)`,
        frequency: m.frequency,
        startTime: m.startTime,
        stability: master?.stability || '24h RT',
        reference: master?.reference || 'Legacy Excel Import',
        lastModifiedBy: actorName,
        lastModifiedAt: nowIso,
        lastChangeNote: `Imported from ${parsed.fileName}`,
      };
    });

  return { patient, regimen };
}
