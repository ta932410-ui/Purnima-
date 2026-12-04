export type ThemeId =
  | 'blood_moon'
  | 'haunted_mansion'
  | 'ghost_blue'
  | 'dark_crimson'
  | 'nightmare_purple'
  | 'zombie_apocalypse'
  | 'abandoned_hospital'
  | 'shadow_black'
  | 'inferno_red'
  | 'frozen_horror';

export type ParticleMode = 'rain' | 'snow' | 'embers' | 'spores' | 'ash';

export interface ThemeConfig {
  id: ThemeId;
  number: number;
  name: string;
  subtitle: string;
  description: string;
  bg: string;
  surface: string;
  surfaceAlt: string;
  accent: string;
  accentSoft: string;
  text: string;
  muted: string;
  border: string;
  glow: string;
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  ambientHex: number;
  ambientIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  keyHex: number;
  keyIntensity: number;
  moonHex: number;
  moonGlowHex: number;
  particleMode: ParticleMode;
  particleHex: number;
  backdropSliceKey: string;
  themeCardSliceKey: string;
}

export type ChapterId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type LocationId =
  | 'village'
  | 'forest'
  | 'cabin'
  | 'mansion'
  | 'hospital'
  | 'cemetery'
  | 'crypt';

export type Difficulty = 'easy' | 'normal' | 'hard' | 'nightmare';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type CharacterId = 'aarav' | 'mira' | 'elder' | 'survivor';

export interface PlayableCharacter {
  id: CharacterId;
  name: string;
  role: string;
  description: string;
  speedBonus: number;
  staminaMax: number;
  healthMax: number;
  sanityMax: number;
  flashlightEfficiency: number;
  startingWeapon: string;
  portraitKey: string;
  coatColor: number;
  accentColor: number;
}

export type EnemyType =
  | 'moon_mother'
  | 'hollow_man'
  | 'weeping_bride'
  | 'shadow_child'
  | 'blood_priest'
  | 'zombie'
  | 'demon'
  | 'ghost'
  | 'possessed'
  | 'forest_beast'
  | 'hospital_creature'
  | 'cemetery_guardian';

export interface EnemyDefinition {
  type: EnemyType;
  name: string;
  title: string;
  description: string;
  health: number;
  speed: number;
  chaseSpeed: number;
  damage: number;
  detectionRange: number;
  attackRange: number;
  portraitKey: string;
  isBoss?: boolean;
  primaryColor: number;
  secondaryColor: number;
  eyeColor: number;
}

export type ItemCategory = 'weapon' | 'key' | 'consumable' | 'clue' | 'relic';

export interface InventoryItem {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  quantity: number;
  iconKey: string;
  damage?: number;
  range?: number;
  healAmount?: number;
  sanityAmount?: number;
  batteryAmount?: number;
  equipped?: boolean;
}

export interface MissionObjective {
  id: string;
  text: string;
  completed: boolean;
  type: 'reach' | 'collect' | 'puzzle' | 'defeat' | 'survive';
  targetId?: string;
}

export interface PuzzleDefinition {
  id: string;
  title: string;
  prompt: string;
  type: 'code' | 'sigils' | 'fuse';
  solution: string;
  hint: string;
}

export interface StoryDocument {
  id: string;
  title: string;
  author: string;
  chapterId: ChapterId;
  body: string;
}

export interface ChapterDefinition {
  id: ChapterId;
  title: string;
  subtitle: string;
  locationId: LocationId;
  locationName: string;
  backdropKey: string;
  recommendedTheme: ThemeId;
  openingDialogue: Array<{ speaker: string; portraitKey: string; line: string }>;
  closingDialogue: Array<{ speaker: string; portraitKey: string; line: string }>;
  objectives: MissionObjective[];
  puzzle: PuzzleDefinition;
  enemies: Array<{ type: EnemyType; x: number; z: number }>;
  collectibles: Array<{
    id: string;
    itemId: string;
    name: string;
    category: ItemCategory;
    iconKey: string;
    x: number;
    z: number;
    description: string;
    damage?: number;
    range?: number;
    healAmount?: number;
    sanityAmount?: number;
    batteryAmount?: number;
  }>;
  documents: StoryDocument[];
  exitPosition: { x: number; z: number };
  spawnPosition: { x: number; z: number };
  completionHint: string;
}

export type ScreenState =
  | 'splash'
  | 'menu'
  | 'character_select'
  | 'theme_select'
  | 'chapter_select'
  | 'difficulty_select'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'inventory'
  | 'shop'
  | 'objectives'
  | 'settings'
  | 'gameover'
  | 'victory'
  | 'credits'
  | 'asset_audit';

export type EndingId = 'ritual_broken' | 'blood_sacrifice' | 'eternal_eclipse';

export interface GameSettings {
  themeId: ThemeId;
  graphicsQuality: GraphicsQuality;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  touchSensitivity: number;
  invertY: boolean;
  showControlsHint: boolean;
  leftHanded: boolean;
}

export interface SaveState {
  version: number;
  currentChapter: ChapterId;
  unlockedChapter: ChapterId;
  selectedCharacter: CharacterId;
  difficulty: Difficulty;
  health: number;
  stamina: number;
  sanity: number;
  battery: number;
  soulGems: number;
  score: number;
  inventory: InventoryItem[];
  discoveredDocs: string[];
  completedChapters: ChapterId[];
  unlockedEndings: EndingId[];
  checkpointPos: { x: number; z: number } | null;
  timestamp: number;
}

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  sanity: number;
  maxSanity: number;
  battery: number;
  flashlightOn: boolean;
  crouching: boolean;
  hiding: boolean;
  nearestPrompt: string | null;
  nearestTargetId: string | null;
  nearestTargetType: 'collectible' | 'puzzle' | 'door' | 'document' | 'hide' | 'exit' | 'npc' | null;
  objectives: MissionObjective[];
  dangerLevel: number; // 0..1 proximity to nearest monster
  equippedWeaponName: string;
  playerX: number;
  playerZ: number;
  damageFlash: number;
  bossHealth: number | null;
  bossMaxHealth: number | null;
  bossName: string | null;
}

export interface AssetAuditEntry {
  id: string;
  name: string;
  source: 'Atlas Sheet 1' | 'Atlas Sheet 2' | 'Procedural 3D' | 'Procedural Audio' | 'Android Config';
  category: string;
  imported: boolean;
  implemented: boolean;
  visibleInGame: boolean;
  tested: boolean;
  notes: string;
}
