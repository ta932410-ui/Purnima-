# PURNIMA — 23 Character GLB Pack

## Install
Copy the 23 `.glb` files from this folder into your React + Three.js project's:
`public/assets/characters/`

The expected URLs are:
`/assets/characters/aarav.glb` etc.

## Included
All 23 filenames match the character registry names supplied for PURNIMA.

## Important technical note
These are original, custom-generated procedural 3D static meshes exported as glTF 2.0 binary files. They are genuine 3D geometry with separate named mesh parts and PBR materials. They are **not** professionally sculpted, rigged, or animated character assets. `AnimationMixer` will not have clips to play until skeletal rigs and animation clips are added.

## Recommended next integration steps
1. Copy the GLB files into `public/assets/characters/`.
2. Keep the existing `GLTFLoader` / `DRACOLoader` pipeline.
3. Load each model using its exact registry filename.
4. Add colliders in the game engine; GLB geometry alone does not implement gameplay collision or AI.
5. For animation, rig the models and add animation clips, then connect them to `AnimationMixer`.
