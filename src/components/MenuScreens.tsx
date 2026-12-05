import React from 'react';
import { CHAPTERS } from '../data/chapters';
import { PLAYABLE_CHARACTERS } from '../data/characters';
import { THEME_LIST } from '../data/themes';
import { useViewportMetrics } from '../hooks/useViewportMetrics';
import {
  ChapterId,
  CharacterId,
  Difficulty,
  SaveState,
  ScreenState,
  ThemeConfig,
  ThemeId,
} from '../types/game';
import { AtlasSprite } from './AtlasSprite';

interface MenuScreensProps {
  screen: ScreenState;
  theme: ThemeConfig;
  saveState: SaveState | null;
  selectedCharacter: CharacterId;
  selectedChapter: ChapterId;
  selectedDifficulty: Difficulty;
  loadingMessage: string;
  onNavigate: (s: ScreenState) => void;
  onStartNewGame: () => void;
  onContinueGame: () => void;
  onSelectCharacter: (id: CharacterId) => void;
  onSelectTheme: (id: ThemeId) => void;
  onSelectChapter: (id: ChapterId) => void;
  onSelectDifficulty: (d: Difficulty) => void;
  onLaunchSelectedChapter: () => void;
}

const SAFE_AREA_STYLE: React.CSSProperties = {
  paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
  paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
  paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
  paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
};

