import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ENEMY_DEFINITIONS, PLAYABLE_CHARACTERS } from '../../data/characters';
import { soundEngine } from '../audio/soundEngine';
import {
  CapturedGhostRecord,
  ChapterDefinition,
  CharacterId,
  Difficulty,
  EnemyType,
  GameSettings,
  GhostDifficultyLevel,
  GhostToolId,
  GhostWeakness,
  HudSnapshot,
  MissionObjective,
  PuzzleDefinition,
  ScannedGhostHud,
  StoryDocument,
  ThemeConfig,
} from '../../types/game';
import {
  getEnemyGlbSpec,
  getPlayableCharacterGlbSpec,
} from '../../data/characterModels';
import {
  ActorAnimState,
  ArticulatedRig,
  animateRig,
  buildEnemyRig,
  buildPlayerRig,
  setRigCloakOpacity,
  upgradeRigWithGlb,
} from './characters3d';
import { MissingGlbAssetError, loadCharacterGLB } from './glbLoader';
import { BuiltEnvironment, InteractiveNode, buildChapterEnvironment } from './environments';
import { ProceduralTextureSet, createProceduralTextures, disposeProceduralTextures } from './proceduralTextures';
import { getChapterWorldHalfExtent, loadWorldGlb } from './worldLoader';

const _vec3 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camPivot = new THREE.Vector3();
const _toTarget = new THREE.Vector3();

type EnemyAIState = 'patrol' | 'investigate' | 'chase' | 'search' | 'attack' | 'dead' | 'captured';

interface EnemyInstance {
  id: string;
  type: EnemyType;
  rig: ArticulatedRig;
  x: number;
  z: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  patrolTargetX: number;
  patrolTargetZ: number;
  investigateX: number;
  investigateZ: number;
  health: number;
  maxHealth: number;
  spiritEnergy: number;
  maxSpiritEnergy: number;
  difficultyLevel: GhostDifficultyLevel;
  weakness: GhostWeakness;
  evidenceCollected: number;
  cloaked: boolean;
  revealedTimer: number;
  sealedTimer: number;
  disappearedTimer: number;
  captureEscapeTimer: number;
  capturingIntoTrap: {
    progress: number;
    startX: number;
    startZ: number;
    startYaw: number;
  } | null;
  state: EnemyAIState;
  stateTimer: number;
  attackCooldown: number;
  windupTimer: number;
  hitFlashTimer: number;
  phaseOffset: number;
  spawnIndex: number;
  collisionRadius: number;
}

interface EnergyBolt {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface DeployedTrap {
  x: number;
  z: number;
  mesh: THREE.Group;
  ringMesh: THREE.Mesh;
  orbMesh: THREE.Mesh;
}

interface DeployedSeal {
  x: number;
  z: number;
  mesh: THREE.Group;
  timer: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onCollectiblePicked: (item: NonNullable<ChapterDefinition['collectibles'][number]>) => void;
  onDocumentOpened: (doc: StoryDocument) => void;
  onPuzzleRequested: (puzzle: PuzzleDefinition) => void;
  onChapterCompleted: () => void;
  onPlayerDied: () => void;
  onEnemyDefeated: (enemyType: EnemyType) => void;
  onGhostCaptured: (record: CapturedGhostRecord) => void;
  onEvidenceDiscovered: (label: string) => void;
  onShowToast: (msg: string) => void;
  onGlbAuditUpdate?: (missingFiles: string[], loadedCount: number, totalCount: number) => void;
}

function formatWeaknessLabel(w: GhostWeakness): string {
  switch (w) {
    case 'uv_light':
      return 'UV Light';
    case 'holy_seal':
      return 'Holy Seal';
    case 'energy_blaster':
      return 'Energy Blaster';
    case 'emf_disrupt':
      return 'EMF Disruptor';
  }
}

export class PurnimaEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureSet;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  // Lighting & Sky
  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private flashlight: THREE.SpotLight;
  private flashlightTarget = new THREE.Object3D();
  private lightningTimer = 14;
  private lightningFlash = 0;

  // Weather & Atmospheric Dust Particles
  private particlePoints: THREE.Points | null = null;
  private particlePositions: Float32Array | null = null;
  private particleMode: ThemeConfig['particleMode'] = 'embers';
  private dustPoints: THREE.Points | null = null;
  private dustPositions: Float32Array | null = null;

  // World & Actors
  private env: BuiltEnvironment | null = null;
  private playerRig: ArticulatedRig | null = null;
  private enemies: EnemyInstance[] = [];
  private currentChapter!: ChapterDefinition;
  private currentTheme!: ThemeConfig;
  private currentSettings!: GameSettings;
  private difficulty: Difficulty = 'normal';
  private objectives: MissionObjective[] = [];
  private glbLoadToken = 0;
  public missingGlbFiles: string[] = [];

  // Ghost Hunting Equipment State
  private activeTool: GhostToolId = 'emf_reader';
  private unlockedTools: GhostToolId[] = [
    'emf_reader',
    'ghost_detector',
    'uv_flashlight',
    'energy_blaster',
    'holy_seal',
    'spirit_trap',
    'protective_amulet',
    'capture_orb',
  ];
  private toolEnergy = 100;
  private emfLevel = 1;
  private emfClickTimer = 0;
  private uvActive = false;
  private amuletActive = false;
  private deployedTrap: DeployedTrap | null = null;
  private deployedSeal: DeployedSeal | null = null;
  private energyBolts: EnergyBolt[] = [];
  private toolCooldown = 0;
  private amuletAuraMesh: THREE.Mesh | null = null;
  private scannedEnemyId: string | null = null;

  // Player Physics & Survival State
  private playerX = 0;
  private playerY = 0;
  private playerZ = 22;
  private playerVelY = 0;
  private playerYaw = 0;
  private playerTurnVel = 0;
  private camYaw = 0;
  private camPitch = 0.16;
  private health = 100;
  private maxHealth = 100;
  private stamina = 100;
  private maxStamina = 100;
  private sanity = 100;
  private maxSanity = 100;
  private battery = 100;
  private flashlightEfficiency = 1.0;
  private speedBonus = 1.0;
  private flashlightOn = true;
  private crouching = false;
  private hiding = false;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private attackAnimTimer = 0;
  private attackCooldown = 0;
  private footstepTimer = 0;
  private cameraShake = 0;
  private damageFlash = 0;
  private hitstopTimer = 0;
  private equippedWeaponDamage = 28;
  private equippedWeaponRange = 2.6;
  private equippedWeaponName = 'Hunter’s Iron Knife';
  private equippedWeaponDurability = 100;
  private paused = false;
  private hudEmitTimer = 0;

  // Inputs
  private keys: Record<string, boolean> = {};
  private joyX = 0;
  private joyY = 0;
  private touchRun = false;

