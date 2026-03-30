import * as SQLite from 'expo-sqlite';

// ---------------------------------------------------------------------------
// Singleton database reference
// ---------------------------------------------------------------------------

let dbInstance: SQLite.SQLiteDatabase | null = null;

// ---------------------------------------------------------------------------
// Schema initialisation
// ---------------------------------------------------------------------------

async function initDatabase(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`PRAGMA journal_mode = WAL;`);
  await db.execAsync(`PRAGMA foreign_keys = ON;`);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      name          TEXT NOT NULL,
      email         TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at    TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS body_records (
      id       INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id  INTEGER NOT NULL,
      weight   REAL NOT NULL,
      body_fat REAL,
      bmi      REAL,
      date     TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id)
    );
  `);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS day_entries (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id   INTEGER NOT NULL,
      date      TEXT NOT NULL,
      type      TEXT NOT NULL CHECK(type IN ('freestyle','workout')),
      completed INTEGER DEFAULT 0,
      FOREIGN KEY(user_id) REFERENCES users(id)
    );
  `);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS entry_items (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_id   INTEGER NOT NULL,
      kind       TEXT NOT NULL CHECK(kind IN ('exercise','meal')),
      name       TEXT NOT NULL,
      sets       INTEGER,
      reps       INTEGER,
      load       REAL,
      foods      TEXT,
      calories   REAL,
      notes      TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(entry_id) REFERENCES day_entries(id) ON DELETE CASCADE
    );
  `);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS exercises (
      id   INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );
  `);

  // Add height column to users (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE users ADD COLUMN height REAL;`);
  } catch {
    // column already exists
  }

  // Add sex column to users (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE users ADD COLUMN sex TEXT;`);
  } catch {
    // column already exists
  }

  // Add favorite_badges column to users (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE users ADD COLUMN favorite_badges TEXT;`);
  } catch {
    // column already exists
  }

  // Add profile_photo column to users (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE users ADD COLUMN profile_photo TEXT;`);
  } catch {
    // column already exists
  }

  // Add weight_per_side preference to exercises table (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE exercises ADD COLUMN weight_per_side INTEGER DEFAULT 0;`);
  } catch {
    // column already exists
  }

  // Add weight_per_side to entry_items (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE entry_items ADD COLUMN weight_per_side INTEGER DEFAULT 0;`);
  } catch {
    // column already exists
  }

  // Add machine_load column if missing (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE entry_items ADD COLUMN machine_load REAL;`);
  } catch {
    // column already exists
  }

  // Add bodyweight_mode column if missing (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE entry_items ADD COLUMN bodyweight_mode INTEGER DEFAULT 0;`);
  } catch {
    // column already exists
  }

  // Add isometric column if missing (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE entry_items ADD COLUMN isometric INTEGER DEFAULT 0;`);
  } catch {
    // column already exists
  }

  // Add image_path column if missing (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE entry_items ADD COLUMN image_path TEXT;`);
  } catch {
    // column already exists
  }

  // Add rest_timer_seconds column if missing (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE entry_items ADD COLUMN rest_timer_seconds INTEGER DEFAULT 60;`);
  } catch {
    // column already exists
  }

  // Exercise groups table for bi-sets and tri-sets
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS exercise_groups (
      id                 INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_id           INTEGER NOT NULL,
      group_type         TEXT NOT NULL CHECK(group_type IN ('biset','triset')),
      rest_timer_seconds INTEGER DEFAULT 60,
      created_at         TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(entry_id) REFERENCES day_entries(id) ON DELETE CASCADE
    );
  `);

  // Add group_id column if missing (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE entry_items ADD COLUMN group_id INTEGER REFERENCES exercise_groups(id) ON DELETE SET NULL;`);
  } catch {
    // column already exists
  }

  // Exercise sets table for per-set tracking
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS exercise_sets (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_item_id INTEGER NOT NULL,
      set_number    INTEGER NOT NULL,
      reps          INTEGER NOT NULL DEFAULT 0,
      weight        REAL NOT NULL DEFAULT 0,
      completed     INTEGER NOT NULL DEFAULT 0,
      completed_at  TEXT,
      FOREIGN KEY(entry_item_id) REFERENCES entry_items(id) ON DELETE CASCADE
    );
  `);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS workout_plans (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id   INTEGER,
      name      TEXT NOT NULL,
      days      TEXT,
      is_preset INTEGER DEFAULT 0
    );
  `);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS plan_exercises (
      id      INTEGER PRIMARY KEY AUTOINCREMENT,
      plan_id INTEGER NOT NULL,
      name    TEXT NOT NULL,
      sets    INTEGER NOT NULL,
      reps    INTEGER NOT NULL,
      load    REAL,
      FOREIGN KEY(plan_id) REFERENCES workout_plans(id) ON DELETE CASCADE
    );
  `);

  // Add day column to plan_exercises (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE plan_exercises ADD COLUMN day TEXT;`);
  } catch {
    // column already exists
  }

  // Add group_tag to plan_exercises for bi-set/tri-set grouping (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE plan_exercises ADD COLUMN group_tag TEXT;`);
  } catch {
    // column already exists
  }

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS diet_plans (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id        INTEGER,
      name           TEXT NOT NULL,
      total_calories REAL,
      is_preset      INTEGER DEFAULT 0
    );
  `);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS diet_meals (
      id       INTEGER PRIMARY KEY AUTOINCREMENT,
      plan_id  INTEGER NOT NULL,
      name     TEXT NOT NULL,
      foods    TEXT NOT NULL,
      calories REAL,
      FOREIGN KEY(plan_id) REFERENCES diet_plans(id) ON DELETE CASCADE
    );
  `);

  // Add days column to diet_plans (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE diet_plans ADD COLUMN days TEXT;`);
  } catch {
    // column already exists
  }

  // Add scheduled_time and day to diet_meals (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE diet_meals ADD COLUMN scheduled_time TEXT;`);
  } catch {
    // column already exists
  }
  try {
    await db.execAsync(`ALTER TABLE diet_meals ADD COLUMN day TEXT;`);
  } catch {
    // column already exists
  }

  // Add scheduled_time to plan_exercises (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE plan_exercises ADD COLUMN scheduled_time TEXT;`);
  } catch {
    // column already exists
  }

  // Add confirmed_at column to entry_items (migration-safe)
  try {
    await db.execAsync(`ALTER TABLE entry_items ADD COLUMN confirmed_at TEXT;`);
  } catch {
    // column already exists
  }

  // Active plans — persists which workout/diet plan the user has selected
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS active_plans (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id       INTEGER NOT NULL,
      plan_type     TEXT NOT NULL CHECK(plan_type IN ('workout','diet')),
      plan_id       INTEGER NOT NULL,
      activated_at  TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, plan_type),
      FOREIGN KEY(user_id) REFERENCES users(id)
    );
  `);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS daily_tracking (
      id       INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id  INTEGER NOT NULL,
      date     TEXT NOT NULL,
      water_ml INTEGER DEFAULT 0,
      calories REAL DEFAULT 0,
      UNIQUE(user_id, date),
      FOREIGN KEY(user_id) REFERENCES users(id)
    );
  `);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS app_meta (
      key   TEXT PRIMARY KEY,
      value TEXT
    );
  `);
}

// ---------------------------------------------------------------------------
// Preset seed data
// ---------------------------------------------------------------------------

async function seedPresets(db: SQLite.SQLiteDatabase): Promise<void> {
  // Check if presets were already seeded (persists even if user deletes them)
  const seeded = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'presets_seeded'`
  );
  if (seeded) return;

  // --- Workout presets -------------------------------------------------------
  {
    // Treino A - Peito/Triceps
    const planA = await db.runAsync(
      `INSERT INTO workout_plans (name, days, is_preset) VALUES (?, ?, 1)`,
      'Treino A - Peito/Tr\u00edceps',
      JSON.stringify(['monday', 'wednesday'])
    );
    const planAId = planA.lastInsertRowId;

    await db.runAsync(
      `INSERT INTO plan_exercises (plan_id, name, sets, reps) VALUES (?, ?, ?, ?)`,
      planAId, 'Supino reto', 4, 12
    );
    await db.runAsync(
      `INSERT INTO plan_exercises (plan_id, name, sets, reps) VALUES (?, ?, ?, ?)`,
      planAId, 'Supino inclinado', 3, 12
    );
    await db.runAsync(
      `INSERT INTO plan_exercises (plan_id, name, sets, reps) VALUES (?, ?, ?, ?)`,
      planAId, 'Crucifixo', 3, 15
    );
    await db.runAsync(
      `INSERT INTO plan_exercises (plan_id, name, sets, reps) VALUES (?, ?, ?, ?)`,
      planAId, 'Tr\u00edceps pulley', 3, 12
    );
    await db.runAsync(
      `INSERT INTO plan_exercises (plan_id, name, sets, reps) VALUES (?, ?, ?, ?)`,
      planAId, 'Tr\u00edceps testa', 3, 12
    );

    // Treino B - Costas/Biceps
    const planB = await db.runAsync(
      `INSERT INTO workout_plans (name, days, is_preset) VALUES (?, ?, 1)`,
      'Treino B - Costas/B\u00edceps',
      JSON.stringify(['tuesday', 'thursday'])
    );
    const planBId = planB.lastInsertRowId;

    await db.runAsync(
      `INSERT INTO plan_exercises (plan_id, name, sets, reps) VALUES (?, ?, ?, ?)`,
      planBId, 'Puxada frontal', 4, 12
    );
    await db.runAsync(
      `INSERT INTO plan_exercises (plan_id, name, sets, reps) VALUES (?, ?, ?, ?)`,
      planBId, 'Remada curvada', 4, 10
    );
    await db.runAsync(
      `INSERT INTO plan_exercises (plan_id, name, sets, reps) VALUES (?, ?, ?, ?)`,
      planBId, 'Remada unilateral', 3, 12
    );
    await db.runAsync(
      `INSERT INTO plan_exercises (plan_id, name, sets, reps) VALUES (?, ?, ?, ?)`,
      planBId, 'Rosca direta', 3, 12
    );
    await db.runAsync(
      `INSERT INTO plan_exercises (plan_id, name, sets, reps) VALUES (?, ?, ?, ?)`,
      planBId, 'Rosca martelo', 3, 10
    );

    // Full Body
    const planC = await db.runAsync(
      `INSERT INTO workout_plans (name, days, is_preset) VALUES (?, ?, 1)`,
      'Full Body',
      JSON.stringify(['monday', 'wednesday', 'friday'])
    );
    const planCId = planC.lastInsertRowId;

    await db.runAsync(
      `INSERT INTO plan_exercises (plan_id, name, sets, reps) VALUES (?, ?, ?, ?)`,
      planCId, 'Agachamento', 4, 12
    );
    await db.runAsync(
      `INSERT INTO plan_exercises (plan_id, name, sets, reps) VALUES (?, ?, ?, ?)`,
      planCId, 'Supino reto', 4, 12
    );
    await db.runAsync(
      `INSERT INTO plan_exercises (plan_id, name, sets, reps) VALUES (?, ?, ?, ?)`,
      planCId, 'Puxada frontal', 4, 12
    );
    await db.runAsync(
      `INSERT INTO plan_exercises (plan_id, name, sets, reps) VALUES (?, ?, ?, ?)`,
      planCId, 'Desenvolvimento', 3, 12
    );
    await db.runAsync(
      `INSERT INTO plan_exercises (plan_id, name, sets, reps) VALUES (?, ?, ?, ?)`,
      planCId, 'Rosca direta', 3, 12
    );
  }

  // --- Diet presets ----------------------------------------------------------
  {
    // Low Carb
    const dietA = await db.runAsync(
      `INSERT INTO diet_plans (name, total_calories, is_preset) VALUES (?, ?, 1)`,
      'Low Carb', 1500
    );
    const dietAId = dietA.lastInsertRowId;

    await db.runAsync(
      `INSERT INTO diet_meals (plan_id, name, foods, calories) VALUES (?, ?, ?, ?)`,
      dietAId, 'Caf\u00e9 da manh\u00e3', JSON.stringify(['Ovos mexidos', 'Abacate', 'Caf\u00e9 sem a\u00e7\u00facar']), 400
    );
    await db.runAsync(
      `INSERT INTO diet_meals (plan_id, name, foods, calories) VALUES (?, ?, ?, ?)`,
      dietAId, 'Almo\u00e7o', JSON.stringify(['Frango grelhado', 'Salada verde', 'Azeite']), 500
    );
    await db.runAsync(
      `INSERT INTO diet_meals (plan_id, name, foods, calories) VALUES (?, ?, ?, ?)`,
      dietAId, 'Lanche', JSON.stringify(['Castanhas', 'Iogurte natural']), 200
    );
    await db.runAsync(
      `INSERT INTO diet_meals (plan_id, name, foods, calories) VALUES (?, ?, ?, ?)`,
      dietAId, 'Jantar', JSON.stringify(['Peixe assado', 'Legumes']), 400
    );

    // Dieta Hipercalorica
    const dietB = await db.runAsync(
      `INSERT INTO diet_plans (name, total_calories, is_preset) VALUES (?, ?, 1)`,
      'Dieta Hipercal\u00f3rica', 3000
    );
    const dietBId = dietB.lastInsertRowId;

    await db.runAsync(
      `INSERT INTO diet_meals (plan_id, name, foods, calories) VALUES (?, ?, ?, ?)`,
      dietBId, 'Caf\u00e9 da manh\u00e3', JSON.stringify(['Ovos', 'P\u00e3o integral', 'Banana', 'Whey']), 700
    );
    await db.runAsync(
      `INSERT INTO diet_meals (plan_id, name, foods, calories) VALUES (?, ?, ?, ?)`,
      dietBId, 'Almo\u00e7o', JSON.stringify(['Arroz', 'Feij\u00e3o', 'Carne vermelha', 'Salada']), 900
    );
    await db.runAsync(
      `INSERT INTO diet_meals (plan_id, name, foods, calories) VALUES (?, ?, ?, ?)`,
      dietBId, 'Lanche', JSON.stringify(['Batata doce', 'Frango', 'Suco']), 600
    );
    await db.runAsync(
      `INSERT INTO diet_meals (plan_id, name, foods, calories) VALUES (?, ?, ?, ?)`,
      dietBId, 'Jantar', JSON.stringify(['Macarr\u00e3o integral', 'Carne mo\u00edda', 'Queijo']), 800
    );
  }

  // Mark presets as seeded so they won't be re-created if user deletes them
  await db.runAsync(
    `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('presets_seeded', '1')`
  );
}

