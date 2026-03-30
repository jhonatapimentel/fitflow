// ---------------------------------------------------------------------------
// CSV import parser for workout and diet plans
// ---------------------------------------------------------------------------

export interface ImportedWorkout {
  planName: string;
  days: string[];
  exercises: Array<{
    name: string;
    sets: number;
    reps: number;
    load?: number;
    day: string;
    groupTag?: string;
    groupType?: 'biset' | 'triset';
    scheduledTime?: string;
  }>;
}

export interface ImportedDiet {
  planName: string;
  days: string[];
  meals: Array<{
    name: string;
    foods: string[];
    calories?: number;
    day: string;
    scheduledTime?: string;
  }>;
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (inQuotes) {
      if (char === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        fields.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
  }
  fields.push(current.trim());
  return fields;
}

const VALID_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

function normalizeDay(day: string): string {
  const d = day.toLowerCase().trim();
  if (VALID_DAYS.includes(d)) return d;
  // Try common abbreviations
  const map: Record<string, string> = {
    mon: 'monday', tue: 'tuesday', wed: 'wednesday', thu: 'thursday',
    fri: 'friday', sat: 'saturday', sun: 'sunday',
    seg: 'monday', ter: 'tuesday', qua: 'wednesday', qui: 'thursday',
    sex: 'friday', sab: 'saturday', dom: 'sunday',
    segunda: 'monday', terça: 'tuesday', terca: 'tuesday',
    quarta: 'wednesday', quinta: 'thursday', sexta: 'friday',
    sábado: 'saturday', sabado: 'saturday', domingo: 'sunday',
  };
  return map[d] ?? d;
}

export function parseWorkoutCsv(csvContent: string): ImportedWorkout | null {
  const lines = csvContent.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return null;

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));

  const nameIdx = headers.findIndex((h) => h.includes('plan_name') || h.includes('plano'));
  const dayIdx = headers.findIndex((h) => h.includes('day') || h.includes('dia'));
  const exNameIdx = headers.findIndex((h) => h.includes('exercise') || h.includes('exerc'));
  const setsIdx = headers.findIndex((h) => h.includes('set') || h.includes('série') || h.includes('serie'));
  const repsIdx = headers.findIndex((h) => h.includes('rep'));
  const loadIdx = headers.findIndex((h) => h.includes('load') || h.includes('carga') || h.includes('peso'));
  const groupIdx = headers.findIndex((h) => (h.includes('group_tag') || h.includes('grupo_tag') || h === 'group' || h === 'grupo') && !h.includes('type'));
  const groupTypeIdx = headers.findIndex((h) => h.includes('group_type') || h.includes('tipo_grupo'));
  const timeIdx = headers.findIndex((h) => h.includes('time') || h.includes('horário') || h.includes('horario'));

  if (exNameIdx === -1) return null;

  let planName = '';
  const daysSet = new Set<string>();
  const exercises: ImportedWorkout['exercises'] = [];

  for (let i = 1; i < lines.length; i++) {
    const fields = parseCsvLine(lines[i]);
    if (fields.length < 2) continue;

    if (!planName && nameIdx >= 0 && fields[nameIdx]) planName = fields[nameIdx];

    const day = dayIdx >= 0 ? normalizeDay(fields[dayIdx] || '') : 'monday';
    if (VALID_DAYS.includes(day)) daysSet.add(day);

    const name = fields[exNameIdx];
    if (!name) continue;

    const rawGroupType = groupTypeIdx >= 0 ? fields[groupTypeIdx]?.toLowerCase().trim() : '';
    const groupType = rawGroupType === 'biset' || rawGroupType === 'bi-set' ? 'biset'
      : rawGroupType === 'triset' || rawGroupType === 'tri-set' ? 'triset'
      : undefined;

    exercises.push({
      name,
      sets: setsIdx >= 0 ? (parseInt(fields[setsIdx], 10) || 3) : 3,
      reps: repsIdx >= 0 ? (parseInt(fields[repsIdx], 10) || 12) : 12,
      load: loadIdx >= 0 && fields[loadIdx] ? parseFloat(fields[loadIdx]) : undefined,
      day,
      groupTag: groupIdx >= 0 && fields[groupIdx] ? fields[groupIdx] : undefined,
      groupType,
      scheduledTime: timeIdx >= 0 && fields[timeIdx] ? fields[timeIdx] : undefined,
    });
  }

  if (exercises.length === 0) return null;

  return {
    planName: planName || 'Imported Workout',
    days: Array.from(daysSet).sort((a, b) => VALID_DAYS.indexOf(a) - VALID_DAYS.indexOf(b)),
    exercises,
  };
}

export function parseDietCsv(csvContent: string): ImportedDiet | null {
  const lines = csvContent.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return null;

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));

  const nameIdx = headers.findIndex((h) => h.includes('plan_name') || h.includes('plano'));
  const dayIdx = headers.findIndex((h) => h.includes('day') || h.includes('dia'));
  const mealIdx = headers.findIndex((h) => h.includes('meal') || h.includes('refeição') || h.includes('refeicao'));
  const foodsIdx = headers.findIndex((h) => h.includes('food') || h.includes('alimento'));
  const calIdx = headers.findIndex((h) => h.includes('calor'));
  const timeIdx = headers.findIndex((h) => h.includes('time') || h.includes('horário') || h.includes('horario'));

  if (mealIdx === -1) return null;

  let planName = '';
  const daysSet = new Set<string>();
  const meals: ImportedDiet['meals'] = [];

  for (let i = 1; i < lines.length; i++) {
    const fields = parseCsvLine(lines[i]);
    if (fields.length < 2) continue;

    if (!planName && nameIdx >= 0 && fields[nameIdx]) planName = fields[nameIdx];

    const day = dayIdx >= 0 ? normalizeDay(fields[dayIdx] || '') : 'monday';
    if (VALID_DAYS.includes(day)) daysSet.add(day);

    const name = fields[mealIdx];
    if (!name) continue;

    const foodsRaw = foodsIdx >= 0 ? fields[foodsIdx] : '';
    const foods = foodsRaw.split(',').map((f) => f.trim()).filter(Boolean);

    meals.push({
      name,
      foods,
      calories: calIdx >= 0 && fields[calIdx] ? parseInt(fields[calIdx], 10) : undefined,
      day,
      scheduledTime: timeIdx >= 0 && fields[timeIdx] ? fields[timeIdx] : undefined,
    });
  }

  if (meals.length === 0) return null;

  return {
    planName: planName || 'Imported Diet',
    days: Array.from(daysSet).sort((a, b) => VALID_DAYS.indexOf(a) - VALID_DAYS.indexOf(b)),
    meals,
  };
}

export function detectCsvType(csvContent: string): 'workout' | 'diet' | null {
  const firstLine = csvContent.split(/\r?\n/)[0]?.toLowerCase() ?? '';
  if (firstLine.includes('exercise') || firstLine.includes('exerc') || firstLine.includes('sets') || firstLine.includes('reps')) {
    return 'workout';
  }
  if (firstLine.includes('meal') || firstLine.includes('refeição') || firstLine.includes('refeicao') || firstLine.includes('food') || firstLine.includes('alimento')) {
    return 'diet';
  }
  return null;
}
