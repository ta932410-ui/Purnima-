import { ChapterId, CharacterId, EnemyType } from '../types/game';

export type CharacterModelCategory = 'playable' | 'boss' | 'enemy' | 'cryptid';

export type CharacterAiRole =
  | 'player_controlled'
  | 'boss_stalker'
  | 'cloak_ambusher'
  | 'light_shatter_stalker'
  | 'fast_flanker'
  | 'ritual_reaper'
  | 'swarm_shambler'
  | 'heavy_charger'
  | 'phase_wraith'
  | 'poltergeist_spasm'
  | 'pack_hunter'
  | 'ward_lurker'
  | 'gate_sentinel';

export type WeaponVisualKind =
  | 'none'
  | 'iron_knife'
  | 'ritual_dagger'
  | 'nail_bat'
  | 'revolver'
  | 'hunter_rifle'
  | 'sacred_lantern'
  | 'shaman_staff'
  | 'eclipse_scepter'
  | 'ritual_scythe'
  | 'crypt_halberd'
  | 'bone_saw'
  | 'claw_gauntlet'
  | 'flashlight';

export interface CharacterGlbSpec {
  id: string;
  slotIndex: number;
  name: string;
  fileName: string;
  category: CharacterModelCategory;
  playableId?: CharacterId;
  enemyType?: EnemyType;
  chapters: ChapterId[];
  targetHeight: number;
  collisionRadius: number;
  rotationOffsetY: number;
  aiRole: CharacterAiRole;
  notes: string;
  defaultWeapon?: WeaponVisualKind;
  eyeColorHex?: number;
  hairColorHex?: number;
  skinToneHex?: number;
  clothPrimaryHex?: number;
  clothSecondaryHex?: number;
}

export const CHARACTER_ASSET_BASE_PATH = '/assets/characters/';

/**
 * Master 23-slot Purnima 3D Character GLB Registry.
 * Preserves the exact original filenames of all 16 GLB files present in `public/assets/characters/`
 * and explicitly tracks the 7 remaining models from the 23-character pack.
 */
