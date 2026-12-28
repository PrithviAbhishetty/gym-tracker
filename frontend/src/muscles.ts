// Names for the values the API uses. The lists match app/models.py.

export const MUSCLE_GROUPS = [
  ['Chest and shoulders', ['chest', 'front_delts', 'side_delts', 'rear_delts']],
  ['Arms', ['biceps', 'triceps', 'forearms']],
  ['Back', ['lats', 'upper_back', 'traps', 'lower_back']],
  ['Core', ['abs', 'obliques', 'hip_flexors']],
  ['Legs', ['quads', 'hamstrings', 'glutes', 'adductors', 'calves']],
] as const

export type Muscle = (typeof MUSCLE_GROUPS)[number][1][number]

export const MUSCLE_NAMES: Record<Muscle, string> = {
  chest: 'Chest',
  front_delts: 'Front delts',
  side_delts: 'Side delts',
  rear_delts: 'Rear delts',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  lats: 'Lats',
  upper_back: 'Upper back',
  traps: 'Traps',
  lower_back: 'Lower back',
  abs: 'Abs',
  obliques: 'Obliques',
  hip_flexors: 'Hip flexors',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  adductors: 'Adductors',
  calves: 'Calves',
}

export const EQUIPMENT_NAMES = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbells',
  kettlebell: 'Kettlebell',
  ez_bar: 'EZ bar',
  trap_bar: 'Trap bar',
  plate: 'Weight plate',
  bench: 'Bench',
  cable: 'Cable machine',
  machine: 'Machine',
  pull_up_bar: 'Pull-up bar',
  dip_bars: 'Dip bars',
  band: 'Band',
  bodyweight: 'Bodyweight',
  cardio_machine: 'Cardio machine',
} as const

export type Equipment = keyof typeof EQUIPMENT_NAMES

export const DIFFICULTIES = [
  ['beginner', 'Beginner'],
  ['intermediate', 'Intermediate'],
  ['advanced', 'Advanced'],
] as const

export type Difficulty = (typeof DIFFICULTIES)[number][0]

export const difficultyName = (d: Difficulty) => DIFFICULTIES.find(([value]) => value === d)![1]

export const muscleList = (muscles: Muscle[]) => muscles.map((m) => MUSCLE_NAMES[m]).join(', ')
export const equipmentList = (items: Equipment[]) => items.map((e) => EQUIPMENT_NAMES[e]).join(', ')
