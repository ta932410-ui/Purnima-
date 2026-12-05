import React, { useRef, useState } from 'react';
import {
  Backpack,
  Eye,
  EyeOff,
  Flashlight,
  Ghost,
  ListChecks,
  Maximize2,
  Minimize2,
  Pause,
  Radar,
  Settings,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useViewportMetrics } from '../hooks/useViewportMetrics';
import {
  ChapterDefinition,
  GameSettings,
  GhostToolId,
  HudSnapshot,
  PuzzleDefinition,
  StoryDocument,
} from '../types/game';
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
  onSelectTool: (tool: GhostToolId) => void;
  onUseTool: () => void;
  onDeployTrap: () => void;
  onTriggerCapture: () => void;
  onPause: () => void;
  onOpenInventory: () => void;
  onOpenObjectives: () => void;
  onOpenSettings: () => void;
  onOpenGhostGallery: () => void;
  onToggleMute: () => void;
  onAdvanceDialogue: () => void;
  onCloseDocument: () => void;
  onSolvePuzzle: (attempt: string) => boolean;
  onClosePuzzle: () => void;
}

const TOOL_BUTTONS: Array<{ id: GhostToolId; label: string }> = [
  { id: 'emf_reader', label: 'EMF' },
  { id: 'ghost_detector', label: 'RADAR' },
  { id: 'uv_flashlight', label: 'UV' },
  { id: 'energy_blaster', label: 'BLAST' },
  { id: 'holy_seal', label: 'SEAL' },
  { id: 'spirit_trap', label: 'TRAP' },
  { id: 'protective_amulet', label: 'WARD' },
];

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
  onSelectTool,
  onUseTool,
  onDeployTrap,
  onTriggerCapture,
  onPause,
  onOpenInventory,
  onOpenObjectives,
  onOpenSettings,
  onOpenGhostGallery,
  onToggleMute,
  onAdvanceDialogue,
  onCloseDocument,
  onSolvePuzzle,
  onClosePuzzle,
}) => {
  const viewport = useViewportMetrics();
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
  const compactHud = viewport.isCompactHeight || viewport.isCompactWidth;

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
      {/* Low Health / Damage Vignette */}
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
            className="absolute top-2 left-2 w-20 sm:w-28 h-20 sm:h-28 opacity-65"
          />
          <AtlasSprite
            sliceKey="vfx_blood_hand"
            alt="Bloody Handprint"
            className="absolute bottom-6 right-6 w-18 sm:w-24 h-24 sm:h-32 opacity-55"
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

      {/* When Mobile Controls Are Hidden -> Unobstructed Full-Screen Mode */}
      {controlsHidden && (
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 pointer-events-auto z-30">
          <button
            onClick={() => setControlsHidden(false)}
            aria-label="Show Controls"
            className="h-9 px-3 rounded-lg purnima-hud-btn text-xs font-medium flex items-center gap-1.5"
          >
            <Eye className="w-4 h-4 text-[var(--purnima-accent)]" />
            <span>Controls</span>
          </button>
          <button
            onClick={onPause}
            aria-label="Pause"
            className="w-9 h-9 rounded-lg purnima-hud-btn flex items-center justify-center"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Standard HUD */}
      {!controlsHidden && (
        <>
          {/* Top-Left Survival Status + EMF & Radar Readout */}
          <div
            className="absolute top-2 left-2 flex flex-col gap-1 pointer-events-none"
            style={{
              width: compactHud ? 'min(182px, 34vw)' : 'min(256px, 28vw)',
              transform: `scale(${viewport.hudScale})`,
              transformOrigin: 'top left',
            }}
          >
            <div className="purnima-hud-glass rounded-xl p-2 flex flex-col gap-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold tracking-wider w-6 text-red-400">HP</span>
                <div className="flex-1 h-2 bg-black/75 rounded-full overflow-hidden border border-red-800/60">
                  <div
                    className="h-full bg-gradient-to-r from-red-700 via-red-500 to-rose-400 transition-all duration-150"
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <span className="font-mono-num text-[10px] w-7 text-right text-red-100">{hud.health}</span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold tracking-wider w-6 text-emerald-400">STM</span>
                <div className="flex-1 h-1.5 bg-black/75 rounded-full overflow-hidden border border-emerald-800/60">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-600 to-teal-400 transition-all duration-100"
                    style={{ width: `${stamPct}%` }}
                  />
                </div>
                <span className="font-mono-num text-[10px] w-7 text-right text-emerald-100">{hud.stamina}</span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold tracking-wider w-6 text-sky-400">SAN</span>
                <div className="flex-1 h-1.5 bg-black/75 rounded-full overflow-hidden border border-sky-800/60">
                  <div
                    className="h-full bg-gradient-to-r from-sky-600 to-cyan-300 transition-all duration-150"
                    style={{ width: `${sanPct}%` }}
                  />
                </div>
                <span className="font-mono-num text-[10px] w-7 text-right text-sky-100">{hud.sanity}</span>
              </div>

              {/* Weapon + Durability + Flashlight */}
              <div className="pt-1 border-t border-white/10 flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="truncate font-medium text-[var(--purnima-text)]">{hud.equippedWeaponName}</span>
                  <span className="font-mono-num text-amber-300 shrink-0 ml-1 flex items-center gap-0.5">
                    <Flashlight className="w-2.5 h-2.5" />
                    {hud.battery}%
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] uppercase text-[var(--purnima-muted)]">DUR</span>
                  <div className="flex-1 h-1 bg-black/75 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-600 to-yellow-400"
                      style={{ width: `${Math.max(0, Math.min(100, hud.equippedWeaponDurability))}%` }}
                    />
                  </div>
                  <span className="font-mono-num text-[9px] text-amber-200">{hud.equippedWeaponDurability}%</span>
                </div>
              </div>

              {/* Ghost Hunting Telemetry: EMF 5-LED Bar + Detector Radar + Tool Energy */}
              <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-2 text-[9px]">
                <div className="flex items-center gap-1">
                  <span className="font-bold text-cyan-300">EMF</span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((lv) => (
                      <span
                        key={lv}
                        className={`w-2 h-2 rounded-sm ${
                          lv <= hud.emfLevel
                            ? lv >= 5
                              ? 'bg-red-500'
                              : lv >= 3
                                ? 'bg-amber-400'
                                : 'bg-emerald-400'
                            : 'bg-white/15'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="font-mono-num text-sky-200 flex items-center gap-1">
                  <Radar className="w-2.5 h-2.5 text-sky-400" />
                  <span>{hud.detectorBearing && hud.detectorDist !== null ? `${hud.detectorBearing} ${hud.detectorDist}m` : 'CLR'}</span>
                </div>
                <div className="font-mono-num text-violet-300">{hud.toolEnergy}%</div>
              </div>
            </div>

            {!viewport.isCompactHeight && (
              <div className="purnima-hud-glass rounded-xl px-2.5 py-1 text-[10px]">
                <div className="font-display text-[var(--purnima-accent)] tracking-wider uppercase truncate">
                  {chapter.title}
                </div>
                <div className="text-[var(--purnima-text)] truncate">
                  {activeObjective ? activeObjective.text : 'Enter Exit Portal'}
                </div>
              </div>
            )}
          </div>

          {/* Top-Center: Boss Bar & Scanned Ghost Target Inspector */}
          <div className="absolute top-2 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none max-w-[36vw]">
            {hud.bossHealth !== null && hud.bossMaxHealth !== null && hud.bossName && (
              <div className="w-44 sm:w-72 purnima-hud-glass border-red-500/70 rounded-xl px-2.5 py-1.5">
                <div className="flex justify-between text-[10px] font-display text-red-200 mb-0.5">
                  <span className="truncate">{hud.bossName}</span>
                  <span className="font-mono-num ml-2">{hud.bossHealth}</span>
                </div>
                <div className="h-1.5 bg-black/80 rounded-full overflow-hidden border border-red-900/60">
                  <div
                    className="h-full bg-gradient-to-r from-red-800 via-red-500 to-rose-400"
                    style={{ width: `${Math.max(0, (hud.bossHealth / hud.bossMaxHealth) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {hud.scannedGhost && (
              <div className="w-44 sm:w-64 purnima-hud-glass border-sky-500/50 rounded-xl px-2.5 py-1.5 text-[10px]">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display font-bold text-sky-200 truncate">{hud.scannedGhost.name}</span>
                  <span className="font-mono-num px-1 py-0.5 rounded bg-black/60 text-amber-300 text-[9px] shrink-0">
                    LVL {hud.scannedGhost.difficultyLevel}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="text-[9px] text-cyan-300">SPIRIT</span>
                  <div className="flex-1 h-1.5 bg-black/80 rounded-full overflow-hidden border border-cyan-800/60">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-500 to-sky-300"
                      style={{ width: `${hud.scannedGhost.spiritEnergyPct}%` }}
                    />
                  </div>
                  <span className="font-mono-num text-[9px] text-cyan-200">{hud.scannedGhost.spiritEnergyPct}%</span>
                </div>
                <div className="flex items-center justify-between mt-0.5 text-[9px] text-[var(--purnima-muted)]">
                  <span>Weak: {hud.scannedGhost.weaknessLabel}</span>
                  <span className={hud.scannedGhost.inTrap ? 'text-emerald-300 font-bold' : ''}>
                    {hud.scannedGhost.inTrap
                      ? 'IN TRAP'
                      : hud.scannedGhost.sealed
                        ? 'SEALED'
                        : hud.scannedGhost.cloaked
                          ? 'CLOAKED'
                          : `EV ${hud.scannedGhost.evidenceCount}`}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Top-Right Compact Action Cluster */}
          <div
            className="absolute top-2 right-2 flex items-center gap-1 pointer-events-auto"
            style={{
              transform: `scale(${viewport.hudScale})`,
              transformOrigin: 'top right',
            }}
          >
            <button
              onClick={onFlashlight}
              aria-label="Toggle Flashlight"
              title="Flashlight"
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center ${
                hud.flashlightOn
                  ? 'bg-amber-600/85 border border-amber-300/80 text-white'
                  : 'purnima-hud-btn text-[var(--purnima-muted)]'
              }`}
            >
              <Flashlight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setControlsHidden(true)}
              aria-label="Hide Mobile Controls"
              title="Hide Controls (Full Screen)"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg purnima-hud-btn flex items-center justify-center"
            >
              <EyeOff className="w-4 h-4" />
            </button>
            <button
              onClick={toggleFullscreen}
              aria-label="Toggle Fullscreen"
              title="Fullscreen"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg purnima-hud-btn flex items-center justify-center"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onOpenGhostGallery}
              aria-label="Ghost Collection"
              title="3D Ghost Collection"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg purnima-hud-btn flex items-center justify-center text-sky-300"
            >
              <Ghost className="w-4 h-4" />
            </button>
            <button
              onClick={onOpenObjectives}
              aria-label="Mission Objectives"
              title="Mission Objectives"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg purnima-hud-btn flex items-center justify-center"
            >
              <ListChecks className="w-4 h-4" />
            </button>
            <button
              onClick={onOpenInventory}
              aria-label="Inventory"
              title="Inventory"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg purnima-hud-btn flex items-center justify-center"
            >
              <Backpack className="w-4 h-4" />
            </button>
            <button
              onClick={onToggleMute}
              aria-label="Toggle Mute"
              className="hidden md:flex w-9 h-9 rounded-lg purnima-hud-btn items-center justify-center"
            >
              {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onOpenSettings}
              aria-label="Settings"
              className="hidden md:flex w-9 h-9 rounded-lg purnima-hud-btn items-center justify-center"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              onClick={onPause}
              aria-label="Pause Game"
              title="Pause"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg purnima-btn-primary flex items-center justify-center"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Left Virtual Touchscreen Joystick */}
          <div
            className={`absolute bottom-2.5 sm:bottom-4 ${settings.leftHanded ? 'right-2.5 sm:right-4' : 'left-2.5 sm:left-4'} pointer-events-auto`}
            style={{
              touchAction: 'none',
              transform: `scale(${viewport.hudScale})`,
              transformOrigin: settings.leftHanded ? 'bottom right' : 'bottom left',
            }}
          >
            <div
              ref={joyBaseRef}
              onPointerDown={handleJoyDown}
              onPointerMove={handleJoyMove}
              onPointerUp={handleJoyUp}
              onPointerCancel={handleJoyUp}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-full purnima-hud-glass border-2 relative flex items-center justify-center"
            >
              <div
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[var(--purnima-accent)] border border-white/50 shadow-[0_0_16px_var(--purnima-glow)]"
                style={{
                  transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
                }}
              />
            </div>
          </div>

          {/* Bottom-Center Ghost Hunting Equipment Selector Strip */}
          {!activeDialogue && (
            <div
              className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 purnima-hud-glass rounded-xl px-1.5 py-1 pointer-events-auto max-w-[44vw] overflow-x-auto purnima-scroll"
              style={{
                transform: `translateX(-50%) scale(${Math.min(1, viewport.hudScale)})`,
                transformOrigin: 'bottom center',
              }}
            >
              {TOOL_BUTTONS.map((tool) => {
                const active = hud.activeTool === tool.id;
                const isOn =
                  (tool.id === 'uv_flashlight' && hud.uvActive) ||
                  (tool.id === 'protective_amulet' && hud.amuletActive) ||
                  (tool.id === 'spirit_trap' && hud.trapDeployed) ||
                  (tool.id === 'holy_seal' && hud.sealActive);
                return (
                  <button
                    key={tool.id}
                    onClick={() => onSelectTool(tool.id)}
                    className={`px-2 py-1 rounded-lg text-[9px] sm:text-[10px] font-bold tracking-wide whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-sky-600 text-white border border-sky-300'
                        : isOn
                          ? 'bg-amber-700/70 text-amber-100 border border-amber-400/60'
                          : 'bg-black/50 text-[var(--purnima-muted)] border border-white/10 hover:text-white'
                    }`}
                  >
                    {tool.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Right Touchscreen Combat & Ghost-Capture Action Cluster */}
          <div
            className={`absolute bottom-2.5 sm:bottom-4 ${settings.leftHanded ? 'left-2.5 sm:left-4' : 'right-2.5 sm:right-4'} grid grid-cols-3 gap-1.5 pointer-events-auto`}
            style={{
              transform: `scale(${viewport.hudScale})`,
              transformOrigin: settings.leftHanded ? 'bottom left' : 'bottom right',
            }}
          >
            <button
              onClick={onUseTool}
              title="Use Selected Ghost Tool (Q)"
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-sky-700/85 border border-sky-300/75 text-white text-[9px] font-bold flex flex-col items-center justify-center"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>TOOL</span>
            </button>
            <button
              onClick={onDeployTrap}
              title="Deploy Spirit Trap (T)"
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full border text-[9px] font-bold flex flex-col items-center justify-center ${
                hud.trapDeployed
                  ? 'bg-amber-600/85 border-amber-200 text-white'
                  : 'purnima-hud-btn text-[var(--purnima-text)]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>TRAP</span>
            </button>
            <button
              onClick={onTriggerCapture}
              title="Capture Weakened Ghost (G)"
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full border text-[8px] font-bold flex flex-col items-center justify-center ${
                hud.trapReadyToCapture
                  ? 'bg-cyan-500 border-white text-slate-950 shadow-[0_0_18px_rgba(34,211,238,0.85)]'
                  : 'purnima-hud-btn text-cyan-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>ORBS</span>
            </button>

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
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full text-[9px] font-bold flex items-center justify-center ${
                runningTouch
                  ? 'purnima-btn-primary border-white text-white'
                  : 'purnima-hud-btn text-[var(--purnima-text)]'
              }`}
            >
              RUN
            </button>
            <button
              onClick={onCrouch}
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full text-[8px] font-bold flex items-center justify-center ${
                hud.crouching
                  ? 'purnima-btn-primary border-white text-white'
                  : 'purnima-hud-btn text-[var(--purnima-text)]'
              }`}
            >
              CROUCH
            </button>
            <button
              onClick={onJump}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full purnima-hud-btn text-[9px] font-bold flex items-center justify-center"
            >
              JUMP
            </button>

            <button
              onClick={onInteract}
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full border text-[9px] font-bold flex items-center justify-center ${
                hud.nearestPrompt
                  ? 'bg-amber-600 border-amber-200 text-white shadow-[0_0_14px_rgba(245,158,11,0.65)]'
                  : 'purnima-hud-btn text-[var(--purnima-text)]'
              }`}
            >
              USE
            </button>
            <button
              onClick={onFlashlight}
              aria-label="Flashlight"
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full border flex items-center justify-center ${
                hud.flashlightOn
                  ? 'bg-amber-600/85 border-amber-300 text-white'
                  : 'purnima-hud-btn text-[var(--purnima-text)]'
              }`}
            >
              <Flashlight className="w-4 h-4" />
            </button>
            <button
              onClick={onAttack}
              aria-label="Attack"
              className="w-11 h-11 sm:w-12 sm:h-12 -mt-0.5 rounded-full purnima-btn-primary border-2 border-white/45 text-white flex items-center justify-center active:scale-90"
            >
              <Swords className="w-5 h-5" />
            </button>
          </div>
        </>
      )}

      {/* Center Status Prompts / Toast / Hiding Badge */}
      <div className="absolute top-14 sm:top-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none">
        {hud.hiding && (
          <div className="purnima-hud-glass border-amber-500/60 px-3 py-1 rounded-lg text-xs text-amber-200 flex items-center gap-2 whitespace-nowrap">
            <EyeOff className="w-3.5 h-3.5" />
            <span>Hidden</span>
          </div>
        )}
        {toast && (
          <div className="purnima-hud-glass border-[var(--purnima-accent)] px-3 py-1 rounded-lg text-xs text-white max-w-[76vw] text-center">
            {toast}
          </div>
        )}
      </div>

      {/* Center-Bottom Context Interact Prompt */}
      {hud.nearestPrompt && !activeDialogue && !activePuzzle && !activeDocument && (
        <div className="absolute bottom-14 sm:bottom-16 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            onClick={onInteract}
            className="purnima-btn-primary px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap"
          >
            {hud.nearestPrompt}
          </button>
        </div>
      )}

      {/* Desktop Keyboard Controls Hint */}
      {settings.showControlsHint && !controlsHidden && !activeDialogue && (
        <div className="hidden xl:block absolute bottom-12 left-1/2 -translate-x-1/2 purnima-hud-glass px-3 py-0.5 rounded-lg text-[10px] text-[var(--purnima-muted)] pointer-events-none whitespace-nowrap">
          WASD Move · 1-7 Tools · Q Use Tool · T Trap · G Capture · F Light · E Interact · J Attack
        </div>
      )}

      {/* Story Dialogue Overlay */}
      {activeDialogue && activeDialogue.length > 0 && (
        <div className="absolute inset-x-0 bottom-2.5 px-3 sm:px-5 flex justify-center pointer-events-auto z-40">
          <div
            key={`${activeDialogue[0].speaker}_${activeDialogue[0].line}`}
            className="purnima-hud-glass purnima-dialogue-enter rounded-xl max-w-2xl w-full p-3 sm:p-4 flex items-center gap-3"
          >
            <div className="relative shrink-0 rounded-lg p-0.5 bg-gradient-to-b from-[var(--purnima-accent)]/60 to-black/80">
              <AtlasSprite
                sliceKey={activeDialogue[0].portraitKey}
                alt={activeDialogue[0].speaker}
                className="w-12 h-14 sm:w-16 sm:h-20 object-contain rounded-md bg-[rgba(8,4,7,0.92)]"
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-xs sm:text-sm font-bold tracking-wider uppercase text-[var(--purnima-accent)]">
                  {activeDialogue[0].speaker}
                </span>
                <span className="h-px flex-1 bg-gradient-to-r from-[var(--purnima-border)] to-transparent" />
              </div>
              <p className="text-xs sm:text-sm text-[var(--purnima-text)] mt-1 leading-relaxed">
                {activeDialogue[0].line}
              </p>
            </div>
            <button
              onClick={onAdvanceDialogue}
              className="purnima-btn-primary px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold shrink-0"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* Discoverable Document Reader Modal */}
      {activeDocument && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 pointer-events-auto z-50">
          <div className="purnima-panel rounded-xl max-w-lg w-full p-5 max-h-[88dvh] overflow-y-auto purnima-scroll">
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
          <div className="purnima-panel rounded-xl max-w-md w-full p-5 max-h-[88dvh] overflow-y-auto purnima-scroll">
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