// ---------------------------------------------------------------------------
// Public singleton accessor
// ---------------------------------------------------------------------------

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return dbInstance;
  }

  const db = await SQLite.openDatabaseAsync('fitflow.db');
  await initDatabase(db);
  await seedPresets(db);
  dbInstance = db;
  return db;
}

// ===========================================================================
// CRUD helpers
// ===========================================================================

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export async function createUser(
  name: string,
  email: string,
  passwordHash: string
): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)`,
    name, email, passwordHash
  );
  return result.lastInsertRowId;
}

export async function getUserByEmail(email: string): Promise<any | null> {
  const db = await getDatabase();
  return db.getFirstAsync(`SELECT * FROM users WHERE email = ?`, email);
}

export async function getUserById(id: number): Promise<any | null> {
  const db = await getDatabase();
  return db.getFirstAsync(`SELECT * FROM users WHERE id = ?`, id);
}

export async function updateUser(
  id: number,
  fields: { name?: string; email?: string; password_hash?: string }
): Promise<void> {
  const db = await getDatabase();
  const sets: string[] = [];
  const values: any[] = [];

  if (fields.name !== undefined) { sets.push('name = ?'); values.push(fields.name); }
  if (fields.email !== undefined) { sets.push('email = ?'); values.push(fields.email); }
  if (fields.password_hash !== undefined) { sets.push('password_hash = ?'); values.push(fields.password_hash); }

  if (sets.length === 0) return;
  values.push(id);
  await db.runAsync(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, ...values);
}

export async function deleteUser(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM users WHERE id = ?`, id);
}

