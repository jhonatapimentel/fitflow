// ---------------------------------------------------------------------------
// Catálogo local de exercícios
// GIFs: bundled em src/assets/exercises/{gifAsset}.gif
// ---------------------------------------------------------------------------

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'legs'
  | 'glutes'
  | 'core'
  | 'fullbody'
  | 'cardio';

export type Equipment =
  | 'barbell'
  | 'dumbbell'
  | 'cable'
  | 'machine'
  | 'bodyweight'
  | 'bands'
  | 'kettlebell'
  | 'other';

export interface LocalExercise {
  id: string;
  name: string;        // pt-BR
  nameEn: string;      // inglês
  muscle: MuscleGroup;
  equipment: Equipment;
  gifAsset: string | null; // chave do asset local (kebab-case, sem extensão)
}

// Converte nameEn para kebab-case — usado como nome do arquivo .gif
function toKebab(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const LOCAL_EXERCISES: LocalExercise[] = [
  // ── Peito ──
  { id: 'ex001', name: 'Supino reto com barra', nameEn: 'Barbell Bench Press', muscle: 'chest', equipment: 'barbell', gifAsset: toKebab('Barbell Bench Press') },
  { id: 'ex002', name: 'Supino inclinado com barra', nameEn: 'Incline Barbell Bench Press', muscle: 'chest', equipment: 'barbell', gifAsset: toKebab('Incline Barbell Bench Press') },
  { id: 'ex003', name: 'Supino declinado com barra', nameEn: 'Decline Barbell Bench Press', muscle: 'chest', equipment: 'barbell', gifAsset: toKebab('Decline Barbell Bench Press') },
  { id: 'ex004', name: 'Supino reto com halteres', nameEn: 'Dumbbell Bench Press', muscle: 'chest', equipment: 'dumbbell', gifAsset: toKebab('Dumbbell Bench Press') },
  { id: 'ex005', name: 'Supino inclinado com halteres', nameEn: 'Incline Dumbbell Bench Press', muscle: 'chest', equipment: 'dumbbell', gifAsset: toKebab('Incline Dumbbell Bench Press') },
  { id: 'ex006', name: 'Crucifixo com halteres', nameEn: 'Dumbbell Fly', muscle: 'chest', equipment: 'dumbbell', gifAsset: toKebab('Dumbbell Fly') },
  { id: 'ex007', name: 'Crucifixo inclinado', nameEn: 'Incline Dumbbell Fly', muscle: 'chest', equipment: 'dumbbell', gifAsset: toKebab('Incline Dumbbell Fly') },
  { id: 'ex008', name: 'Crossover no cabo', nameEn: 'Cable Crossover', muscle: 'chest', equipment: 'cable', gifAsset: toKebab('Cable Crossover') },
  { id: 'ex009', name: 'Flexão de braço', nameEn: 'Push-Up', muscle: 'chest', equipment: 'bodyweight', gifAsset: toKebab('Push-Up') },
  { id: 'ex010', name: 'Mergulho no banco', nameEn: 'Chest Dip', muscle: 'chest', equipment: 'bodyweight', gifAsset: toKebab('Chest Dip') },
  { id: 'ex011', name: 'Peck Deck', nameEn: 'Pec Deck Machine', muscle: 'chest', equipment: 'machine', gifAsset: toKebab('Pec Deck Machine') },
  { id: 'ex012', name: 'Flexão diamante', nameEn: 'Diamond Push-Up', muscle: 'chest', equipment: 'bodyweight', gifAsset: toKebab('Diamond Push-Up') },

  // ── Costas ──
  { id: 'ex013', name: 'Remada curvada com barra', nameEn: 'Barbell Row', muscle: 'back', equipment: 'barbell', gifAsset: toKebab('Barbell Row') },
  { id: 'ex014', name: 'Remada unilateral com haltere', nameEn: 'One-Arm Dumbbell Row', muscle: 'back', equipment: 'dumbbell', gifAsset: toKebab('One-Arm Dumbbell Row') },
  { id: 'ex015', name: 'Puxada frontal', nameEn: 'Lat Pulldown', muscle: 'back', equipment: 'cable', gifAsset: toKebab('Lat Pulldown') },
  { id: 'ex016', name: 'Puxada por trás', nameEn: 'Behind-the-Neck Pulldown', muscle: 'back', equipment: 'cable', gifAsset: toKebab('Behind-the-Neck Pulldown') },
  { id: 'ex017', name: 'Barra fixa supinada', nameEn: 'Chin-Up', muscle: 'back', equipment: 'bodyweight', gifAsset: toKebab('Chin-Up') },
  { id: 'ex018', name: 'Barra fixa pronada', nameEn: 'Pull-Up', muscle: 'back', equipment: 'bodyweight', gifAsset: toKebab('Pull-Up') },
  { id: 'ex019', name: 'Remada sentada no cabo', nameEn: 'Seated Cable Row', muscle: 'back', equipment: 'cable', gifAsset: toKebab('Seated Cable Row') },
  { id: 'ex020', name: 'Remada com barra T', nameEn: 'T-Bar Row', muscle: 'back', equipment: 'barbell', gifAsset: toKebab('T-Bar Row') },
  { id: 'ex021', name: 'Levantamento terra', nameEn: 'Deadlift', muscle: 'back', equipment: 'barbell', gifAsset: toKebab('Deadlift') },
  { id: 'ex022', name: 'Pullover com haltere', nameEn: 'Dumbbell Pullover', muscle: 'back', equipment: 'dumbbell', gifAsset: toKebab('Dumbbell Pullover') },
  { id: 'ex023', name: 'Face Pull', nameEn: 'Cable Face Pull', muscle: 'back', equipment: 'cable', gifAsset: toKebab('Cable Face Pull') },
  { id: 'ex024', name: 'Hiperextensão lombar', nameEn: 'Back Extension', muscle: 'back', equipment: 'machine', gifAsset: toKebab('Back Extension') },

  // ── Ombros ──
  { id: 'ex025', name: 'Desenvolvimento com barra', nameEn: 'Barbell Overhead Press', muscle: 'shoulders', equipment: 'barbell', gifAsset: toKebab('Barbell Overhead Press') },
  { id: 'ex026', name: 'Desenvolvimento com halteres', nameEn: 'Dumbbell Shoulder Press', muscle: 'shoulders', equipment: 'dumbbell', gifAsset: toKebab('Dumbbell Shoulder Press') },
  { id: 'ex027', name: 'Elevação lateral com halteres', nameEn: 'Dumbbell Lateral Raise', muscle: 'shoulders', equipment: 'dumbbell', gifAsset: toKebab('Dumbbell Lateral Raise') },
  { id: 'ex028', name: 'Elevação frontal com halteres', nameEn: 'Dumbbell Front Raise', muscle: 'shoulders', equipment: 'dumbbell', gifAsset: toKebab('Dumbbell Front Raise') },
  { id: 'ex029', name: 'Elevação lateral no cabo', nameEn: 'Cable Lateral Raise', muscle: 'shoulders', equipment: 'cable', gifAsset: toKebab('Cable Lateral Raise') },
  { id: 'ex030', name: 'Pássaro com halteres', nameEn: 'Rear Delt Fly', muscle: 'shoulders', equipment: 'dumbbell', gifAsset: toKebab('Rear Delt Fly') },
  { id: 'ex031', name: 'Arnold Press', nameEn: 'Arnold Press', muscle: 'shoulders', equipment: 'dumbbell', gifAsset: toKebab('Arnold Press') },
  { id: 'ex032', name: 'Remada alta com barra', nameEn: 'Barbell Upright Row', muscle: 'shoulders', equipment: 'barbell', gifAsset: toKebab('Barbell Upright Row') },

  // ── Bíceps ──
  { id: 'ex033', name: 'Rosca direta com barra', nameEn: 'Barbell Curl', muscle: 'biceps', equipment: 'barbell', gifAsset: toKebab('Barbell Curl') },
  { id: 'ex034', name: 'Rosca direta com barra W', nameEn: 'EZ-Bar Curl', muscle: 'biceps', equipment: 'barbell', gifAsset: toKebab('EZ-Bar Curl') },
  { id: 'ex035', name: 'Rosca alternada com halteres', nameEn: 'Dumbbell Curl', muscle: 'biceps', equipment: 'dumbbell', gifAsset: toKebab('Dumbbell Curl') },
  { id: 'ex036', name: 'Rosca martelo', nameEn: 'Hammer Curl', muscle: 'biceps', equipment: 'dumbbell', gifAsset: toKebab('Hammer Curl') },
  { id: 'ex037', name: 'Rosca concentrada', nameEn: 'Concentration Curl', muscle: 'biceps', equipment: 'dumbbell', gifAsset: toKebab('Concentration Curl') },
  { id: 'ex038', name: 'Rosca no cabo', nameEn: 'Cable Curl', muscle: 'biceps', equipment: 'cable', gifAsset: toKebab('Cable Curl') },
  { id: 'ex039', name: 'Rosca Scott com barra', nameEn: 'Preacher Curl', muscle: 'biceps', equipment: 'barbell', gifAsset: toKebab('Preacher Curl') },
  { id: 'ex040', name: 'Rosca inversa', nameEn: 'Reverse Curl', muscle: 'biceps', equipment: 'barbell', gifAsset: toKebab('Reverse Curl') },

  // ── Tríceps ──
  { id: 'ex041', name: 'Tríceps pulley corda', nameEn: 'Rope Tricep Pushdown', muscle: 'triceps', equipment: 'cable', gifAsset: toKebab('Rope Tricep Pushdown') },
  { id: 'ex042', name: 'Tríceps pulley barra reta', nameEn: 'Tricep Pushdown', muscle: 'triceps', equipment: 'cable', gifAsset: toKebab('Tricep Pushdown') },
  { id: 'ex043', name: 'Tríceps testa', nameEn: 'Skull Crusher', muscle: 'triceps', equipment: 'barbell', gifAsset: toKebab('Skull Crusher') },
  { id: 'ex044', name: 'Tríceps coice', nameEn: 'Tricep Kickback', muscle: 'triceps', equipment: 'dumbbell', gifAsset: toKebab('Tricep Kickback') },
  { id: 'ex045', name: 'Tríceps francês', nameEn: 'Overhead Tricep Extension', muscle: 'triceps', equipment: 'dumbbell', gifAsset: toKebab('Overhead Tricep Extension') },
  { id: 'ex046', name: 'Mergulho para tríceps', nameEn: 'Tricep Dip', muscle: 'triceps', equipment: 'bodyweight', gifAsset: toKebab('Tricep Dip') },
  { id: 'ex047', name: 'Supino fechado', nameEn: 'Close-Grip Bench Press', muscle: 'triceps', equipment: 'barbell', gifAsset: toKebab('Close-Grip Bench Press') },

  // ── Pernas ──
  { id: 'ex048', name: 'Agachamento livre', nameEn: 'Barbell Squat', muscle: 'legs', equipment: 'barbell', gifAsset: toKebab('Barbell Squat') },
  { id: 'ex049', name: 'Leg Press 45°', nameEn: 'Leg Press', muscle: 'legs', equipment: 'machine', gifAsset: toKebab('Leg Press') },
  { id: 'ex050', name: 'Cadeira extensora', nameEn: 'Leg Extension', muscle: 'legs', equipment: 'machine', gifAsset: toKebab('Leg Extension') },
  { id: 'ex051', name: 'Mesa flexora', nameEn: 'Seated Leg Curl', muscle: 'legs', equipment: 'machine', gifAsset: toKebab('Seated Leg Curl') },
  { id: 'ex052', name: 'Mesa flexora em pé', nameEn: 'Standing Leg Curl', muscle: 'legs', equipment: 'machine', gifAsset: toKebab('Standing Leg Curl') },
  { id: 'ex053', name: 'Stiff com barra', nameEn: 'Romanian Deadlift', muscle: 'legs', equipment: 'barbell', gifAsset: toKebab('Romanian Deadlift') },
  { id: 'ex054', name: 'Afundo com halteres', nameEn: 'Dumbbell Lunge', muscle: 'legs', equipment: 'dumbbell', gifAsset: toKebab('Dumbbell Lunge') },
  { id: 'ex055', name: 'Agachamento búlgaro', nameEn: 'Bulgarian Split Squat', muscle: 'legs', equipment: 'dumbbell', gifAsset: toKebab('Bulgarian Split Squat') },
  { id: 'ex056', name: 'Hack squat', nameEn: 'Hack Squat', muscle: 'legs', equipment: 'machine', gifAsset: toKebab('Hack Squat') },
  { id: 'ex057', name: 'Panturrilha em pé', nameEn: 'Standing Calf Raise', muscle: 'legs', equipment: 'machine', gifAsset: toKebab('Standing Calf Raise') },
  { id: 'ex058', name: 'Panturrilha sentado', nameEn: 'Seated Calf Raise', muscle: 'legs', equipment: 'machine', gifAsset: toKebab('Seated Calf Raise') },
  { id: 'ex059', name: 'Agachamento sumô', nameEn: 'Sumo Squat', muscle: 'legs', equipment: 'dumbbell', gifAsset: toKebab('Sumo Squat') },
  { id: 'ex060', name: 'Agachamento goblet', nameEn: 'Goblet Squat', muscle: 'legs', equipment: 'dumbbell', gifAsset: toKebab('Goblet Squat') },
  { id: 'ex061', name: 'Step-up', nameEn: 'Step-Up', muscle: 'legs', equipment: 'dumbbell', gifAsset: toKebab('Step-Up') },
  { id: 'ex062', name: 'Adutor na máquina', nameEn: 'Hip Adduction Machine', muscle: 'legs', equipment: 'machine', gifAsset: toKebab('Hip Adduction Machine') },
  { id: 'ex063', name: 'Abdução na máquina', nameEn: 'Hip Abduction Machine', muscle: 'legs', equipment: 'machine', gifAsset: toKebab('Hip Abduction Machine') },

  // ── Glúteos ──
  { id: 'ex064', name: 'Elevação pélvica com barra', nameEn: 'Barbell Hip Thrust', muscle: 'glutes', equipment: 'barbell', gifAsset: toKebab('Barbell Hip Thrust') },
  { id: 'ex065', name: 'Elevação pélvica', nameEn: 'Glute Bridge', muscle: 'glutes', equipment: 'bodyweight', gifAsset: toKebab('Glute Bridge') },
  { id: 'ex066', name: 'Kickback no cabo', nameEn: 'Cable Kickback', muscle: 'glutes', equipment: 'cable', gifAsset: toKebab('Cable Kickback') },
  { id: 'ex067', name: 'Agachamento sumô com kettlebell', nameEn: 'Kettlebell Sumo Squat', muscle: 'glutes', equipment: 'kettlebell', gifAsset: toKebab('Kettlebell Sumo Squat') },
  { id: 'ex068', name: 'Donkey kick', nameEn: 'Donkey Kick', muscle: 'glutes', equipment: 'bodyweight', gifAsset: toKebab('Donkey Kick') },

  // ── Core / Abdômen ──
  { id: 'ex069', name: 'Prancha frontal', nameEn: 'Plank', muscle: 'core', equipment: 'bodyweight', gifAsset: toKebab('Plank') },
  { id: 'ex070', name: 'Prancha lateral', nameEn: 'Side Plank', muscle: 'core', equipment: 'bodyweight', gifAsset: toKebab('Side Plank') },
  { id: 'ex071', name: 'Abdominal supra', nameEn: 'Crunch', muscle: 'core', equipment: 'bodyweight', gifAsset: toKebab('Crunch') },
  { id: 'ex072', name: 'Abdominal bicicleta', nameEn: 'Bicycle Crunch', muscle: 'core', equipment: 'bodyweight', gifAsset: toKebab('Bicycle Crunch') },
  { id: 'ex073', name: 'Torção russa', nameEn: 'Russian Twist', muscle: 'core', equipment: 'bodyweight', gifAsset: toKebab('Russian Twist') },
  { id: 'ex074', name: 'Elevação de pernas no solo', nameEn: 'Leg Raise', muscle: 'core', equipment: 'bodyweight', gifAsset: toKebab('Leg Raise') },
  { id: 'ex075', name: 'Elevação de pernas na barra', nameEn: 'Hanging Leg Raise', muscle: 'core', equipment: 'bodyweight', gifAsset: toKebab('Hanging Leg Raise') },
  { id: 'ex076', name: 'Escalador', nameEn: 'Mountain Climber', muscle: 'core', equipment: 'bodyweight', gifAsset: toKebab('Mountain Climber') },
  { id: 'ex077', name: 'Roda abdominal', nameEn: 'Ab Wheel Rollout', muscle: 'core', equipment: 'other', gifAsset: toKebab('Ab Wheel Rollout') },
  { id: 'ex078', name: 'Abdominal no cabo', nameEn: 'Cable Crunch', muscle: 'core', equipment: 'cable', gifAsset: toKebab('Cable Crunch') },
  { id: 'ex079', name: 'Dead bug', nameEn: 'Dead Bug', muscle: 'core', equipment: 'bodyweight', gifAsset: toKebab('Dead Bug') },

  // ── Full Body / Funcional ──
  { id: 'ex080', name: 'Burpee', nameEn: 'Burpee', muscle: 'fullbody', equipment: 'bodyweight', gifAsset: toKebab('Burpee') },
  { id: 'ex081', name: 'Swing com kettlebell', nameEn: 'Kettlebell Swing', muscle: 'fullbody', equipment: 'kettlebell', gifAsset: toKebab('Kettlebell Swing') },
  { id: 'ex082', name: 'Agachamento com salto', nameEn: 'Jump Squat', muscle: 'fullbody', equipment: 'bodyweight', gifAsset: toKebab('Jump Squat') },
  { id: 'ex083', name: 'Thruster com halteres', nameEn: 'Dumbbell Thruster', muscle: 'fullbody', equipment: 'dumbbell', gifAsset: toKebab('Dumbbell Thruster') },
  { id: 'ex084', name: 'Clean com haltere', nameEn: 'Dumbbell Clean', muscle: 'fullbody', equipment: 'dumbbell', gifAsset: toKebab('Dumbbell Clean') },
  { id: 'ex085', name: 'Farmer carry', nameEn: 'Farmer Carry', muscle: 'fullbody', equipment: 'dumbbell', gifAsset: toKebab('Farmer Carry') },

  // ── Cardio ──
  { id: 'ex086', name: 'Corrida na esteira', nameEn: 'Treadmill Running', muscle: 'cardio', equipment: 'machine', gifAsset: null },
  { id: 'ex087', name: 'Bicicleta ergométrica', nameEn: 'Stationary Bike', muscle: 'cardio', equipment: 'machine', gifAsset: null },
  { id: 'ex088', name: 'Elíptico', nameEn: 'Elliptical', muscle: 'cardio', equipment: 'machine', gifAsset: null },
  { id: 'ex089', name: 'Pular corda', nameEn: 'Jump Rope', muscle: 'cardio', equipment: 'other', gifAsset: toKebab('Jump Rope') },
  { id: 'ex090', name: 'Caminhada', nameEn: 'Walking', muscle: 'cardio', equipment: 'other', gifAsset: null },

  // ── Remadas extras ──
  { id: 'ex091', name: 'Remada baixa no cabo', nameEn: 'Low Cable Row', muscle: 'back', equipment: 'cable', gifAsset: toKebab('Low Cable Row') },
  { id: 'ex092', name: 'Remada alta no cabo', nameEn: 'High Cable Row', muscle: 'back', equipment: 'cable', gifAsset: toKebab('High Cable Row') },
  { id: 'ex093', name: 'Pulley inverso', nameEn: 'Reverse Grip Pulldown', muscle: 'back', equipment: 'cable', gifAsset: toKebab('Reverse Grip Pulldown') },

  // ── Exercícios extras de ombros ──
  { id: 'ex094', name: 'Encolhimento com halteres', nameEn: 'Dumbbell Shrug', muscle: 'shoulders', equipment: 'dumbbell', gifAsset: toKebab('Dumbbell Shrug') },
  { id: 'ex095', name: 'Encolhimento com barra', nameEn: 'Barbell Shrug', muscle: 'shoulders', equipment: 'barbell', gifAsset: toKebab('Barbell Shrug') },

  // ── Exercícios extras de peito ──
  { id: 'ex096', name: 'Flexão inclinada', nameEn: 'Incline Push-Up', muscle: 'chest', equipment: 'bodyweight', gifAsset: toKebab('Incline Push-Up') },
  { id: 'ex097', name: 'Flexão declinada', nameEn: 'Decline Push-Up', muscle: 'chest', equipment: 'bodyweight', gifAsset: toKebab('Decline Push-Up') },

  // ── Exercícios extras de pernas ──
  { id: 'ex098', name: 'Levantamento terra romeno com halteres', nameEn: 'Dumbbell Romanian Deadlift', muscle: 'legs', equipment: 'dumbbell', gifAsset: toKebab('Dumbbell Romanian Deadlift') },
  { id: 'ex099', name: 'Agachamento na Smith', nameEn: 'Smith Machine Squat', muscle: 'legs', equipment: 'machine', gifAsset: toKebab('Smith Machine Squat') },
  { id: 'ex100', name: 'Panturrilha no leg press', nameEn: 'Leg Press Calf Raise', muscle: 'legs', equipment: 'machine', gifAsset: toKebab('Leg Press Calf Raise') },
];
