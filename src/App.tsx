import { useCallback, useEffect, useRef, useState } from 'react';
import { GameplayHUD } from './components/GameplayHUD';
import { MenuScreens } from './components/MenuScreens';
import { OverlaysAndModals } from './components/OverlaysAndModals';
import { getChapterById } from './data/chapters';
import { HORROR_THEMES } from './data/themes';
import { atlasManager } from './game/assets/atlasManager';
import { soundEngine } from './game/audio/soundEngine';
import {
  STARTER_GHOST_TOOLS,
  createNewSaveState,
  loadSaveState,
  loadSettings,
  saveSettings,
  writeSaveState,
} from './game/save/storage';
import { PurnimaEngine } from './game/three/PurnimaEngine';
import {
  CapturedGhostRecord,
  ChapterId,
  CharacterId,
  Difficulty,
  EndingId,
  GameSettings,
  HudSnapshot,
  InventoryItem,
  PuzzleDefinition,
  SaveState,
  ScreenState,
  StoryDocument,
  ThemeId,
} from './types/game';
import { applyThemeCssVariables } from './data/themes';

const INITIAL_HUD: HudSnapshot = {
  health: 100,
  maxHealth: 100,
  stamina: 100,
  maxStamina: 100,
  sanity: 100,
  maxSanity: 100,
  battery: 100,
  flashlightOn: true,
  crouching: false,
  hiding: false,
  nearestPrompt: null,
  nearestTargetId: null,
  nearestTargetType: null,
  objectives: [],
  dangerLevel: 0,
  equippedWeaponName: 'Hunter’s Iron Knife',
  equippedWeaponDurability: 100,
  activeTool: 'emf_reader',
  unlockedTools: [...STARTER_GHOST_TOOLS],
  toolEnergy: 100,
  emfLevel: 1,
  detectorBearing: null,
  detectorDist: null,
  trapDeployed: false,
  trapReadyToCapture: false,
  sealActive: false,
  amuletActive: false,
  uvActive: false,
  scannedGhost: null,
  playerX: 0,
  playerZ: 22,
  damageFlash: 0,
  bossHealth: null,
  bossMaxHealth: null,
  bossName: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PurnimaEngine | null>(null);

  const [atlasesReady, setAtlasesReady] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [saveState, setSaveState] = useState<SaveState | null>(() => loadSaveState());
  const [screen, setScreen] = useState<ScreenState>('splash');
  const [returnScreen, setReturnScreen] = useState<ScreenState>('menu');
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterId>(
    () => loadSaveState()?.selectedCharacter ?? 'aarav',
  );
  const [selectedChapter, setSelectedChapter] = useState<ChapterId>(
    () => loadSaveState()?.currentChapter ?? 1,
  );
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>(
    () => loadSaveState()?.difficulty ?? 'normal',
  );

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [loadingMsg, setLoadingMsg] = useState('Summoning the Blood Moon forest...');
  const [activeDialogue, setActiveDialogue] = useState<
    Array<{ speaker: string; portraitKey: string; line: string }> | null
  >(null);
  const [activeDocument, setActiveDocument] = useState<StoryDocument | null>(null);
  const [activePuzzle, setActivePuzzle] = useState<PuzzleDefinition | null>(null);
  const [discoveredDocs, setDiscoveredDocs] = useState<StoryDocument[]>([]);
  const [ending, setEnding] = useState<EndingId>('ritual_broken');

  const activeTheme = HORROR_THEMES[settings.themeId];
  const currentChapter = getChapterById(selectedChapter);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Apply active theme CSS vars & sound settings immediately
  useEffect(() => {
    applyThemeCssVariables(activeTheme);
    saveSettings(settings);
    soundEngine.updateSettings(settings);
    engineRef.current?.applyTheme(activeTheme);
    engineRef.current?.updateSettings(settings);
  }, [settings, activeTheme]);

  // Preload both provided PNG atlases before showing UI sprites
  useEffect(() => {
    atlasManager
      .preload()
      .catch(() => undefined)
      .finally(() => setAtlasesReady(true));
  }, []);

  // Stable refs for engine callbacks so WebGL canvas never remounts
  const saveRef = useRef(saveState);
  saveRef.current = saveState;
  const chapterRef = useRef(currentChapter);
  chapterRef.current = currentChapter;
  const hudRef = useRef(hud);
  hudRef.current = hud;

  // Mount Three.js WebGL engine once atlases are ready
  useEffect(() => {
    if (!atlasesReady || !canvasMountRef.current || engineRef.current) return;

    const engine = new PurnimaEngine(
      canvasMountRef.current,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onCollectiblePicked: (col) => {
          setSaveState((prev) => {
            const base = prev ?? createNewSaveState(chapterRef.current.id, selectedCharacter, selectedDifficulty);
            const existing = base.inventory.find((i) => i.id === col.itemId);
            const nextInv = existing
              ? base.inventory.map((i) => (i.id === col.itemId ? { ...i, quantity: i.quantity + 1 } : i))
              : [
                  ...base.inventory,
                  {
                    id: col.itemId,
                    name: col.name,
                    category: col.category,
                    description: col.description,
                    quantity: 1,
                    iconKey: col.iconKey,
                    damage: col.damage,
                    range: col.range,
                    healAmount: col.healAmount,
                    sanityAmount: col.sanityAmount,
                    batteryAmount: col.batteryAmount,
                  },
                ];
            const next: SaveState = {
              ...base,
              soulGems: base.soulGems + 15,
              score: base.score + 100,
              inventory: nextInv,
            };
            writeSaveState(next);
            return next;
          });
          showToast(`Collected ${col.name} (+15 Soul Gems)`);
        },
        onDocumentOpened: (doc) => {
          setActiveDocument(doc);
          setDiscoveredDocs((prev) => (prev.some((d) => d.id === doc.id) ? prev : [...prev, doc]));
          engineRef.current?.setPaused(true);
        },
        onPuzzleRequested: (puzzle) => {
          setActivePuzzle(puzzle);
          engineRef.current?.setPaused(true);
        },
        onChapterCompleted: () => {
          const ch = chapterRef.current;
          const curHud = hudRef.current;
          if (ch.id === 9) {
            const chosenEnding: EndingId =
              curHud.sanity >= 60 ? 'ritual_broken' : curHud.sanity >= 25 ? 'blood_sacrifice' : 'eternal_eclipse';
            setEnding(chosenEnding);
          }
          setSaveState((prev) => {
            const base = prev ?? createNewSaveState(ch.id, selectedCharacter, selectedDifficulty);
            const nextCh = Math.min(9, ch.id + 1) as ChapterId;
            const completed = base.completedChapters.includes(ch.id)
              ? base.completedChapters
              : [...base.completedChapters, ch.id];
            const next: SaveState = {
              ...base,
              currentChapter: nextCh,
              unlockedChapter: Math.max(base.unlockedChapter, nextCh) as ChapterId,
              completedChapters: completed,
              soulGems: base.soulGems + 35,
              score: base.score + 500,
              health: curHud.health,
              stamina: curHud.stamina,
              sanity: curHud.sanity,
              battery: curHud.battery,
            };
            writeSaveState(next);
            return next;
          });
          engineRef.current?.setPaused(true);
          setScreen('victory');
        },
        onPlayerDied: () => {
          engineRef.current?.setPaused(true);
          setScreen('gameover');
        },
        onEnemyDefeated: () => {
          setSaveState((prev) => {
            if (!prev) return prev;
            const next = { ...prev, soulGems: prev.soulGems + 20, score: prev.score + 200 };
            writeSaveState(next);
            return next;
          });
        },
        onGhostCaptured: (record: CapturedGhostRecord) => {
          setSaveState((prev) => {
            const base = prev ?? createNewSaveState(chapterRef.current.id, selectedCharacter, selectedDifficulty);
            const alreadyCaptured = base.capturedGhosts.some((g) => g.type === record.type);
            const nextCaptured = alreadyCaptured
              ? base.capturedGhosts.map((g) => (g.type === record.type ? record : g))
              : [...base.capturedGhosts, record];
            const next: SaveState = {
              ...base,
              capturedGhosts: nextCaptured,
              xp: base.xp + 120,
              ghostCoins: base.ghostCoins + 45,
              soulGems: base.soulGems + 25,
              score: base.score + 350,
            };
            writeSaveState(next);
            return next;
          });
          showToast(`Captured ${record.name}! (+120 XP, +45 Ghost Coins)`);
        },
        onEvidenceDiscovered: (label: string) => {
          setSaveState((prev) => {
            const base = prev ?? createNewSaveState(chapterRef.current.id, selectedCharacter, selectedDifficulty);
            const next: SaveState = {
              ...base,
              xp: base.xp + 35,
              ghostCoins: base.ghostCoins + 15,
              score: base.score + 75,
            };
            writeSaveState(next);
            return next;
          });
          showToast(`Evidence Discovered: ${label} (+35 XP)`);
        },
        onShowToast: showToast,
      },
      settings,
      activeTheme,
    );

    engine.setPaused(true);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [atlasesReady]);

  // Pause/unpause engine automatically based on screen & open modals
  useEffect(() => {
    const isInteractiveGameplay =
      screen === 'playing' && !activeDialogue && !activeDocument && !activePuzzle;
    engineRef.current?.setPaused(!isInteractiveGameplay);
  }, [screen, activeDialogue, activeDocument, activePuzzle]);

  // Esc key toggles pause during gameplay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (screen === 'playing' && !activeDialogue && !activeDocument && !activePuzzle) {
          setScreen('paused');
        } else if (screen === 'paused') {
          setScreen('playing');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, activeDialogue, activeDocument, activePuzzle]);

  const launchChapter = useCallback(
    (chId: ChapterId, charId: CharacterId, diff: Difficulty, activeSave: SaveState) => {
      soundEngine.init();
      const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      if (isTouchDevice && !document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => undefined);
      }
      const ch = getChapterById(chId);
      setSelectedChapter(chId);
      setLoadingMsg(`Generating ${ch.locationName} (${ch.subtitle})...`);
      setScreen('loading');

      window.setTimeout(() => {
        const equipped =
          activeSave.inventory.find((i) => i.category === 'weapon' && i.equipped) ??
          activeSave.inventory.find((i) => i.category === 'weapon') ?? {
            name: 'Hunter’s Iron Knife',
            damage: 28,
            range: 2.6,
          };

        engineRef.current?.loadChapter(
          ch,
          charId,
          diff,
          {
            health: activeSave.health,
            stamina: activeSave.stamina,
            sanity: activeSave.sanity,
            battery: activeSave.battery,
          },
          {
            name: equipped.name,
            damage: equipped.damage ?? 28,
            range: equipped.range ?? 2.6,
          },
          activeSave.unlockedTools,
        );

        setActiveDocument(null);
        setActivePuzzle(null);
        setActiveDialogue(ch.openingDialogue);
        setScreen('playing');
      }, 450);
    },
    [],
  );

  const handleStartNewGame = () => {
    soundEngine.init();
    const fresh = createNewSaveState(1, selectedCharacter, selectedDifficulty);
    setSaveState(fresh);
    writeSaveState(fresh);
    setDiscoveredDocs([]);
    launchChapter(1, selectedCharacter, selectedDifficulty, fresh);
  };

  const handleContinueGame = () => {
    soundEngine.init();
    const existing = saveState ?? createNewSaveState(1, selectedCharacter, selectedDifficulty);
    setSelectedCharacter(existing.selectedCharacter);
    setSelectedDifficulty(existing.difficulty);
    launchChapter(existing.currentChapter, existing.selectedCharacter, existing.difficulty, existing);
  };

  const handleLaunchSelectedChapter = () => {
    soundEngine.init();
    const base = saveState ?? createNewSaveState(selectedChapter, selectedCharacter, selectedDifficulty);
    const updated: SaveState = {
      ...base,
      currentChapter: selectedChapter,
      selectedCharacter,
      difficulty: selectedDifficulty,
      health: 100,
      stamina: 100,
      sanity: 100,
    };
    setSaveState(updated);
    writeSaveState(updated);
    launchChapter(selectedChapter, selectedCharacter, selectedDifficulty, updated);
  };

  const handleNavigate = (next: ScreenState) => {
    soundEngine.init();
    if (
      next === 'settings' ||
      next === 'shop' ||
      next === 'credits' ||
      next === 'asset_audit' ||
      next === 'ghost_collection'
    ) {
      setReturnScreen(screen === 'playing' ? 'playing' : 'menu');
    }
    setScreen(next);
  };

  const handleEquipWeapon = (item: InventoryItem) => {
    if (!saveState) return;
    const nextInv = saveState.inventory.map((i) =>
      i.category === 'weapon' ? { ...i, equipped: i.id === item.id } : i,
    );
    const next = { ...saveState, inventory: nextInv };
    setSaveState(next);
    writeSaveState(next);
    engineRef.current?.setEquippedWeapon(item.name, item.damage ?? 30, item.range ?? 2.6);
    showToast(`Equipped ${item.name}`);
  };

  const handleUseConsumable = (item: InventoryItem) => {
    if (!saveState) return;
    engineRef.current?.applyConsumableEffect(item.healAmount, item.sanityAmount, item.batteryAmount);
    const nextInv = saveState.inventory
      .map((i) => (i.id === item.id ? { ...i, quantity: i.quantity - 1 } : i))
      .filter((i) => i.quantity > 0);
    const next = { ...saveState, inventory: nextInv };
    setSaveState(next);
    writeSaveState(next);
    soundEngine.playPickup();
    showToast(`Used ${item.name}`);
  };

  const handleBuyShopItem = (itemId: string, cost: number) => {
    const base = saveState ?? createNewSaveState(selectedChapter, selectedCharacter, selectedDifficulty);
    if (base.soulGems < cost) return;

    const catalog: Record<string, Omit<InventoryItem, 'quantity'>> = {
      first_aid: {
        id: 'first_aid',
        name: 'First Aid Kit',
        category: 'consumable',
        description: 'Restores +40 Health.',
        iconKey: 'item_medkit',
        healAmount: 40,
      },
      sanity_elixir: {
        id: 'sanity_elixir',
        name: 'Lunar Calm Vial',
        category: 'consumable',
        description: 'Restores +40 Sanity.',
        iconKey: 'item_potion_blue',
        sanityAmount: 40,
      },
      battery_pack: {
        id: 'battery_pack',
        name: 'Flashlight Cell',
        category: 'consumable',
        description: 'Recharges +50% Battery.',
        iconKey: 'item_lantern',
        batteryAmount: 50,
      },
      hunter_rifle: {
        id: 'hunter_rifle',
        name: 'Sanatorium Carbine',
        category: 'weapon',
        description: 'High-power ranged rifle (62 DMG).',
        iconKey: 'weapon_rifle',
        damage: 62,
        range: 26,
      },
    };

    const spec = catalog[itemId];
    if (!spec) return;

    const existing = base.inventory.find((i) => i.id === itemId);
    const nextInv = existing
      ? base.inventory.map((i) => (i.id === itemId ? { ...i, quantity: i.quantity + 1 } : i))
      : [...base.inventory, { ...spec, quantity: 1 }];

    const next = { ...base, soulGems: base.soulGems - cost, inventory: nextInv };
    setSaveState(next);
    writeSaveState(next);
    soundEngine.playPickup();
    showToast(`Purchased ${spec.name}`);
  };

  const activeSave = saveState ?? createNewSaveState(selectedChapter, selectedCharacter, selectedDifficulty);

  if (!atlasesReady) {
    return (
      <div className="fixed inset-0 bg-[#080406] flex flex-col items-center justify-center text-[#f5ece8]">
        <div className="font-display text-2xl font-bold tracking-widest text-red-500">PURNIMA</div>
        <div className="text-xs text-[#b09896] mt-2">Loading Blood Moon graphics atlases...</div>
      </div>
    );
  }

  return (
    <div className="relative w-[100dvw] h-[100dvh] overflow-hidden bg-[var(--purnima-bg)] text-[var(--purnima-text)]">
      {/* Dedicated Isolated WebGL Canvas Mount */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0" />

      {/* Menu Screens (Splash, Main Menu, Character, Theme, Chapter, Difficulty, Loading) */}
      <MenuScreens
        screen={screen}
        theme={activeTheme}
        saveState={saveState}
        selectedCharacter={selectedCharacter}
        selectedChapter={selectedChapter}
        selectedDifficulty={selectedDifficulty}
        loadingMessage={loadingMsg}
        onNavigate={handleNavigate}
        onStartNewGame={handleStartNewGame}
        onContinueGame={handleContinueGame}
        onSelectCharacter={(id) => {
          setSelectedCharacter(id);
          showToast(`Selected Survivor: ${id.toUpperCase()}`);
        }}
        onSelectTheme={(id: ThemeId) => {
          setSettings((prev) => ({ ...prev, themeId: id }));
        }}
        onSelectChapter={(id) => setSelectedChapter(id)}
        onSelectDifficulty={(d) => setSelectedDifficulty(d)}
        onLaunchSelectedChapter={handleLaunchSelectedChapter}
      />

      {/* Gameplay HUD */}
      {screen === 'playing' && (
        <GameplayHUD
          hud={hud}
          chapter={currentChapter}
          settings={settings}
          muted={muted}
          toast={toast}
          activeDialogue={activeDialogue}
          activeDocument={activeDocument}
          activePuzzle={activePuzzle}
          onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
          onLookDelta={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
          onSetRun={(r) => engineRef.current?.setTouchRun(r)}
          onJump={() => engineRef.current?.triggerJump()}
          onCrouch={() => engineRef.current?.toggleCrouch()}
          onInteract={() => engineRef.current?.triggerInteract()}
          onFlashlight={() => engineRef.current?.toggleFlashlight()}
          onAttack={() => engineRef.current?.triggerAttack()}
          onSelectTool={(tool) => engineRef.current?.selectTool(tool)}
          onUseTool={() => engineRef.current?.useActiveTool()}
          onDeployTrap={() => engineRef.current?.deploySpiritTrap()}
          onTriggerCapture={() => engineRef.current?.triggerGhostCapture()}
          onPause={() => setScreen('paused')}
          onOpenInventory={() => {
            setReturnScreen('playing');
            setScreen('inventory');
          }}
          onOpenObjectives={() => {
            setReturnScreen('playing');
            setScreen('objectives');
          }}
          onOpenSettings={() => {
            setReturnScreen('playing');
            setScreen('settings');
          }}
          onOpenGhostGallery={() => {
            setReturnScreen('playing');
            setScreen('ghost_collection');
          }}
          onToggleMute={() => {
            const next = !muted;
            setMuted(next);
            soundEngine.setMuted(next);
          }}
          onAdvanceDialogue={() => {
            setActiveDialogue((prev) => (prev && prev.length > 1 ? prev.slice(1) : null));
          }}
          onCloseDocument={() => setActiveDocument(null)}
          onSolvePuzzle={(attempt) => {
            if (!activePuzzle) return false;
            if (attempt.toUpperCase() === activePuzzle.solution.toUpperCase()) {
              engineRef.current?.completePuzzle(activePuzzle.id);
              setActivePuzzle(null);
              return true;
            }
            return false;
          }}
          onClosePuzzle={() => setActivePuzzle(null)}
        />
      )}

      {/* Modals & End Screens (Inventory, Shop, Objectives, Settings, Pause, Game Over, Victory, Credits, Asset Audit) */}
      <OverlaysAndModals
        screen={screen}
        chapter={currentChapter}
        hud={hud}
        saveState={activeSave}
        settings={settings}
        documents={discoveredDocs}
        ending={ending}
        onCloseOverlay={() => setScreen(returnScreen)}
        onEquipWeapon={handleEquipWeapon}
        onUseConsumable={handleUseConsumable}
        onBuyShopItem={handleBuyShopItem}
        onUpdateSettings={(next) => setSettings(next)}
        onRestartChapter={() => {
          const resetStats: SaveState = {
            ...activeSave,
            health: 100,
            stamina: 100,
            sanity: 100,
            battery: 100,
          };
          setSaveState(resetStats);
          launchChapter(selectedChapter, selectedCharacter, selectedDifficulty, resetStats);
        }}
        onNextChapter={() => {
          const nextId = Math.min(9, selectedChapter + 1) as ChapterId;
          launchChapter(nextId, selectedCharacter, selectedDifficulty, activeSave);
        }}
        onQuitToMenu={() => {
          if (saveState) writeSaveState(saveState);
          setScreen('menu');
        }}
      />
    </div>
  );
}