// ---------------------------------------------------------------------------
// Body Records
// ---------------------------------------------------------------------------

export async function createBodyRecord(
  userId: number,
  weight: number,
  date: string,
  bodyFat?: number,
  bmi?: number
): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO body_records (user_id, weight, body_fat, bmi, date) VALUES (?, ?, ?, ?, ?)`,
    userId, weight, bodyFat ?? null, bmi ?? null, date
  );
  return result.lastInsertRowId;
}

export async function getBodyRecordsByUser(userId: number): Promise<any[]> {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT * FROM body_records WHERE user_id = ? ORDER BY date DESC`,
    userId
  );
}

export async function getBodyRecordById(id: number): Promise<any | null> {
  const db = await getDatabase();
  return db.getFirstAsync(`SELECT * FROM body_records WHERE id = ?`, id);
}

export async function updateBodyRecord(
  id: number,
  fields: { weight?: number; body_fat?: number; bmi?: number; date?: string }
): Promise<void> {
  const db = await getDatabase();
  const sets: string[] = [];
  const values: any[] = [];

  if (fields.weight !== undefined) { sets.push('weight = ?'); values.push(fields.weight); }
  if (fields.body_fat !== undefined) { sets.push('body_fat = ?'); values.push(fields.body_fat); }
  if (fields.bmi !== undefined) { sets.push('bmi = ?'); values.push(fields.bmi); }
  if (fields.date !== undefined) { sets.push('date = ?'); values.push(fields.date); }

  if (sets.length === 0) return;
  values.push(id);
  await db.runAsync(`UPDATE body_records SET ${sets.join(', ')} WHERE id = ?`, ...values);
}

