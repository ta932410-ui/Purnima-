import * as THREE from 'three';

export const ATLAS_SHEET_1_URL = '/assets/aistudio/Purnima_Horror_Complete_Graphics_Atlas_5f975661.png';
export const ATLAS_SHEET_2_URL = '/assets/aistudio/file_00000000a43c820b9d117002f57b0d9a_b2fabbcb.png';

export interface AtlasSliceDef {
  sheet: 1 | 2;
  x: number;
  y: number;
  w: number;
  h: number;
  chromaKey?: boolean;
  keyThreshold?: number;
}

export const ATLAS_SLICES: Record<string, AtlasSliceDef> = {
  // Sheet 1 - Row 1: Logo & Main Hero/Monster Portraits
  logo_purnima: { sheet: 1, x: 8, y: 6, w: 325, h: 268, chromaKey: true, keyThreshold: 14 },
  char_aarav: { sheet: 1, x: 342, y: 8, w: 138, h: 268, chromaKey: true, keyThreshold: 14 },
  char_mira: { sheet: 1, x: 492, y: 8, w: 145, h: 268, chromaKey: true, keyThreshold: 14 },
  char_elder: { sheet: 1, x: 642, y: 8, w: 155, h: 268, chromaKey: true, keyThreshold: 14 },
  char_bride: { sheet: 1, x: 802, y: 8, w: 138, h: 268, chromaKey: true, keyThreshold: 14 },
  char_zombie: { sheet: 1, x: 944, y: 8, w: 132, h: 268, chromaKey: true, keyThreshold: 14 },
  char_clown: { sheet: 1, x: 1082, y: 8, w: 130, h: 268, chromaKey: true, keyThreshold: 14 },
  char_reaper: { sheet: 1, x: 1218, y: 8, w: 148, h: 268, chromaKey: true, keyThreshold: 14 },
  char_werewolf: { sheet: 1, x: 1372, y: 8, w: 160, h: 268, chromaKey: true, keyThreshold: 14 },

  // Sheet 1 - Row 2: 6 Panoramic Environment Backdrops
  bg_cemetery_blue: { sheet: 1, x: 8, y: 280, w: 252, h: 138 },
  bg_village_street: { sheet: 1, x: 266, y: 280, w: 254, h: 138 },
  bg_forest_hang: { sheet: 1, x: 526, y: 280, w: 254, h: 138 },
  bg_blood_castle: { sheet: 1, x: 786, y: 280, w: 254, h: 138 },
  bg_mansion_hall: { sheet: 1, x: 1046, y: 280, w: 250, h: 138 },
  bg_hospital_ward: { sheet: 1, x: 1302, y: 280, w: 228, h: 138 },

  // Sheet 1 - Row 3: Monster/NPC Sprites & Trees
  sprite_ghost_bride: { sheet: 1, x: 8, y: 424, w: 62, h: 150, chromaKey: true, keyThreshold: 16 },
  sprite_zombie_1: { sheet: 1, x: 74, y: 424, w: 58, h: 150, chromaKey: true, keyThreshold: 16 },
  sprite_zombie_2: { sheet: 1, x: 134, y: 424, w: 58, h: 150, chromaKey: true, keyThreshold: 16 },
  sprite_skeleton: { sheet: 1, x: 196, y: 424, w: 60, h: 150, chromaKey: true, keyThreshold: 16 },
  sprite_flayed: { sheet: 1, x: 262, y: 424, w: 62, h: 150, chromaKey: true, keyThreshold: 16 },
  sprite_nun: { sheet: 1, x: 326, y: 424, w: 64, h: 150, chromaKey: true, keyThreshold: 16 },
  sprite_vampire: { sheet: 1, x: 394, y: 424, w: 72, h: 150, chromaKey: true, keyThreshold: 16 },
  sprite_witch: { sheet: 1, x: 602, y: 424, w: 72, h: 150, chromaKey: true, keyThreshold: 16 },
  sprite_gargoyle: { sheet: 1, x: 682, y: 424, w: 80, h: 150, chromaKey: true, keyThreshold: 16 },
  sprite_spider: { sheet: 1, x: 766, y: 424, w: 106, h: 150, chromaKey: true, keyThreshold: 16 },
  sprite_serpent: { sheet: 1, x: 878, y: 424, w: 92, h: 150, chromaKey: true, keyThreshold: 16 },
  sprite_sheet_ghost: { sheet: 1, x: 974, y: 424, w: 70, h: 150, chromaKey: true, keyThreshold: 16 },
  sprite_ghost_hood: { sheet: 1, x: 1052, y: 424, w: 68, h: 150, chromaKey: true, keyThreshold: 16 },
  tree_twisted: { sheet: 1, x: 1192, y: 424, w: 132, h: 150, chromaKey: true, keyThreshold: 16 },
  tree_pine_dark: { sheet: 1, x: 1326, y: 424, w: 100, h: 150, chromaKey: true, keyThreshold: 16 },
  tree_lush: { sheet: 1, x: 1430, y: 424, w: 100, h: 150, chromaKey: true, keyThreshold: 16 },

  // Sheet 1 - Row 4: Animation Strips & Environmental Props
  anim_aarav_strip: { sheet: 1, x: 12, y: 580, w: 416, h: 95, chromaKey: true, keyThreshold: 16 },
  anim_mira_strip: { sheet: 1, x: 430, y: 580, w: 348, h: 95, chromaKey: true, keyThreshold: 16 },
  prop_tombstone_1: { sheet: 1, x: 822, y: 576, w: 66, h: 100, chromaKey: true, keyThreshold: 16 },
  prop_tombstone_2: { sheet: 1, x: 892, y: 576, w: 62, h: 100, chromaKey: true, keyThreshold: 16 },
  prop_gate_iron: { sheet: 1, x: 1208, y: 580, w: 112, h: 96, chromaKey: true, keyThreshold: 16 },
  prop_well_stone: { sheet: 1, x: 1445, y: 578, w: 86, h: 102, chromaKey: true, keyThreshold: 16 },

  // Sheet 1 - Row 5: UI Buttons & Icons
  btn_play: { sheet: 1, x: 10, y: 682, w: 112, h: 58, chromaKey: true, keyThreshold: 12 },
  btn_settings: { sheet: 1, x: 126, y: 682, w: 136, h: 58, chromaKey: true, keyThreshold: 12 },
  btn_shop: { sheet: 1, x: 268, y: 682, w: 126, h: 58, chromaKey: true, keyThreshold: 12 },
  btn_exit: { sheet: 1, x: 400, y: 682, w: 126, h: 58, chromaKey: true, keyThreshold: 12 },
  icon_play: { sheet: 1, x: 534, y: 682, w: 50, h: 50, chromaKey: true, keyThreshold: 14 },
  icon_pause: { sheet: 1, x: 588, y: 682, w: 50, h: 50, chromaKey: true, keyThreshold: 14 },
  icon_sound: { sheet: 1, x: 642, y: 682, w: 50, h: 50, chromaKey: true, keyThreshold: 14 },
  icon_music: { sheet: 1, x: 696, y: 682, w: 50, h: 50, chromaKey: true, keyThreshold: 14 },
  icon_home: { sheet: 1, x: 750, y: 682, w: 50, h: 50, chromaKey: true, keyThreshold: 14 },
  icon_trophy: { sheet: 1, x: 858, y: 682, w: 50, h: 50, chromaKey: true, keyThreshold: 14 },
  icon_star: { sheet: 1, x: 912, y: 682, w: 50, h: 50, chromaKey: true, keyThreshold: 14 },
  icon_gift: { sheet: 1, x: 966, y: 682, w: 50, h: 50, chromaKey: true, keyThreshold: 14 },
  icon_crown: { sheet: 1, x: 1020, y: 682, w: 50, h: 50, chromaKey: true, keyThreshold: 14 },
  icon_close: { sheet: 1, x: 1074, y: 682, w: 50, h: 50, chromaKey: true, keyThreshold: 14 },
  prop_skulls: { sheet: 1, x: 1134, y: 682, w: 106, h: 66, chromaKey: true, keyThreshold: 14 },

  // Sheet 1 - Row 6: Bars, Weapons, Keys, Potions, Medkit, Scrolls
  bar_health: { sheet: 1, x: 16, y: 746, w: 238, h: 42, chromaKey: true, keyThreshold: 12 },
  bar_stamina: { sheet: 1, x: 16, y: 792, w: 238, h: 40, chromaKey: true, keyThreshold: 12 },
  bar_sanity: { sheet: 1, x: 16, y: 834, w: 238, h: 42, chromaKey: true, keyThreshold: 12 },
  weapon_pistol: { sheet: 1, x: 264, y: 744, w: 72, h: 56, chromaKey: true, keyThreshold: 14 },
  weapon_rifle: { sheet: 1, x: 452, y: 742, w: 184, h: 54, chromaKey: true, keyThreshold: 14 },
  weapon_knife: { sheet: 1, x: 642, y: 742, w: 52, h: 58, chromaKey: true, keyThreshold: 14 },
  weapon_bat: { sheet: 1, x: 752, y: 742, w: 80, h: 58, chromaKey: true, keyThreshold: 14 },
  item_potion_red: { sheet: 1, x: 920, y: 744, w: 38, h: 58, chromaKey: true, keyThreshold: 14 },
  item_potion_blue: { sheet: 1, x: 960, y: 744, w: 40, h: 58, chromaKey: true, keyThreshold: 14 },
  item_potion_green: { sheet: 1, x: 1004, y: 744, w: 46, h: 58, chromaKey: true, keyThreshold: 14 },
  item_potion_purple: { sheet: 1, x: 1064, y: 744, w: 58, h: 58, chromaKey: true, keyThreshold: 14 },
  item_medkit: { sheet: 1, x: 1136, y: 748, w: 66, h: 54, chromaKey: true, keyThreshold: 14 },
  item_chest: { sheet: 1, x: 1210, y: 746, w: 92, h: 66, chromaKey: true, keyThreshold: 14 },
  item_scroll: { sheet: 1, x: 1308, y: 748, w: 56, h: 64, chromaKey: true, keyThreshold: 14 },
  item_lantern: { sheet: 1, x: 542, y: 798, w: 56, h: 82, chromaKey: true, keyThreshold: 14 },
  item_key_gold: { sheet: 1, x: 616, y: 806, w: 42, h: 74, chromaKey: true, keyThreshold: 14 },
  item_key_silver: { sheet: 1, x: 660, y: 806, w: 42, h: 74, chromaKey: true, keyThreshold: 14 },
  item_key_copper: { sheet: 1, x: 704, y: 806, w: 42, h: 74, chromaKey: true, keyThreshold: 14 },
  item_gem_red: { sheet: 1, x: 1280, y: 814, w: 54, h: 66, chromaKey: true, keyThreshold: 14 },
  item_gem_purple: { sheet: 1, x: 1344, y: 814, w: 68, h: 66, chromaKey: true, keyThreshold: 14 },

  // Sheet 1 - Bottom Row: VFX, Blood, Portals, Pentagram, Moon Sky
  vfx_blood_splat: { sheet: 1, x: 12, y: 890, w: 124, h: 124, chromaKey: true, keyThreshold: 14 },
  vfx_blood_hand: { sheet: 1, x: 136, y: 896, w: 80, h: 118, chromaKey: true, keyThreshold: 14 },
  vfx_claw_slash: { sheet: 1, x: 224, y: 892, w: 100, h: 120, chromaKey: true, keyThreshold: 14 },
  vfx_portal_red: { sheet: 1, x: 332, y: 888, w: 100, h: 128, chromaKey: true, keyThreshold: 14 },
  vfx_portal_blue: { sheet: 1, x: 438, y: 888, w: 96, h: 128, chromaKey: true, keyThreshold: 14 },
  vfx_pentagram: { sheet: 1, x: 538, y: 890, w: 112, h: 124, chromaKey: true, keyThreshold: 14 },
  vfx_fire: { sheet: 1, x: 734, y: 888, w: 68, h: 128, chromaKey: true, keyThreshold: 14 },
  vfx_moon_castle: { sheet: 1, x: 1312, y: 886, w: 220, h: 132 },

  // Sheet 2 - Banner & 10 Theme Preview Cards + Bottom Nav Icons
  banner_themes: { sheet: 2, x: 0, y: 0, w: 1536, h: 202 },
  theme_1: { sheet: 2, x: 12, y: 204, w: 744, h: 142 },
  theme_2: { sheet: 2, x: 774, y: 204, w: 748, h: 142 },
  theme_3: { sheet: 2, x: 12, y: 350, w: 744, h: 142 },
  theme_4: { sheet: 2, x: 774, y: 350, w: 748, h: 142 },
  theme_5: { sheet: 2, x: 12, y: 496, w: 744, h: 142 },
  theme_6: { sheet: 2, x: 774, y: 496, w: 748, h: 142 },
  theme_7: { sheet: 2, x: 12, y: 642, w: 744, h: 142 },
  theme_8: { sheet: 2, x: 774, y: 642, w: 748, h: 142 },
  theme_9: { sheet: 2, x: 12, y: 788, w: 744, h: 142 },
  theme_10: { sheet: 2, x: 774, y: 788, w: 748, h: 142 },
  nav_strip: { sheet: 2, x: 12, y: 936, w: 1220, h: 86 },
};

