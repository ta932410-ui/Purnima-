import { ChapterId, GameSettings, GhostToolId, InventoryItem, SaveState } from '../../types/game';

const SETTINGS_KEY = 'purnima_settings_v1';
const SAVE_KEY = 'purnima_save_v1';

export const STARTER_GHOST_TOOLS: GhostToolId[] = [
  'emf_reader',
  'ghost_detector',
  'uv_flashlight',
  'energy_blaster',
  'holy_seal',
  'spirit_trap',
  'protective_amulet',
  'capture_orb',
];

export const DEFAULT_SETTINGS: GameSettings = {
  themeId: 'blood_moon',
  graphicsQuality: 'high',
  masterVolume: 0.85,
  musicVolume: 0.65,
  sfxVolume: 0.9,
  touchSensitivity: 1.0,
  invertY: false,
  showControlsHint: true,
  leftHanded: false,
};

export function createInitialInventory(startingWeaponId: string): InventoryItem[] {
  const base: InventoryItem[] = [
    {
      id: 'tactical_flashlight',
      name: 'Tactical Flashlight',
      category: 'relic',
      description: 'Essential beam to pierce the Blood Moon fog. Toggle with F or HUD button.',
      quantity: 1,
      iconKey: 'item_lantern',
    },
    {
      id: 'spirit_trap_unit',
      name: 'Spirit Trap & Capture Orb',
      category: 'relic',
      description: 'Deploys containment zone to capture weakened ghosts into the Capture Orb.',
      quantity: 1,
      iconKey: 'vfx_portal_blue',
    },
    {
      id: 'protective_amulet',
      name: 'Protective Amulet',
      category: 'relic',
      description: 'Consecrated ward reducing supernatural health & sanity damage by 40%.',
      quantity: 1,
      iconKey: 'item_gem_purple',
    },
    {
      id: 'first_aid',
      name: 'First Aid Bandage',
      category: 'consumable',
      description: 'Restores +35 Health.',
      quantity: 2,
      iconKey: 'item_medkit',
      healAmount: 35,
    },
    {
      id: 'sanity_elixir',
      name: 'Herbal Calm Vial',
      category: 'consumable',
      description: 'Restores +35 Sanity.',
      quantity: 1,
      iconKey: 'item_potion_blue',
      sanityAmount: 35,
    },
  ];

  if (startingWeaponId === 'sacred_lantern') {
    base.unshift({
      id: 'sacred_lantern',
      name: 'Mira’s Sacred Lantern',
      category: 'weapon',
      description: 'Releases a searing lunar flare that damages nearby spirits.',
      quantity: 1,
      iconKey: 'item_lantern',
      damage: 42,
      range: 5.5,
      equipped: true,
    });
  } else if (startingWeaponId === 'shaman_staff') {
    base.unshift({
      id: 'shaman_staff',
      name: 'Warded Oak Staff',
      category: 'weapon',
      description: 'Ancient blessed staff capable of staggering monsters.',
      quantity: 1,
      iconKey: 'weapon_bat',
      damage: 38,
      range: 3.1,
      equipped: true,
    });
  } else if (startingWeaponId === 'nail_bat') {
    base.unshift({
      id: 'nail_bat',
      name: 'Ranger Nail Bat',
      category: 'weapon',
      description: 'Heavy spiked club with extended reach.',
      quantity: 1,
      iconKey: 'weapon_bat',
      damage: 36,
      range: 2.9,
      equipped: true,
    });
  } else {
    base.unshift({
      id: 'iron_knife',
      name: 'Hunter’s Iron Knife',
      category: 'weapon',
      description: 'Fast close-range survival blade.',
      quantity: 1,
      iconKey: 'weapon_knife',
      damage: 28,
      range: 2.5,
      equipped: true,
    });
  }

  return base;
}

export function createNewSaveState(
  chapter: ChapterId = 1,
  character: SaveState['selectedCharacter'] = 'aarav',
  difficulty: SaveState['difficulty'] = 'normal',
): SaveState {
  const startWeapon =
    character === 'mira'
      ? 'sacred_lantern'
      : character === 'elder'
        ? 'shaman_staff'
        : character === 'survivor'
          ? 'nail_bat'
          : 'iron_knife';

  return {
    version: 2,
    currentChapter: chapter,
    unlockedChapter: chapter,
    selectedCharacter: character,
    difficulty,
    health: character === 'elder' ? 115 : character === 'mira' ? 90 : 100,
    stamina: character === 'survivor' ? 125 : character === 'mira' ? 110 : 100,
    sanity: character === 'elder' ? 135 : character === 'mira' ? 120 : 100,
    battery: 100,
    soulGems: 50,
    ghostCoins: 100,
    xp: 0,
    score: 0,
    unlockedTools: [...STARTER_GHOST_TOOLS],
    capturedGhosts: [],
    inventory: createInitialInventory(startWeapon),
    discoveredDocs: [],
    completedChapters: [],
    unlockedEndings: [],
    checkpointPos: null,
    timestamp: Date.now(),
  };
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSaveState(): SaveState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    if (!parsed || typeof parsed.currentChapter !== 'number') return null;
    return {
      ...createNewSaveState(parsed.currentChapter, parsed.selectedCharacter, parsed.difficulty),
      ...parsed,
      unlockedTools: parsed.unlockedTools?.length ? parsed.unlockedTools : [...STARTER_GHOST_TOOLS],
      capturedGhosts: Array.isArray(parsed.capturedGhosts) ? parsed.capturedGhosts : [],
      ghostCoins: typeof parsed.ghostCoins === 'number' ? parsed.ghostCoins : 100,
      xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
    };
  } catch {
    return null;
  }
}

export function writeSaveState(save: SaveState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...save, timestamp: Date.now() }));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSaveState(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}