export async function deleteBodyRecord(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM body_records WHERE id = ?`, id);
}

// ---------------------------------------------------------------------------
// Day Entries
// ---------------------------------------------------------------------------

export async function createDayEntry(
  userId: number,
  date: string,
  type: 'freestyle' | 'workout'
): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO day_entries (user_id, date, type) VALUES (?, ?, ?)`,
    userId, date, type
  );
  return result.lastInsertRowId;
}

export async function getDayEntriesByUser(userId: number): Promise<any[]> {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT * FROM day_entries WHERE user_id = ? ORDER BY date DESC`,
    userId
  );
}

export async function getDayEntriesByDate(userId: number, date: string): Promise<any[]> {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT * FROM day_entries WHERE user_id = ? AND date = ? ORDER BY id DESC`,
    userId, date
  );
}

export async function getDayEntryById(id: number): Promise<any | null> {
  const db = await getDatabase();
  return db.getFirstAsync(`SELECT * FROM day_entries WHERE id = ?`, id);
}

export async function updateDayEntry(
  id: number,
  fields: { type?: 'freestyle' | 'workout'; completed?: number }
): Promise<void> {
  const db = await getDatabase();
  const sets: string[] = [];
  const values: any[] = [];

  if (fields.type !== undefined) { sets.push('type = ?'); values.push(fields.type); }
  if (fields.completed !== undefined) { sets.push('completed = ?'); values.push(fields.completed); }

  if (sets.length === 0) return;
  values.push(id);
  await db.runAsync(`UPDATE day_entries SET ${sets.join(', ')} WHERE id = ?`, ...values);
}

