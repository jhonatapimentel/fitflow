import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { getDatabase } from '../db/database';

interface CsvRow {
  date: string;
  type: string; // 'exercise' | 'meal' | 'body_record'
  name: string;
  sets: string;
  reps: string;
  load: string;
  calories: string;
  weight: string;
  bodyFat: string;
  foods: string;
  notes: string;
}

function escapeCsv(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function rowToCsv(row: CsvRow): string {
  return [
    row.date, row.type, row.name, row.sets, row.reps,
    row.load, row.calories, row.weight, row.bodyFat, row.foods, row.notes,
  ].map(escapeCsv).join(',');
}

export async function exportMonthCsv(userId: number, lang: string): Promise<string | null> {
  const db = await getDatabase();

  // Current month range
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const endDate = `${year}-${String(month + 2 > 12 ? 1 : month + 2).padStart(2, '0')}-01`;

  const rows: CsvRow[] = [];

  // 1. Exercises and meals from entry_items
  const items = await db.getAllAsync<any>(
    `SELECT ei.*, de.date, de.type as entry_type
     FROM entry_items ei
     INNER JOIN day_entries de ON ei.entry_id = de.id
     WHERE de.user_id = ? AND de.date >= ? AND de.date < ?
     ORDER BY de.date ASC, ei.created_at ASC`,
    [userId, startDate, endDate]
  );

  for (const item of items) {
    const foods = item.foods ? (() => { try { const arr = JSON.parse(item.foods); return Array.isArray(arr) ? arr.map((f: any) => typeof f === 'string' ? f : f.name).join('; ') : item.foods; } catch { return item.foods; } })() : '';
    rows.push({
      date: item.date,
      type: item.kind === 'exercise' ? (lang.startsWith('pt') ? 'Exercício' : 'Exercise') : (lang.startsWith('pt') ? 'Refeição' : 'Meal'),
      name: item.name || '',
      sets: item.sets != null ? String(item.sets) : '',
      reps: item.reps != null ? String(item.reps) : '',
      load: item.load != null ? String(item.load) : '',
      calories: item.calories != null ? String(Math.round(item.calories)) : '',
      weight: '',
      bodyFat: '',
      foods,
      notes: item.notes || '',
    });
  }

  // 2. Body records
  const bodyRecords = await db.getAllAsync<any>(
    `SELECT * FROM body_records WHERE user_id = ? AND date >= ? AND date < ? ORDER BY date ASC`,
    [userId, startDate, endDate]
  );

  for (const rec of bodyRecords) {
    rows.push({
      date: rec.date,
      type: lang.startsWith('pt') ? 'Peso corporal' : 'Body weight',
      name: '',
      sets: '',
      reps: '',
      load: '',
      calories: '',
      weight: rec.weight != null ? String(rec.weight) : '',
      bodyFat: rec.body_fat != null ? String(rec.body_fat) : '',
      foods: '',
      notes: '',
    });
  }

  // 3. Daily tracking (water + calories)
  const tracking = await db.getAllAsync<any>(
    `SELECT * FROM daily_tracking WHERE user_id = ? AND date >= ? AND date < ? ORDER BY date ASC`,
    [userId, startDate, endDate]
  );

  for (const tr of tracking) {
    if (tr.water_ml > 0 || tr.calories > 0) {
      rows.push({
        date: tr.date,
        type: lang.startsWith('pt') ? 'Resumo diário' : 'Daily summary',
        name: lang.startsWith('pt') ? `Água: ${tr.water_ml}ml` : `Water: ${tr.water_ml}ml`,
        sets: '',
        reps: '',
        load: '',
        calories: tr.calories != null ? String(Math.round(tr.calories)) : '',
        weight: '',
        bodyFat: '',
        foods: '',
        notes: '',
      });
    }
  }

  if (rows.length === 0) return null;

  // Sort by date
  rows.sort((a, b) => a.date.localeCompare(b.date));

  // Build CSV
  const isPt = lang.startsWith('pt');
  const header = [
    isPt ? 'Data' : 'Date',
    isPt ? 'Tipo' : 'Type',
    isPt ? 'Nome' : 'Name',
    isPt ? 'Séries' : 'Sets',
    isPt ? 'Reps' : 'Reps',
    isPt ? 'Carga (kg)' : 'Load (kg)',
    isPt ? 'Calorias' : 'Calories',
    isPt ? 'Peso (kg)' : 'Weight (kg)',
    isPt ? 'Gordura (%)' : 'Body fat (%)',
    isPt ? 'Alimentos' : 'Foods',
    isPt ? 'Notas' : 'Notes',
  ].map(escapeCsv).join(',');

  const csv = [header, ...rows.map(rowToCsv)].join('\n');

  // Write file
  const monthNames = isPt
    ? ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
    : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const fileName = `FitFlow_${monthNames[month]}_${year}.csv`;
  const filePath = `${FileSystem.cacheDirectory}${fileName}`;

  await FileSystem.writeAsStringAsync(filePath, csv, { encoding: FileSystem.EncodingType.UTF8 });

  // Share
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(filePath, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' });
  }

  return filePath;
}
