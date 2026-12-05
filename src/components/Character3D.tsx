import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  CharacterGlbSpec,
  PURNIMA_CHARACTER_MODELS,
  resolveCharacterGlbUrl,
} from '../data/characterModels';
import {
  GlbAnimClipState,
  LoadedCharacterInstance,
  loadCharacterGLB,
} from '../game/three/glbLoader';

export interface Character3DModelProps {
  spec: CharacterGlbSpec;
  position?: [number, number, number];
  rotationY?: number;
  scale?: number;
  animationState?: GlbAnimClipState;
  autoRotateSpeed?: number;
  onProgress?: (pct: number) => void;
  onLoaded?: (instance: LoadedCharacterInstance) => void;
  onError?: (err: Error) => void;
}

/**
 * Inner React Three Fiber scene node for a real `.glb` character model.
 * Strictly renders ONLY genuine GLB geometry loaded via Three.js GLTFLoader;
 * never substitutes placeholder boxes, capsules, 2D images, emojis, or billboards.
 */
export const Character3DModel: React.FC<Character3DModelProps> = ({
  spec,
  position = [0, 0, 0],
  rotationY = 0,
  scale = 1,
  animationState = 'idle',
  autoRotateSpeed = 0,
  onProgress,
  onLoaded,
  onError,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const [loaded, setLoaded] = useState<LoadedCharacterInstance | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoaded(null);

    loadCharacterGLB(spec, onProgress)
      .then((instance) => {
        if (cancelled) {
          instance.animator.dispose();
          return;
        }
        setLoaded(instance);
        onLoaded?.(instance);
      })
      .catch((err) => {
        if (cancelled) return;
        onError?.(err instanceof Error ? err : new Error('Failed to load GLB model'));
      });

    return () => {
      cancelled = true;
    };
  }, [spec, onProgress, onLoaded, onError]);

  useEffect(() => {
    if (!loaded) return;
    loaded.animator.setState(animationState);
  }, [loaded, animationState]);

  useEffect(() => {
    return () => {
      loaded?.animator.dispose();
    };
  }, [loaded]);

  useFrame((_, delta) => {
    if (!loaded) return;
    loaded.animator.update(delta);
    if (groupRef.current && autoRotateSpeed !== 0) {
      groupRef.current.rotation.y += delta * autoRotateSpeed;
    }
  });

  if (!loaded) return null;

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={[scale, scale, scale]}
    >
      <primitive object={loaded.scene} />
    </group>
  );
};

export interface Character3DProps {
  modelIdOrFileName: string;
  animationState?: GlbAnimClipState;
  scale?: number;
  rotationY?: number;
  autoRotate?: boolean;
  interactiveOrbit?: boolean;
  className?: string;
}

const detectSoftwareWebGL = (): boolean => {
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
};

/**
 * Reusable `<Character3D />` React component using `@react-three/fiber`, `@react-three/drei`,
 * and Three.js `GLTFLoader`. Displays an async loading indicator and reports missing `.glb` files
 * without falling back to placeholder meshes, 2D images, emojis, CSS shapes, or billboards.
 */
export const Character3D: React.FC<Character3DProps> = ({
  modelIdOrFileName,
  animationState = 'idle',
  scale = 1,
  rotationY = 0,
  autoRotate = true,
  interactiveOrbit = true,
  className = 'w-full h-64',
}) => {
  const spec = useMemo<CharacterGlbSpec | undefined>(() => {
    return PURNIMA_CHARACTER_MODELS.find(
      (m) =>
        m.id === modelIdOrFileName ||
        m.fileName === modelIdOrFileName ||
        m.playableId === modelIdOrFileName ||
        m.enemyType === modelIdOrFileName,
    );
  }, [modelIdOrFileName]);

  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [clipNames, setClipNames] = useState<string[]>([]);

  useEffect(() => {
    setStatus('loading');
    setProgress(0);
    setErrorMsg(null);
    setClipNames([]);
  }, [modelIdOrFileName]);

  if (!spec) {
    return (
      <div
        className={`${className} rounded-xl border border-red-700/50 bg-black/80 flex flex-col items-center justify-center p-4 text-center`}
      >
        <div className="text-xs font-bold uppercase tracking-wider text-red-400">
          Unregistered Character Model
        </div>
        <div className="text-[11px] text-zinc-400 mt-1">{modelIdOrFileName}</div>
      </div>
    );
  }

  return (
    <div
      className={`${className} relative rounded-xl overflow-hidden bg-gradient-to-b from-[#0b101d] to-[#050307] border border-white/10`}
    >
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        camera={{ position: [0, spec.targetHeight * 0.62, spec.targetHeight * 2.15], fov: 40 }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
      >
        <ambientLight intensity={0.45} />
        <hemisphereLight args={[0x93c5fd, 0x1c1917, 0.9]} />
        <directionalLight
          position={[3.5, 5.5, 3.5]}
          intensity={1.9}
          color={0xfca5a5}
          castShadow={!isSoftwareGl}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <Environment preset="night" />

        <Character3DModel
          spec={spec}
          scale={scale}
          rotationY={rotationY}
          animationState={animationState}
          autoRotateSpeed={autoRotate && !isSoftwareGl ? 0.55 : 0}
          onProgress={(pct) => setProgress(pct)}
          onLoaded={(inst) => {
            setStatus('ready');
            setClipNames(inst.animations.map((a) => a.name));
          }}
          onError={(err) => {
            setStatus('error');
            setErrorMsg(err.message);
          }}
        />

        {interactiveOrbit && (
          <OrbitControls
            enablePan={false}
            enableDamping={!isSoftwareGl}
            target={[0, spec.targetHeight * 0.48, 0]}
            minDistance={1.4}
            maxDistance={6.5}
          />
        )}
      </Canvas>

      {/* Async Loading Indicator */}
      {status === 'loading' && (
        <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-2 p-4 text-center">
          <div className="w-7 h-7 rounded-full border-2 border-red-500 border-t-transparent animate-spin" />
          <div className="text-xs font-semibold text-white">
            Loading 3D GLB Model: {spec.fileName}
          </div>
          <div className="text-[11px] font-mono-num text-zinc-400">{progress}%</div>
        </div>
      )}

      {/* Honest Missing-File Diagnostic (Zero Placeholder Meshes) */}
      {status === 'error' && (
        <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center p-4 text-center">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
            Missing GLB Asset
          </div>
          <div className="text-xs text-white font-semibold mt-1">{spec.name}</div>
          <div className="text-[11px] font-mono-num text-red-300 mt-1 break-all">
            {resolveCharacterGlbUrl(spec.fileName)}
          </div>
          <div className="text-[10px] text-zinc-400 mt-1.5 max-w-xs">
            {errorMsg ?? 'Place the real .glb file in public/assets/characters/ to render.'}
          </div>
        </div>
      )}

      {/* Loaded Animation Clip Metadata */}
      {status === 'ready' && (
        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[10px] bg-black/65 px-2.5 py-1 rounded-lg border border-white/10 pointer-events-none">
          <span className="text-emerald-300 font-semibold truncate">{spec.fileName}</span>
          <span className="text-zinc-300 font-mono-num shrink-0 ml-2">
            {clipNames.length > 0 ? `${clipNames.length} clips` : 'Static GLB'}
          </span>
        </div>
      )}
    </div>
  );
};
