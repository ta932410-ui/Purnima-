import React, { useRef, useState } from 'react';
import {
  Backpack,
  Eye,
  EyeOff,
  Flashlight,
  ListChecks,
  Maximize2,
  Minimize2,
  Pause,
  Settings,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ChapterDefinition, GameSettings, HudSnapshot, PuzzleDefinition, StoryDocument } from '../types/game';
import { AtlasSprite } from './AtlasSprite';

interface GameplayHUDProps {
  hud: HudSnapshot;
  chapter: ChapterDefinition;
  settings: GameSettings;
  muted: boolean;
  toast: string | null;
  activeDialogue: Array<{ speaker: string; portraitKey: string; line: string }> | null;
  activeDocument: StoryDocument | null;
  activePuzzle: PuzzleDefinition | null;
  onJoystick: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onSetRun: (run: boolean) => void;
  onJump: () => void;
  onCrouch: () => void;
  onInteract: () => void;
  onFlashlight: () => void;
  onAttack: () => void;
  onPause: () => void;
  onOpenInventory: () => void;
  onOpenObjectives: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onAdvanceDialogue: () => void;
  onCloseDocument: () => void;
  onSolvePuzzle: (attempt: string) => boolean;
  onClosePuzzle: () => void;
}

export const GameplayHUD: React.FC<GameplayHUDProps> = ({
  hud,
  chapter,
  settings,
  muted,
  toast,
  activeDialogue,
  activeDocument,
  activePuzzle,
  onJoystick,
  onLookDelta,
  onSetRun,
  onJump,
  onCrouch,
  onInteract,
  onFlashlight,
  onAttack,
  onPause,
  onOpenInventory,
  onOpenObjectives,
  onOpenSettings,
  onToggleMute,
  onAdvanceDialogue,
  onCloseDocument,
  onSolvePuzzle,
  onClosePuzzle,
}) => {
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const [puzzleInput, setPuzzleInput] = useState('');
  const [puzzleError, setPuzzleError] = useState<string | null>(null);
  const [runningTouch, setRunningTouch] = useState(false);
  const [controlsHidden, setControlsHidden] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore on browsers/iFrames that restrict Fullscreen API
    }
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    joyPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setJoyKnob({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  const updateJoy = (cx: number, cy: number) => {
    const rect = joyBaseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = cx - centerX;
    let dy = cy - centerY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    onJoystick(dx / maxR, dy / maxR);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current === e.pointerId) lookPointerId.current = null;
  };

  const hpPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / hud.maxStamina) * 100));
  const sanPct = Math.max(0, Math.min(100, (hud.sanity / hud.maxSanity) * 100));
  const activeObjective = hud.objectives.find((o) => !o.completed);

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      {/* Low Health / Damage Blood Splatter Vignette */}
      {(hud.damageFlash > 0.05 || hpPct < 35) && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            opacity: Math.min(0.85, hud.damageFlash + (hpPct < 35 ? (35 - hpPct) / 55 : 0)),
            boxShadow: 'inset 0 0 110px rgba(185, 28, 28, 0.85)',
          }}
        >
          <AtlasSprite
            sliceKey="vfx_blood_splat"
            alt="Blood Splatter"
            className="absolute top-2 left-2 w-24 sm:w-28 h-24 sm:h-28 opacity-65"
          />
          <AtlasSprite
            sliceKey="vfx_blood_hand"
            alt="Bloody Handprint"
            className="absolute bottom-6 right-6 w-20 sm:w-24 h-28 sm:h-32 opacity-55"
          />
        </div>
      )}

      {/* Full-Screen Touch Camera Look Surface */}
      <div
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        className="absolute inset-0 pointer-events-auto"
        style={{ touchAction: 'none' }}
      />

      {/* When Mobile Controls Are Hidden -> Unobstructed Full-Screen Mode with Tiny Restore Button */}
      {controlsHidden && (
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 pointer-events-auto z-30">
          <button
            onClick={() => setControlsHidden(false)}
            aria-label="Show Controls"
            className="h-9 px-3 rounded-lg bg-[rgba(10,6,8,0.65)] border border-[var(--purnima-border)] text-xs font-medium flex items-center gap-1.5"
          >
            <Eye className="w-4 h-4" />
            <span>Controls</span>
          </button>
          <button
            onClick={onPause}
            aria-label="Pause"
            className="w-9 h-9 rounded-lg bg-[rgba(10,6,8,0.65)] border border-[var(--purnima-border)] flex items-center justify-center"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Standard HUD (Hidden when controlsHidden is enabled for full screen) */}
      {!controlsHidden && (
        <>
          {/* Top-Left Survival Status Bars (compact on portrait & short landscape screens) */}
          <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 w-40 sm:w-60 pointer-events-none">
            <div className="bg-[rgba(10,6,8,0.82)] border border-[var(--purnima-border)] rounded-lg p-2 flex flex-col gap-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-semibold w-7 text-red-400">HP</span>
                <div className="flex-1 h-2 bg-black/70 rounded overflow-hidden border border-red-900/50">
                  <div className="h-full bg-red-600 transition-all duration-150" style={{ width: `${hpPct}%` }} />
                </div>
                <span className="font-mono-num text-[10px] w-6 text-right">{hud.health}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-semibold w-7 text-emerald-400">STM</span>
                <div className="flex-1 h-1.5 bg-black/70 rounded overflow-hidden border border-emerald-900/50">
                  <div className="h-full bg-emerald-500 transition-all duration-100" style={{ width: `${stamPct}%` }} />
                </div>
                <span className="font-mono-num text-[10px] w-6 text-right">{hud.stamina}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-semibold w-7 text-sky-400">SAN</span>
                <div className="flex-1 h-1.5 bg-black/70 rounded overflow-hidden border border-sky-900/50">
                  <div className="h-full bg-sky-500 transition-all duration-150" style={{ width: `${sanPct}%` }} />
                </div>
                <span className="font-mono-num text-[10px] w-6 text-right">{hud.sanity}</span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-[var(--purnima-muted)] pt-0.5 border-t border-white/10">
                <span className="truncate">{hud.equippedWeaponName}</span>
                <span className="font-mono-num text-amber-300 shrink-0 ml-1">{hud.battery}%</span>
              </div>
            </div>

            <div className="hidden sm:block bg-[rgba(10,6,8,0.78)] border border-[var(--purnima-border)] rounded-lg px-2.5 py-1 text-[11px]">
              <div className="font-display text-[10px] text-[var(--purnima-accent)] tracking-wide">
                {chapter.title}
              </div>
              <div className="text-[var(--purnima-text)] leading-snug truncate">
                {activeObjective ? activeObjective.text : 'Enter Exit Portal'}
              </div>
            </div>
          </div>

          {/* Top-Center Boss Health Bar */}
          {hud.bossHealth !== null && hud.bossMaxHealth !== null && hud.bossName && (
            <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-48 sm:w-80 bg-[rgba(16,4,8,0.88)] border border-red-600/60 rounded-lg px-2.5 py-1.5 pointer-events-none">
              <div className="flex justify-between text-[11px] font-display text-red-300 mb-1">
                <span className="truncate">{hud.bossName}</span>
                <span className="font-mono-num shrink-0 ml-2">{hud.bossHealth}</span>
              </div>
              <div className="h-2 bg-black/80 rounded overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-red-700 to-rose-500"
                  style={{ width: `${Math.max(0, (hud.bossHealth / hud.bossMaxHealth) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Top-Right Compact Action Cluster */}
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 pointer-events-auto">
            <button
              onClick={() => setControlsHidden(true)}
              aria-label="Hide Mobile Controls"
              title="Hide Controls (Full Screen)"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[rgba(12,7,9,0.85)] border border-[var(--purnima-border)] flex items-center justify-center hover:border-[var(--purnima-accent)] active:scale-95"
            >
              <EyeOff className="w-4 h-4" />
            </button>
            <button
              onClick={toggleFullscreen}
              aria-label="Toggle Fullscreen"
              title="Fullscreen"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[rgba(12,7,9,0.85)] border border-[var(--purnima-border)] flex items-center justify-center hover:border-[var(--purnima-accent)] active:scale-95"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onOpenObjectives}
              aria-label="Mission Objectives"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[rgba(12,7,9,0.85)] border border-[var(--purnima-border)] flex items-center justify-center hover:border-[var(--purnima-accent)] active:scale-95"
            >
              <ListChecks className="w-4 h-4" />
            </button>
            <button
              onClick={onOpenInventory}
              aria-label="Inventory"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[rgba(12,7,9,0.85)] border border-[var(--purnima-border)] flex items-center justify-center hover:border-[var(--purnima-accent)] active:scale-95"
            >
              <Backpack className="w-4 h-4" />
            </button>
            <button
              onClick={onToggleMute}
              aria-label="Toggle Mute"
              className="hidden sm:flex w-10 h-10 rounded-lg bg-[rgba(12,7,9,0.85)] border border-[var(--purnima-border)] items-center justify-center hover:border-[var(--purnima-accent)] active:scale-95"
            >
              {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onOpenSettings}
              aria-label="Settings"
              className="hidden sm:flex w-10 h-10 rounded-lg bg-[rgba(12,7,9,0.85)] border border-[var(--purnima-border)] items-center justify-center hover:border-[var(--purnima-accent)] active:scale-95"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              onClick={onPause}
              aria-label="Pause Game"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[var(--purnima-accent)] border border-white/25 text-white flex items-center justify-center active:scale-95"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Left Virtual Touchscreen Joystick */}
          <div
            className={`absolute bottom-3 sm:bottom-5 ${settings.leftHanded ? 'right-3 sm:right-5' : 'left-3 sm:left-5'} pointer-events-auto`}
            style={{ touchAction: 'none' }}
          >
            <div
              ref={joyBaseRef}
              onPointerDown={handleJoyDown}
              onPointerMove={handleJoyMove}
              onPointerUp={handleJoyUp}
              onPointerCancel={handleJoyUp}
              className="w-24 h-24 sm:w-32 sm:h-32 rounded-full bg-[rgba(12,6,8,0.62)] border-2 border-[var(--purnima-border)] relative flex items-center justify-center"
            >
              <div
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[var(--purnima-accent)] border border-white/40 shadow-lg"
                style={{
                  transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
                }}
              />
            </div>
          </div>

          {/* Right Touchscreen Action Cluster */}
          <div
            className={`absolute bottom-3 sm:bottom-5 ${settings.leftHanded ? 'left-3 sm:left-5' : 'right-3 sm:right-5'} grid grid-cols-3 gap-1.5 sm:gap-2 pointer-events-auto`}
          >
            <button
              onPointerDown={() => {
                setRunningTouch(true);
                onSetRun(true);
              }}
              onPointerUp={() => {
                setRunningTouch(false);
                onSetRun(false);
              }}
              onPointerLeave={() => {
                setRunningTouch(false);
                onSetRun(false);
              }}
              className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full border text-[10px] sm:text-[11px] font-bold flex items-center justify-center ${
                runningTouch
                  ? 'bg-[var(--purnima-accent)] border-white text-white'
                  : 'bg-[rgba(12,6,8,0.8)] border-[var(--purnima-border)] text-[var(--purnima-text)]'
              }`}
            >
              RUN
            </button>
            <button
              onClick={onCrouch}
              className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full border text-[9px] sm:text-[10px] font-bold flex items-center justify-center ${
                hud.crouching
                  ? 'bg-[var(--purnima-accent)] border-white text-white'
                  : 'bg-[rgba(12,6,8,0.8)] border-[var(--purnima-border)] text-[var(--purnima-text)]'
              }`}
            >
              CROUCH
            </button>
            <button
              onClick={onFlashlight}
              aria-label="Flashlight"
              className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full border flex items-center justify-center ${
                hud.flashlightOn
                  ? 'bg-amber-600/85 border-amber-300 text-white'
                  : 'bg-[rgba(12,6,8,0.8)] border-[var(--purnima-border)] text-[var(--purnima-text)]'
              }`}
            >
              <Flashlight className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            <button
              onClick={onJump}
              className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[rgba(12,6,8,0.8)] border border-[var(--purnima-border)] text-[10px] sm:text-[11px] font-bold flex items-center justify-center active:scale-95"
            >
              JUMP
            </button>
            <button
              onClick={onInteract}
              className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full border text-[9px] sm:text-[10px] font-bold flex items-center justify-center active:scale-95 ${
                hud.nearestPrompt
                  ? 'bg-amber-600 border-amber-200 text-white'
                  : 'bg-[rgba(12,6,8,0.8)] border-[var(--purnima-border)] text-[var(--purnima-text)]'
              }`}
            >
              USE
            </button>
            <button
              onClick={onAttack}
              aria-label="Attack"
              className="w-11 h-11 sm:w-14 sm:h-14 -mt-0.5 rounded-full bg-[var(--purnima-accent)] border-2 border-white/40 text-white flex items-center justify-center shadow-lg active:scale-90"
            >
              <Swords className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
          </div>
        </>
      )}

      {/* Center Status Prompts / Toast / Hiding Badge */}
      <div className="absolute top-16 sm:top-24 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none">
        {hud.hiding && (
          <div className="bg-[rgba(10,6,8,0.9)] border border-amber-500/60 px-3 py-1 rounded-lg text-xs text-amber-200 flex items-center gap-2 whitespace-nowrap">
            <EyeOff className="w-3.5 h-3.5" />
            <span>Hidden</span>
          </div>
        )}
        {toast && (
          <div className="bg-[rgba(12,6,8,0.92)] border border-[var(--purnima-accent)] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm text-white shadow-lg max-w-[85vw] text-center">
            {toast}
          </div>
        )}
      </div>

      {/* Center-Bottom Context Interact Prompt */}
      {hud.nearestPrompt && !activeDialogue && !activePuzzle && !activeDocument && (
        <div className="absolute bottom-28 sm:bottom-32 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            onClick={onInteract}
            className="purnima-btn-primary px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap"
          >
            {hud.nearestPrompt}
          </button>
        </div>
      )}

      {/* Desktop Keyboard Controls Hint (Hidden on mobile touch screens) */}
      {settings.showControlsHint && !controlsHidden && (
        <div className="hidden lg:block absolute bottom-3 left-1/2 -translate-x-1/2 bg-[rgba(8,4,6,0.75)] border border-white/10 px-3 py-1 rounded text-[11px] text-[var(--purnima-muted)] pointer-events-none whitespace-nowrap">
          WASD Move · Drag Look · Shift Run · C Crouch · Space Jump · F Flashlight · E Interact · J Attack · Esc Pause
        </div>
      )}

      {/* Story Dialogue Overlay */}
      {activeDialogue && activeDialogue.length > 0 && (
        <div className="absolute inset-x-0 bottom-3 px-3 sm:px-4 flex justify-center pointer-events-auto z-40">
          <div className="purnima-panel rounded-xl max-w-2xl w-full p-3 sm:p-4 flex items-center gap-3 sm:gap-4">
            <AtlasSprite
              sliceKey={activeDialogue[0].portraitKey}
              alt={activeDialogue[0].speaker}
              className="w-12 h-16 sm:w-16 sm:h-20 object-contain rounded bg-black/50 border border-[var(--purnima-border)] shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="font-display text-xs sm:text-sm font-bold text-[var(--purnima-accent)]">
                {activeDialogue[0].speaker}
              </div>
              <p className="text-xs sm:text-sm text-[var(--purnima-text)] mt-0.5 leading-relaxed">
                {activeDialogue[0].line}
              </p>
            </div>
            <button
              onClick={onAdvanceDialogue}
              className="purnima-btn-primary px-3.5 py-2 rounded-lg text-xs font-semibold shrink-0"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* Discoverable Document Reader Modal */}
      {activeDocument && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 pointer-events-auto z-50">
          <div className="purnima-panel rounded-xl max-w-lg w-full p-5 sm:p-6 max-h-[88dvh] overflow-y-auto purnima-scroll">
            <div className="flex items-center gap-3 mb-3">
              <AtlasSprite sliceKey="item_scroll" alt="Scroll" className="w-10 h-12 object-contain" />
              <div>
                <h3 className="font-display text-lg font-bold text-[var(--purnima-accent)]">
                  {activeDocument.title}
                </h3>
                <div className="text-xs text-[var(--purnima-muted)]">Author: {activeDocument.author}</div>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-[var(--purnima-text)] bg-black/40 border border-white/10 rounded-lg p-4">
              {activeDocument.body}
            </p>
            <div className="mt-4 flex justify-end">
              <button onClick={onCloseDocument} className="purnima-btn-primary px-5 py-2 rounded-lg text-sm font-semibold">
                Keep Note
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Puzzle Solver Modal */}
      {activePuzzle && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center p-4 pointer-events-auto z-50">
          <div className="purnima-panel rounded-xl max-w-md w-full p-5 sm:p-6 max-h-[88dvh] overflow-y-auto purnima-scroll">
            <h3 className="font-display text-lg font-bold text-[var(--purnima-accent)]">
              {activePuzzle.title}
            </h3>
            <p className="text-sm text-[var(--purnima-text)] mt-2 leading-relaxed">{activePuzzle.prompt}</p>
            <div className="mt-2 text-xs text-amber-300/90">Hint: {activePuzzle.hint}</div>
            <input
              type="text"
              value={puzzleInput}
              onChange={(e) => {
                setPuzzleInput(e.target.value.toUpperCase());
                setPuzzleError(null);
              }}
              placeholder="Enter code or sigil..."
              className="mt-4 w-full px-3 py-2.5 rounded-lg bg-black/70 border border-[var(--purnima-border)] text-center font-mono-num text-lg tracking-widest text-white focus:outline-none focus:border-[var(--purnima-accent)]"
            />
            {puzzleError && <div className="mt-2 text-xs text-red-400">{puzzleError}</div>}
            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={() => {
                  setPuzzleInput('');
                  setPuzzleError(null);
                  onClosePuzzle();
                }}
                className="px-4 py-2 rounded-lg border border-white/20 text-sm hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const ok = onSolvePuzzle(puzzleInput.trim());
                  if (ok) {
                    setPuzzleInput('');
                    setPuzzleError(null);
                  } else {
                    setPuzzleError('Incorrect code or sigil. Check the nearby journal hint.');
                  }
                }}
                className="purnima-btn-primary px-5 py-2 rounded-lg text-sm font-semibold"
              >
                Unlock Seal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
