import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ENEMY_DEFINITIONS } from '../data/characters';
import { getEnemyGlbSpec } from '../data/characterModels';
import { animateRig, buildEnemyRig, setRigCloakOpacity, upgradeRigWithGlb } from '../game/three/characters3d';
import { loadCharacterGLB } from '../game/three/glbLoader';
import { createProceduralTextures, disposeProceduralTextures } from '../game/three/proceduralTextures';
import { useViewportMetrics } from '../hooks/useViewportMetrics';
import { CapturedGhostRecord, EnemyType } from '../types/game';

interface GhostGalleryModalProps {
  capturedGhosts: CapturedGhostRecord[];
  xp: number;
  ghostCoins: number;
  onClose: () => void;
}

const ALL_TYPES = Object.keys(ENEMY_DEFINITIONS) as EnemyType[];

export const GhostGalleryModal: React.FC<GhostGalleryModalProps> = ({
  capturedGhosts,
  xp,
  ghostCoins,
  onClose,
}) => {
  const viewport = useViewportMetrics();
  const capturedMap = new Map<EnemyType, CapturedGhostRecord>();
  capturedGhosts.forEach((rec) => {
    if (!capturedMap.has(rec.type)) capturedMap.set(rec.type, rec);
  });

  const [selectedType, setSelectedType] = useState<EnemyType>(
    () => capturedGhosts[0]?.type ?? 'moon_mother',
  );
  const [glbStatus, setGlbStatus] = useState<'checking' | 'loaded' | 'missing'>('checking');
  const [glbPct, setGlbPct] = useState(0);

  const stageRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<EnemyType>(selectedType);
  selectedRef.current = selectedType;
  const isCaptured = capturedMap.has(selectedType);
  const capturedRecord = capturedMap.get(selectedType);
  const def = ENEMY_DEFINITIONS[selectedType];
  const glbSpec = getEnemyGlbSpec(selectedType);

  useEffect(() => {
    const mount = stageRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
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

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth || 280, mount.clientHeight || 260);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      (mount.clientWidth || 280) / Math.max(1, mount.clientHeight || 260),
      0.1,
      50,
    );
    camera.position.set(0, 1.45, 4.1);
    camera.lookAt(0, 1.1, 0);

    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x1c1917, 1.1));
    const key = new THREE.DirectionalLight(0xfca5a5, 1.8);
    key.position.set(2.5, 4, 3);
    scene.add(key);

    const textures = createProceduralTextures(1);
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.32, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: 0x1f171b, metalness: 0.4, roughness: 0.55 }),
    );
    pedestal.position.y = -0.07;
    scene.add(pedestal);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.025, 6, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.02;
    scene.add(ring);

    let activeType: EnemyType | null = null;
    let glbToken = 0;
    let rig = buildEnemyRig(selectedRef.current, textures);
    scene.add(rig.root);
    activeType = selectedRef.current;

    const tryAttachGlb = (type: EnemyType, currentRig: typeof rig) => {
      const spec = getEnemyGlbSpec(type);
      if (!spec) {
        setGlbStatus('missing');
        return;
      }
      glbToken += 1;
      const myToken = glbToken;
      setGlbStatus('checking');
      setGlbPct(0);
      loadCharacterGLB(spec, (pct) => {
        if (myToken === glbToken) setGlbPct(pct);
      })
        .then((inst) => {
          if (myToken !== glbToken || disposed) {
            inst.animator.dispose();
            return;
          }
          upgradeRigWithGlb(currentRig, inst.scene, inst.animator);
          setRigCloakOpacity(currentRig, capturedMap.has(type) ? 1.0 : 0.16);
          setGlbStatus('loaded');
        })
        .catch(() => {
          if (myToken === glbToken && !disposed) {
            setGlbStatus('missing');
          }
        });
    };

    const syncSelectedModel = () => {
      if (activeType !== selectedRef.current) {
        rig.glbAnimator?.dispose();
        scene.remove(rig.root);
        activeType = selectedRef.current;
        rig = buildEnemyRig(activeType, textures);
        scene.add(rig.root);
        tryAttachGlb(activeType, rig);
      }
      const unlocked = capturedMap.has(activeType);
      setRigCloakOpacity(rig, unlocked ? 1.0 : 0.16);
      camera.position.z = ENEMY_DEFINITIONS[activeType].isBoss ? 5.2 : 4.0;
    };
    tryAttachGlb(activeType, rig);
    syncSelectedModel();

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      syncSelectedModel();
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      rig.root.rotation.y = t * 0.72;
      animateRig(rig, 'idle', t, 0, 0, 0, dt);
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    const onResize = () => {
      const w = mount.clientWidth || 280;
      const h = mount.clientHeight || 260;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      rig.glbAnimator?.dispose();
      scene.remove(rig.root);
      disposeProceduralTextures(textures);
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [capturedGhosts]);

  return (
    <div
      className="fixed inset-0 z-40 bg-black/90 flex items-center justify-center p-2 sm:p-4 overflow-hidden"
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
      }}
    >
      <div className="purnima-panel rounded-xl w-full max-w-5xl h-full max-h-[92dvh] flex flex-col p-3 sm:p-5 overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10 shrink-0">
          <div>
            <h2 className="font-display text-lg sm:text-2xl font-bold text-white">
              3D Ghost Capture Collection
            </h2>
            <div className="text-[11px] sm:text-xs text-[var(--purnima-muted)] font-mono-num">
              Captured: {capturedMap.size} / {ALL_TYPES.length} · XP: {xp} · Ghost Coins: {ghostCoins}
            </div>
          </div>
          <button
            onClick={onClose}
            className="purnima-btn-primary px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold"
          >
            Close
          </button>
        </div>

        {/* Main Split: Entity Grid + Live 3D Model Viewer */}
        <div
          className={`flex-1 min-h-0 mt-3 grid gap-3 overflow-hidden ${
            viewport.isLandscape ? 'grid-cols-12' : 'grid-cols-1'
          }`}
        >
          {/* Left: 12 Entities Selector */}
          <div
            className={`${
              viewport.isLandscape ? 'col-span-5' : 'h-36'
            } overflow-y-auto purnima-scroll pr-1 grid grid-cols-2 gap-2 content-start`}
          >
            {ALL_TYPES.map((t) => {
              const eDef = ENEMY_DEFINITIONS[t];
              const caught = capturedMap.has(t);
              const active = t === selectedType;
              return (
                <button
                  key={t}
                  onClick={() => setSelectedType(t)}
                  className={`p-2 rounded-lg border text-left transition-all ${
                    active
                      ? 'border-sky-400 bg-sky-950/40'
                      : caught
                        ? 'border-emerald-700/60 bg-black/50 hover:border-emerald-400'
                        : 'border-white/10 bg-black/40 opacity-75 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-black/70 text-amber-300">
                      LVL {eDef.difficultyLevel}
                    </span>
                    <span className={`text-[10px] font-semibold ${caught ? 'text-emerald-400' : 'text-zinc-400'}`}>
                      {caught ? 'Captured' : 'Locked'}
                    </span>
                  </div>
                  <div className="font-display text-xs font-bold mt-1 truncate text-white">
                    {caught ? eDef.name : 'Unidentified Spirit'}
                  </div>
                  <div className="text-[10px] text-[var(--purnima-muted)] truncate">{eDef.title}</div>
                </button>
              );
            })}
          </div>

          {/* Right: Live 3D Specimen Viewer & Intel */}
          <div
            className={`${
              viewport.isLandscape ? 'col-span-7' : 'flex-1'
            } bg-black/45 border border-white/10 rounded-xl p-3 flex flex-col sm:flex-row gap-3 min-h-0 overflow-hidden`}
          >
            <div className="relative w-full sm:w-1/2 h-44 sm:h-full rounded-lg bg-gradient-to-b from-[#0b1120] to-[#050307] border border-sky-500/20 overflow-hidden shrink-0">
              <div ref={stageRef} className="w-full h-full" />
              {glbSpec && (
                <div className="absolute bottom-2 left-2 right-2 px-2 py-1 rounded bg-black/75 border border-white/10 text-[10px] flex items-center justify-between pointer-events-none">
                  <span className="font-mono-num truncate text-zinc-300">{glbSpec.fileName}</span>
                  <span
                    className={
                      glbStatus === 'loaded'
                        ? 'text-emerald-400 font-semibold'
                        : glbStatus === 'checking'
                          ? 'text-sky-300'
                          : 'text-amber-400'
                    }
                  >
                    {glbStatus === 'loaded'
                      ? 'GLB Loaded'
                      : glbStatus === 'checking'
                        ? `Loading GLB ${glbPct}%`
                        : 'GLB Missing'}
                  </span>
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0 overflow-y-auto purnima-scroll flex flex-col gap-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono-num uppercase px-2 py-0.5 rounded bg-red-950/70 border border-red-600/40 text-red-200">
                  Difficulty Level {def.difficultyLevel} / 5
                </span>
                {capturedRecord && (
                  <span className="text-[10px] font-mono-num text-emerald-300">
                    {capturedRecord.capturedAt}
                  </span>
                )}
              </div>
              <h3 className="font-display text-base sm:text-xl font-bold text-white">
                {isCaptured ? def.name : `Specimen #${ALL_TYPES.indexOf(selectedType) + 1} (Uncaptured)`}
              </h3>
              <p className="text-[var(--purnima-muted)] leading-relaxed">{def.description}</p>

              <div className="bg-black/50 rounded-lg p-2 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-sky-300 font-semibold">
                  Weakness Countermeasure
                </div>
                <div className="font-semibold text-white mt-0.5 capitalize">
                  {def.weakness.replace('_', ' ')}
                </div>
              </div>

              <div className="bg-black/50 rounded-lg p-2 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-amber-300 font-semibold">
                  Evidence Signatures
                </div>
                <div className="text-[var(--purnima-text)] mt-0.5">
                  {def.evidenceTypes.join(' · ')}
                </div>
              </div>

              <div className="bg-black/50 rounded-lg p-2 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-rose-300 font-semibold">
                  Supernatural Abilities
                </div>
                <div className="text-[var(--purnima-text)] mt-0.5">
                  {def.specialAbilities.join(' · ')}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