class AtlasManager {
  private sheet1: HTMLImageElement | null = null;
  private sheet2: HTMLImageElement | null = null;
  private dataUrlCache = new Map<string, string>();
  private textureCache = new Map<string, THREE.CanvasTexture>();
  private loadPromise: Promise<void> | null = null;
  public loaded = false;

  public async preload(): Promise<void> {
    if (this.loaded) return;
    if (this.loadPromise) return this.loadPromise;

    this.loadPromise = Promise.all([
      this.loadImage(ATLAS_SHEET_1_URL),
      this.loadImage(ATLAS_SHEET_2_URL),
    ]).then(([img1, img2]) => {
      this.sheet1 = img1;
      this.sheet2 = img2;
      this.loaded = true;
    });

    return this.loadPromise;
  }

  private loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
      img.src = url;
    });
  }

  private drawSliceToCanvas(key: string): HTMLCanvasElement | null {
    const def = ATLAS_SLICES[key];
    if (!def) return null;
    const source = def.sheet === 1 ? this.sheet1 : this.sheet2;
    if (!source) return null;

    const canvas = document.createElement('canvas');
    canvas.width = def.w;
    canvas.height = def.h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(source, def.x, def.y, def.w, def.h, 0, 0, def.w, def.h);

    if (def.chromaKey) {
      const thresh = def.keyThreshold ?? 14;
      const imgData = ctx.getImageData(0, 0, def.w, def.h);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = Math.max(d[i], d[i + 1], d[i + 2]);
        if (lum <= thresh) {
          d[i + 3] = 0;
        } else if (lum < thresh + 14) {
          d[i + 3] = Math.round(((lum - thresh) / 14) * 255);
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }

    return canvas;
  }

  public getSliceDataUrl(key: string): string | null {
    if (!this.loaded) return null;
    const cached = this.dataUrlCache.get(key);
    if (cached) return cached;
    const canvas = this.drawSliceToCanvas(key);
    if (!canvas) return null;
    const url = canvas.toDataURL('image/png');
    this.dataUrlCache.set(key, url);
    return url;
  }

  public getSliceTexture(key: string): THREE.CanvasTexture | null {
    if (!this.loaded) return null;
    const cached = this.textureCache.get(key);
    if (cached) return cached;
    const canvas = this.drawSliceToCanvas(key);
    if (!canvas) return null;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.textureCache.set(key, tex);
    return tex;
  }

  public disposeTextures(): void {
    this.textureCache.forEach((tex) => tex.dispose());
    this.textureCache.clear();
  }
}

export const atlasManager = new AtlasManager();