  constructor(
    container: HTMLElement,
    callbacks: EngineCallbacks,
    settings: GameSettings,
    theme: ThemeConfig,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.currentSettings = settings;
    this.currentTheme = theme;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    const dprCap = settings.graphicsQuality === 'low' ? 1 : settings.graphicsQuality === 'medium' ? 1.5 : 2;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, dprCap));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && settings.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.15,
      165,
    );

    this.textures = createProceduralTextures(
      this.isSoftwareGl ? 1 : Math.min(4, this.renderer.capabilities.getMaxAnisotropy()),
    );

    this.ambientLight = new THREE.AmbientLight(theme.ambientHex, Math.max(0.45, theme.ambientIntensity));
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(theme.hemiSkyHex, theme.hemiGroundHex, 0.92);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(theme.keyHex, Math.max(1.25, theme.keyIntensity));
    this.keyLight.position.set(-16, 28, -22);
    this.keyLight.castShadow = !this.isSoftwareGl;
    const shadowSize = settings.graphicsQuality === 'high' ? 2048 : 1024;
    this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 78;
    this.keyLight.shadow.camera.left = -28;
    this.keyLight.shadow.camera.right = 28;
    this.keyLight.shadow.camera.top = 28;
    this.keyLight.shadow.camera.bottom = -28;
    this.keyLight.shadow.bias = -0.00045;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.flashlight = new THREE.SpotLight(0xfff4d4, 6.2, 36, Math.PI / 5.0, 0.48, 1.28);
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    this.applyTheme(theme);
    this.buildParticles(theme);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.handleResize();

    this.tick();
  }

  public loadChapter(
    chapter: ChapterDefinition,
    characterId: CharacterId,
    difficulty: Difficulty,
    initialStats: { health: number; stamina: number; sanity: number; battery: number },
    equippedWeapon: { name: string; damage: number; range: number },
    unlockedTools?: GhostToolId[],
  ): void {
    this.clearWorld();
    this.currentChapter = chapter;
    this.difficulty = difficulty;
    this.objectives = chapter.objectives.map((o) => ({ ...o }));
    if (unlockedTools && unlockedTools.length > 0) {
      this.unlockedTools = [...unlockedTools];
    }

    const charDef = PLAYABLE_CHARACTERS.find((c) => c.id === characterId) ?? PLAYABLE_CHARACTERS[0];
    this.maxHealth = charDef.healthMax;
    this.maxStamina = charDef.staminaMax;
    this.maxSanity = charDef.sanityMax;
    this.flashlightEfficiency = charDef.flashlightEfficiency;
    this.speedBonus = charDef.speedBonus;

    this.health = Math.min(this.maxHealth, initialStats.health);
    this.stamina = Math.min(this.maxStamina, initialStats.stamina);
    this.sanity = Math.min(this.maxSanity, initialStats.sanity);
    this.battery = initialStats.battery;
    this.toolEnergy = 100;
    this.uvActive = false;
    this.amuletActive = false;
    this.scannedEnemyId = null;

    this.equippedWeaponName = equippedWeapon.name;
    this.equippedWeaponDamage = equippedWeapon.damage;
    this.equippedWeaponRange = equippedWeapon.range;
    this.equippedWeaponDurability = 100;

    this.playerX = chapter.spawnPosition.x;
    this.playerZ = chapter.spawnPosition.z;
    this.playerY = this.getGroundHeight(this.playerX, this.playerZ);
    this.playerVelY = 0;
    this.playerYaw = 0;
    this.playerTurnVel = 0;
    this.camYaw = 0;
    this.camPitch = 0.16;
    this.hiding = false;
    this.crouching = false;

    this.env = buildChapterEnvironment(
      this.scene,
      chapter,
      this.currentTheme,
      this.textures,
      this.currentSettings.graphicsQuality,
    );

    this.playerRig = buildPlayerRig(characterId, this.textures);
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);

    // 3D Protective Amulet Shield Ring around player
    this.amuletAuraMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.035, 6, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 }),
    );
    this.amuletAuraMesh.rotation.x = Math.PI / 2;
    this.amuletAuraMesh.position.y = 0.28;
    this.amuletAuraMesh.visible = false;
    this.playerRig.root.add(this.amuletAuraMesh);

    this.scene.add(this.playerRig.root);

    const diffMult =
      difficulty === 'easy' ? 0.75 : difficulty === 'hard' ? 1.3 : difficulty === 'nightmare' ? 1.65 : 1.0;

    chapter.enemies.forEach((spawn, idx) => {
      const def = ENEMY_DEFINITIONS[spawn.type];
      const rig = buildEnemyRig(spawn.type, this.textures);
      const gy = this.getGroundHeight(spawn.x, spawn.z);
      rig.root.position.set(spawn.x, gy, spawn.z);
      const startsCloaked = def.difficultyLevel >= 2 && !def.isBoss;
      if (startsCloaked) {
        setRigCloakOpacity(rig, 0.08);
      }
      this.scene.add(rig.root);

      const spec = getEnemyGlbSpec(spawn.type, chapter.id, idx);
      const maxSpirit = Math.round(def.maxSpiritEnergy * diffMult);
      this.enemies.push({
        id: `enemy_${idx}_${spawn.type}`,
        type: spawn.type,
        rig,
        x: spawn.x,
        z: spawn.z,
        yaw: Math.random() * Math.PI * 2,
        homeX: spawn.x,
        homeZ: spawn.z,
        patrolTargetX: spawn.x + (Math.random() - 0.5) * 8,
        patrolTargetZ: spawn.z + (Math.random() - 0.5) * 8,
        investigateX: spawn.x,
        investigateZ: spawn.z,
        health: Math.round(def.health * diffMult),
        maxHealth: Math.round(def.health * diffMult),
        spiritEnergy: maxSpirit,
        maxSpiritEnergy: maxSpirit,
        difficultyLevel: def.difficultyLevel,
        weakness: def.weakness,
        evidenceCollected: 0,
        cloaked: startsCloaked,
        revealedTimer: 0,
        sealedTimer: 0,
        disappearedTimer: 0,
        captureEscapeTimer: 0,
        capturingIntoTrap: null,
        state: 'patrol',
        stateTimer: 2,
        attackCooldown: 0,
        windupTimer: 0,
        hitFlashTimer: 0,
        phaseOffset: idx * 1.37,
        spawnIndex: idx,
        collisionRadius: spec?.collisionRadius ?? 0.48,
      });
    });

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.glbLoadToken += 1;
    void this.loadChapterGlbModelsAsync(chapter.id, characterId, this.glbLoadToken);

    this.emitHud();
  }

  /**
   * Asynchronously loads real `.glb` character & chapter enemy models via GLTFLoader.
   * Never creates fake placeholder geometry; records any missing `.glb` filenames explicitly.
   */
  private async loadChapterGlbModelsAsync(
    chapterId: ChapterDefinition['id'],
    characterId: CharacterId,
    token: number,
  ): Promise<void> {
    const missing = new Set<string>();
    let loadedCount = 0;

    const playerSpec = getPlayableCharacterGlbSpec(characterId);
    const enemyTasks = this.enemies.map((e) => ({
      enemy: e,
      spec: getEnemyGlbSpec(e.type, chapterId, e.spawnIndex),
    }));
    const totalCount = 1 + enemyTasks.filter((t) => Boolean(t.spec)).length;

    try {
      const world = await loadWorldGlb(chapterId);
      if (token === this.glbLoadToken && this.env) {
        this.env.group.add(world.group);

        const clearPts = [
          { x: this.currentChapter.spawnPosition.x, z: this.currentChapter.spawnPosition.z, r: 1.5 },
          { x: this.currentChapter.exitPosition.x, z: this.currentChapter.exitPosition.z, r: 2.0 },
        ];
        const filteredBoxes = world.boxColliders.filter((b) => {
          return !clearPts.some((pt) => {
            const cx = THREE.MathUtils.clamp(pt.x, b.minX, b.maxX);
            const cz = THREE.MathUtils.clamp(pt.z, b.minZ, b.maxZ);
            return Math.hypot(pt.x - cx, pt.z - cz) < pt.r;
          });
        });
        this.env.boxColliders.push(...filteredBoxes);

        world.lights.forEach((pt) => {
          this.env?.group.add(pt);
          this.env?.flickerLights.push(pt);
        });

        // Ensure interactive nodes & enemies never stay trapped inside newly loaded GLB geometry
        this.env.interactives.forEach((node) => {
          if (node.type === 'exit') return;
          const [nx, nz] = this.resolveCollisions(node.x, node.z, 0.75);
          if (Math.hypot(nx - node.x, nz - node.z) > 0.05) {
            node.x = nx;
            node.z = nz;
            node.mesh.position.set(nx, 0, nz);
          }
        });

        this.enemies.forEach((enemy) => {
          const [ex, ez] = this.resolveCollisions(enemy.x, enemy.z, enemy.collisionRadius);
          enemy.x = ex;
          enemy.z = ez;
          enemy.homeX = ex;
          enemy.homeZ = ez;
          enemy.rig.root.position.set(ex, 0, ez);
        });

        const [px, pz] = this.resolveCollisions(this.playerX, this.playerZ, 0.44);
        this.playerX = px;
        this.playerZ = pz;
        this.playerY = 0;
        if (this.playerRig) {
          this.playerRig.root.position.set(px, 0, pz);
        }
      }
    } catch (err) {
      console.warn('World GLB load note:', err);
    }

    try {
      const playerGlb = await loadCharacterGLB(playerSpec);
      if (token === this.glbLoadToken && this.playerRig) {
        upgradeRigWithGlb(this.playerRig, playerGlb.scene, playerGlb.animator);
        loadedCount += 1;
      } else {
        playerGlb.animator.dispose();
      }
    } catch (err) {
      if (err instanceof MissingGlbAssetError) {
        missing.add(err.fileName);
      }
    }

    await Promise.all(
      enemyTasks.map(async ({ enemy, spec }) => {
        if (!spec) return;
        try {
          const enemyGlb = await loadCharacterGLB(spec);
          if (token === this.glbLoadToken && this.enemies.includes(enemy)) {
            upgradeRigWithGlb(enemy.rig, enemyGlb.scene, enemyGlb.animator);
            if (enemy.cloaked) {
              setRigCloakOpacity(enemy.rig, 0.08);
            }
            loadedCount += 1;
          } else {
            enemyGlb.animator.dispose();
          }
        } catch (err) {
          if (err instanceof MissingGlbAssetError) {
            missing.add(err.fileName);
          }
        }
      }),
    );

    if (token !== this.glbLoadToken) return;
    this.missingGlbFiles = Array.from(missing);
    this.callbacks.onGlbAuditUpdate?.(this.missingGlbFiles, loadedCount, totalCount);
  }

  private clearWorld(): void {
    this.glbLoadToken += 1;
    if (this.env) {
      this.scene.remove(this.env.group);
      this.env = null;
    }
    if (this.playerRig) {
      this.playerRig.glbAnimator?.dispose();
      this.scene.remove(this.playerRig.root);
      this.playerRig = null;
    }
    this.amuletAuraMesh = null;
    if (this.deployedTrap) {
      this.scene.remove(this.deployedTrap.mesh);
      this.deployedTrap = null;
    }
    if (this.deployedSeal) {
      this.scene.remove(this.deployedSeal.mesh);
      this.deployedSeal = null;
    }
    this.energyBolts.forEach((b) => this.scene.remove(b.mesh));
    this.energyBolts = [];
    this.enemies.forEach((e) => {
      e.rig.glbAnimator?.dispose();
      this.scene.remove(e.rig.root);
    });
    this.enemies = [];
  }

  public applyTheme(theme: ThemeConfig): void {
    this.currentTheme = theme;
    this.scene.background = new THREE.Color(theme.skyHex);
    this.scene.fog = new THREE.FogExp2(theme.fogHex, Math.min(theme.fogDensity, 0.032));
    this.ambientLight.color.setHex(theme.ambientHex);
    this.ambientLight.intensity = Math.max(0.45, theme.ambientIntensity);
    this.hemiLight.color.setHex(theme.hemiSkyHex);
    this.hemiLight.groundColor.setHex(theme.hemiGroundHex);
    this.hemiLight.intensity = 0.92;
    this.keyLight.color.setHex(theme.keyHex);
    this.keyLight.intensity = Math.max(1.25, theme.keyIntensity);

    if (this.env) {
      (this.env.moonMesh.material as THREE.MeshBasicMaterial).color.setHex(theme.moonHex);
      (this.env.moonGlow.material as THREE.MeshBasicMaterial).color.setHex(theme.moonGlowHex);
    }

    this.buildParticles(theme);
  }

  public updateSettings(settings: GameSettings): void {
    this.currentSettings = settings;
    const dprCap = settings.graphicsQuality === 'low' ? 1 : settings.graphicsQuality === 'medium' ? 1.5 : 2;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, dprCap));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && settings.graphicsQuality !== 'low';
  }

  private buildParticles(theme: ThemeConfig): void {
    if (this.particlePoints) {
      this.scene.remove(this.particlePoints);
      this.particlePoints.geometry.dispose();
      (this.particlePoints.material as THREE.Material).dispose();
    }
    if (this.dustPoints) {
      this.scene.remove(this.dustPoints);
      this.dustPoints.geometry.dispose();
      (this.dustPoints.material as THREE.Material).dispose();
    }

    this.particleMode = theme.particleMode;
    const count = this.currentSettings.graphicsQuality === 'low' ? 180 : 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 18;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.textures.particleSoft,
      color: theme.particleHex,
      size: theme.particleMode === 'rain' ? 0.16 : 0.28,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.particlePositions = positions;
    this.particlePoints = new THREE.Points(geo, mat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    const dustCount = this.currentSettings.graphicsQuality === 'low' ? 75 : 160;
    const dPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dPos[i * 3] = (Math.random() - 0.5) * 32;
      dPos[i * 3 + 1] = 0.4 + Math.random() * 8;
      dPos[i * 3 + 2] = (Math.random() - 0.5) * 32;
    }
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    const dMat = new THREE.PointsMaterial({
      map: this.textures.particleSoft,
      color: 0xdbeafe,
      size: 0.22,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.dustPositions = dPos;
    this.dustPoints = new THREE.Points(dGeo, dMat);
    this.dustPoints.frustumCulled = false;
    this.scene.add(this.dustPoints);
  }

  // External Controls
  public setPaused(p: boolean): void {
    this.paused = p;
    if (!p) this.clock.getDelta();
  }

  public setJoystick(x: number, y: number): void {
    this.joyX = THREE.MathUtils.clamp(x, -1, 1);
    this.joyY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public addLookDelta(dx: number, dy: number): void {
    const sens = 0.0045 * (this.currentSettings?.touchSensitivity ?? 1);
    const inv = this.currentSettings?.invertY ? -1 : 1;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens * inv, -0.25, 0.85);
  }

  public setTouchRun(run: boolean): void {
    this.touchRun = run;
  }

  public triggerJump(): void {
    this.jumpBufferTimer = 0.15;
  }

  public toggleCrouch(): void {
    this.crouching = !this.crouching;
    if (this.hiding) this.hiding = false;
  }

  public toggleFlashlight(): void {
    this.flashlightOn = !this.flashlightOn;
    soundEngine.playFlashlightClick();
  }

  public selectTool(tool: GhostToolId): void {
    if (!this.unlockedTools.includes(tool)) return;
    this.activeTool = tool;
    if (tool === 'uv_flashlight') {
      this.uvActive = true;
      this.flashlightOn = true;
    } else if (tool !== 'capture_orb') {
      this.uvActive = false;
    }
    soundEngine.playFlashlightClick();
    this.emitHud();
  }

  public useActiveTool(): void {
    if (this.paused || this.hiding || this.toolCooldown > 0) return;

    if (this.activeTool === 'uv_flashlight') {
      this.uvActive = !this.uvActive;
      if (this.uvActive) this.flashlightOn = true;
      soundEngine.playFlashlightClick();
      this.callbacks.onShowToast(this.uvActive ? 'UV Beam active: reveals ectoplasm & hidden ghosts!' : 'UV Beam off.');
      this.emitHud();
      return;
    }

    if (this.activeTool === 'protective_amulet') {
      this.amuletActive = !this.amuletActive;
      soundEngine.playHolySeal();
      this.callbacks.onShowToast(this.amuletActive ? 'Protective Amulet Ward ON (-40% supernatural damage).' : 'Protective Amulet lowered.');
      this.emitHud();
      return;
    }

    if (this.activeTool === 'spirit_trap') {
      this.deploySpiritTrap();
      return;
    }

    if (this.activeTool === 'capture_orb') {
      this.triggerGhostCapture();
      return;
    }

    if (this.activeTool === 'ghost_detector') {
      if (this.toolEnergy < 10) {
        this.callbacks.onShowToast('Low tool energy!');
        return;
      }
      this.toolEnergy = Math.max(0, this.toolEnergy - 10);
      this.toolCooldown = 0.7;
      soundEngine.playDetectorPing();
      let revealedCount = 0;
      let nearestId: string | null = null;
      let bestD = 999;
      for (const e of this.enemies) {
        if (e.state === 'dead' || e.state === 'captured' || e.disappearedTimer > 0) continue;
        const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
        if (d < 18) {
          e.cloaked = false;
          e.revealedTimer = 11;
          setRigCloakOpacity(e.rig, 1.0);
          revealedCount++;
          if (d < bestD) {
            bestD = d;
            nearestId = e.id;
          }
        }
      }
      if (nearestId) this.scannedEnemyId = nearestId;
      this.callbacks.onShowToast(
        revealedCount > 0
          ? `Ghost Detector locked ${revealedCount} supernatural signature${revealedCount > 1 ? 's' : ''}!`
          : 'Ghost Detector sweep clear within 18m.',
      );
      this.emitHud();
      return;
    }

    if (this.activeTool === 'emf_reader') {
      soundEngine.playEmfClick(this.emfLevel);
      if (this.emfLevel >= 4) {
        // EMF Disrupt pulse against emf_disrupt weakness ghosts
        for (const e of this.enemies) {
          if (e.state === 'dead' || e.state === 'captured') continue;
          const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
          if (d < 9 && e.weakness === 'emf_disrupt') {
            e.cloaked = false;
            e.revealedTimer = 8;
            setRigCloakOpacity(e.rig, 1.0);
            e.spiritEnergy = Math.max(0, e.spiritEnergy - 22);
            e.hitFlashTimer = 0.2;
            this.scannedEnemyId = e.id;
          }
        }
      }
      this.callbacks.onShowToast(`EMF Reading: Level ${this.emfLevel}/5`);
      return;
    }

    if (this.activeTool === 'holy_seal') {
      if (this.toolEnergy < 24) {
        this.callbacks.onShowToast('Need 24% Tool Energy for Holy Seal!');
        return;
      }
      this.toolEnergy -= 24;
      this.toolCooldown = 0.9;
      this.deployHolySeal();
      return;
    }

    if (this.activeTool === 'energy_blaster') {
      if (this.toolEnergy < 12) {
        this.callbacks.onShowToast('Tool Energy depleted!');
        return;
      }
      this.toolEnergy -= 12;
      this.toolCooldown = 0.34;
      this.fireEnergyBlaster();
    }
  }

  private fireEnergyBlaster(): void {
    soundEngine.playEnergyBlaster();
    this.attackAnimTimer = 0.25;
    this.cameraShake = Math.max(this.cameraShake, 0.14);

    const dirX = -Math.sin(this.camYaw);
    const dirZ = -Math.cos(this.camYaw);
    const dirY = -Math.sin(this.camPitch) * 0.45;
    const speed = 26;

    const boltMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    const sx = this.playerX + dirX * 0.7;
    const sy = this.playerY + 1.32;
    const sz = this.playerZ + dirZ * 0.7;
    boltMesh.position.set(sx, sy, sz);
    this.scene.add(boltMesh);

    this.energyBolts.push({
      mesh: boltMesh,
      x: sx,
      y: sy,
      z: sz,
      vx: dirX * speed,
      vy: dirY * speed,
      vz: dirZ * speed,
      life: 1.4,
    });
  }

  private deployHolySeal(): void {
    soundEngine.playHolySeal();
    if (this.deployedSeal) {
      this.scene.remove(this.deployedSeal.mesh);
    }
    const sx = this.playerX - Math.sin(this.playerYaw) * 1.4;
    const sz = this.playerZ - Math.cos(this.playerYaw) * 1.4;
    const sy = this.getGroundHeight(sx, sz) + 0.05;

    const g = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9 });
    const outer = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.08, 6, 36), ringMat);
    outer.rotation.x = Math.PI / 2;
    const inner = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.05, 6, 24), ringMat);
    inner.rotation.x = Math.PI / 2;
    g.add(outer, inner);
    g.position.set(sx, sy, sz);
    this.scene.add(g);

    this.deployedSeal = { x: sx, z: sz, mesh: g, timer: 6.5 };
    this.callbacks.onShowToast('Holy Seal cast! Ghosts inside are bound & weakened.');
    this.emitHud();
  }

  public deploySpiritTrap(): void {
    if (this.paused || this.hiding) return;
    soundEngine.playTrapDeploy();

    if (this.deployedTrap) {
      this.scene.remove(this.deployedTrap.mesh);
      this.deployedTrap = null;
    }

    const tx = this.playerX - Math.sin(this.playerYaw) * 1.6;
    const tz = this.playerZ - Math.cos(this.playerYaw) * 1.6;
    const ty = this.getGroundHeight(tx, tz) + 0.03;

    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.82, roughness: 0.28 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.44), bodyMat);
    base.position.y = 0.08;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.14, 8), brassMat);
    core.position.y = 0.18;

    const ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.06, 6, 36),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 }),
    );
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = 0.05;

    const orbMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 1),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.0 }),
    );
    orbMesh.position.y = 0.46;

    g.add(base, core, ringMesh, orbMesh);
    g.position.set(tx, ty, tz);
    this.scene.add(g);

    this.deployedTrap = { x: tx, z: tz, mesh: g, ringMesh, orbMesh };
    this.callbacks.onShowToast('Spirit Trap armed! Lure a weakened ghost (<=25% spirit) into the ring!');
    this.emitHud();
  }

  public triggerGhostCapture(): void {
    if (this.paused || !this.deployedTrap) {
      if (!this.deployedTrap) {
        this.callbacks.onShowToast('Deploy a Spirit Trap first!');
      }
      return;
    }

    let candidate: EnemyInstance | null = null;
    let bestD = 3.4;
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.state === 'captured' || e.capturingIntoTrap || e.disappearedTimer > 0) continue;
      const d = Math.hypot(e.x - this.deployedTrap.x, e.z - this.deployedTrap.z);
      if (d <= bestD) {
        bestD = d;
        candidate = e;
      }
    }

    if (!candidate) {
      this.callbacks.onShowToast('No ghost inside Spirit Trap zone!');
      return;
    }

    const spiritPct = candidate.spiritEnergy / candidate.maxSpiritEnergy;
    if (spiritPct > 0.25 || this.toolEnergy < 10) {
      // Premature capture attempt -> Ghost escapes!
      soundEngine.playGhostEscape();
      candidate.spiritEnergy = Math.min(candidate.maxSpiritEnergy, candidate.spiritEnergy + candidate.maxSpiritEnergy * 0.35);
      candidate.disappearedTimer = 3.2;
      candidate.rig.root.visible = false;
      this.callbacks.onShowToast(`${ENEMY_DEFINITIONS[candidate.type].name} broke free! Weaken Spirit Energy below 25% first!`);
      this.emitHud();
      return;
    }

    // Begin 3D spiral pull capture vortex into Capture Orb
    soundEngine.playGhostCapture();
    this.toolEnergy = Math.max(0, this.toolEnergy - 15);
    candidate.cloaked = false;
    setRigCloakOpacity(candidate.rig, 1.0);
    candidate.capturingIntoTrap = {
      progress: 0,
      startX: candidate.x,
      startZ: candidate.z,
      startYaw: candidate.yaw,
    };
    this.callbacks.onShowToast(`Capturing ${ENEMY_DEFINITIONS[candidate.type].name} into Capture Orb!`);
  }

  public setEquippedWeapon(name: string, damage: number, range: number): void {
    this.equippedWeaponName = name;
    this.equippedWeaponDamage = damage;
    this.equippedWeaponRange = range;
    this.equippedWeaponDurability = 100;
    this.emitHud();
  }

  public applyConsumableEffect(healAmount = 0, sanityAmount = 0, batteryAmount = 0): void {
    if (healAmount > 0) this.health = Math.min(this.maxHealth, this.health + healAmount);
    if (sanityAmount > 0) this.sanity = Math.min(this.maxSanity, this.sanity + sanityAmount);
    if (batteryAmount > 0) {
      this.battery = Math.min(100, this.battery + batteryAmount);
      this.toolEnergy = Math.min(100, this.toolEnergy + batteryAmount);
    }
    this.emitHud();
  }

  public completePuzzle(puzzleId: string): void {
    const obj = this.objectives.find((o) => o.targetId === puzzleId);
    if (obj) obj.completed = true;
    if (this.env) {
      this.env.exitUnlocked = true;
      soundEngine.playDoorUnlock();
      this.callbacks.onShowToast('Exit Portal unsealed! Proceed to the northern archway.');
    }
    this.emitHud();
  }

  public triggerAttack(): void {
    if (this.paused || this.attackCooldown > 0 || this.hiding) return;
    this.attackCooldown = 0.48;
    this.attackAnimTimer = 0.3;
    const isFirearm = this.equippedWeaponRange > 7;
    soundEngine.playAttack(isFirearm);
    this.cameraShake = Math.max(this.cameraShake, isFirearm ? 0.25 : 0.12);

    this.enemies.forEach((e) => {
      if (e.state === 'dead' || e.state === 'captured') return;
      const dist = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
      if (dist < (isFirearm ? 26 : 10) && e.state === 'patrol') {
        e.state = 'investigate';
        e.investigateX = this.playerX;
        e.investigateZ = this.playerZ;
        e.stateTimer = 5;
      }
    });

    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    let hitEnemy: EnemyInstance | null = null;
    let bestDist = this.equippedWeaponRange;

    for (const enemy of this.enemies) {
      if (enemy.state === 'dead' || enemy.state === 'captured' || enemy.disappearedTimer > 0) continue;
      const dx = enemy.x - this.playerX;
      const dz = enemy.z - this.playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist <= bestDist) {
        const dot = (dx / Math.max(0.01, dist)) * fwdX + (dz / Math.max(0.01, dist)) * fwdZ;
        if (dot > (isFirearm ? 0.72 : 0.25) || dist < 1.8) {
          bestDist = dist;
          hitEnemy = enemy;
        }
      }
    }

    if (hitEnemy) {
      const wear = isFirearm ? 1 : 2.5;
      this.equippedWeaponDurability = Math.max(15, Math.round(this.equippedWeaponDurability - wear));
      const durMult = 0.65 + (this.equippedWeaponDurability / 100) * 0.35;
      const dmg = Math.round(this.equippedWeaponDamage * durMult);
      hitEnemy.health -= dmg;
      // Physical strike also slightly weakens spirit energy & reveals cloak
      hitEnemy.spiritEnergy = Math.max(0, hitEnemy.spiritEnergy - Math.round(dmg * 0.45));
      hitEnemy.cloaked = false;
      hitEnemy.revealedTimer = 6;
      setRigCloakOpacity(hitEnemy.rig, 1.0);
      hitEnemy.hitFlashTimer = 0.18;
      hitEnemy.state = 'chase';
      this.scannedEnemyId = hitEnemy.id;
      this.hitstopTimer = 0.045;
      this.cameraShake = Math.max(this.cameraShake, 0.28);

      const kdx = hitEnemy.x - this.playerX;
      const kdz = hitEnemy.z - this.playerZ;
      const len = Math.max(0.1, Math.hypot(kdx, kdz));
      [hitEnemy.x, hitEnemy.z] = this.resolveCollisions(hitEnemy.x + (kdx / len) * 0.85, hitEnemy.z + (kdz / len) * 0.85, 0.5);

      if (hitEnemy.health <= 0) {
        hitEnemy.state = 'dead';
        const def = ENEMY_DEFINITIONS[hitEnemy.type];
        this.callbacks.onEnemyDefeated(hitEnemy.type);
        this.callbacks.onShowToast(`Banished ${def.name}!`);
        if (def.isBoss) {
          const bossObj = this.objectives.find((o) => o.type === 'defeat');
          if (bossObj) bossObj.completed = true;
        }
      }
    }
  }

  public triggerInteract(): void {
    if (this.paused || !this.env) return;

    if (this.hiding) {
      this.hiding = false;
      this.callbacks.onShowToast('Stepped out of hiding.');
      this.emitHud();
      return;
    }

    const nearest = this.findNearestInteractive();
    if (!nearest) return;

    if (nearest.type === 'hide') {
      this.hiding = true;
      this.flashlightOn = false;
      this.callbacks.onShowToast('Hidden from view. Press Interact to exit.');
      this.emitHud();
    } else if (nearest.type === 'evidence') {
      nearest.consumed = true;
      nearest.mesh.visible = false;
      const payload = nearest.payload as { label: string } | undefined;
      soundEngine.playDetectorPing();
      // Link evidence discovery to nearest ghost
      for (const e of this.enemies) {
        if (e.state !== 'dead' && e.state !== 'captured') {
          e.evidenceCollected += 1;
          e.spiritEnergy = Math.max(0, e.spiritEnergy - 15);
          this.scannedEnemyId = e.id;
          break;
        }
      }
      this.callbacks.onEvidenceDiscovered(payload?.label ?? 'Paranormal Evidence');
      this.emitHud();
    } else if (nearest.type === 'collectible') {
      nearest.consumed = true;
      nearest.mesh.visible = false;
      const col = nearest.payload as NonNullable<ChapterDefinition['collectibles'][number]>;
      soundEngine.playPickup();
      const obj = this.objectives.find((o) => o.targetId === col.id);
      if (obj) obj.completed = true;
      this.callbacks.onCollectiblePicked(col);
      this.emitHud();
    } else if (nearest.type === 'document') {
      const doc = nearest.payload as StoryDocument;
      soundEngine.playPickup();
      const obj = this.objectives.find((o) => o.targetId === doc.id);
      if (obj) obj.completed = true;
      this.callbacks.onDocumentOpened(doc);
      this.emitHud();
    } else if (nearest.type === 'puzzle') {
      const puzzle = nearest.payload as PuzzleDefinition;
      this.callbacks.onPuzzleRequested(puzzle);
    } else if (nearest.type === 'exit') {
      const bossStillAlive = this.enemies.some(
        (e) => ENEMY_DEFINITIONS[e.type].isBoss && e.state !== 'dead' && e.state !== 'captured',
      );
      if (bossStillAlive) {
        this.callbacks.onShowToast('Defeat or Capture The Moon Mother before entering the Dawn Portal!');
        return;
      }
      if (!this.env.exitUnlocked) {
        this.callbacks.onShowToast(`Seal locked! Solve "${this.currentChapter.puzzle.title}" nearby.`);
        return;
      }
      const exitObj = this.objectives.find((o) => o.type === 'reach');
      if (exitObj) exitObj.completed = true;
      soundEngine.playDoorUnlock();
      this.callbacks.onChapterCompleted();
    }
  }

  private findNearestInteractive(): InteractiveNode | null {
    if (!this.env) return null;
    let best: InteractiveNode | null = null;
    let bestD = Infinity;
    for (const node of this.env.interactives) {
      if (node.consumed) continue;
      if (node.type === 'evidence' && !node.revealed && !this.uvActive) continue;
      const d = Math.hypot(node.x - this.playerX, node.z - this.playerZ);
      if (d <= node.radius && d < bestD) {
        bestD = d;
        best = node;
      }
    }
    return best;
  }

  private getGroundHeight(_x: number, _z: number): number {
    // All 5 supplied GLB world environments place walkable ground cleanly at Y = 0
    return 0;
  }

  private isPositionBlocked(x: number, z: number, radius: number): boolean {
    if (!this.env) return false;
    const half = getChapterWorldHalfExtent(this.currentChapter?.id ?? 1);
    if (Math.abs(x) > half || Math.abs(z) > half) return true;
    for (const c of this.env.circleColliders) {
      const dx = x - c.x;
      const dz = z - c.z;
      const minD = c.radius + radius;
      if (dx * dx + dz * dz < minD * minD) return true;
    }
    for (const b of this.env.boxColliders) {
      const cx = THREE.MathUtils.clamp(x, b.minX, b.maxX);
      const cz = THREE.MathUtils.clamp(z, b.minZ, b.maxZ);
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < radius * radius) return true;
    }
    return false;
  }

  private resolveCollisions(x: number, z: number, radius: number): [number, number] {
    const half = getChapterWorldHalfExtent(this.currentChapter?.id ?? 1);
    let rx = THREE.MathUtils.clamp(x, -half, half);
    let rz = THREE.MathUtils.clamp(z, -half, half);

    if (!this.env) return [rx, rz];

    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.env.circleColliders) {
        const dx = rx - c.x;
        const dz = rz - c.z;
        const distSq = dx * dx + dz * dz;
        const minD = c.radius + radius;
        if (distSq < minD * minD && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const push = minD - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        }
      }

      for (const b of this.env.boxColliders) {
        const closestX = THREE.MathUtils.clamp(rx, b.minX, b.maxX);
        const closestZ = THREE.MathUtils.clamp(rz, b.minZ, b.maxZ);
        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          if (distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            rx += radius;
          }
        }
      }
    }

    return [rx, rz];
  }

  /**
   * Resolves 3D capsule-to-capsule collisions between player and active monsters/ghosts.
   */
  private resolveActorCollisions(): void {
    const playerRadius = 0.44;

    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (a.state === 'dead' || a.state === 'captured' || a.capturingIntoTrap || a.disappearedTimer > 0) continue;

      const enemyRadiusA = a.collisionRadius;
      const minDist = playerRadius + enemyRadiusA;

      // Player <-> Enemy capsule separation
      if (!this.hiding) {
        const dx = this.playerX - a.x;
        const dz = this.playerZ - a.z;
        const d = Math.hypot(dx, dz);
        if (d < minDist && d > 0.001) {
          const overlap = (minDist - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          [this.playerX, this.playerZ] = this.resolveCollisions(this.playerX + nx * overlap, this.playerZ + nz * overlap, playerRadius);
          [a.x, a.z] = this.resolveCollisions(a.x - nx * overlap, a.z - nz * overlap, enemyRadiusA);
        }
      }

      // Enemy <-> Enemy separation
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (b.state === 'dead' || b.state === 'captured' || b.capturingIntoTrap || b.disappearedTimer > 0) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        const enemyRadiusB = b.collisionRadius;
        const minE = enemyRadiusA + enemyRadiusB;
        if (d < minE && d > 0.001) {
          const push = (minE - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          [a.x, a.z] = this.resolveCollisions(a.x - nx * push, a.z - nz * push, enemyRadiusA);
          [b.x, b.z] = this.resolveCollisions(b.x + nx * push, b.z + nz * push, enemyRadiusB);
        }
      }
    }
  }

  private resolveCameraPosition(
    pivX: number,
    pivY: number,
    pivZ: number,
    desX: number,
    desY: number,
    desZ: number,
  ): void {
    const steps = 10;
    let safeT = 1.0;

    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const sx = pivX + (desX - pivX) * t;
      const sy = pivY + (desY - pivY) * t;
      const sz = pivZ + (desZ - pivZ) * t;

      const groundMinY = this.getGroundHeight(sx, sz) + 0.45;
      if (sy < groundMinY) {
        safeT = Math.min(safeT, Math.max(0.25, (s - 0.5) / steps));
        break;
      }

      if (this.env) {
        let hit = false;
        for (const c of this.env.circleColliders) {
          const dx = sx - c.x;
          const dz = sz - c.z;
          const r = c.radius + 0.28;
          if (dx * dx + dz * dz < r * r && sy < 6.5) {
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (const b of this.env.boxColliders) {
            if (
              sx > b.minX - 0.34 &&
              sx < b.maxX + 0.34 &&
              sz > b.minZ - 0.34 &&
              sz < b.maxZ + 0.34 &&
              sy < 5.2
            ) {
              hit = true;
              break;
            }
          }
        }
        if (hit) {
          safeT = Math.min(safeT, Math.max(0.28, (s - 1) / steps));
          break;
        }
      }
    }

    const finalX = pivX + (desX - pivX) * safeT;
    const finalZ = pivZ + (desZ - pivZ) * safeT;
    const minGround = this.getGroundHeight(finalX, finalZ) + 0.52;
    const finalY = Math.max(minGround, pivY + (desY - pivY) * safeT);
    _camDesired.set(
      THREE.MathUtils.clamp(finalX, -35, 35),
      finalY,
      THREE.MathUtils.clamp(finalZ, -29.5, 29.5),
    );
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);

    if (!this.paused && this.playerRig && this.env) {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.updateGameplay(dt);
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateGameplay(dt: number): void {
    const elapsed = this.clock.elapsedTime;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
    this.toolCooldown = Math.max(0, this.toolCooldown - dt);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.8);

    // Recharge Tool Energy passively
    const toolDrain = (this.uvActive ? 2.5 : 0) + (this.amuletActive ? 1.8 : 0);
    this.toolEnergy = THREE.MathUtils.clamp(this.toolEnergy + (4.2 - toolDrain) * dt, 0, 100);
    if (this.toolEnergy <= 0.2) {
      this.uvActive = false;
      this.amuletActive = false;
    }

    // 1. Movement Input
    let moveX = this.joyX;
    let moveZ = this.joyY;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveX -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) moveX += 1;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) moveZ -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) moveZ += 1;

    const inputLen = Math.hypot(moveX, moveZ);
    if (inputLen > 1) {
      moveX /= inputLen;
      moveZ /= inputLen;
    }

    const wantsRun = (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchRun) && !this.crouching;
    const isMoving = inputLen > 0.08 && !this.hiding;
    const isRunning = isMoving && wantsRun && this.stamina > 4;

    if (isRunning) {
      this.stamina = Math.max(0, this.stamina - dt * 21);
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + dt * 14);
    }

    const baseSpeed = (isRunning ? 7.6 : this.crouching ? 2.6 : 4.6) * this.speedBonus;

    if (isMoving) {
      const sin = Math.sin(this.camYaw);
      const cos = Math.cos(this.camYaw);
      const worldMoveX = moveX * cos + moveZ * sin;
      const worldMoveZ = -moveX * sin + moveZ * cos;

      const nextX = this.playerX + worldMoveX * baseSpeed * dt;
      const nextZ = this.playerZ + worldMoveZ * baseSpeed * dt;
      [this.playerX, this.playerZ] = this.resolveCollisions(nextX, nextZ, 0.45);

      const targetYaw = Math.atan2(-worldMoveX, -worldMoveZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerTurnVel = diff;
      this.playerYaw += diff * (1 - Math.exp(-12 * dt));

      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0 && this.grounded) {
        soundEngine.playFootstep(isRunning);
        this.footstepTimer = isRunning ? 0.31 : 0.48;
      }
    } else {
      this.playerTurnVel *= 0.82;
    }

    // Jump & Gravity
    const groundY = this.getGroundHeight(this.playerX, this.playerZ);
    if (this.grounded) {
      this.coyoteTimer = 0.12;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && !this.hiding) {
      this.playerVelY = 6.4;
      this.grounded = false;
      this.crouching = false;
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
    }

    this.playerVelY -= 18 * dt;
    this.playerY += this.playerVelY * dt;
    if (this.playerY <= groundY) {
      this.playerY = groundY;
      this.playerVelY = 0;
      this.grounded = true;
    }

    // 2. Flashlight / UV Beam & Amulet Visuals
    const torchActive = (this.flashlightOn || this.uvActive) && this.battery > 0 && !this.hiding;
    if (this.flashlightOn && this.battery > 0) {
      this.battery = Math.max(0, this.battery - (dt * 1.15) / this.flashlightEfficiency);
      this.flashlight.intensity = this.battery < 15 && Math.sin(elapsed * 28) > 0.4 ? 1.8 : 6.4;
    } else {
      this.flashlight.intensity = this.uvActive ? 5.2 : 0;
      if (!this.flashlightOn && !this.uvActive) {
        this.battery = Math.min(100, this.battery + dt * 2.4);
      }
    }
    this.flashlight.color.setHex(this.uvActive ? 0xa78bfa : 0xfff4d4);

    if (this.playerRig) {
      this.playerRig.root.visible = !this.hiding;
      this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerRig.root.rotation.y = this.playerYaw;

      const anim: ActorAnimState =
        this.attackAnimTimer > 0
          ? 'attack'
          : !this.grounded
            ? 'jump'
            : this.crouching
              ? 'crouch'
              : isRunning
                ? 'run'
                : isMoving
                  ? 'walk'
                  : 'idle';
      animateRig(this.playerRig, anim, elapsed, 0, this.playerTurnVel, this.camPitch, dt);

      if (this.playerRig.flashlightCone) {
        this.playerRig.flashlightCone.visible = torchActive;
        const coneMat = this.playerRig.flashlightCone.material as THREE.ShaderMaterial;
        coneMat.uniforms.uColor.value.setHex(this.uvActive ? 0x8b5cf6 : 0xfff1c9);
      }
      if (this.playerRig.flashlightLens) {
        const lensMat = this.playerRig.flashlightLens.material as THREE.MeshStandardMaterial;
        lensMat.emissive.setHex(this.uvActive ? 0x8b5cf6 : 0xffe4a0);
        lensMat.emissiveIntensity = torchActive ? 3.0 : 0.08;
      }
    }

    if (this.amuletAuraMesh) {
      this.amuletAuraMesh.visible = this.amuletActive && !this.hiding;
      this.amuletAuraMesh.rotation.z = elapsed * 2.4;
    }

    const lookDirX = -Math.sin(this.camYaw);
    const lookDirZ = -Math.cos(this.camYaw);
    if (this.playerRig?.flashlightMount && !this.hiding) {
      this.playerRig.flashlightMount.getWorldPosition(_vec3);
      this.flashlight.position.copy(_vec3);
    } else {
      this.flashlight.position.set(this.playerX, this.playerY + (this.crouching ? 1.05 : 1.48), this.playerZ);
    }
    this.flashlightTarget.position.set(
      this.playerX + lookDirX * 12,
      this.playerY + 1.15 - this.camPitch * 4.5,
      this.playerZ + lookDirZ * 12,
    );

    // 3. Update Active Ghost Hunting Tools (Trap, Holy Seal, Energy Bolts)
    if (this.deployedTrap) {
      this.deployedTrap.orbMesh.rotation.y = elapsed * 2.5;
      this.deployedTrap.orbMesh.position.y = 0.46 + Math.sin(elapsed * 4) * 0.06;
    }
    if (this.deployedSeal) {
      this.deployedSeal.timer -= dt;
      this.deployedSeal.mesh.rotation.y = elapsed * 1.4;
      if (this.deployedSeal.timer <= 0) {
        this.scene.remove(this.deployedSeal.mesh);
        this.deployedSeal = null;
      }
    }

    for (let i = this.energyBolts.length - 1; i >= 0; i--) {
      const bolt = this.energyBolts[i];
      bolt.life -= dt;
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.z += bolt.vz * dt;
      bolt.mesh.position.set(bolt.x, bolt.y, bolt.z);
      bolt.mesh.rotation.y += dt * 12;

      let hit = false;
      for (const e of this.enemies) {
        if (e.state === 'dead' || e.state === 'captured' || e.capturingIntoTrap || e.disappearedTimer > 0) continue;
        const d = Math.hypot(e.x - bolt.x, e.z - bolt.z);
        if (d < 0.95) {
          hit = true;
          const mult = e.weakness === 'energy_blaster' ? 1.85 : 1.0;
          e.spiritEnergy = Math.max(0, e.spiritEnergy - Math.round(26 * mult));
          e.health = Math.max(10, e.health - 12);
          e.cloaked = false;
          e.revealedTimer = 8;
          setRigCloakOpacity(e.rig, 1.0);
          e.hitFlashTimer = 0.2;
          this.scannedEnemyId = e.id;
          e.state = 'chase';
          if (e.spiritEnergy <= 0) {
            this.callbacks.onShowToast(`${ENEMY_DEFINITIONS[e.type].name} Spirit Energy drained! Deploy Spirit Trap & Capture!`);
          }
          break;
        }
      }
      if (hit || bolt.life <= 0) {
        this.scene.remove(bolt.mesh);
        this.energyBolts.splice(i, 1);
      }
    }

    // UV Beam reveals evidence nodes & damages UV-weak ghosts
    if (this.uvActive && !this.hiding && this.env) {
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      for (const node of this.env.interactives) {
        if (node.type === 'evidence' && !node.consumed) {
          const dx = node.x - this.playerX;
          const dz = node.z - this.playerZ;
          const dist = Math.hypot(dx, dz);
          if (dist < 14) {
            const dot = (dx / Math.max(0.01, dist)) * fwdX + (dz / Math.max(0.01, dist)) * fwdZ;
            if (dot > 0.72) {
              node.revealed = true;
              node.mesh.traverse((obj) => {
                const m = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
                if (m && 'opacity' in m) {
                  m.opacity = 0.95;
                  m.emissiveIntensity = 2.0;
                }
              });
            }
          }
        }
      }

      for (const e of this.enemies) {
        if (e.state === 'dead' || e.state === 'captured' || e.capturingIntoTrap || e.disappearedTimer > 0) continue;
        const dx = e.x - this.playerX;
        const dz = e.z - this.playerZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 13) {
          const dot = (dx / Math.max(0.01, dist)) * fwdX + (dz / Math.max(0.01, dist)) * fwdZ;
          if (dot > 0.76) {
            e.cloaked = false;
            e.revealedTimer = 6;
            setRigCloakOpacity(e.rig, 1.0);
            const drainRate = e.weakness === 'uv_light' ? 24 : 9;
            e.spiritEnergy = Math.max(0, e.spiritEnergy - drainRate * dt);
            this.scannedEnemyId = e.id;
          }
        }
      }
    }

    // 4. Camera Update
    const camDist = this.hiding ? 2.6 : 4.55;
    const rightX = Math.cos(this.camYaw) * 0.5;
    const rightZ = -Math.sin(this.camYaw) * 0.5;
    const pivX = this.playerX + rightX * 0.45;
    const pivY = this.playerY + (this.crouching ? 1.05 : 1.56);
    const pivZ = this.playerZ + rightZ * 0.45;
    _camPivot.set(pivX, pivY, pivZ);

    const horizDist = camDist * Math.cos(this.camPitch * 0.45);
    const rawDesX = pivX + Math.sin(this.camYaw) * horizDist + rightX * 0.35;
    const rawDesY = pivY + 0.52 + Math.sin(this.camPitch) * 2.45;
    const rawDesZ = pivZ + Math.cos(this.camYaw) * horizDist + rightZ * 0.35;
    this.resolveCameraPosition(pivX, pivY, pivZ, rawDesX, rawDesY, rawDesZ);

    const camLerp = 1 - Math.exp(-12 * dt);
    this.camera.position.lerp(_camDesired, camLerp);

    if (this.cameraShake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.42;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.42;
    }

    _camTarget.set(
      this.playerX + lookDirX * 2.4 + rightX * 0.3,
      pivY - this.camPitch * 1.1,
      this.playerZ + lookDirZ * 2.4 + rightZ * 0.3,
    );
    this.camera.lookAt(_camTarget);

    // 5. Intelligent Ghost/Monster AI, Cloak, Whisker Navigation, Trap & Capture Physics
    let closestDangerDist = 999;
    let maxEmf = 1;
    const noiseRadius = this.hiding ? 1.5 : this.crouching ? 5.5 : isRunning ? 16 : 9.5;
    const diffDmgMult =
      this.difficulty === 'easy' ? 0.65 : this.difficulty === 'hard' ? 1.35 : this.difficulty === 'nightmare' ? 1.7 : 1.0;

    for (const enemy of this.enemies) {
      if (enemy.state === 'captured') continue;

      if (enemy.state === 'dead') {
        animateRig(enemy.rig, 'death', elapsed, enemy.phaseOffset, 0, 0, dt);
        continue;
      }

      // Spiral Vortex Capture Animation into Capture Orb
      if (enemy.capturingIntoTrap && this.deployedTrap) {
        const cap = enemy.capturingIntoTrap;
        cap.progress += dt / 1.35;
        const t = Math.min(1, cap.progress);
        const angle = cap.startYaw + t * Math.PI * 5;
        const currX = THREE.MathUtils.lerp(cap.startX, this.deployedTrap.x, t) + Math.cos(angle) * (1 - t) * 0.8;
        const currZ = THREE.MathUtils.lerp(cap.startZ, this.deployedTrap.z, t) + Math.sin(angle) * (1 - t) * 0.8;
        const baseGy = this.getGroundHeight(currX, currZ);
        enemy.rig.root.position.set(currX, baseGy + Math.sin(t * Math.PI) * 1.1, currZ);
        enemy.rig.root.rotation.y = angle;
        enemy.rig.root.scale.setScalar(Math.max(0.05, 1 - t * 0.92));

        if (t >= 1) {
          enemy.state = 'captured';
          enemy.rig.root.visible = false;
          const def = ENEMY_DEFINITIONS[enemy.type];
          this.callbacks.onGhostCaptured({
            id: `${enemy.type}_${Date.now()}`,
            type: enemy.type,
            name: def.name,
            title: def.title,
            difficultyLevel: def.difficultyLevel,
            capturedAt: new Date().toISOString().slice(0, 10),
            locationName: this.currentChapter.locationName,
            evidenceDiscovered: def.evidenceTypes,
            specialAbilities: def.specialAbilities,
            weakness: def.weakness,
          });
          this.callbacks.onShowToast(`Captured ${def.name} into Capture Orb!`);
          if (def.isBoss) {
            const bossObj = this.objectives.find((o) => o.type === 'defeat');
            if (bossObj) bossObj.completed = true;
          }
          if (this.deployedTrap) {
            this.scene.remove(this.deployedTrap.mesh);
            this.deployedTrap = null;
          }
        }
        continue;
      }

      if (enemy.disappearedTimer > 0) {
        enemy.disappearedTimer -= dt;
        if (enemy.disappearedTimer <= 0) {
          enemy.rig.root.visible = true;
          enemy.x = enemy.homeX + (Math.random() - 0.5) * 6;
          enemy.z = enemy.homeZ + (Math.random() - 0.5) * 6;
          enemy.state = 'patrol';
        }
        continue;
      }

      const def = ENEMY_DEFINITIONS[enemy.type];
      const dx = this.playerX - enemy.x;
      const dz = this.playerZ - enemy.z;
      const dist = Math.hypot(dx, dz);
      if (dist < closestDangerDist) closestDangerDist = dist;

      // Update EMF Reader Signal
      if (dist < 22) {
        const proximityTier = dist < 5 ? 4 : dist < 9 ? 3 : dist < 15 ? 2 : 1;
        const candidateEmf = Math.min(5, proximityTier + (enemy.difficultyLevel >= 4 ? 1 : 0));
        if (candidateEmf > maxEmf) maxEmf = candidateEmf;
      }

      // Holy Seal Effect
      if (this.deployedSeal) {
        const sealDist = Math.hypot(enemy.x - this.deployedSeal.x, enemy.z - this.deployedSeal.z);
        if (sealDist < 3.7) {
          enemy.sealedTimer = 0.25;
          enemy.cloaked = false;
          setRigCloakOpacity(enemy.rig, 1.0);
          const sealDrain = enemy.weakness === 'holy_seal' ? 28 : 12;
          enemy.spiritEnergy = Math.max(0, enemy.spiritEnergy - sealDrain * dt);
          this.scannedEnemyId = enemy.id;
        }
      }

      // Cloak Refresh & Weakness Escape Check
      if (enemy.revealedTimer > 0) {
        enemy.revealedTimer -= dt;
        if (enemy.revealedTimer <= 0 && enemy.difficultyLevel >= 2 && !def.isBoss && enemy.state === 'patrol') {
          enemy.cloaked = true;
          setRigCloakOpacity(enemy.rig, 0.08);
        }
      }

      // Check Spirit Trap Escape Timer if ghost sits weakened in trap too long without capture
      if (this.deployedTrap && enemy.spiritEnergy <= enemy.maxSpiritEnergy * 0.25) {
        const td = Math.hypot(enemy.x - this.deployedTrap.x, enemy.z - this.deployedTrap.z);
        if (td <= 3.3) {
          enemy.captureEscapeTimer += dt;
          if (enemy.captureEscapeTimer > 11.5) {
            soundEngine.playGhostEscape();
            enemy.captureEscapeTimer = 0;
            enemy.spiritEnergy = Math.min(enemy.maxSpiritEnergy, enemy.maxSpiritEnergy * 0.55);
            enemy.disappearedTimer = 3.0;
            enemy.rig.root.visible = false;
            this.callbacks.onShowToast(`${def.name} slipped the trap and vanished!`);
            continue;
          }
        } else {
          enemy.captureEscapeTimer = Math.max(0, enemy.captureEscapeTimer - dt * 0.5);
        }
      }

      enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
      enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
      enemy.sealedTimer = Math.max(0, enemy.sealedTimer - dt);

      const sightRange = (this.flashlightOn ? def.detectionRange : def.detectionRange * 0.68) * (this.hiding ? 0.2 : 1.0);
      const hearsPlayer = isMoving && dist < noiseRadius;
      const seesPlayer = !this.hiding && dist < sightRange;

      if (seesPlayer) {
        if (enemy.state !== 'chase' && enemy.state !== 'attack') {
          soundEngine.playMonsterGrowl();
          if (enemy.cloaked) {
            enemy.cloaked = false;
            setRigCloakOpacity(enemy.rig, 0.92);
          }
        }
        enemy.state = dist <= def.attackRange ? 'attack' : 'chase';
        enemy.investigateX = this.playerX;
        enemy.investigateZ = this.playerZ;
        enemy.stateTimer = 4.0;
      } else if (hearsPlayer && enemy.state === 'patrol') {
        enemy.state = 'investigate';
        enemy.investigateX = this.playerX;
        enemy.investigateZ = this.playerZ;
        enemy.stateTimer = 4.5;
      }

      let moveTargetX = enemy.x;
      let moveTargetZ = enemy.z;
      let speed = def.speed;
      let anim: ActorAnimState = 'walk';

      if (enemy.sealedTimer > 0) {
        speed = 0;
        anim = 'idle';
      } else if (enemy.state === 'patrol') {
        moveTargetX = enemy.patrolTargetX;
        moveTargetZ = enemy.patrolTargetZ;
        if (Math.hypot(moveTargetX - enemy.x, moveTargetZ - enemy.z) < 1.2) {
          enemy.patrolTargetX = enemy.homeX + (Math.random() - 0.5) * 14;
          enemy.patrolTargetZ = enemy.homeZ + (Math.random() - 0.5) * 14;
        }
      } else if (enemy.state === 'investigate' || enemy.state === 'search') {
        moveTargetX = enemy.investigateX;
        moveTargetZ = enemy.investigateZ;
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0 || Math.hypot(moveTargetX - enemy.x, moveTargetZ - enemy.z) < 1.0) {
          enemy.state = 'patrol';
        }
      } else if (enemy.state === 'chase') {
        moveTargetX = this.playerX;
        moveTargetZ = this.playerZ;
        speed = def.chaseSpeed;
        anim = 'run';
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0 && !seesPlayer) {
          enemy.state = 'search';
          enemy.stateTimer = 3.0;
        }
      } else if (enemy.state === 'attack') {
        anim = 'attack';
        speed = 0;
        if (dist > def.attackRange * 1.25) {
          enemy.state = 'chase';
        } else if (enemy.attackCooldown <= 0) {
          enemy.windupTimer += dt;
          if (enemy.windupTimer >= 0.38) {
            enemy.windupTimer = 0;
            enemy.attackCooldown = 1.35;
            if (!this.hiding) {
              const wardFactor = this.amuletActive ? 0.6 : 1.0;
              const dmg = Math.round(def.damage * diffDmgMult * wardFactor);
              const sanDmg = Math.round(8 * wardFactor);
              if (this.amuletActive) {
                this.toolEnergy = Math.max(0, this.toolEnergy - 6);
              }
              this.health = Math.max(0, this.health - dmg);
              this.sanity = Math.max(0, this.sanity - sanDmg);
              this.damageFlash = 1.0;
              this.cameraShake = 0.55;
              soundEngine.playJumpScare();
              if (this.health <= 0) {
                this.callbacks.onPlayerDied();
                return;
              }
            }
          }
        }
      }

      // Obstacle-aware Whisker Steering Navigation
      _toTarget.set(moveTargetX - enemy.x, 0, moveTargetZ - enemy.z);
      const tLen = _toTarget.length();
      if (tLen > 0.2 && speed > 0) {
        const baseAng = Math.atan2(_toTarget.z, _toTarget.x);
        const probeDist = 1.35;
        let chosenAng = baseAng;
        const checkOffsets = [0, 0.68, -0.68, 1.25, -1.25];
        for (const offset of checkOffsets) {
          const testAng = baseAng + offset;
          const tx = enemy.x + Math.cos(testAng) * probeDist;
          const tz = enemy.z + Math.sin(testAng) * probeDist;
          if (!this.isPositionBlocked(tx, tz, 0.52)) {
            chosenAng = testAng;
            break;
          }
        }

        const nx = enemy.x + Math.cos(chosenAng) * speed * dt;
        const nz = enemy.z + Math.sin(chosenAng) * speed * dt;
        [enemy.x, enemy.z] = this.resolveCollisions(nx, nz, 0.5);
        enemy.yaw = Math.atan2(-Math.cos(chosenAng), -Math.sin(chosenAng));
      } else if (enemy.state === 'attack') {
        enemy.yaw = Math.atan2(-dx, -dz);
      }

      const enemyY = this.getGroundHeight(enemy.x, enemy.z);
      enemy.rig.root.position.set(enemy.x, enemyY, enemy.z);
      enemy.rig.root.rotation.y = enemy.yaw;
      animateRig(enemy.rig, anim, elapsed, enemy.phaseOffset, 0, 0, dt);
    }

    // 6. Actor-to-Actor 3D Capsule Separation
    this.resolveActorCollisions();

    // Update EMF Reader clicks
    this.emfLevel = maxEmf;
    if (this.activeTool === 'emf_reader' && this.emfLevel >= 2) {
      this.emfClickTimer -= dt;
      if (this.emfClickTimer <= 0) {
        soundEngine.playEmfClick(this.emfLevel);
        this.emfClickTimer = Math.max(0.16, 1.15 - this.emfLevel * 0.2);
      }
    }

    // 7. Sanity, Haunting Light/Prop Disturbances & Audio
    const dangerLevel = THREE.MathUtils.clamp(1 - (closestDangerDist - 3) / 15, 0, 1);
    const portalDist = Math.hypot(
      this.currentChapter.exitPosition.x - this.playerX,
      this.currentChapter.exitPosition.z - this.playerZ,
    );
    const portalProx = THREE.MathUtils.clamp(1 - (portalDist - 4) / 22, 0, 1);
    if (dangerLevel > 0.35 && !this.hiding) {
      const sanMult = this.amuletActive ? 0.6 : 1.0;
      this.sanity = Math.max(0, this.sanity - dt * 2.6 * dangerLevel * sanMult);
    } else if (this.flashlightOn) {
      this.sanity = Math.min(this.maxSanity, this.sanity + dt * 0.9);
    }
    soundEngine.tickAtmosphere(dt, dangerLevel, portalProx);

    if (this.env) {
      this.env.portal.update(elapsed, dt, this.env.exitUnlocked);
      this.env.vegetation?.updateWind(elapsed);

      for (const node of this.env.interactives) {
        if (!node.consumed && (node.type === 'collectible' || node.type === 'document' || node.type === 'evidence')) {
          node.mesh.children.forEach((c, idx) => {
            if (idx === 1) {
              c.rotation.y = elapsed * 1.4;
              if (node.type !== 'evidence') {
                c.position.y = 1.0 + Math.sin(elapsed * 2.5) * 0.1;
              }
            }
          });
        }
      }

      // Ghosts cause ambient lights to flicker wildly & nearby props to tremble
      const hauntJitter = dangerLevel > 0.3 ? Math.sin(elapsed * 32) * dangerLevel * 1.6 : 0;
      this.env.flickerLights.forEach((l, idx) => {
        l.intensity = Math.max(0.4, 2.8 + Math.sin(elapsed * 13 + idx * 2.1) * 0.45 - hauntJitter);
      });
      this.env.disturbProps.forEach((prop, idx) => {
        if (dangerLevel > 0.45) {
          prop.rotation.z = Math.sin(elapsed * 18 + idx) * 0.028 * dangerLevel;
        } else {
          prop.rotation.z *= 0.85;
        }
      });
      this.env.lanternPivots.forEach((p, idx) => {
        p.rotation.z = Math.sin(elapsed * 1.8 + idx * 1.7) * 0.08;
        p.rotation.x = Math.cos(elapsed * 1.3 + idx * 0.9) * 0.04;
      });
      this.env.mistLayers.forEach((mist, idx) => {
        mist.position.x += Math.sin(elapsed * 0.18 + idx) * dt * 0.32;
        mist.rotation.y += dt * (idx % 2 === 0 ? 0.04 : -0.04);
      });
    }

    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningTimer = 14 + Math.random() * 18;
      this.lightningFlash = 1.0;
      soundEngine.playThunder();
    }
    const baseAmb = Math.max(0.45, this.currentTheme.ambientIntensity);
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.5);
      this.ambientLight.intensity = baseAmb + this.lightningFlash * 1.8;
    } else {
      this.ambientLight.intensity = baseAmb;
    }

    if (this.particlePositions && this.particlePoints) {
      const p = this.particlePositions;
      const rising = this.particleMode === 'embers';
      const vy = this.particleMode === 'rain' ? -14 : rising ? 2.2 : -1.4;
      for (let i = 0; i < p.length; i += 3) {
        p[i] += Math.sin(elapsed * 0.8 + i * 0.1) * dt * 0.45;
        p[i + 1] += vy * dt;
        if (rising && p[i + 1] > 18) p[i + 1] = 0.2;
        if (!rising && p[i + 1] < 0) p[i + 1] = 18;
      }
      this.particlePoints.geometry.attributes.position.needsUpdate = true;
      this.particlePoints.position.set(this.playerX, 0, this.playerZ);
    }

    if (this.dustPositions && this.dustPoints) {
      const d = this.dustPositions;
      for (let i = 0; i < d.length; i += 3) {
        d[i] += Math.sin(elapsed * 0.5 + i) * dt * 0.25;
        d[i + 1] += (Math.cos(elapsed * 0.7 + i) * 0.18 - 0.12) * dt;
        if (d[i + 1] < 0.2) d[i + 1] = 8.0;
      }
      this.dustPoints.geometry.attributes.position.needsUpdate = true;
      this.dustPoints.position.set(this.playerX, 0, this.playerZ);
    }

    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.066;
      this.emitHud(dangerLevel);
    }
  }

  private emitHud(dangerLevel = 0): void {
    const nearest = this.findNearestInteractive();
    const boss = this.enemies.find(
      (e) => ENEMY_DEFINITIONS[e.type].isBoss && e.state !== 'dead' && e.state !== 'captured',
    );

    // Nearest living ghost for Detector bearing & Scanned Ghost HUD
    let nearestGhost: EnemyInstance | null = null;
    let nearestGhostDist = 999;
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.state === 'captured' || e.disappearedTimer > 0) continue;
      const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
      if (d < nearestGhostDist) {
        nearestGhostDist = d;
        nearestGhost = e;
      }
    }

    let detectorBearing: string | null = null;
    if (nearestGhost && nearestGhostDist < 32) {
      const ang = Math.atan2(nearestGhost.x - this.playerX, -(nearestGhost.z - this.playerZ));
      const deg = ((ang * 180) / Math.PI + 360) % 360;
      const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
      detectorBearing = dirs[Math.round(deg / 45) % 8];
    }

    const focusGhost =
      this.enemies.find(
        (e) => e.id === this.scannedEnemyId && e.state !== 'dead' && e.state !== 'captured',
      ) ?? (nearestGhost && nearestGhostDist < 12 && !nearestGhost.cloaked ? nearestGhost : null);

    let trapReadyToCapture = false;
    if (this.deployedTrap) {
      trapReadyToCapture = this.enemies.some(
        (e) =>
          e.state !== 'dead' &&
          e.state !== 'captured' &&
          !e.capturingIntoTrap &&
          e.spiritEnergy <= e.maxSpiritEnergy * 0.25 &&
          Math.hypot(e.x - this.deployedTrap!.x, e.z - this.deployedTrap!.z) <= 3.4,
      );
    }

    let scannedGhost: ScannedGhostHud | null = null;
    if (focusGhost) {
      const def = ENEMY_DEFINITIONS[focusGhost.type];
      const inTrap = Boolean(
        this.deployedTrap && Math.hypot(focusGhost.x - this.deployedTrap.x, focusGhost.z - this.deployedTrap.z) <= 3.4,
      );
      scannedGhost = {
        name: def.name,
        difficultyLevel: focusGhost.difficultyLevel,
        spiritEnergyPct: Math.round((focusGhost.spiritEnergy / Math.max(1, focusGhost.maxSpiritEnergy)) * 100),
        weaknessLabel: formatWeaknessLabel(focusGhost.weakness),
        evidenceCount: focusGhost.evidenceCollected,
        cloaked: focusGhost.cloaked,
        sealed: focusGhost.sealedTimer > 0,
        inTrap,
      };
    }

    this.callbacks.onHudUpdate({
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      sanity: Math.round(this.sanity),
      maxSanity: this.maxSanity,
      battery: Math.round(this.battery),
      flashlightOn: this.flashlightOn,
      crouching: this.crouching,
      hiding: this.hiding,
      nearestPrompt: nearest ? nearest.label : null,
      nearestTargetId: nearest ? nearest.id : null,
      nearestTargetType: nearest ? nearest.type : null,
      objectives: this.objectives.map((o) => ({ ...o })),
      dangerLevel,
      equippedWeaponName: this.equippedWeaponName,
      equippedWeaponDurability: this.equippedWeaponDurability,
      activeTool: this.activeTool,
      unlockedTools: [...this.unlockedTools],
      toolEnergy: Math.round(this.toolEnergy),
      emfLevel: this.emfLevel,
      detectorBearing,
      detectorDist: nearestGhost && nearestGhostDist < 32 ? Math.round(nearestGhostDist) : null,
      trapDeployed: Boolean(this.deployedTrap),
      trapReadyToCapture,
      sealActive: Boolean(this.deployedSeal),
      amuletActive: this.amuletActive,
      uvActive: this.uvActive,
      scannedGhost,
      playerX: Math.round(this.playerX),
      playerZ: Math.round(this.playerZ),
      damageFlash: this.damageFlash,
      bossHealth: boss ? Math.max(0, Math.round(boss.health)) : null,
      bossMaxHealth: boss ? boss.maxHealth : null,
      bossName: boss ? ENEMY_DEFINITIONS[boss.type].name : null,
    });
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.visualViewport?.width || window.innerWidth;
    const h = this.container.clientHeight || window.visualViewport?.height || window.innerHeight;
    const aspect = w / Math.max(1, h);
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 1 ? Math.min(84, 62 / Math.pow(aspect, 0.35)) : 62;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === 'Space') this.triggerJump();
    if (e.code === 'KeyE') this.triggerInteract();
    if (e.code === 'KeyF') this.toggleFlashlight();
    if (e.code === 'KeyC' || e.code === 'ControlLeft') this.toggleCrouch();
    if (e.code === 'KeyJ' || e.code === 'Enter') this.triggerAttack();
    if (e.code === 'KeyQ') this.useActiveTool();
    if (e.code === 'KeyT') this.deploySpiritTrap();
    if (e.code === 'KeyG') this.triggerGhostCapture();
    if (e.code === 'Digit1') this.selectTool('emf_reader');
    if (e.code === 'Digit2') this.selectTool('ghost_detector');
    if (e.code === 'Digit3') this.selectTool('uv_flashlight');
    if (e.code === 'Digit4') this.selectTool('energy_blaster');
    if (e.code === 'Digit5') this.selectTool('holy_seal');
    if (e.code === 'Digit6') this.selectTool('spirit_trap');
    if (e.code === 'Digit7') this.selectTool('protective_amulet');
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private handleBlur = (): void => {
    this.keys = {};
    this.joyX = 0;
    this.joyY = 0;
    this.touchRun = false;
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.clearWorld();
    disposeProceduralTextures(this.textures);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