export const PURNIMA_CHARACTER_MODELS: CharacterGlbSpec[] = [
  // Playable Survivors (4)
  {
    id: 'char_aarav',
    slotIndex: 1,
    name: 'Aarav',
    fileName: 'Aarav.glb',
    category: 'playable',
    playableId: 'aarav',
    chapters: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    targetHeight: 1.78,
    collisionRadius: 0.42,
    rotationOffsetY: 0,
    aiRole: 'player_controlled',
    defaultWeapon: 'iron_knife',
    skinToneHex: 0xc68b65,
    hairColorHex: 0x161419,
    eyeColorHex: 0x3b2a22,
    clothPrimaryHex: 0x26354a,
    clothSecondaryHex: 0x1b2029,
    notes: 'Main investigator protagonist (Chapters 1-9).',
  },
  {
    id: 'char_mira',
    slotIndex: 2,
    name: 'Mira',
    fileName: 'Mira.glb',
    category: 'playable',
    playableId: 'mira',
    chapters: [1, 4, 8, 9],
    targetHeight: 1.68,
    collisionRadius: 0.4,
    rotationOffsetY: 0,
    aiRole: 'player_controlled',
    defaultWeapon: 'sacred_lantern',
    skinToneHex: 0xd09673,
    hairColorHex: 0x191216,
    eyeColorHex: 0x432b20,
    clothPrimaryHex: 0x5b2333,
    clothSecondaryHex: 0x231b24,
    notes: 'Lantern bearer & missing sister (Chapters 1, 4, 8, 9).',
  },
  {
    id: 'char_elder_kael',
    slotIndex: 3,
    name: 'Elder Kael',
    fileName: 'elder_kael.glb',
    category: 'playable',
    playableId: 'elder',
    chapters: [1, 6, 8],
    targetHeight: 1.74,
    collisionRadius: 0.42,
    rotationOffsetY: 0,
    aiRole: 'player_controlled',
    defaultWeapon: 'shaman_staff',
    skinToneHex: 0xb58669,
    hairColorHex: 0xcbd5e1,
    eyeColorHex: 0x60a5fa,
    clothPrimaryHex: 0x3e2d24,
    clothSecondaryHex: 0x1c1816,
    notes: 'Village shaman equipped with sacred talisman staff.',
  },
  {
    id: 'char_village_survivor',
    slotIndex: 4,
    name: 'Village Survivor (Riya)',
    fileName: 'riya.glb',
    category: 'playable',
    playableId: 'survivor',
    chapters: [2, 3],
    targetHeight: 1.7,
    collisionRadius: 0.4,
    rotationOffsetY: 0,
    aiRole: 'player_controlled',
    defaultWeapon: 'nail_bat',
    skinToneHex: 0xc99270,
    hairColorHex: 0x201518,
    eyeColorHex: 0x3b261d,
    clothPrimaryHex: 0x3d4f3a,
    clothSecondaryHex: 0x24211e,
    notes: 'Village Survivor / Riya defending the cabin.',
  },

  // Primary Bosses & Enemies (12)
  {
    id: 'enemy_moon_mother',
    slotIndex: 5,
    name: 'The Moon Mother',
    fileName: 'Moon_Mother.glb',
    category: 'boss',
    enemyType: 'moon_mother',
    chapters: [9],
    targetHeight: 2.35,
    collisionRadius: 0.7,
    rotationOffsetY: 0,
    aiRole: 'boss_stalker',
    defaultWeapon: 'eclipse_scepter',
    skinToneHex: 0x7d808a,
    hairColorHex: 0x0d0b10,
    eyeColorHex: 0xef4444,
    clothPrimaryHex: 0x2a0a14,
    clothSecondaryHex: 0x14060b,
    notes: 'Level 5 legendary boss in Chapter 9: Eclipse Sanctum Arena.',
  },
  {
    id: 'enemy_hollow_man',
    slotIndex: 6,
    name: 'Hollow Man',
    fileName: 'hollow_man.glb',
    category: 'enemy',
    enemyType: 'hollow_man',
    chapters: [2, 3],
    targetHeight: 1.95,
    collisionRadius: 0.48,
    rotationOffsetY: 0,
    aiRole: 'cloak_ambusher',
    defaultWeapon: 'claw_gauntlet',
    skinToneHex: 0x5c6066,
    hairColorHex: 0x111317,
    eyeColorHex: 0x38bdf8,
    clothPrimaryHex: 0x1f242c,
    clothSecondaryHex: 0x12151a,
    notes: 'Gaunt cloaking apparition prowling forest and cabin outskirts.',
  },
  {
    id: 'enemy_weeping_bride',
    slotIndex: 7,
    name: 'Weeping Bride',
    fileName: 'Weeping_Bride.glb',
    category: 'enemy',
    enemyType: 'weeping_bride',
    chapters: [3, 4, 6],
    targetHeight: 1.78,
    collisionRadius: 0.45,
    rotationOffsetY: 0,
    aiRole: 'light_shatter_stalker',
    defaultWeapon: 'ritual_dagger',
    skinToneHex: 0x9aa2ab,
    hairColorHex: 0x0f0f14,
    eyeColorHex: 0xf87171,
    clothPrimaryHex: 0xcbd5e1,
    clothSecondaryHex: 0x64748b,
    notes: 'Spectral bride appearing in Haunted Cabin, Mansion, and Cemetery (Chapters 3, 4, 6).',
  },
  {
    id: 'enemy_shadow_child',
    slotIndex: 8,
    name: 'Shadow Child',
    fileName: 'Shadow_Child.glb',
    category: 'enemy',
    enemyType: 'shadow_child',
    chapters: [2, 5, 9],
    targetHeight: 1.38,
    collisionRadius: 0.36,
    rotationOffsetY: 0,
    aiRole: 'fast_flanker',
    defaultWeapon: 'none',
    skinToneHex: 0x373a42,
    hairColorHex: 0x090a0d,
    eyeColorHex: 0xfef08a,
    clothPrimaryHex: 0x1c1e24,
    clothSecondaryHex: 0x111217,
    notes: 'Fast agile spirit in Silent Forest, Hospital, and Final Night (Chapters 2, 5, 9).',
  },
  {
    id: 'enemy_blood_priest',
    slotIndex: 9,
    name: 'Blood Priest',
    fileName: 'Blood_Priest.glb',
    category: 'boss',
    enemyType: 'blood_priest',
    chapters: [7, 8],
    targetHeight: 2.08,
    collisionRadius: 0.54,
    rotationOffsetY: 0,
    aiRole: 'ritual_reaper',
    defaultWeapon: 'ritual_scythe',
    skinToneHex: 0x857572,
    hairColorHex: 0x171417,
    eyeColorHex: 0xdc2626,
    clothPrimaryHex: 0x5c1119,
    clothSecondaryHex: 0x1c0b0e,
    notes: 'Ritual reaper commanding Underground Crypt & Ritual Hall (Chapters 7-8).',
  },
  {
    id: 'enemy_forest_zombie',
    slotIndex: 10,
    name: 'Forest Zombie',
    fileName: 'Forest_Zombie.glb',
    category: 'enemy',
    enemyType: 'zombie',
    chapters: [1, 2, 3],
    targetHeight: 1.78,
    collisionRadius: 0.45,
    rotationOffsetY: 0,
    aiRole: 'swarm_shambler',
    defaultWeapon: 'none',
    skinToneHex: 0x62735d,
    hairColorHex: 0x24211b,
    eyeColorHex: 0xfbbf24,
    clothPrimaryHex: 0x3b352c,
    clothSecondaryHex: 0x22201c,
    notes: 'Cursed villager / forest undead active in Chapters 1-3.',
  },
  {
    id: 'enemy_forest_demon',
    slotIndex: 11,
    name: 'Forest Demon',
    fileName: 'Forest_Demon.glb',
    category: 'enemy',
    enemyType: 'demon',
    chapters: [4, 7, 9],
    targetHeight: 2.15,
    collisionRadius: 0.58,
    rotationOffsetY: 0,
    aiRole: 'heavy_charger',
    defaultWeapon: 'claw_gauntlet',
    skinToneHex: 0x692323,
    hairColorHex: 0x1a0b0b,
    eyeColorHex: 0xf97316,
    clothPrimaryHex: 0x2b1214,
    clothSecondaryHex: 0x180a0b,
    notes: 'Horned demon summoned in Mansion, Crypt, and Final Night (Chapters 4, 7, 9).',
  },
  {
    id: 'enemy_wandering_ghost',
    slotIndex: 12,
    name: 'Wandering Ghost',
    fileName: 'wandering_ghost.glb',
    category: 'enemy',
    enemyType: 'ghost',
    chapters: [4, 6],
    targetHeight: 1.8,
    collisionRadius: 0.44,
    rotationOffsetY: 0,
    aiRole: 'phase_wraith',
    defaultWeapon: 'none',
    skinToneHex: 0x94a3b8,
    hairColorHex: 0x334155,
    eyeColorHex: 0x67e8f9,
    clothPrimaryHex: 0x475569,
    clothSecondaryHex: 0x1e293b,
    notes: 'Translucent wraith drifting through Mooncrest Mansion and Cemetery.',
  },
  {
    id: 'enemy_possessed_villager',
    slotIndex: 13,
    name: 'Possessed Villager',
    fileName: 'Possessed_Villager.glb',
    category: 'enemy',
    enemyType: 'possessed',
    chapters: [1, 5, 8],
    targetHeight: 1.76,
    collisionRadius: 0.45,
    rotationOffsetY: 0,
    aiRole: 'poltergeist_spasm',
    defaultWeapon: 'iron_knife',
    skinToneHex: 0x8f8378,
    hairColorHex: 0x181512,
    eyeColorHex: 0xef4444,
    clothPrimaryHex: 0x4a3428,
    clothSecondaryHex: 0x261c17,
    notes: 'Possessed cultist disturbing props in Village, Hospital, and Ritual Hall (Chapters 1, 5, 8).',
  },
  {
    id: 'enemy_forest_werewolf',
    slotIndex: 14,
    name: 'Forest Werewolf',
    fileName: 'forest_werewolf.glb',
    category: 'enemy',
    enemyType: 'forest_beast',
    chapters: [2, 8],
    targetHeight: 2.02,
    collisionRadius: 0.56,
    rotationOffsetY: 0,
    aiRole: 'pack_hunter',
    defaultWeapon: 'claw_gauntlet',
    skinToneHex: 0x4b423a,
    hairColorHex: 0x29221c,
    eyeColorHex: 0xfacc15,
    clothPrimaryHex: 0x332b24,
    clothSecondaryHex: 0x1f1a16,
    notes: 'Lycan forest beast hunting by sound in Silent Forest and Ritual Hall.',
  },
  {
    id: 'enemy_haunted_nurse',
    slotIndex: 15,
    name: 'Haunted Nurse',
    fileName: 'Haunted_Nurse.glb',
    category: 'enemy',
    enemyType: 'hospital_creature',
    chapters: [5],
    targetHeight: 1.82,
    collisionRadius: 0.46,
    rotationOffsetY: 0,
    aiRole: 'ward_lurker',
    defaultWeapon: 'bone_saw',
    skinToneHex: 0x9fa8a3,
    hairColorHex: 0x22252a,
    eyeColorHex: 0x2dd4bf,
    clothPrimaryHex: 0x94a39e,
    clothSecondaryHex: 0x475553,
    notes: 'Hospital nurse entity stalking St. Purnima Sanatorium (Chapter 5).',
  },
  {
    id: 'enemy_ritual_guardian',
    slotIndex: 16,
    name: 'Ritual Guardian',
    fileName: 'Ritual_Guardian.glb',
    category: 'enemy',
    enemyType: 'cemetery_guardian',
    chapters: [6, 7],
    targetHeight: 2.05,
    collisionRadius: 0.54,
    rotationOffsetY: 0,
    aiRole: 'gate_sentinel',
    defaultWeapon: 'crypt_halberd',
    skinToneHex: 0x6b7280,
    hairColorHex: 0x1f2937,
    eyeColorHex: 0x60a5fa,
    clothPrimaryHex: 0x374151,
    clothSecondaryHex: 0x1f2937,
    notes: 'Armored guardian defending Ashwood Cemetery & Crypt (Chapters 6-7).',
  },

  // Extended & Alternate Pack Models (7 -> 23 Total Slots)
  {
    id: 'ext_fast_zombie',
    slotIndex: 17,
    name: 'Fast Zombie',
    fileName: 'Fast_Zombie.glb',
    category: 'enemy',
    enemyType: 'zombie',
    chapters: [3],
    targetHeight: 1.76,
    collisionRadius: 0.44,
    rotationOffsetY: 0,
    aiRole: 'fast_flanker',
    defaultWeapon: 'none',
    skinToneHex: 0x6b7a62,
    hairColorHex: 0x1e1c18,
    eyeColorHex: 0xf87171,
    clothPrimaryHex: 0x42362a,
    clothSecondaryHex: 0x241f19,
    notes: 'Fast zombie encountered around Blackwood Cabin (Chapter 3).',
  },
  {
    id: 'ext_mutated_zombie',
    slotIndex: 18,
    name: 'Mutated Zombie',
    fileName: 'Mutated_Zombie.glb',
    category: 'enemy',
    enemyType: 'hospital_creature',
    chapters: [5],
    targetHeight: 1.9,
    collisionRadius: 0.5,
    rotationOffsetY: 0,
    aiRole: 'ward_lurker',
    defaultWeapon: 'bone_saw',
    skinToneHex: 0x73635f,
    hairColorHex: 0x1c1917,
    eyeColorHex: 0xef4444,
    clothPrimaryHex: 0x57534e,
    clothSecondaryHex: 0x292524,
    notes: 'Mutated quarantine patient inside St. Purnima Sanatorium (Chapter 5).',
  },
  {
    id: 'ext_bone_crawler',
    slotIndex: 19,
    name: 'Bone Crawler',
    fileName: 'Bone_Crawler.glb',
    category: 'cryptid',
    enemyType: 'forest_beast',
    chapters: [8],
    targetHeight: 1.68,
    collisionRadius: 0.54,
    rotationOffsetY: 0,
    aiRole: 'pack_hunter',
    defaultWeapon: 'none',
    skinToneHex: 0xb6ab96,
    hairColorHex: 0x1f1d1a,
    eyeColorHex: 0xdc2626,
    clothPrimaryHex: 0x4a4239,
    clothSecondaryHex: 0x26221e,
    notes: 'Crawler prowling the Ritual Pentagram Hall perimeter (Chapter 8).',
  },
  {
    id: 'ext_forest_demon_alt',
    slotIndex: 20,
    name: 'Forest Demon (Alt)',
    fileName: 'Forest_Demon (1).glb',
    category: 'enemy',
    enemyType: 'demon',
    chapters: [8],
    targetHeight: 2.15,
    collisionRadius: 0.58,
    rotationOffsetY: 0,
    aiRole: 'heavy_charger',
    defaultWeapon: 'claw_gauntlet',
    skinToneHex: 0x702424,
    hairColorHex: 0x180909,
    eyeColorHex: 0xfb923c,
    clothPrimaryHex: 0x311417,
    clothSecondaryHex: 0x190b0d,
    notes: 'Ritual Pentagram Hall Demon guardian (Chapter 8).',
  },
  {
    id: 'ext_ritual_guardian_alt',
    slotIndex: 21,
    name: 'Ritual Guardian (Alt)',
    fileName: 'Ritual_Guardian (1).glb',
    category: 'enemy',
    enemyType: 'cemetery_guardian',
    chapters: [6],
    targetHeight: 2.05,
    collisionRadius: 0.54,
    rotationOffsetY: 0,
    aiRole: 'gate_sentinel',
    defaultWeapon: 'crypt_halberd',
    skinToneHex: 0x64748b,
    hairColorHex: 0x1e293b,
    eyeColorHex: 0x38bdf8,
    clothPrimaryHex: 0x334155,
    clothSecondaryHex: 0x1e293b,
    notes: 'Second mausoleum Ritual Guardian in Ashwood Cemetery (Chapter 6).',
  },
  {
    id: 'ext_blood_moon_final_boss',
    slotIndex: 22,
    name: 'Blood Moon Final Boss',
    fileName: 'moon_mother.glb',
    category: 'boss',
    enemyType: 'moon_mother',
    chapters: [9],
    targetHeight: 2.55,
    collisionRadius: 0.72,
    rotationOffsetY: 0,
    aiRole: 'boss_stalker',
    defaultWeapon: 'eclipse_scepter',
    skinToneHex: 0x756c7a,
    hairColorHex: 0x0b090e,
    eyeColorHex: 0xdc2626,
    clothPrimaryHex: 0x380b18,
    clothSecondaryHex: 0x17060c,
    notes: 'Alternate final boss variant inside the Eclipse Sanctum Arena.',
  },
  {
    id: 'ext_cursed_nun',
    slotIndex: 23,
    name: 'Cursed Nun',
    fileName: 'cursed_nun.glb',
    category: 'enemy',
    enemyType: 'possessed',
    chapters: [4, 6],
    targetHeight: 1.74,
    collisionRadius: 0.44,
    rotationOffsetY: 0,
    aiRole: 'poltergeist_spasm',
    defaultWeapon: 'ritual_dagger',
    skinToneHex: 0x999ea6,
    hairColorHex: 0x121318,
    eyeColorHex: 0xef4444,
    clothPrimaryHex: 0x18181f,
    clothSecondaryHex: 0x0d0e12,
    notes: 'Cloistered apparition stalking Mooncrest Mansion & Ashwood Cemetery.',
  },
];