export async function deleteDayEntry(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM day_entries WHERE id = ?`, id);
}

// ---------------------------------------------------------------------------
// Entry Items
// ---------------------------------------------------------------------------

export async function createEntryItem(
  entryId: number,
  kind: 'exercise' | 'meal',
  name: string,
  options?: { sets?: number; reps?: number; load?: number; foods?: string; calories?: number; notes?: string }
): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO entry_items (entry_id, kind, name, sets, reps, load, foods, calories, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    entryId,
    kind,
    name,
    options?.sets ?? null,
    options?.reps ?? null,
    options?.load ?? null,
    options?.foods ?? null,
    options?.calories ?? null,
    options?.notes ?? null
  );
  return result.lastInsertRowId;
}

export async function getEntryItemsByEntry(entryId: number): Promise<any[]> {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT * FROM entry_items WHERE entry_id = ? ORDER BY created_at ASC`,
    entryId
  );
}

export async function getEntryItemById(id: number): Promise<any | null> {
  const db = await getDatabase();
  return db.getFirstAsync(`SELECT * FROM entry_items WHERE id = ?`, id);
}

export async function updateEntryItem(
  id: number,
  fields: { name?: string; sets?: number; reps?: number; load?: number; foods?: string; calories?: number; notes?: string }
): Promise<void> {
  const db = await getDatabase();
  const sets: string[] = [];
  const values: any[] = [];

  if (fields.name !== undefined) { sets.push('name = ?'); values.push(fields.name); }
  if (fields.sets !== undefined) { sets.push('sets = ?'); values.push(fields.sets); }
  if (fields.reps !== undefined) { sets.push('reps = ?'); values.push(fields.reps); }
  if (fields.load !== undefined) { sets.push('load = ?'); values.push(fields.load); }
  if (fields.foods !== undefined) { sets.push('foods = ?'); values.push(fields.foods); }
  if (fields.calories !== undefined) { sets.push('calories = ?'); values.push(fields.calories); }
  if (fields.notes !== undefined) { sets.push('notes = ?'); values.push(fields.notes); }

  if (sets.length === 0) return;
  values.push(id);
  await db.runAsync(`UPDATE entry_items SET ${sets.join(', ')} WHERE id = ?`, ...values);
}

