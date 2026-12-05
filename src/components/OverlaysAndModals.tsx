import React, { useEffect, useState } from 'react';
import { ASSET_AUDIT_REGISTRY } from '../data/assetAudit';
import { PURNIMA_CHARACTER_MODELS } from '../data/characterModels';
import { THEME_LIST } from '../data/themes';
import { GlbAuditResult, auditAllCharacterGlbs } from '../game/three/glbLoader';
import {
  ChapterDefinition,
  EndingId,
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  InventoryItem,
  SaveState,
  ScreenState,
  StoryDocument,
} from '../types/game';
import { AtlasSprite } from './AtlasSprite';
import { Character3D } from './Character3D';
import { GhostGalleryModal } from './GhostGalleryModal';

interface OverlaysProps {
  screen: ScreenState;
  chapter: ChapterDefinition;
  hud: HudSnapshot;
  saveState: SaveState;
  settings: GameSettings;
  documents: StoryDocument[];
  ending: EndingId;
  onCloseOverlay: () => void;
  onEquipWeapon: (item: InventoryItem) => void;
  onUseConsumable: (item: InventoryItem) => void;
  onBuyShopItem: (itemId: string, cost: number) => void;
  onUpdateSettings: (next: GameSettings) => void;
  onRestartChapter: () => void;
  onNextChapter: () => void;
  onQuitToMenu: () => void;
}

const MODAL_SAFE_STYLE: React.CSSProperties = {
  paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
  paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
  paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
  paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
};