export const MenuScreens: React.FC<MenuScreensProps> = ({
  screen,
  theme,
  saveState,
  selectedCharacter,
  selectedChapter,
  selectedDifficulty,
  loadingMessage,
  onNavigate,
  onStartNewGame,
  onContinueGame,
  onSelectCharacter,
  onSelectTheme,
  onSelectChapter,
  onSelectDifficulty,
  onLaunchSelectedChapter,
}) => {
  const viewport = useViewportMetrics();

  if (screen === 'splash') {
    return (
      <div
        onClick={() => onNavigate('menu')}
        className="fixed inset-0 z-30 flex flex-col items-center justify-center p-4 sm:p-6 cursor-pointer overflow-hidden"
        style={{
          ...SAFE_AREA_STYLE,
          background: `radial-gradient(circle at 50% 30%, ${theme.surfaceAlt}, ${theme.bg})`,
        }}
      >
        <AtlasSprite
          sliceKey={theme.backdropSliceKey}
          alt="Purnima Backdrop"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="relative z-10 flex flex-col items-center text-center max-w-2xl px-2">
          <img
            src="/assets/purnima-logo.png"
            alt="PURNIMA: The Curse of the Blood Moon"
            className={`${viewport.isCompactHeight ? 'w-56' : 'w-72 sm:w-[26rem]'} h-auto object-contain drop-shadow-[0_0_32px_rgba(220,38,38,0.65)]`}
          />
          <p className="text-xs sm:text-sm text-[var(--purnima-muted)] mt-3 max-w-lg">
            3D Survival Horror & Ghost Capture · 9 Chapters · 10 Themes · Landscape Mobile & WebGL
          </p>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onNavigate('menu');
            }}
            className={`purnima-btn-primary ${viewport.isCompactHeight ? 'mt-4 px-6 py-2.5 text-sm' : 'mt-7 px-8 py-3.5 text-base'} rounded-lg font-display font-bold tracking-widest`}
          >
            ENTER THE NIGHTMARE
          </button>
        </div>
      </div>
    );
  }

  if (screen === 'menu') {
    const capturedCount = saveState?.capturedGhosts?.length ?? 0;
    return (
      <div
        className="fixed inset-0 z-30 flex flex-col justify-between overflow-y-auto overflow-x-hidden purnima-scroll"
        style={{
          ...SAFE_AREA_STYLE,
          background: `radial-gradient(circle at 70% 25%, ${theme.surfaceAlt}, ${theme.bg})`,
        }}
      >
        <AtlasSprite
          sliceKey={theme.backdropSliceKey}
          alt={theme.name}
          className="fixed inset-0 w-full h-full object-cover opacity-24 pointer-events-none"
        />

        {/* Top Bar */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 sm:gap-4 max-w-6xl w-full mx-auto">
          <div className="flex items-center gap-3">
            <img
              src="/assets/purnima-logo.png"
              alt="PURNIMA"
              className="h-10 sm:h-14 w-auto object-contain drop-shadow-[0_0_16px_rgba(220,38,38,0.5)]"
            />
            <div className="hidden sm:block">
              <div className="text-[11px] text-[var(--purnima-muted)]">
                Theme: {theme.number}. {theme.name}
              </div>
              {saveState && (
                <div className="text-[11px] font-mono-num text-amber-300/90">
                  XP {saveState.xp} · Coins {saveState.ghostCoins} · Captured {capturedCount}/12
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => onNavigate('ghost_collection')}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-[var(--purnima-surface)] border border-sky-500/45 text-xs font-medium text-sky-200 hover:border-sky-400"
            >
              Ghosts ({capturedCount}/12)
            </button>
            <button
              onClick={() => onNavigate('asset_audit')}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] text-xs font-medium hover:border-[var(--purnima-accent)]"
            >
              Asset Audit
            </button>
            <button
              onClick={() => onNavigate('credits')}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] text-xs font-medium hover:border-[var(--purnima-accent)]"
            >
              Credits
            </button>
          </div>
        </div>

        {/* Center Hero Split (Adapts cleanly across 16:9, 18:9, 19.5:9, 20:9) */}
        <div
          className={`relative z-10 my-auto ${viewport.isCompactHeight ? 'py-2 gap-3' : 'py-5 gap-6'} grid ${
            viewport.isLandscape ? 'grid-cols-12' : 'grid-cols-1'
          } items-center max-w-6xl w-full mx-auto`}
        >
          <div className={`${viewport.isLandscape ? 'col-span-7' : ''} flex flex-col gap-2.5`}>
            <div className="text-[11px] font-semibold tracking-widest uppercase text-[var(--purnima-accent)]">
              Survival Horror · Kala-Van Valley
            </div>
            <h2
              className={`font-display font-bold leading-tight text-white ${
                viewport.isCompactHeight ? 'text-xl sm:text-3xl' : 'text-2xl sm:text-4xl lg:text-5xl'
              }`}
            >
              Survive the Blood Moon. Hunt & Capture the Curse.
            </h2>
            <p className="text-xs sm:text-sm text-[var(--purnima-muted)] leading-relaxed max-w-xl line-clamp-2">
              Track paranormal signatures with EMF & UV gear, weaken ghosts with Holy Seals & Energy Blasters,
              and trap entities inside Capture Orbs across 9 3D chapters.
            </p>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 mt-1">
              <button
                onClick={onStartNewGame}
                className="flex items-center gap-2 purnima-btn-primary px-4 py-2 sm:px-5 sm:py-2.5 rounded-lg font-display font-bold text-xs sm:text-sm tracking-wide"
              >
                <AtlasSprite sliceKey="btn_play" alt="Play" className="h-5 sm:h-6 w-auto" />
                <span>New Game</span>
              </button>

              {saveState && (
                <button
                  onClick={onContinueGame}
                  className="px-4 py-2 sm:px-5 sm:py-2.5 rounded-lg bg-[var(--purnima-surface-alt)] border border-[var(--purnima-accent)] font-display font-bold text-xs sm:text-sm hover:brightness-110"
                >
                  Continue (Ch. {saveState.currentChapter})
                </button>
              )}

              <button
                onClick={() => onNavigate('settings')}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] hover:border-[var(--purnima-accent)] text-xs font-medium"
              >
                <AtlasSprite sliceKey="btn_settings" alt="Settings" className="h-5 sm:h-6 w-auto" />
              </button>

              <button
                onClick={() => onNavigate('shop')}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] hover:border-[var(--purnima-accent)] text-xs font-medium"
              >
                <AtlasSprite sliceKey="btn_shop" alt="Shop" className="h-5 sm:h-6 w-auto" />
              </button>
            </div>

            {/* Quick Sub-Screens */}
            <div className="grid grid-cols-4 gap-2 mt-1">
              <button
                onClick={() => onNavigate('chapter_select')}
                className="p-2 sm:p-2.5 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] text-left hover:border-[var(--purnima-accent)]"
              >
                <div className="text-[10px] text-[var(--purnima-muted)]">Campaign</div>
                <div className="font-display text-xs sm:text-sm font-bold truncate">9 Chapters</div>
              </button>
              <button
                onClick={() => onNavigate('theme_select')}
                className="p-2 sm:p-2.5 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] text-left hover:border-[var(--purnima-accent)]"
              >
                <div className="text-[10px] text-[var(--purnima-muted)]">Atmosphere</div>
                <div className="font-display text-xs sm:text-sm font-bold truncate">10 Themes</div>
              </button>
              <button
                onClick={() => onNavigate('character_select')}
                className="p-2 sm:p-2.5 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] text-left hover:border-[var(--purnima-accent)]"
              >
                <div className="text-[10px] text-[var(--purnima-muted)]">Survivor</div>
                <div className="font-display text-xs sm:text-sm font-bold capitalize truncate">{selectedCharacter}</div>
              </button>
              <button
                onClick={() => onNavigate('difficulty_select')}
                className="p-2 sm:p-2.5 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] text-left hover:border-[var(--purnima-accent)]"
              >
                <div className="text-[10px] text-[var(--purnima-muted)]">Challenge</div>
                <div className="font-display text-xs sm:text-sm font-bold capitalize truncate">{selectedDifficulty}</div>
              </button>
            </div>
          </div>

          {/* Right Cast Showcase */}
          <div className={`${viewport.isLandscape ? 'col-span-5' : ''} purnima-panel rounded-xl p-2.5 sm:p-4`}>
            <div className="text-[11px] text-[var(--purnima-muted)] mb-1.5">
              Survivors & Supernatural Entities
            </div>
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              {(['char_aarav', 'char_mira', 'char_elder', 'char_bride', 'char_zombie', 'char_clown', 'char_reaper', 'char_werewolf'] as const).map((key) => (
                <div key={key} className="bg-black/50 rounded-lg p-1 border border-white/10 flex flex-col items-center">
                  <AtlasSprite
                    sliceKey={key}
                    alt={key}
                    className={`${viewport.isCompactHeight ? 'h-12' : 'h-16 sm:h-22'} w-auto object-contain`}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Navigation Strip */}
        <div className="relative z-10 flex items-center justify-center pt-1">
          <AtlasSprite
            sliceKey="nav_strip"
            alt="Purnima Interface Icons"
            className="h-7 sm:h-10 w-auto object-contain opacity-90"
          />
        </div>
      </div>
    );
  }

  if (screen === 'character_select') {
    return (
      <div
        className="fixed inset-0 z-30 bg-[var(--purnima-bg)] overflow-y-auto overflow-x-hidden purnima-scroll"
        style={SAFE_AREA_STYLE}
      >
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-xl sm:text-3xl font-bold">Select Survivor</h2>
              <p className="text-xs sm:text-sm text-[var(--purnima-muted)]">
                Each character features a custom 3D model, endurance stats, and starting weapon.
              </p>
            </div>
            <button
              onClick={() => onNavigate('menu')}
              className="px-4 py-2 rounded-lg border border-[var(--purnima-border)] text-xs sm:text-sm hover:bg-white/5"
            >
              Back
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {PLAYABLE_CHARACTERS.map((char) => {
              const active = char.id === selectedCharacter;
              return (
                <button
                  key={char.id}
                  onClick={() => onSelectCharacter(char.id)}
                  className={`purnima-panel rounded-xl p-3 sm:p-4 text-left flex gap-3 sm:gap-4 transition-transform ${
                    active ? 'ring-2 ring-[var(--purnima-accent)] scale-[1.01]' : 'opacity-85 hover:opacity-100'
                  }`}
                >
                  <AtlasSprite
                    sliceKey={char.portraitKey}
                    alt={char.name}
                    className="w-20 h-28 sm:w-24 sm:h-36 object-contain bg-black/50 rounded-lg border border-white/10 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-base sm:text-lg font-bold">{char.name}</h3>
                      {active && (
                        <span className="text-xs font-semibold text-[var(--purnima-accent)]">Selected</span>
                      )}
                    </div>
                    <div className="text-xs text-[var(--purnima-muted)] mt-0.5">{char.role}</div>
                    <p className="text-xs text-[var(--purnima-text)] mt-1.5 leading-relaxed">
                      {char.description}
                    </p>
                    <div className="grid grid-cols-3 gap-1.5 mt-2.5 text-[11px] font-mono-num">
                      <div className="bg-black/40 rounded px-2 py-1">HP {char.healthMax}</div>
                      <div className="bg-black/40 rounded px-2 py-1">STM {char.staminaMax}</div>
                      <div className="bg-black/40 rounded px-2 py-1">SAN {char.sanityMax}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'theme_select') {
    return (
      <div
        className="fixed inset-0 z-30 bg-[var(--purnima-bg)] overflow-y-auto overflow-x-hidden purnima-scroll"
        style={SAFE_AREA_STYLE}
      >
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-xl sm:text-3xl font-bold">10 Global Horror Themes</h2>
              <p className="text-xs sm:text-sm text-[var(--purnima-muted)]">
                Themes transform menus, HUD, 3D fog, moon, lighting, and weather particles.
              </p>
            </div>
            <button
              onClick={() => onNavigate('menu')}
              className="purnima-btn-primary px-4 sm:px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold"
            >
              Done
            </button>
          </div>

          <AtlasSprite
            sliceKey="banner_themes"
            alt="10 Premium Horror Themes Banner"
            className="w-full h-20 sm:h-32 object-cover rounded-xl border border-[var(--purnima-border)] mb-4"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {THEME_LIST.map((t) => {
              const active = t.id === theme.id;
              return (
                <button
                  key={t.id}
                  onClick={() => onSelectTheme(t.id)}
                  className={`purnima-panel rounded-xl p-3 text-left transition-all ${
                    active ? 'ring-2 ring-[var(--purnima-accent)]' : 'opacity-85 hover:opacity-100'
                  }`}
                >
                  <AtlasSprite
                    sliceKey={t.themeCardSliceKey}
                    alt={t.name}
                    className="w-full h-22 sm:h-28 object-cover rounded-lg mb-2"
                  />
                  <div className="flex items-center justify-between">
                    <div className="font-display text-sm sm:text-base font-bold">
                      {t.number}. {t.name}
                    </div>
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded"
                      style={{ backgroundColor: t.accent, color: '#fff' }}
                    >
                      {active ? 'Active' : 'Apply'}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--purnima-muted)] mt-1">{t.description}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'chapter_select') {
    const unlocked = saveState?.unlockedChapter ?? 9;
    return (
      <div
        className="fixed inset-0 z-30 bg-[var(--purnima-bg)] overflow-y-auto overflow-x-hidden purnima-scroll"
        style={SAFE_AREA_STYLE}
      >
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-xl sm:text-3xl font-bold">Story Chapters (1–9)</h2>
              <p className="text-xs sm:text-sm text-[var(--purnima-muted)]">
                All 9 chapters are playable immediately or through story progression.
              </p>
            </div>
            <button
              onClick={() => onNavigate('menu')}
              className="px-4 py-2 rounded-lg border border-[var(--purnima-border)] text-xs sm:text-sm"
            >
              Back
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {CHAPTERS.map((ch) => {
              const isSelected = ch.id === selectedChapter;
              const isCompleted = saveState?.completedChapters.includes(ch.id);
              const isReached = ch.id <= unlocked;
              return (
                <div
                  key={ch.id}
                  onClick={() => onSelectChapter(ch.id)}
                  className={`purnima-panel rounded-xl overflow-hidden cursor-pointer flex flex-col ${
                    isSelected ? 'ring-2 ring-[var(--purnima-accent)]' : ''
                  }`}
                >
                  <AtlasSprite
                    sliceKey={ch.backdropKey}
                    alt={ch.title}
                    className="w-full h-28 sm:h-32 object-cover"
                  />
                  <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs text-[var(--purnima-muted)]">
                        <span>{ch.locationName}</span>
                        <span>{isCompleted ? 'Completed' : isReached ? 'Unlocked' : 'Preview'}</span>
                      </div>
                      <h3 className="font-display text-sm sm:text-base font-bold mt-1">{ch.title}</h3>
                      <p className="text-xs text-[var(--purnima-muted)] mt-1">{ch.completionHint}</p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectChapter(ch.id);
                        onLaunchSelectedChapter();
                      }}
                      className="purnima-btn-primary mt-3 w-full py-2 rounded-lg text-xs font-bold"
                    >
                      Play Chapter {ch.id}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'difficulty_select') {
    const diffs: Array<{ id: Difficulty; label: string; desc: string }> = [
      { id: 'easy', label: 'Easy', desc: 'Reduced monster health and damage. Ideal for story exploration.' },
      { id: 'normal', label: 'Normal', desc: 'Balanced survival horror tension and resource scarcity.' },
      { id: 'hard', label: 'Hard', desc: 'Aggressive monster pursuit, sharper senses, +35% enemy damage.' },
      { id: 'nightmare', label: 'Nightmare', desc: 'Relentless Blood Moon hunters, +65% enemy health and lethal attacks.' },
    ];
    return (
      <div
        className="fixed inset-0 z-30 bg-[var(--purnima-bg)] flex items-center justify-center overflow-y-auto overflow-x-hidden purnima-scroll"
        style={SAFE_AREA_STYLE}
      >
        <div className="purnima-panel rounded-xl max-w-xl w-full p-4 sm:p-6">
          <h2 className="font-display text-xl sm:text-2xl font-bold mb-3">Select Difficulty</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {diffs.map((d) => (
              <button
                key={d.id}
                onClick={() => onSelectDifficulty(d.id)}
                className={`p-3 rounded-lg border text-left transition-all ${
                  selectedDifficulty === d.id
                    ? 'border-[var(--purnima-accent)] bg-[var(--purnima-surface-alt)]'
                    : 'border-white/10 bg-black/40 hover:border-white/30'
                }`}
              >
                <div className="font-display text-sm sm:text-base font-bold">{d.label}</div>
                <div className="text-xs text-[var(--purnima-muted)] mt-1">{d.desc}</div>
              </button>
            ))}
          </div>
          <div className="mt-4 flex justify-end gap-3">
            <button onClick={() => onNavigate('menu')} className="px-4 py-2 rounded-lg border border-white/20 text-xs sm:text-sm">
              Back
            </button>
            <button onClick={onLaunchSelectedChapter} className="purnima-btn-primary px-5 py-2 rounded-lg text-xs sm:text-sm font-bold">
              Begin Chapter {selectedChapter}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'loading') {
    const ch = CHAPTERS.find((c) => c.id === selectedChapter) ?? CHAPTERS[0];
    return (
      <div
        className="fixed inset-0 z-40 bg-[var(--purnima-bg)] flex flex-col items-center justify-center p-4 sm:p-6"
        style={SAFE_AREA_STYLE}
      >
        <img
          src="/assets/purnima-logo.png"
          alt="PURNIMA"
          className="h-14 sm:h-20 w-auto object-contain mb-3 drop-shadow-[0_0_24px_rgba(220,38,38,0.65)]"
        />
        <AtlasSprite
          sliceKey={ch.backdropKey}
          alt={ch.title}
          className={`w-full max-w-xl ${viewport.isCompactHeight ? 'h-28' : 'h-40 sm:h-52'} object-cover rounded-xl border border-[var(--purnima-border)] mb-4`}
        />
        <div className="font-display text-lg sm:text-2xl font-bold text-center">{ch.title}</div>
        <div className="text-xs sm:text-sm text-[var(--purnima-muted)] mt-1 text-center">{loadingMessage}</div>
        <div className="w-60 h-2 bg-black/60 rounded-full overflow-hidden mt-4 border border-[var(--purnima-border)]">
          <div className="h-full bg-[var(--purnima-accent)] w-4/5 transition-all duration-300" />
        </div>
      </div>
    );
  }

  return null;
};