export async function deleteEntryItem(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM entry_items WHERE id = ?`, id);
}

// ---------------------------------------------------------------------------
// Workout Plans
// ---------------------------------------------------------------------------

export async function createWorkoutPlan(
  name: string,
  userId?: number,
  days?: string[],
  isPreset: boolean = false
): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO workout_plans (user_id, name, days, is_preset) VALUES (?, ?, ?, ?)`,
    userId ?? null, name, days ? JSON.stringify(days) : null, isPreset ? 1 : 0
  );
  return result.lastInsertRowId;
}

export async function getAllWorkoutPlans(): Promise<any[]> {
  const db = await getDatabase();
  return db.getAllAsync(`SELECT * FROM workout_plans ORDER BY is_preset DESC, name ASC`);
}

export async function getWorkoutPlansByUser(userId: number): Promise<any[]> {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT * FROM workout_plans WHERE user_id = ? OR is_preset = 1 ORDER BY is_preset DESC, name ASC`,
    userId
  );
}

export async function getWorkoutPlanById(id: number): Promise<any | null> {
  const db = await getDatabase();
  return db.getFirstAsync(`SELECT * FROM workout_plans WHERE id = ?`, id);
}

export async function updateWorkoutPlan(
  id: number,
  fields: { name?: string; days?: string[]; is_preset?: boolean }
): Promise<void> {
  const db = await getDatabase();
  const sets: string[] = [];
  const values: any[] = [];

  if (fields.name !== undefined) { sets.push('name = ?'); values.push(fields.name); }
  if (fields.days !== undefined) { sets.push('days = ?'); values.push(JSON.stringify(fields.days)); }
  if (fields.is_preset !== undefined) { sets.push('is_preset = ?'); values.push(fields.is_preset ? 1 : 0); }

  if (sets.length === 0) return;
  values.push(id);
  await db.runAsync(`UPDATE workout_plans SET ${sets.join(', ')} WHERE id = ?`, ...values);
}

export async function deleteWorkoutPlan(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM workout_plans WHERE id = ?`, id);
}

// ---------------------------------------------------------------------------
// Plan Exercises
// ---------------------------------------------------------------------------

export async function createPlanExercise(
  planId: number,
  name: string,
  sets: number,
  reps: number,
  load?: number
): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO plan_exercises (plan_id, name, sets, reps, load) VALUES (?, ?, ?, ?, ?)`,
    planId, name, sets, reps, load ?? null
  );
  return result.lastInsertRowId;
}

export async function getPlanExercisesByPlan(planId: number): Promise<any[]> {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT * FROM plan_exercises WHERE plan_id = ? ORDER BY id ASC`,
    planId
  );
}

export async function updatePlanExercise(
  id: number,
  fields: { name?: string; sets?: number; reps?: number; load?: number }
): Promise<void> {
  const db = await getDatabase();
  const setClauses: string[] = [];
  const values: any[] = [];

  if (fields.name !== undefined) { setClauses.push('name = ?'); values.push(fields.name); }
  if (fields.sets !== undefined) { setClauses.push('sets = ?'); values.push(fields.sets); }
  if (fields.reps !== undefined) { setClauses.push('reps = ?'); values.push(fields.reps); }
  if (fields.load !== undefined) { setClauses.push('load = ?'); values.push(fields.load); }

  if (setClauses.length === 0) return;
  values.push(id);
  await db.runAsync(`UPDATE plan_exercises SET ${setClauses.join(', ')} WHERE id = ?`, ...values);
}

