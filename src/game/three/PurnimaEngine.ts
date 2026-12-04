import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ENEMY_DEFINITIONS, PLAYABLE_CHARACTERS } from '../../data/characters';
import { soundEngine } from '../audio/soundEngine';
import { atlasManager } from '../assets/atlasManager';
import {
  ChapterDefinition,
  CharacterId,
  Difficulty,
  EnemyType,
  GameSettings,
  HudSnapshot,
  MissionObjective,
  PuzzleDefinition,
  StoryDocument,
  ThemeConfig,
} from '../../types/game';
import { ActorAnimState, ArticulatedRig, animateRig, buildEnemyRig, buildPlayerRig } from './characters3d';
import { BuiltEnvironment, InteractiveNode, buildChapterEnvironment } from './environments';
import { ProceduralTextureSet, createProceduralTextures, disposeProceduralTextures } from './proceduralTextures';

// Pre-allocated scratch math objects for zero per-frame GC
const _vec3 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _toTarget = new THREE.Vector3();

type EnemyAIState = 'patrol' | 'investigate' | 'chase' | 'search' | 'attack' | 'dead';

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
  state: EnemyAIState;
  stateTimer: number;
  attackCooldown: number;
  windupTimer: number;
  hitFlashTimer: number;
  phaseOffset: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onCollectiblePicked: (item: NonNullable<ChapterDefinition['collectibles'][number]>) => void;
  onDocumentOpened: (doc: StoryDocument) => void;
  onPuzzleRequested: (puzzle: PuzzleDefinition) => void;
  onChapterCompleted: () => void;
  onPlayerDied: () => void;
  onEnemyDefeated: (enemyType: EnemyType) => void;
  onShowToast: (msg: string) => void;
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

  // Weather Particles
  private particlePoints: THREE.Points | null = null;
  private particlePositions: Float32Array | null = null;
  private particleMode: ThemeConfig['particleMode'] = 'embers';

  // World & Actors
  private env: BuiltEnvironment | null = null;
  private playerRig: ArticulatedRig | null = null;
  private enemies: EnemyInstance[] = [];
  private currentChapter!: ChapterDefinition;
  private currentTheme!: ThemeConfig;
  private currentSettings!: GameSettings;
  private difficulty: Difficulty = 'normal';
  private objectives: MissionObjective[] = [];

  // Player Physics & Survival State
  private playerX = 0;
  private playerY = 0;
  private playerZ = 22;
  private playerVelY = 0;
  private playerYaw = 0;
  private camYaw = 0;
  private camPitch = 0.24;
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
  private paused = false;
  private hudEmitTimer = 0;

  // Inputs (separated continuous held vs edge-triggered)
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
      64,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.15,
      160,
    );

    this.textures = createProceduralTextures(
      this.isSoftwareGl ? 1 : Math.min(4, this.renderer.capabilities.getMaxAnisotropy()),
    );

    // 3-Point Horror Lighting Rig
    this.ambientLight = new THREE.AmbientLight(theme.ambientHex, theme.ambientIntensity);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(theme.hemiSkyHex, theme.hemiGroundHex, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(theme.keyHex, theme.keyIntensity);
    this.keyLight.position.set(-14, 24, -18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 65;
    this.keyLight.shadow.camera.left = -22;
    this.keyLight.shadow.camera.right = 22;
    this.keyLight.shadow.camera.top = 22;
    this.keyLight.shadow.camera.bottom = -22;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.flashlight = new THREE.SpotLight(0xfff4d4, 5.5, 34, Math.PI / 5.2, 0.45, 1.35);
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
  ): void {
    this.clearWorld();
    this.currentChapter = chapter;
    this.difficulty = difficulty;
    this.objectives = chapter.objectives.map((o) => ({ ...o }));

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
    this.equippedWeaponName = equippedWeapon.name;
    this.equippedWeaponDamage = equippedWeapon.damage;
    this.equippedWeaponRange = equippedWeapon.range;

    this.playerX = chapter.spawnPosition.x;
    this.playerZ = chapter.spawnPosition.z;
    this.playerY = 0;
    this.playerVelY = 0;
    this.playerYaw = 0;
    this.camYaw = 0;
    this.camPitch = 0.24;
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
    this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
    this.scene.add(this.playerRig.root);

    // Spawn Enemies scaled by Difficulty
    const diffMult =
      difficulty === 'easy' ? 0.75 : difficulty === 'hard' ? 1.3 : difficulty === 'nightmare' ? 1.65 : 1.0;

    chapter.enemies.forEach((spawn, idx) => {
      const def = ENEMY_DEFINITIONS[spawn.type];
      const rig = buildEnemyRig(spawn.type, this.textures);
      rig.root.position.set(spawn.x, 0, spawn.z);
      this.scene.add(rig.root);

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
        state: 'patrol',
        stateTimer: 2,
        attackCooldown: 0,
        windupTimer: 0,
        hitFlashTimer: 0,
        phaseOffset: idx * 1.37,
      });
    });

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitHud();
  }

  private clearWorld(): void {
    if (this.env) {
      this.scene.remove(this.env.group);
      this.env = null;
    }
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
      this.playerRig = null;
    }
    this.enemies.forEach((e) => this.scene.remove(e.rig.root));
    this.enemies = [];
  }

  public applyTheme(theme: ThemeConfig): void {
    this.currentTheme = theme;
    this.scene.background = new THREE.Color(theme.skyHex);
    this.scene.fog = new THREE.FogExp2(theme.fogHex, theme.fogDensity);
    this.ambientLight.color.setHex(theme.ambientHex);
    this.ambientLight.intensity = theme.ambientIntensity;
    this.hemiLight.color.setHex(theme.hemiSkyHex);
    this.hemiLight.groundColor.setHex(theme.hemiGroundHex);
    this.keyLight.color.setHex(theme.keyHex);
    this.keyLight.intensity = theme.keyIntensity;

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
      color: theme.particleHex,
      size: theme.particleMode === 'rain' ? 0.14 : 0.22,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.particlePositions = positions;
    this.particlePoints = new THREE.Points(geo, mat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
  }

  // External Controls from React Touch / HUD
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

  public setEquippedWeapon(name: string, damage: number, range: number): void {
    this.equippedWeaponName = name;
    this.equippedWeaponDamage = damage;
    this.equippedWeaponRange = range;
  }

  public applyConsumableEffect(healAmount = 0, sanityAmount = 0, batteryAmount = 0): void {
    if (healAmount > 0) this.health = Math.min(this.maxHealth, this.health + healAmount);
    if (sanityAmount > 0) this.sanity = Math.min(this.maxSanity, this.sanity + sanityAmount);
    if (batteryAmount > 0) this.battery = Math.min(100, this.battery + batteryAmount);
    this.emitHud();
  }

  public completePuzzle(puzzleId: string): void {
    const obj = this.objectives.find((o) => o.targetId === puzzleId);
    if (obj) obj.completed = true;
    if (this.env) {
      this.env.exitUnlocked = true;
      const portalPlane = this.env.exitGateMesh.getObjectByName('portalPlane') as THREE.Mesh | undefined;
      if (portalPlane) {
        const blueTex = atlasManager.getSliceTexture('vfx_portal_blue');
        if (blueTex) {
          (portalPlane.material as THREE.MeshBasicMaterial).map = blueTex;
          (portalPlane.material as THREE.MeshBasicMaterial).needsUpdate = true;
        }
      }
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

    // Alert nearby enemies to gunshot/attack sound
    this.enemies.forEach((e) => {
      if (e.state === 'dead') return;
      const dist = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
      if (dist < (isFirearm ? 26 : 10) && e.state === 'patrol') {
        e.state = 'investigate';
        e.investigateX = this.playerX;
        e.investigateZ = this.playerZ;
        e.stateTimer = 5;
      }
    });

    // Forward hit check
    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    let hitEnemy: EnemyInstance | null = null;
    let bestDist = this.equippedWeaponRange;

    for (const enemy of this.enemies) {
      if (enemy.state === 'dead') continue;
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
      hitEnemy.health -= this.equippedWeaponDamage;
      hitEnemy.hitFlashTimer = 0.18;
      hitEnemy.state = 'chase';
      this.hitstopTimer = 0.045;
      this.cameraShake = Math.max(this.cameraShake, 0.28);

      // Knockback
      const kdx = hitEnemy.x - this.playerX;
      const kdz = hitEnemy.z - this.playerZ;
      const len = Math.max(0.1, Math.hypot(kdx, kdz));
      hitEnemy.x += (kdx / len) * 0.85;
      hitEnemy.z += (kdz / len) * 0.85;

      if (hitEnemy.health <= 0) {
        hitEnemy.state = 'dead';
        const def = ENEMY_DEFINITIONS[hitEnemy.type];
        this.callbacks.onEnemyDefeated(hitEnemy.type);
        this.callbacks.onShowToast(`Defeated ${def.name}!`);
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
      const bossStillAlive = this.enemies.some((e) => ENEMY_DEFINITIONS[e.type].isBoss && e.state !== 'dead');
      if (bossStillAlive) {
        this.callbacks.onShowToast('Defeat The Moon Mother before entering the Dawn Portal!');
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
      const d = Math.hypot(node.x - this.playerX, node.z - this.playerZ);
      if (d <= node.radius && d < bestD) {
        bestD = d;
        best = node;
      }
    }
    return best;
  }

  private resolveCollisions(x: number, z: number, radius: number): [number, number] {
    let rx = THREE.MathUtils.clamp(x, -36, 36);
    let rz = THREE.MathUtils.clamp(z, -30, 30);

    if (!this.env) return [rx, rz];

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

    return [rx, rz];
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
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.8);

    // 1. Movement Input (Keyboard + Touch Virtual Joystick)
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
      this.playerYaw += diff * (1 - Math.exp(-12 * dt));

      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0 && this.grounded) {
        soundEngine.playFootstep(isRunning);
        this.footstepTimer = isRunning ? 0.31 : 0.48;
      }
    }

    // Jump & Gravity (coyote time + input buffering)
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
    if (this.playerY <= 0) {
      this.playerY = 0;
      this.playerVelY = 0;
      this.grounded = true;
    }

    // Update Player 3D Rig & Animation
    if (this.playerRig) {
      this.playerRig.root.visible = !this.hiding;
      this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerRig.root.rotation.y = this.playerYaw;

      const anim: ActorAnimState =
        this.attackAnimTimer > 0
          ? 'attack'
          : this.crouching
            ? 'crouch'
            : isRunning
              ? 'run'
              : isMoving
                ? 'walk'
                : 'idle';
      animateRig(this.playerRig, anim, elapsed);
    }

    // Flashlight & Battery
    if (this.flashlightOn && this.battery > 0) {
      this.battery = Math.max(0, this.battery - (dt * 1.15) / this.flashlightEfficiency);
      this.flashlight.intensity = this.battery < 15 && Math.sin(elapsed * 28) > 0.4 ? 1.5 : 6.0;
    } else {
      this.flashlight.intensity = 0;
      if (!this.flashlightOn) {
        this.battery = Math.min(100, this.battery + dt * 2.4); // passive dynamo recovery when off
      }
    }

    const lookDirX = -Math.sin(this.camYaw);
    const lookDirZ = -Math.cos(this.camYaw);
    this.flashlight.position.set(this.playerX, this.playerY + (this.crouching ? 1.05 : 1.48), this.playerZ);
    this.flashlightTarget.position.set(
      this.playerX + lookDirX * 10,
      this.playerY + 1.1 - this.camPitch * 4,
      this.playerZ + lookDirZ * 10,
    );

    // 2. Smooth Damped Third-Person Horror Camera
    const camDist = this.hiding ? 2.6 : 4.8;
    const desiredX = this.playerX + Math.sin(this.camYaw) * camDist;
    const desiredY = this.playerY + 2.1 + Math.sin(this.camPitch) * 2.3;
    const desiredZ = this.playerZ + Math.cos(this.camYaw) * camDist;
    _camDesired.set(
      THREE.MathUtils.clamp(desiredX, -34, 34),
      Math.max(0.85, desiredY),
      THREE.MathUtils.clamp(desiredZ, -29, 29),
    );
    const camLerp = 1 - Math.exp(-10 * dt);
    this.camera.position.lerp(_camDesired, camLerp);

    if (this.cameraShake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.45;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.45;
    }

    _camTarget.set(this.playerX, this.playerY + (this.crouching ? 1.0 : 1.45), this.playerZ);
    this.camera.lookAt(_camTarget);

    // 3. Intelligent Enemy AI Update
    let closestDangerDist = 999;
    const noiseRadius = this.hiding ? 1.5 : this.crouching ? 5.5 : isRunning ? 16 : 9.5;
    const diffDmgMult =
      this.difficulty === 'easy' ? 0.65 : this.difficulty === 'hard' ? 1.35 : this.difficulty === 'nightmare' ? 1.7 : 1.0;

    for (const enemy of this.enemies) {
      if (enemy.state === 'dead') {
        animateRig(enemy.rig, 'death', elapsed, enemy.phaseOffset);
        continue;
      }

      const def = ENEMY_DEFINITIONS[enemy.type];
      const dx = this.playerX - enemy.x;
      const dz = this.playerZ - enemy.z;
      const dist = Math.hypot(dx, dz);
      if (dist < closestDangerDist) closestDangerDist = dist;

      enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
      enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);

      const sightRange = (this.flashlightOn ? def.detectionRange : def.detectionRange * 0.68) * (this.hiding ? 0.2 : 1.0);
      const hearsPlayer = isMoving && dist < noiseRadius;
      const seesPlayer = !this.hiding && dist < sightRange;

      if (seesPlayer) {
        if (enemy.state !== 'chase' && enemy.state !== 'attack') {
          soundEngine.playMonsterGrowl();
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

      if (enemy.state === 'patrol') {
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
              const dmg = Math.round(def.damage * diffDmgMult);
              this.health = Math.max(0, this.health - dmg);
              this.sanity = Math.max(0, this.sanity - 8);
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

      _toTarget.set(moveTargetX - enemy.x, 0, moveTargetZ - enemy.z);
      const tLen = _toTarget.length();
      if (tLen > 0.2 && speed > 0) {
        const nx = enemy.x + (_toTarget.x / tLen) * speed * dt;
        const nz = enemy.z + (_toTarget.z / tLen) * speed * dt;
        [enemy.x, enemy.z] = this.resolveCollisions(nx, nz, 0.5);
        enemy.yaw = Math.atan2(-_toTarget.x, -_toTarget.z);
      } else if (enemy.state === 'attack') {
        enemy.yaw = Math.atan2(-dx, -dz);
      }

      enemy.rig.root.position.set(enemy.x, 0, enemy.z);
      enemy.rig.root.rotation.y = enemy.yaw;
      animateRig(enemy.rig, anim, elapsed, enemy.phaseOffset);
    }

    // 4. Sanity Drain & Audio Atmosphere
    const dangerLevel = THREE.MathUtils.clamp(1 - (closestDangerDist - 3) / 15, 0, 1);
    if (dangerLevel > 0.35 && !this.hiding) {
      this.sanity = Math.max(0, this.sanity - dt * 2.6 * dangerLevel);
    } else if (this.flashlightOn) {
      this.sanity = Math.min(this.maxSanity, this.sanity + dt * 0.9);
    }
    soundEngine.tickAtmosphere(dt, dangerLevel);

    // 5. Interactive Bobbing + Flicker Lights + Lightning + Weather Particles
    if (this.env) {
      for (const node of this.env.interactives) {
        if (!node.consumed && (node.type === 'collectible' || node.type === 'document')) {
          node.mesh.children.forEach((c, idx) => {
            if (idx === 1) {
              c.rotation.y = elapsed * 1.4;
              c.position.y = 1.0 + Math.sin(elapsed * 2.5) * 0.1;
            }
          });
        }
      }
      this.env.flickerLights.forEach((l, idx) => {
        l.intensity = 2.6 + Math.sin(elapsed * 13 + idx * 2.1) * 0.45;
      });
    }

    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningTimer = 14 + Math.random() * 18;
      this.lightningFlash = 1.0;
      soundEngine.playThunder();
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.5);
      this.ambientLight.intensity = this.currentTheme.ambientIntensity + this.lightningFlash * 1.8;
    } else {
      this.ambientLight.intensity = this.currentTheme.ambientIntensity;
    }

    if (this.particlePositions && this.particlePoints) {
      const p = this.particlePositions;
      const rising = this.particleMode === 'embers';
      const vy = this.particleMode === 'rain' ? -14 : rising ? 2.4 : -1.8;
      for (let i = 0; i < p.length; i += 3) {
        p[i + 1] += vy * dt;
        if (rising && p[i + 1] > 18) p[i + 1] = 0.2;
        if (!rising && p[i + 1] < 0) p[i + 1] = 18;
      }
      this.particlePoints.geometry.attributes.position.needsUpdate = true;
      this.particlePoints.position.set(this.playerX, 0, this.playerZ);
    }

    // 6. Emit HUD Snapshot at ~15Hz so React UI stays silky smooth without thrashing
    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.066;
      this.emitHud(dangerLevel);
    }
  }

  private emitHud(dangerLevel = 0): void {
    const nearest = this.findNearestInteractive();
    const boss = this.enemies.find((e) => ENEMY_DEFINITIONS[e.type].isBoss && e.state !== 'dead');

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
    // Widen vertical FOV on portrait mobile screens so the 3D scene stays spacious
    this.camera.fov = aspect < 1 ? Math.min(84, 64 / Math.pow(aspect, 0.35)) : 64;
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