export const OverlaysAndModals: React.FC<OverlaysProps> = ({
  screen,
  chapter,
  hud,
  saveState,
  settings,
  documents,
  ending,
  onCloseOverlay,
  onEquipWeapon,
  onUseConsumable,
  onBuyShopItem,
  onUpdateSettings,
  onRestartChapter,
  onNextChapter,
  onQuitToMenu,
}) => {
  const [settingsTab, setSettingsTab] = useState<'graphics' | 'audio' | 'controls' | 'themes'>('graphics');
  const [glbAudit, setGlbAudit] = useState<GlbAuditResult[]>([]);
  const [glbAuditing, setGlbAuditing] = useState(false);
  const [glbAuditProgress, setGlbAuditProgress] = useState(0);
  const [previewGlbId, setPreviewGlbId] = useState<string>(PURNIMA_CHARACTER_MODELS[0].id);

  useEffect(() => {
    if (screen !== 'asset_audit') return;
    let cancelled = false;
    setGlbAuditing(true);
    setGlbAuditProgress(0);
    auditAllCharacterGlbs(PURNIMA_CHARACTER_MODELS, (done, total) => {
      if (!cancelled) setGlbAuditProgress(Math.round((done / total) * 100));
    })
      .then((res) => {
        if (!cancelled) setGlbAudit(res);
      })
      .finally(() => {
        if (!cancelled) setGlbAuditing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [screen]);

  if (screen === 'ghost_collection') {
    return (
      <GhostGalleryModal
        capturedGhosts={saveState.capturedGhosts ?? []}
        xp={saveState.xp ?? 0}
        ghostCoins={saveState.ghostCoins ?? 0}
        onClose={onCloseOverlay}
      />
    );
  }

  if (screen === 'inventory') {
    return (
      <div className="fixed inset-0 z-40 bg-black/85 flex items-center justify-center p-3 sm:p-4 overflow-hidden" style={MODAL_SAFE_STYLE}>
        <div className="purnima-panel rounded-xl max-w-3xl w-full max-h-[90dvh] flex flex-col p-4 sm:p-5">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold">Survivor Inventory & Gear</h2>
              <div className="text-[11px] sm:text-xs text-[var(--purnima-muted)] font-mono-num">
                Soul Gems: {saveState.soulGems} · Ghost Coins: {saveState.ghostCoins} · XP: {saveState.xp} · Captured: {saveState.capturedGhosts.length}/12
              </div>
            </div>
            <button onClick={onCloseOverlay} className="px-4 py-1.5 rounded-lg border border-white/20 text-xs sm:text-sm">
              Resume
            </button>
          </div>

          <div className="overflow-y-auto purnima-scroll mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {saveState.inventory.map((item) => (
              <div
                key={item.id}
                className="bg-black/45 border border-white/10 rounded-lg p-2.5 flex items-center gap-3"
              >
                <AtlasSprite
                  sliceKey={item.iconKey}
                  alt={item.name}
                  className="w-11 h-11 object-contain shrink-0 bg-black/40 rounded p-1"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-xs sm:text-sm font-semibold truncate">
                    {item.name} {item.quantity > 1 ? `×${item.quantity}` : ''}
                  </div>
                  <div className="text-[11px] text-[var(--purnima-muted)] line-clamp-2">{item.description}</div>
                </div>
                {item.category === 'weapon' && (
                  <button
                    onClick={() => onEquipWeapon(item)}
                    className={`px-3 py-1.5 rounded text-xs font-semibold shrink-0 ${
                      item.equipped
                        ? 'bg-emerald-700 text-white'
                        : 'purnima-btn-primary'
                    }`}
                  >
                    {item.equipped ? 'Equipped' : 'Equip'}
                  </button>
                )}
                {item.category === 'consumable' && (
                  <button
                    onClick={() => onUseConsumable(item)}
                    className="purnima-btn-primary px-3 py-1.5 rounded text-xs font-semibold shrink-0"
                  >
                    Use
                  </button>
                )}
              </div>
            ))}
          </div>

          {documents.length > 0 && (
            <div className="mt-3 pt-3 border-t border-white/10">
              <div className="text-xs font-semibold text-[var(--purnima-accent)] mb-1.5">
                Collected Story Documents ({documents.length})
              </div>
              <div className="flex flex-col gap-1.5 max-h-28 overflow-y-auto purnima-scroll">
                {documents.map((d) => (
                  <div key={d.id} className="text-xs bg-black/40 rounded p-2 border border-white/10">
                    <span className="font-semibold text-white">{d.title}</span> — {d.body}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (screen === 'shop') {
    const shopItems = [
      { id: 'first_aid', name: 'First Aid Kit', desc: 'Restores +40 Health.', cost: 25, iconKey: 'item_medkit' },
      { id: 'sanity_elixir', name: 'Lunar Calm Vial', desc: 'Restores +40 Sanity.', cost: 25, iconKey: 'item_potion_blue' },
      { id: 'battery_pack', name: 'Flashlight & Tool Cell', desc: 'Recharges +50% Battery & Tool Energy.', cost: 20, iconKey: 'item_lantern' },
      { id: 'hunter_rifle', name: 'Sanatorium Carbine', desc: 'High-power ranged rifle (62 DMG).', cost: 90, iconKey: 'weapon_rifle' },
    ];
    return (
      <div className="fixed inset-0 z-40 bg-black/85 flex items-center justify-center p-3 sm:p-4 overflow-hidden" style={MODAL_SAFE_STYLE}>
        <div className="purnima-panel rounded-xl max-w-2xl w-full max-h-[90dvh] overflow-y-auto purnima-scroll p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">Occult Supply Shop</h2>
              <div className="text-xs text-amber-300 font-mono-num">
                Soul Gems: {saveState.soulGems} · Ghost Coins: {saveState.ghostCoins}
              </div>
            </div>
            <button onClick={onCloseOverlay} className="px-4 py-1.5 rounded-lg border border-white/20 text-xs sm:text-sm">
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {shopItems.map((si) => (
              <div key={si.id} className="bg-black/45 border border-white/10 rounded-lg p-3 flex items-center gap-3">
                <AtlasSprite sliceKey={si.iconKey} alt={si.name} className="w-11 h-11 object-contain shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm">{si.name}</div>
                  <div className="text-xs text-[var(--purnima-muted)]">{si.desc}</div>
                </div>
                <button
                  disabled={saveState.soulGems < si.cost}
                  onClick={() => onBuyShopItem(si.id, si.cost)}
                  className="purnima-btn-primary disabled:opacity-40 px-3 py-1.5 rounded text-xs font-bold shrink-0"
                >
                  {si.cost} Gems
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'objectives') {
    return (
      <div className="fixed inset-0 z-40 bg-black/85 flex items-center justify-center p-3 sm:p-4 overflow-hidden" style={MODAL_SAFE_STYLE}>
        <div className="purnima-panel rounded-xl max-w-lg w-full max-h-[90dvh] overflow-y-auto purnima-scroll p-4 sm:p-6">
          <h2 className="font-display text-lg sm:text-xl font-bold">{chapter.title}</h2>
          <p className="text-xs text-[var(--purnima-muted)] mt-1">{chapter.locationName} · {chapter.subtitle}</p>
          <div className="mt-3 flex flex-col gap-2">
            {hud.objectives.map((o) => (
              <div
                key={o.id}
                className={`p-2.5 rounded-lg border text-xs sm:text-sm flex items-center justify-between ${
                  o.completed
                    ? 'border-emerald-700/60 bg-emerald-950/30 text-emerald-200'
                    : 'border-white/10 bg-black/40'
                }`}
              >
                <span>{o.text}</span>
                <span className="text-xs font-semibold shrink-0 ml-2">
                  {o.completed ? 'Done' : 'Active'}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 text-xs text-amber-300/90 bg-black/40 p-2.5 rounded border border-amber-500/20">
            Hint: {chapter.completionHint}
          </div>
          <div className="mt-4 flex justify-end">
            <button onClick={onCloseOverlay} className="purnima-btn-primary px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold">
              Resume
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'settings') {
    return (
      <div className="fixed inset-0 z-40 bg-black/85 flex items-center justify-center p-3 sm:p-4 overflow-hidden" style={MODAL_SAFE_STYLE}>
        <div className="purnima-panel rounded-xl max-w-2xl w-full max-h-[90dvh] flex flex-col p-4 sm:p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-xl sm:text-2xl font-bold">Settings</h2>
            <button onClick={onCloseOverlay} className="purnima-btn-primary px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold">
              Save & Close
            </button>
          </div>

          <div className="flex gap-2 border-b border-white/10 pb-2.5 mb-3 overflow-x-auto">
            {(['graphics', 'audio', 'controls', 'themes'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setSettingsTab(tab)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap ${
                  settingsTab === tab ? 'bg-[var(--purnima-accent)] text-white' : 'bg-black/40 text-[var(--purnima-muted)]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="overflow-y-auto purnima-scroll flex-1 space-y-3">
            {settingsTab === 'graphics' && (
              <div>
                <label className="block text-sm font-semibold mb-2">Android & WebGL Quality Preset</label>
                <div className="grid grid-cols-3 gap-3">
                  {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      onClick={() => onUpdateSettings({ ...settings, graphicsQuality: q })}
                      className={`py-2.5 rounded-lg border text-sm font-semibold capitalize ${
                        settings.graphicsQuality === q
                          ? 'border-[var(--purnima-accent)] bg-[var(--purnima-surface-alt)]'
                          : 'border-white/15 bg-black/40'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[var(--purnima-muted)] mt-2">
                  Adjusts shadow map rendering, pixel ratio scaling, particle count, and foliage density.
                </p>
              </div>
            )}

            {settingsTab === 'audio' && (
              <div className="space-y-3">
                {[
                  { key: 'masterVolume' as const, label: 'Master Volume' },
                  { key: 'musicVolume' as const, label: 'Horror Ambience & Music' },
                  { key: 'sfxVolume' as const, label: 'SFX, Footsteps & Ghost Tools' },
                ].map((row) => (
                  <div key={row.key}>
                    <div className="flex justify-between text-xs sm:text-sm mb-1">
                      <span>{row.label}</span>
                      <span className="font-mono-num">{Math.round(settings[row.key] * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings[row.key]}
                      onChange={(e) => onUpdateSettings({ ...settings, [row.key]: Number(e.target.value) })}
                      className="w-full accent-[var(--purnima-accent)]"
                    />
                  </div>
                ))}
              </div>
            )}

            {settingsTab === 'controls' && (
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs sm:text-sm mb-1">
                    <span>Camera Touch Sensitivity</span>
                    <span className="font-mono-num">{settings.touchSensitivity.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.1}
                    value={settings.touchSensitivity}
                    onChange={(e) => onUpdateSettings({ ...settings, touchSensitivity: Number(e.target.value) })}
                    className="w-full accent-[var(--purnima-accent)]"
                  />
                </div>
                <label className="flex items-center justify-between p-2.5 rounded-lg bg-black/40 border border-white/10">
                  <span className="text-xs sm:text-sm">Invert Camera Y-Axis</span>
                  <input
                    type="checkbox"
                    checked={settings.invertY}
                    onChange={(e) => onUpdateSettings({ ...settings, invertY: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between p-2.5 rounded-lg bg-black/40 border border-white/10">
                  <span className="text-xs sm:text-sm">Left-Handed Joystick Layout</span>
                  <input
                    type="checkbox"
                    checked={settings.leftHanded}
                    onChange={(e) => onUpdateSettings({ ...settings, leftHanded: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between p-2.5 rounded-lg bg-black/40 border border-white/10">
                  <span className="text-xs sm:text-sm">Show Desktop Controls Hint</span>
                  <input
                    type="checkbox"
                    checked={settings.showControlsHint}
                    onChange={(e) => onUpdateSettings({ ...settings, showControlsHint: e.target.checked })}
                  />
                </label>
              </div>
            )}

            {settingsTab === 'themes' && (
              <div className="grid grid-cols-2 gap-2.5">
                {THEME_LIST.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => onUpdateSettings({ ...settings, themeId: t.id })}
                    className={`p-2.5 rounded-lg border text-left text-xs ${
                      settings.themeId === t.id
                        ? 'border-[var(--purnima-accent)] bg-[var(--purnima-surface-alt)]'
                        : 'border-white/15 bg-black/40'
                    }`}
                  >
                    <div className="font-display font-bold">{t.number}. {t.name}</div>
                    <div className="text-[var(--purnima-muted)] truncate">{t.subtitle}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'paused') {
    return (
      <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4" style={MODAL_SAFE_STYLE}>
        <div className="purnima-panel rounded-xl max-w-sm w-full p-5 text-center space-y-2.5">
          <h2 className="font-display text-xl sm:text-2xl font-bold">Game Paused</h2>
          <p className="text-xs text-[var(--purnima-muted)]">{chapter.title}</p>
          <button onClick={onCloseOverlay} className="purnima-btn-primary w-full py-2.5 rounded-lg text-sm font-semibold">
            Resume Game
          </button>
          <button onClick={onRestartChapter} className="w-full py-2 rounded-lg border border-white/20 text-xs sm:text-sm">
            Restart Chapter
          </button>
          <button onClick={onQuitToMenu} className="w-full py-2 rounded-lg border border-red-500/40 text-red-300 text-xs sm:text-sm">
            Save & Main Menu
          </button>
        </div>
      </div>
    );
  }

  if (screen === 'gameover') {
    return (
      <div className="fixed inset-0 z-40 bg-black/90 flex items-center justify-center p-4" style={MODAL_SAFE_STYLE}>
        <div className="purnima-panel rounded-xl max-w-md w-full p-6 text-center">
          <AtlasSprite sliceKey="vfx_blood_splat" alt="Blood" className="w-20 h-20 mx-auto opacity-85" />
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-red-500 mt-2">Claimed by the Blood Moon</h2>
          <p className="text-xs sm:text-sm text-[var(--purnima-muted)] mt-2">
            The creatures of {chapter.locationName} overwhelmed you. Your checkpoint remains ready.
          </p>
          <div className="mt-5 flex flex-col gap-2.5">
            <button onClick={onRestartChapter} className="purnima-btn-primary py-2.5 rounded-lg text-sm font-bold">
              Retry {chapter.title}
            </button>
            <button onClick={onQuitToMenu} className="py-2 rounded-lg border border-white/20 text-xs sm:text-sm">
              Return to Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'victory') {
    const isFinal = chapter.id === 9;
    const endingText =
      ending === 'ritual_broken'
        ? 'Ending I — Dawn Over Kala-Van: With sanity intact and the Moon Mother banished, Aarav and Mira step out of the crypt into pale morning light.'
        : ending === 'blood_sacrifice'
          ? 'Ending II — The Scarlet Price: You shattered the eclipse seal at the edge of madness, saving Mira while carrying the Moon Mother’s mark.'
          : 'Ending III — Eternal Eclipse: Though the Moon Mother fell, the dark forest remembers your name.';

    return (
      <div className="fixed inset-0 z-40 bg-black/90 flex items-center justify-center p-4" style={MODAL_SAFE_STYLE}>
        <div className="purnima-panel rounded-xl max-w-lg w-full p-6 text-center">
          <AtlasSprite sliceKey="icon_trophy" alt="Victory" className="w-14 h-14 mx-auto mb-2" />
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-amber-300">
            {isFinal ? 'The Curse Is Broken' : `${chapter.title} Complete`}
          </h2>
          <p className="text-xs sm:text-sm text-[var(--purnima-text)] mt-2 leading-relaxed">
            {isFinal ? endingText : 'You survived the encounter and unsealed the passage deeper into the valley.'}
          </p>
          <div className="mt-3 text-xs font-mono-num text-[var(--purnima-muted)]">
            Score: {saveState.score} · XP: {saveState.xp} · Ghost Coins: {saveState.ghostCoins} · Soul Gems Earned: +35
          </div>
          <div className="mt-5 flex flex-col sm:flex-row gap-2.5 justify-center">
            {!isFinal && (
              <button onClick={onNextChapter} className="purnima-btn-primary px-5 py-2.5 rounded-lg text-sm font-bold">
                Continue to Chapter {chapter.id + 1}
              </button>
            )}
            <button onClick={onQuitToMenu} className="px-5 py-2.5 rounded-lg border border-white/25 text-xs sm:text-sm font-semibold">
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'credits') {
    return (
      <div className="fixed inset-0 z-40 bg-[var(--purnima-bg)] flex items-center justify-center p-4" style={MODAL_SAFE_STYLE}>
        <div className="purnima-panel rounded-xl max-w-lg w-full p-5 sm:p-6 text-center space-y-3">
          <img src="/assets/purnima-logo.png" alt="Purnima" className="h-20 w-auto mx-auto object-contain" />
          <h2 className="font-display text-xl sm:text-2xl font-bold">PURNIMA: The Curse of the Blood Moon</h2>
          <p className="text-xs sm:text-sm text-[var(--purnima-muted)] leading-relaxed">
            A complete 3D survival horror & ghost-hunting experience powered by React, TypeScript, Three.js WebGL,
            procedural Web Audio synthesis, 10 global horror themes, and Capacitor Android landscape packaging.
          </p>
          <div className="text-xs text-[var(--purnima-text)] pt-2 border-t border-white/10">
            Characters: Aarav · Mira · Elder Kael · Riya · Moon Mother & 11 Supernatural Entities
          </div>
          <button onClick={onCloseOverlay} className="purnima-btn-primary px-6 py-2 rounded-lg text-xs sm:text-sm font-bold mt-2">
            Back to Menu
          </button>
        </div>
      </div>
    );
  }

  if (screen === 'asset_audit') {
    const foundGlbCount = glbAudit.filter((r) => r.exists).length;
    const missingGlbCount = glbAudit.filter((r) => !r.exists).length;

    return (
      <div className="fixed inset-0 z-40 bg-[var(--purnima-bg)] overflow-y-auto overflow-x-hidden purnima-scroll" style={MODAL_SAFE_STYLE}>
        <div className="max-w-5xl mx-auto purnima-panel rounded-xl p-4 sm:p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">Asset Implementation Audit</h2>
              <p className="text-xs text-[var(--purnima-muted)]">
                Verification register of graphics atlases, real `.glb` character imports (`public/assets/characters/`), 3D world assets, and Android configs.
              </p>
            </div>
            <button onClick={onCloseOverlay} className="purnima-btn-primary px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold">
              Close
            </button>
          </div>

          {/* Real 23-Model GLB Character Directory Audit + Character3D Preview */}
          <div className="rounded-xl border border-white/10 bg-black/45 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  3D Character GLB Import Status (23 Models · `public/assets/characters/`)
                </h3>
                <div className="text-xs text-[var(--purnima-muted)]">
                  {glbAuditing
                    ? `Scanning GLB assets via GLTFLoader (${glbAuditProgress}%)...`
                    : `Found: ${foundGlbCount} / ${PURNIMA_CHARACTER_MODELS.length} · Missing: ${missingGlbCount}`}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 max-h-72 overflow-y-auto purnima-scroll border border-white/10 rounded-lg">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-[#12090d]">
                    <tr className="border-b border-white/15 text-[var(--purnima-muted)]">
                      <th className="py-2 px-2">#</th>
                      <th className="py-2 px-2">Character</th>
                      <th className="py-2 px-2">GLB Filename</th>
                      <th className="py-2 px-2">Chapters</th>
                      <th className="py-2 px-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PURNIMA_CHARACTER_MODELS.map((spec) => {
                      const entry = glbAudit.find((a) => a.spec.id === spec.id);
                      const isSelected = previewGlbId === spec.id;
                      return (
                        <tr
                          key={spec.id}
                          onClick={() => setPreviewGlbId(spec.id)}
                          className={`border-b border-white/5 cursor-pointer ${
                            isSelected ? 'bg-red-950/40' : 'hover:bg-white/5'
                          }`}
                        >
                          <td className="py-1.5 px-2 font-mono-num text-zinc-400">{spec.slotIndex}</td>
                          <td className="py-1.5 px-2 font-semibold text-white">{spec.name}</td>
                          <td className="py-1.5 px-2 font-mono-num text-[11px] text-sky-200">{spec.fileName}</td>
                          <td className="py-1.5 px-2 font-mono-num text-[11px] text-zinc-300">
                            {spec.chapters.join(',')}
                          </td>
                          <td className="py-1.5 px-2 whitespace-nowrap">
                            {!entry ? (
                              <span className="text-sky-300">Checking...</span>
                            ) : entry.exists ? (
                              <span className="text-emerald-400 font-semibold">
                                Loaded ({Math.round(entry.byteLength / 1024)} KB)
                              </span>
                            ) : (
                              <span className="text-amber-400 font-semibold">Missing</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="lg:col-span-5">
                <Character3D modelIdOrFileName={previewGlbId} className="w-full h-72" />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-[var(--purnima-muted)]">
                  <th className="py-2 pr-3">Asset Name</th>
                  <th className="py-2 px-2">Source</th>
                  <th className="py-2 px-2">Imported</th>
                  <th className="py-2 px-2">Implemented</th>
                  <th className="py-2 px-2">Visible in Game</th>
                  <th className="py-2 px-2">Tested</th>
                </tr>
              </thead>
              <tbody>
                {ASSET_AUDIT_REGISTRY.map((a) => (
                  <tr key={a.id} className="border-b border-white/5">
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-white">{a.name}</div>
                      <div className="text-[11px] text-[var(--purnima-muted)]">{a.notes}</div>
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap">{a.source}</td>
                    <td className="py-2.5 px-2 text-emerald-400">{a.imported ? 'Yes' : 'No'}</td>
                    <td className="py-2.5 px-2 text-emerald-400">{a.implemented ? 'Yes' : 'No'}</td>
                    <td className="py-2.5 px-2 text-emerald-400">{a.visibleInGame ? 'Yes' : 'No'}</td>
                    <td className="py-2.5 px-2 text-emerald-400">{a.tested ? 'Yes' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