export async function deletePlanExercise(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM plan_exercises WHERE id = ?`, id);
}

// ---------------------------------------------------------------------------
// Diet Plans
// ---------------------------------------------------------------------------

export async function createDietPlan(
  name: string,
  totalCalories?: number,
  userId?: number,
  isPreset: boolean = false
): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO diet_plans (user_id, name, total_calories, is_preset) VALUES (?, ?, ?, ?)`,
    userId ?? null, name, totalCalories ?? null, isPreset ? 1 : 0
  );
  return result.lastInsertRowId;
}

export async function getAllDietPlans(): Promise<any[]> {
  const db = await getDatabase();
  return db.getAllAsync(`SELECT * FROM diet_plans ORDER BY is_preset DESC, name ASC`);
}

export async function getDietPlansByUser(userId: number): Promise<any[]> {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT * FROM diet_plans WHERE user_id = ? OR is_preset = 1 ORDER BY is_preset DESC, name ASC`,
    userId
  );
}

export async function getDietPlanById(id: number): Promise<any | null> {
  const db = await getDatabase();
  return db.getFirstAsync(`SELECT * FROM diet_plans WHERE id = ?`, id);
}

export async function updateDietPlan(
  id: number,
  fields: { name?: string; total_calories?: number; is_preset?: boolean }
): Promise<void> {
  const db = await getDatabase();
  const sets: string[] = [];
  const values: any[] = [];

  if (fields.name !== undefined) { sets.push('name = ?'); values.push(fields.name); }
  if (fields.total_calories !== undefined) { sets.push('total_calories = ?'); values.push(fields.total_calories); }
  if (fields.is_preset !== undefined) { sets.push('is_preset = ?'); values.push(fields.is_preset ? 1 : 0); }

  if (sets.length === 0) return;
  values.push(id);
  await db.runAsync(`UPDATE diet_plans SET ${sets.join(', ')} WHERE id = ?`, ...values);
}

export async function deleteDietPlan(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM diet_plans WHERE id = ?`, id);
}

// ---------------------------------------------------------------------------
// Diet Meals
// ---------------------------------------------------------------------------

export async function createDietMeal(
  planId: number,
  name: string,
  foods: string,
  calories?: number
): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO diet_meals (plan_id, name, foods, calories) VALUES (?, ?, ?, ?)`,
    planId, name, foods, calories ?? null
  );
  return result.lastInsertRowId;
}

export async function getDietMealsByPlan(planId: number): Promise<any[]> {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT * FROM diet_meals WHERE plan_id = ? ORDER BY id ASC`,
    planId
  );
}

export async function updateDietMeal(
  id: number,
  fields: { name?: string; foods?: string; calories?: number }
): Promise<void> {
  const db = await getDatabase();
  const sets: string[] = [];
  const values: any[] = [];

  if (fields.name !== undefined) { sets.push('name = ?'); values.push(fields.name); }
  if (fields.foods !== undefined) { sets.push('foods = ?'); values.push(fields.foods); }
  if (fields.calories !== undefined) { sets.push('calories = ?'); values.push(fields.calories); }

  if (sets.length === 0) return;
  values.push(id);
  await db.runAsync(`UPDATE diet_meals SET ${sets.join(', ')} WHERE id = ?`, ...values);
}

export async function deleteDietMeal(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM diet_meals WHERE id = ?`, id);
}

// ---------------------------------------------------------------------------
// Exercise Sets
// ---------------------------------------------------------------------------

export async function createExerciseSet(
  entryItemId: number,
  setNumber: number,
  reps: number,
  weight: number
): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO exercise_sets (entry_item_id, set_number, reps, weight) VALUES (?, ?, ?, ?)`,
    entryItemId, setNumber, reps, weight
  );
  return result.lastInsertRowId;
}

export async function getExerciseSetsByItem(entryItemId: number): Promise<any[]> {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT * FROM exercise_sets WHERE entry_item_id = ? ORDER BY set_number ASC`,
    entryItemId
  );
}

export async function updateExerciseSet(
  id: number,
  fields: { reps?: number; weight?: number; completed?: number; completed_at?: string | null }
): Promise<void> {
  const db = await getDatabase();
  const sets: string[] = [];
  const values: any[] = [];

  if (fields.reps !== undefined) { sets.push('reps = ?'); values.push(fields.reps); }
  if (fields.weight !== undefined) { sets.push('weight = ?'); values.push(fields.weight); }
  if (fields.completed !== undefined) { sets.push('completed = ?'); values.push(fields.completed); }
  if (fields.completed_at !== undefined) { sets.push('completed_at = ?'); values.push(fields.completed_at); }

  if (sets.length === 0) return;
  values.push(id);
  await db.runAsync(`UPDATE exercise_sets SET ${sets.join(', ')} WHERE id = ?`, ...values);
}

export async function deleteExerciseSet(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM exercise_sets WHERE id = ?`, id);
}