export function resolveCharacterGlbUrl(fileName: string): string {
  const clean = fileName.replace(/^\/+/, '');
  return `${CHARACTER_ASSET_BASE_PATH}${encodeURIComponent(clean)}`;
}

export function getPlayableCharacterGlbSpec(characterId: CharacterId): CharacterGlbSpec {
  return (
    PURNIMA_CHARACTER_MODELS.find((m) => m.playableId === characterId) ??
    PURNIMA_CHARACTER_MODELS[0]
  );
}

export function getEnemyGlbSpec(
  enemyType: EnemyType,
  chapterId?: ChapterId,
  spawnIndex = 0,
): CharacterGlbSpec | undefined {
  const candidates = PURNIMA_CHARACTER_MODELS.filter((m) => m.enemyType === enemyType);
  if (candidates.length === 0) return undefined;
  if (chapterId !== undefined) {
    const chapterMatches = candidates.filter((c) => c.chapters.includes(chapterId));
    if (chapterMatches.length > 0) {
      return chapterMatches[spawnIndex % chapterMatches.length];
    }
  }
  return candidates[0];
}

export function getChapterCharacterSpecs(chapterId: ChapterId): CharacterGlbSpec[] {
  return PURNIMA_CHARACTER_MODELS.filter((m) => m.chapters.includes(chapterId));
}
