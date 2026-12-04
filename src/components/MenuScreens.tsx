import React from 'react';
import { CHAPTERS } from '../data/chapters';
import { PLAYABLE_CHARACTERS } from '../data/characters';
import { THEME_LIST } from '../data/themes';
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
  if (screen === 'splash') {
    return (
      <div
        onClick={() => onNavigate('menu')}
        className="fixed inset-0 z-30 flex flex-col items-center justify-center p-6 cursor-pointer overflow-hidden"
        style={{ background: `radial-gradient(circle at 50% 30%, ${theme.surfaceAlt}, ${theme.bg})` }}
      >
        <AtlasSprite
          sliceKey={theme.backdropSliceKey}
          alt="Purnima Backdrop"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="relative z-10 flex flex-col items-center text-center max-w-2xl">
          <AtlasSprite
            sliceKey="logo_purnima"
            alt="PURNIMA: The Curse of the Blood Moon"
            className="w-72 sm:w-96 h-auto drop-shadow-[0_0_35px_rgba(220,38,38,0.6)]"
          />
          <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-wider mt-4 text-white">
            The Curse of the Blood Moon
          </h1>
          <p className="text-sm sm:text-base text-[var(--purnima-muted)] mt-2 max-w-lg">
            3D Survival Horror Adventure · 9 Chapters · 10 Horror Themes · Android & WebGL
          </p>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onNavigate('menu');
            }}
            className="purnima-btn-primary mt-8 px-8 py-3.5 rounded-lg font-display text-base font-bold tracking-widest"
          >
            ENTER THE NIGHTMARE
          </button>
        </div>
      </div>
    );
  }

  if (screen === 'menu') {
    return (
      <div
        className="fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-8 overflow-y-auto purnima-scroll"
        style={{ background: `radial-gradient(circle at 70% 25%, ${theme.surfaceAlt}, ${theme.bg})` }}
      >
        <AtlasSprite
          sliceKey={theme.backdropSliceKey}
          alt={theme.name}
          className="fixed inset-0 w-full h-full object-cover opacity-28 pointer-events-none"
        />

        {/* Top Bar */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AtlasSprite sliceKey="logo_purnima" alt="Purnima Logo" className="h-14 w-auto" />
            <div>
              <div className="font-display text-xl sm:text-2xl font-bold tracking-wide">PURNIMA</div>
              <div className="text-xs text-[var(--purnima-muted)]">
                Active Theme: {theme.number}. {theme.name}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigate('asset_audit')}
              className="px-3.5 py-2 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] text-xs font-medium hover:border-[var(--purnima-accent)]"
            >
              Asset Audit
            </button>
            <button
              onClick={() => onNavigate('credits')}
              className="px-3.5 py-2 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] text-xs font-medium hover:border-[var(--purnima-accent)]"
            >
              Credits
            </button>
          </div>
        </div>

        {/* Center Hero Split */}
        <div className="relative z-10 my-auto py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center max-w-6xl w-full mx-auto">
          <div className="lg:col-span-6 flex flex-col gap-3">
            <div className="text-xs font-semibold tracking-widest uppercase text-[var(--purnima-accent)]">
              Survival Horror · Kala-Van Valley
            </div>
            <h2 className="font-display text-3xl sm:text-5xl font-bold leading-tight text-white">
              Survive the Blood Moon. Find Mira.
            </h2>
            <p className="text-sm text-[var(--purnima-muted)] leading-relaxed max-w-xl">
              Explore 7 cursed 3D realms—from the Silent Forest and Haunted Mansion to the Abandoned
              Hospital and Blood Moon Ritual Chamber—with dynamic AI monsters and 10 full visual themes.
            </p>

            {/* Atlas Sliced Horror Buttons Row */}
            <div className="flex flex-wrap items-center gap-3 mt-3">
              <button
                onClick={onStartNewGame}
                className="group relative flex items-center gap-2 purnima-btn-primary px-5 py-3 rounded-lg font-display font-bold tracking-wide"
              >
                <AtlasSprite sliceKey="btn_play" alt="Play" className="h-7 w-auto" />
                <span>New Game</span>
              </button>

              {saveState && (
                <button
                  onClick={onContinueGame}
                  className="px-5 py-3 rounded-lg bg-[var(--purnima-surface-alt)] border border-[var(--purnima-accent)] font-display font-bold text-sm hover:brightness-110"
                >
                  Continue (Ch. {saveState.currentChapter})
                </button>
              )}

              <button
                onClick={() => onNavigate('settings')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] hover:border-[var(--purnima-accent)] text-sm font-medium"
              >
                <AtlasSprite sliceKey="btn_settings" alt="Settings" className="h-7 w-auto" />
              </button>

              <button
                onClick={() => onNavigate('shop')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] hover:border-[var(--purnima-accent)] text-sm font-medium"
              >
                <AtlasSprite sliceKey="btn_shop" alt="Shop" className="h-7 w-auto" />
              </button>

              <button
                onClick={() => onNavigate('splash')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] hover:border-[var(--purnima-accent)] text-sm font-medium"
              >
                <AtlasSprite sliceKey="btn_exit" alt="Exit" className="h-7 w-auto" />
              </button>
            </div>

            {/* Quick Sub-Screens */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-2">
              <button
                onClick={() => onNavigate('chapter_select')}
                className="p-3 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] text-left hover:border-[var(--purnima-accent)]"
              >
                <div className="text-xs text-[var(--purnima-muted)]">Campaign</div>
                <div className="font-display text-sm font-bold mt-0.5">9 Chapters</div>
              </button>
              <button
                onClick={() => onNavigate('theme_select')}
                className="p-3 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] text-left hover:border-[var(--purnima-accent)]"
              >
                <div className="text-xs text-[var(--purnima-muted)]">Atmosphere</div>
                <div className="font-display text-sm font-bold mt-0.5">10 Themes</div>
              </button>
              <button
                onClick={() => onNavigate('character_select')}
                className="p-3 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] text-left hover:border-[var(--purnima-accent)]"
              >
                <div className="text-xs text-[var(--purnima-muted)]">Survivor</div>
                <div className="font-display text-sm font-bold mt-0.5 capitalize">{selectedCharacter}</div>
              </button>
              <button
                onClick={() => onNavigate('difficulty_select')}
                className="p-3 rounded-lg bg-[var(--purnima-surface)] border border-[var(--purnima-border)] text-left hover:border-[var(--purnima-accent)]"
              >
                <div className="text-xs text-[var(--purnima-muted)]">Challenge</div>
                <div className="font-display text-sm font-bold mt-0.5 capitalize">{selectedDifficulty}</div>
              </button>
            </div>
          </div>

          {/* Right Cast Showcase */}
          <div className="lg:col-span-6 purnima-panel rounded-xl p-4">
            <div className="text-xs text-[var(--purnima-muted)] mb-2">
              Heroes & Supernatural Threats
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(['char_aarav', 'char_mira', 'char_elder', 'char_bride', 'char_zombie', 'char_clown', 'char_reaper', 'char_werewolf'] as const).map((key) => (
                <div key={key} className="bg-black/50 rounded-lg p-1.5 border border-white/10 flex flex-col items-center">
                  <AtlasSprite sliceKey={key} alt={key} className="h-24 w-auto object-contain" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Navigation Strip from Atlas Sheet 2 */}
        <div className="relative z-10 flex items-center justify-center pt-2">
          <AtlasSprite
            sliceKey="nav_strip"
            alt="Purnima Interface Icons"
            className="h-10 sm:h-12 w-auto object-contain opacity-90"
          />
        </div>
      </div>
    );
  }

  if (screen === 'character_select') {
    return (
      <div className="fixed inset-0 z-30 bg-[var(--purnima-bg)] p-4 sm:p-8 overflow-y-auto purnima-scroll">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold">Select Survivor</h2>
              <p className="text-sm text-[var(--purnima-muted)]">
                Each character carries unique endurance, flashlight efficiency, and starting gear.
              </p>
            </div>
            <button
              onClick={() => onNavigate('menu')}
              className="px-4 py-2 rounded-lg border border-[var(--purnima-border)] text-sm hover:bg-white/5"
            >
              Back
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PLAYABLE_CHARACTERS.map((char) => {
              const active = char.id === selectedCharacter;
              return (
                <button
                  key={char.id}
                  onClick={() => onSelectCharacter(char.id)}
                  className={`purnima-panel rounded-xl p-4 text-left flex gap-4 transition-transform ${
                    active ? 'ring-2 ring-[var(--purnima-accent)] scale-[1.01]' : 'opacity-85 hover:opacity-100'
                  }`}
                >
                  <AtlasSprite
                    sliceKey={char.portraitKey}
                    alt={char.name}
                    className="w-24 h-36 object-contain bg-black/50 rounded-lg border border-white/10 shrink-0"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-bold">{char.name}</h3>
                      {active && (
                        <span className="text-xs font-semibold text-[var(--purnima-accent)]">Selected</span>
                      )}
                    </div>
                    <div className="text-xs text-[var(--purnima-muted)] mt-0.5">{char.role}</div>
                    <p className="text-xs text-[var(--purnima-text)] mt-2 leading-relaxed">
                      {char.description}
                    </p>
                    <div className="grid grid-cols-3 gap-2 mt-3 text-xs font-mono-num">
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
      <div className="fixed inset-0 z-30 bg-[var(--purnima-bg)] p-4 sm:p-8 overflow-y-auto purnima-scroll">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold">10 Global Horror Themes</h2>
              <p className="text-sm text-[var(--purnima-muted)]">
                Themes dynamically transform menus, HUD, 3D fog, moon, lighting, and weather particles.
              </p>
            </div>
            <button
              onClick={() => onNavigate('menu')}
              className="purnima-btn-primary px-5 py-2 rounded-lg text-sm font-semibold"
            >
              Done
            </button>
          </div>

          <AtlasSprite
            sliceKey="banner_themes"
            alt="10 Premium Horror Themes Banner"
            className="w-full h-24 sm:h-32 object-cover rounded-xl border border-[var(--purnima-border)] mb-5"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                    className="w-full h-24 sm:h-28 object-cover rounded-lg mb-2.5"
                  />
                  <div className="flex items-center justify-between">
                    <div className="font-display text-base font-bold">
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
      <div className="fixed inset-0 z-30 bg-[var(--purnima-bg)] p-4 sm:p-8 overflow-y-auto purnima-scroll">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold">Story Chapters (1–9)</h2>
              <p className="text-sm text-[var(--purnima-muted)]">
                All 9 chapters are playable immediately or through story progression.
              </p>
            </div>
            <button
              onClick={() => onNavigate('menu')}
              className="px-4 py-2 rounded-lg border border-[var(--purnima-border)] text-sm"
            >
              Back
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
                    className="w-full h-32 object-cover"
                  />
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs text-[var(--purnima-muted)]">
                        <span>{ch.locationName}</span>
                        <span>{isCompleted ? 'Completed' : isReached ? 'Unlocked' : 'Story Preview'}</span>
                      </div>
                      <h3 className="font-display text-base font-bold mt-1">{ch.title}</h3>
                      <p className="text-xs text-[var(--purnima-muted)] mt-1">{ch.completionHint}</p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectChapter(ch.id);
                        onLaunchSelectedChapter();
                      }}
                      className="purnima-btn-primary mt-4 w-full py-2 rounded-lg text-xs font-bold"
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
      <div className="fixed inset-0 z-30 bg-[var(--purnima-bg)] flex items-center justify-center p-4">
        <div className="purnima-panel rounded-xl max-w-xl w-full p-6">
          <h2 className="font-display text-2xl font-bold mb-4">Select Difficulty</h2>
          <div className="flex flex-col gap-3">
            {diffs.map((d) => (
              <button
                key={d.id}
                onClick={() => onSelectDifficulty(d.id)}
                className={`p-4 rounded-lg border text-left transition-all ${
                  selectedDifficulty === d.id
                    ? 'border-[var(--purnima-accent)] bg-[var(--purnima-surface-alt)]'
                    : 'border-white/10 bg-black/40 hover:border-white/30'
                }`}
              >
                <div className="font-display text-base font-bold">{d.label}</div>
                <div className="text-xs text-[var(--purnima-muted)] mt-1">{d.desc}</div>
              </button>
            ))}
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <button onClick={() => onNavigate('menu')} className="px-4 py-2 rounded-lg border border-white/20 text-sm">
              Back
            </button>
            <button onClick={onLaunchSelectedChapter} className="purnima-btn-primary px-5 py-2 rounded-lg text-sm font-bold">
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
      <div className="fixed inset-0 z-40 bg-[var(--purnima-bg)] flex flex-col items-center justify-center p-6">
        <AtlasSprite
          sliceKey={ch.backdropKey}
          alt={ch.title}
          className="w-full max-w-2xl h-56 object-cover rounded-xl border border-[var(--purnima-border)] mb-6"
        />
        <div className="font-display text-2xl font-bold text-center">{ch.title}</div>
        <div className="text-sm text-[var(--purnima-muted)] mt-1 text-center">{loadingMessage}</div>
        <div className="w-64 h-2 bg-black/60 rounded-full overflow-hidden mt-5 border border-[var(--purnima-border)]">
          <div className="h-full bg-[var(--purnima-accent)] w-4/5 transition-all duration-300" />
        </div>
      </div>
    );
  }

  return null;
};