export async function deleteExerciseSetsByItem(entryItemId: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM exercise_sets WHERE entry_item_id = ?`, entryItemId);
}

// ---------------------------------------------------------------------------
// Exercise Groups (bi-set / tri-set)
// ---------------------------------------------------------------------------

export async function createExerciseGroup(
  entryId: number,
  groupType: 'biset' | 'triset',
  restTimerSeconds: number = 60
): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO exercise_groups (entry_id, group_type, rest_timer_seconds) VALUES (?, ?, ?)`,
    entryId, groupType, restTimerSeconds
  );
  return result.lastInsertRowId;
}

export async function getExerciseGroupsByEntry(entryId: number): Promise<any[]> {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT * FROM exercise_groups WHERE entry_id = ? ORDER BY created_at ASC`,
    entryId
  );
}

export async function getExerciseGroupById(groupId: number): Promise<any | null> {
  const db = await getDatabase();
  return db.getFirstAsync(`SELECT * FROM exercise_groups WHERE id = ?`, groupId);
}

export async function getEntryItemsByGroup(groupId: number): Promise<any[]> {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT * FROM entry_items WHERE group_id = ? ORDER BY created_at ASC`,
    groupId
  );
}

export async function updateExerciseGroup(
  id: number,
  fields: { group_type?: string; rest_timer_seconds?: number }
): Promise<void> {
  const db = await getDatabase();
  const sets: string[] = [];
  const values: any[] = [];

  if (fields.group_type !== undefined) { sets.push('group_type = ?'); values.push(fields.group_type); }
  if (fields.rest_timer_seconds !== undefined) { sets.push('rest_timer_seconds = ?'); values.push(fields.rest_timer_seconds); }

  if (sets.length === 0) return;
  values.push(id);
  await db.runAsync(`UPDATE exercise_groups SET ${sets.join(', ')} WHERE id = ?`, ...values);
}

export async function deleteExerciseGroup(groupId: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM exercise_groups WHERE id = ?`, groupId);
}

export async function setEntryItemGroupId(itemId: number, groupId: number | null): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`UPDATE entry_items SET group_id = ? WHERE id = ?`, groupId, itemId);
}

// ---------------------------------------------------------------------------
// Exercise weight preference (per-side / total)
// ---------------------------------------------------------------------------

export async function getExerciseWeightPerSide(exerciseName: string): Promise<boolean> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ weight_per_side: number }>(
    `SELECT weight_per_side FROM exercises WHERE name = ?`,
    exerciseName
  );
  return !!(row?.weight_per_side);
}

export async function setExerciseWeightPerSide(exerciseName: string, perSide: boolean): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE exercises SET weight_per_side = ? WHERE name = ?`,
    perSide ? 1 : 0, exerciseName
  );
}

export async function setEntryItemWeightPerSide(itemId: number, perSide: boolean): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE entry_items SET weight_per_side = ? WHERE id = ?`,
    perSide ? 1 : 0, itemId
  );
}

export async function getExerciseHistory(
  exerciseName: string,
  userId: number,
  limit: number = 5
): Promise<any[]> {
  const db = await getDatabase();
  const items = await db.getAllAsync(
    `SELECT ei.id, ei.name, de.date, ei.notes, ei.rest_timer_seconds
     FROM entry_items ei
     INNER JOIN day_entries de ON ei.entry_id = de.id
     WHERE de.user_id = ? AND ei.kind = 'exercise' AND ei.name = ?
     ORDER BY de.date DESC, ei.created_at DESC
     LIMIT ?`,
    userId, exerciseName, limit
  );

  const result = [];
  for (const item of items as any[]) {
    const sets = await db.getAllAsync(
      `SELECT * FROM exercise_sets WHERE entry_item_id = ? ORDER BY set_number ASC`,
      item.id
    );
    result.push({ ...item, sets });
  }
  return result;
}
