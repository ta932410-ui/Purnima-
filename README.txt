PURNIMA 3D WORLD ENVIRONMENT PACK

Five actual glTF 2.0 binary environment meshes:
- 01_haunted_village.glb
- 02_cursed_forest.glb
- 03_haunted_mansion.glb
- 04_blood_moon_cemetery.glb
- 05_blood_moon_boss_arena.glb

Install:
1. Extract this ZIP.
2. Copy the five GLB files into public/assets/worlds/.
3. Load with Three.js GLTFLoader from /assets/worlds/<filename>.
4. These environments are Z-up with the ground plane at Z=0. Your engine may be Y-up; if so rotate the environment root and align physics/camera consistently.
5. Create a matching ground collider. GLB visuals do not automatically create physics colliders.

Quality note: These are original procedural low-poly 3D blockout environments with PBR materials, not photorealistic finished levels. They contain geometry only: no baked lighting, navmesh, audio, collision setup, particles, or animated characters. Add fog, lights, sound, decals, and optimized colliders in the game engine.
