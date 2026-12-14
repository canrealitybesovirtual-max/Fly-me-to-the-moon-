# CLAUDE.md — Fly Me to the Moon (rocket engineering & orbital flight sim, GREY-BOX PHASE)

## Repo rule (user)
- This repo is only Fly Me to the Moon. Nothing from other projects (code, data, names, notes) goes in here.

## Game concept (user)
Fly Me to the Moon is a first-person rocket engineering and spaceflight sandbox for PC and VR where you build a ship from the hangar floor up, inspect it at 1:1 scale, climb inside the hatch, and launch into a living, procedurally generated solar system governed by realistic orbital physics. Whether you aim for the Moon, slingshot past it toward distant planets and deep space, or navigate fiery Earth re-entries, it balances tactile aerospace realism and walkable zero-G ship interiors with an instant creative mode so you can either engineer serious interplanetary missions or strap together an absurd contraption just to see how far it goes.
Game bible (shared doc): https://claude.ai/artifact/UwCz7M7ctDbXDHkKhfQNKF

## Cozy rule (user)
- Cozy over complication. Don't over-complicate anything: comfy controls, good window views, easy UI. Realism stays, but the player sees the few numbers that matter and one suggestion at a time; everything else is one key away.

## Multiplayer rules (PC, VR and phone cross-play, must stay compatible)
- One protocol for every device (`NET_PROTO`; bump it on ANY message or physics-constant change; a mismatch refuses the link with "both reload").
- Device-independent data only: people in the site-local frame (head pose; VR adds hand poses, PC hands are drawn at the sides), vessels in ECI (Earth-fixed when attached), craft as a parts list. Never send screen, input or device-specific values.
- The host owns the clock (simT) and the effective warp = lowest of every player's request and situation cap. Joiners steer their clock onto the host's (jump when not flying, slew when flying).
- Each player flies their own vessel from their own pad (host A, joiner B). Remote vessels are dead-reckoned (Kepler when coasting above 100 km) with corrections blended over 0.3 s.

## Phase Rule (READ FIRST)
**Art pass (user approved the grey-box).** Realism first: real data and physically based light, in steps, each tested in game.
- Only real, credited sources: NASA / NOAA public-domain imagery and data, CC0 materials. Credit each in the Assets list.
- Lighting is physical and shared: one sun irradiance (`SUN_E`), the air's transmittance table (`AT_LUT`) reddens the sun for the sky, the Earth and the scene light alike; ACES tone mapping, exposure 1.4.
- Keep VR / phone cost in mind: no screen-space post passes unless measured; textures 4096 at most.
- 1 unit = 1 m. Real dimensions everywhere (doors 2.1 m, stair risers 0.18 m, ladder rungs 0.3 m).
- Parts and the launch complex are still flat greys (`MAT`) until their art step.

## Deliverable
- Code lives in `dev.html` (edit this; serve over http to develop). `python3 tools/bundle.py` builds `index.html`: the complete game in one file, assets embedded as data URLs (user: must work anywhere, no server). Always rebuild and commit both. Data assets only in `assets/`, each built by a script in `tools/` from a cited public source (user approved, Dec 9). No placeholder stubs or TODOs.
- Three.js r187 via CDN ES modules (`importmap`), `BufferGeometryUtils.mergeGeometries`, `VRButton`.
- Controls: PC (WASD + mouse, pointer lock) and WebXR VR (controller ray UI, teleport + smooth locomotion).

## Environments to Block Out
**Huge open:**
- Earth: sphere R = 6,371,000 m, grey LOD terrain patches near the camera, flat ocean shell.
- Coastal equatorial launch complex: pad + flame trench, service gantry with walkable levels and elevator, crawlerway, assembly hangar (VAB-scale, ~160 m tall), control bunker, splashdown ocean.
- Space: InstancedMesh starfield (single draw call).

**Closed:**
- Hangar interior (rocket assembly floor, catwalks).
- Walkable interiors: 1-crew pod, 3-crew capsule, hab cabin with airlock, cupola.

## Modes
- **Engineering (default):** mass depletion, finite propellant, Isp-based thrust, drag, G-force and thermal failure.
- **Creative toggles (live):** Infinite Fuel, Indestructible, Zero-G, Hangar Jetpack, Instant Orbit Warp.

## Parts Catalog (sizes 1.25 / 2.5 / 3.75 m, top/bottom/radial snap nodes)
- Command: 1-crew pod, 3-crew capsule, hab cabin (airlock), cupola, drone guidance ring.
- Propulsion: LF/OX tanks (S/M/Jumbo), gimballed sea-level engine, vacuum engine, radial SRB, 4-way RCS + monoprop tank.
- Staging/Aero: stack decoupler, radial separator, nosecone, fairing, delta fins, grid fins, struts, docking port.
- Re-entry/Landing: ablative heat shield, drogue + main chutes, landing legs, solar panels, batteries.
- Use realistic stats modeled on real hardware (Merlin / RL-10 class engines, real tank dry-mass ratios).
- Editor: snap nodes, no overlap, live CoM and CoT vectors, drag-and-drop staging list.

## Physics (all Float64 JS numbers)
- μ = 3.986004418e14 m³/s². Gravity: g = μ / r².
- Earth rotation: 465 m/s at the equator, applied to the launch state.
- Thrust: F = ṁ · Isp · g0, with Isp interpolated between sea-level and vacuum by ambient pressure.
- Mass flow depletes propellant every tick. Δv readout uses Tsiolkovsky.
- Atmosphere: ρ(h) = 1.225 · e^(−h/8500), cut off above 100 km.
- Drag: F = ½ ρ v² Cd A (relative to the rotating atmosphere).
- Heating: q ∝ ρ v³. Only heat-shield parts facing retrograde survive. Track per-part temperature.
- Parachutes: drogue deploys at a safe dynamic pressure, then main deploys; deployment above the limit tears them.
- Orbit: Kepler elements from the state vector, a predicted conic line, and Ap/Pe/velocity readouts.
- Time warp 1×–1000×. Above 4×, coast on rails (analytic Kepler); only physics-tick while thrusting or in atmosphere.
- Fixed `dt = 1/120` with an accumulator. Rendering is fully decoupled.

## Architecture Rules
- `WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true })`.
- **Floating origin:** true positions are Float64. Rebase the scene when the ship is more than 2,000 m from the origin.
- **Interiors:** the player moves inside a stationary local proxy box. Only the camera is transformed to world space, so walking stays stable under thrust and rotation.
- EVA: zero-G jetpack exit through the airlock while in orbit.
- On launch, merge static hull meshes per stage with `mergeGeometries`. Split them again on staging.
- Starfield and surface scatter use `InstancedMesh`. Keep draw calls minimal.
- Code must be logical, efficient and realism-first. No dead code.

## Critical Gotchas (must handle)
- **Pin the CDN version** in the importmap and check that r187 exists. Addons load from `three/addons/...` (`webxr/VRButton.js`, `utils/BufferGeometryUtils.js`).
- **Serve over localhost/HTTPS.** WebXR (Quest) needs a secure context, and pointer lock needs a user click.
- **Float32 vertex limit:** at 6.4e6 m, float32 precision is only ~0.5 m. Build near-camera terrain as local patches with their own origin. Never put the full-detail Earth in one mesh.
- **Inertial frame (ECI):** run physics in the inertial frame and rotate the Earth mesh. Drag uses air-relative velocity `v − ω×r`. The pad and landed craft move with the ground.
- **Integrator:** use RK4 or velocity Verlet. Plain Euler drifts orbits. Renormalize the attitude quaternion every tick.
- **Time-warp cap:** 1000× at 120 Hz is too many steps. Cap substeps per frame (e.g. 2000) to avoid a spiral of death. Above that cap, go on rails, or limit warp while thrusting or in atmosphere.
- **Vessel = one rigid body:** sum mass, CoM and inertia tensor from the parts, and recompute on every burn tick and staging event. No per-part joint physics (too expensive). Struts raise the structural G limit.
- **Attitude control:** torque comes from engine gimbal, RCS and fins. Pair this with an SAS hold mode (prograde, retrograde, kill-rotation) so the craft is flyable.
- **Heating:** only exposed leading parts along the airflow take flux. Parts shielded behind a heat shield are protected.
- **Debris:** staged parts become separate vessels on rails. Despawn them past ~25 km or on impact.
- **Zero allocations per frame:** reuse Vector3/Quaternion scratch objects.
- **Grey-box rendering:** one directional light (sun) plus a hemisphere fill. Shadows only near the camera or off. No atmosphere shader yet.
- **Save/load craft** as JSON in localStorage so designs survive a reload.

## Build Passes (stop after each one for user in-game testing)
1. Physics core + Earth + launch complex grey-box + floating origin + PC controls.
2. Parts catalog + hangar editor (snapping, CoM/CoT, staging).
3. Flight: staging, map view, orbit prediction, time warp, re-entry, chutes, landing.
4. Walkable interiors + EVA + creative toggles + full WebXR.

## Testing
Ask the user to test in-game after each pass. Don't ask any other questions; choose sensible realistic defaults.

## Flaws found in this spec, and how we handle them (ease of use + replayability)
Fixed in pass 1:
- Real-scale orbit (~9.4 km/s, 8 min ascent) is brutal for new players → **G ascent assist**: pitch program with a low-AoA limit through max-Q, auto-staging, then closed-loop upper-stage insertion (linear-acceleration profile to 200 km, cutoff at circular speed). Any steering input hands control back. Tested headless: 206 × 192 km, max-Q 42 kPa, 4.2 G limit.
- A 1:1 complex is a long walk (VAB 1.4 km away, 160 m tall) → fast travel keys 1-6, elevators (gantry 13 levels, VAB catwalks), B boards from anywhere.
- Hold-down realism without frustration: ignition first, clamps release after 2.5 s only if TWR > 1 ("clamps held" message otherwise).
- Time warp silently capped → HUD says why (thrusting / atmosphere / on foot) and on-rails warp drops to 4× when you hit the atmosphere.

Fixed in pass 2:
- Nobody must build before flying: 3 stock presets (Falcon-class 3-crew, Atlas-class 1-crew + 2 SRB, sounding hop drone with chutes), the last design is the default launch craft.
- Unstable designs flew too well → CoP + aero torque (slender-body nose force, crossflow at the area centroid, fin lift, chute pull), off-axis thrust torque; editor shows CoM / CoP / CoT markers.
- Editor misplacement → snap nodes only (stack t/b, separator o, radial hull sides), overlap and 9 m gantry clearance check, ghost dark when it does not fit, delete takes the subtree and symmetry partners.
- Staging confusion → auto staging by stack depth (engines deepest first, decoupler fires with the next ignition, separators / fairings after, chutes last); drag chips for manual; HUD lists what the next stage does; Δv / TWR / burn time per burn from a staged burn-out simulation.

Planned (each later pass must add its part):
- Pass 4 done. Art pass (approved): 1 Earth + atmosphere (done), 2 launch complex + part materials (done), 3 engine plumes / re-entry plasma / smoke (done), 4 clouds (done). Moon pass: M1 ephemerides, n-body flight, map, landing (done); M2 craters, shadows, 1/6 g walking, Moon landing assist (done); M3 lunar contracts, free return, 11 km/s re-entry (done). Art step 5: scanned Apollo CM + cozy cabins (done). Cozy step: windows, simple HUD (done). Art step 6: detail textures + tower lights (done). Fun step: sound, shake, milestones (done). Cozy flight deck + eye adaptation (done). Interior redo + smooth geometry (done). Shadows + relief textures (done). Real-hardware exterior detail (done). Map design: handrails + pad furniture (done). Cozy minimal consoles (done). Control room level design (done). Realistic site: roads, fences, real props (done). Minimal HUD + pop-ups (done). Fast open gantry lift (done). Flash fix, fixed daylight, stand-up capsule, VR hands (done). VR self-body (done). Whole-game review fixes (done). VR button map + wrist dashboard (done). VR pointers, capsule hatch, launch-order console (done). Gap steps: 1 crew arm to the hatch + opening door (done), 2 docking (done), 3 cupola interior (done), 4 VR teleport (done), 5 progression ladder (done), 6 other planets (done), 7 money loop (done), 8 reputation (done), 9 research (done), 10 facilities (done), 11 fun hooks (done). Gap phases (user: each in a phase): 1 solar-system map + Mars transfer autopilot (done), 2 Mars / Venus air and surface, 3 planetary contracts, 4 outer planets + gravity assists, 5 hangar stock list, 6 multiplayer docking / EVA meet, 7 tutorial, 8 career leftovers, 9 rendezvous test fix. Empty pad until built (done). Builder tools (done). Easy restart + watch spots (done). GO three-button play (done).

## Pass log
### Pass 1 (done; in-game check needed)
- `index.html`: Earth (far shell RE-600 m + 3 tangent-plane LOD patches with own origins and holes), coastal equatorial site (pad mound, flame trench + deflector, hold-down table, 13-level gantry with switchback stairs at 0.18 m risers and an elevator, crew access arm aligned to the capsule hatch, 1 km crawlerway with a 5 % ramp, VAB 158 × 218 × 160 m with 139 m door, catwalks at 40 / 80 / 120 m and an elevator, mobile launcher platform, bunker with consoles, beach and ocean), one-draw starfield, ECI physics (RK4 1/120 s, Earth rotation, air-relative drag, Isp(p) thrust, propagating mass / CoM / inertia, gimbal + RCS torque, SAS hold / prograde / retrograde), staging into on-rails debris, Kepler readouts and on-rails warp, G and q·α structural failure, landing / splashdown / crash, floating origin (2 km).
- Default vehicle (until the editor in pass 2): Falcon-class 2-stage, 558 t, 9 × Merlin-class (914 kN vac, Isp 282/311), Merlin-Vac class (981 kN, 348 s), 3-crew capsule 9.5 t with RCS.
- Test hook: `?test` exposes `window.__sim` (run, walk, liftKey, elements...).

### Multiplayer + VR basics (done; Quest check needed)
- PeerJS 1.5.4 (CDN +esm, loaded only when hosting / joining), 4-digit code, `?broker=host:port` for a self-hosted relay, `?host` / `?join=1234`. Two pads (B at z -400 with a crawlerway spur).
- Pose packets 20 Hz on an unreliable channel (head, hands, feet, vessel state), hello / craft / ping on a reliable one. Avatars play back 100 ms late, interpolated.
- WebXR: VRButton, rig, local-floor; walking left stick (head-relative), snap turn, controllers mapped in the H panel; head-locked HUD panel.
- Tested headless (two pages, local `peerjs` server): avatar 0 m from the other player, clocks within 0.1 s after 1000x warp, warp = lowest request, remote rocket 0.0 m error in flight. Not tested: a real headset.

### Terrain: real Earth, low cost (done; in-game check needed)
- Site moved to the real Guiana Space Centre ELA-3 (5.239°N, 52.768°W): coastal, near-equatorial, ocean to the NE. Inclination from a due-east launch: 5.24°.
- `assets/earth_dem.bin.gz` (2.7 MB) from NOAA ETOPO1 (public domain) via ERDDAP, built by `tools/make_dem.py`: global 0.1° grid + 1' grid within ±4° of the site, row-delta int16, ocean = -1. Fractal detail below grid scale (also roughens coasts; open ocean gets none, so no fake islands). The complex footprint (FLAT) is levelled to the site's real height with a 400 m blend.
- Five tangent-plane rings (4 / 24 / 150 / 900 / 5000 km, ~96² cells, own origins), each hiding with altitude; an outer ring cuts its hole round the inner ring's current centre. Rebuild ~5 ms, only when a ring crosses its snap (size/8). Far shell 384 × 192 for whole-Earth views.
- Aerial haze: FogExp2, ~40 km visibility at sea level, scaled by air density at the camera, off above 100 km; colour = sky.
- Fast travel 6 = first water due east (~6.3 km).

### Pass 2: parts, hangar editor, aero (done; in-game check needed)
- Catalog (71 templates incl. size variants, sizes 1.25 / 2.5 / 3.75): LF/OX and LH2/LOX tanks S/M/J (bulk density 1030 / 344 kg/m³, real dry fractions), Merlin / RD-180 / 9-Merlin cluster / RL-10 / J-2 / Merlin-Vac classes, GEM-40 SRB, Black Brant sounding motor, RCS quad, monoprop, pod (Mercury), capsule (Dragon, heat shield), hab + airlock, cupola, drone ring, decouplers, interstages (enclose the engine), nose, fairing (procedural shell), docks, radial separator, delta / grid fins, struts, drogue + reefed main chutes (1 / 2 / 4 × 35 m), legs, solar (shadow-aware), batteries.
- Craft = parts tree JSON (localStorage `fmttm.craft.current.v1`, saves `fmttm.crafts.v1`). compileCraft → chunks (separable pieces) + stages. Vessel: 3D CoM, principal inertia (parallel axis), Euler with ext torque, power needed for SAS, uncrewed G limit 15 / crewed 9 (+1 per strut, max +6).
- Drag: nose-first 0.35 / blunt 0.8, tail-first heat shield 1.3 / base 1.0, crossflow sin²α, chutes fill over 2 s / 6 s (reefing), cut at touchdown.
- Hangar: F at the console on the VAB floor (fast travel 3). Craft stands 1:1 on the launcher platform. One canvas panel: PC on the left of the screen (free cursor, right-drag look, WASD fly), VR on the left controller with a right-hand ray. LAUNCH rolls out to your pad; the crew arm swings to the gantry level of the hatch (gates close the other levels).
- Multiplayer v2 (`NET_PROTO` 2): craft JSON on hello / launch, compiled on the other side; packets carry CoM, attached chunks, burning engines (flames per engine), other pad's crew arm follows their craft.
- Tested headless: Falcon 206 × 194 km (max-Q 45 kPa), Atlas 200 × 193 km (liftoff 1.6 G, max-Q 42 kPa), sounding hop 27 km, chutes ~1.7 G, touchdown 2.3 m/s; editor by real mouse clicks (panel, nodes, radial ×4, delete subtree, launch); multiplayer remote error 0.1-0.2 m, remote arm + flames.

### Player character (done; in-game check needed)
- `assets/cooper.glb` (282 KB): "Cooper" by Julien Hondaa, CC BY-SA 4.0 (credit on the start screen; adaptation shared under the same license). Grey, auto-rigged (19 joints, identity bind rotations) by `tools/make_avatar.py` from the user's file.
- Motion: the user's Mixamo locomotion `assets/locomotion.json` (built by `tools/make_locomotion.mjs`; 8 directions x walk / run / sprint + idle only), blended by real speed and direction, phase advanced by stride so feet do not slide; two-bone leg IK to the clip ankles + knee poles. The low-ready lean is eased to an upright walk (swing-twist: lean x0.35-0.6, facing kept).
- Head from the head pose; VR hands by arm IK (0 cm error tested); PC arms swing against the legs; a lower head (VR crouch) drops the hips up to 0.5 m. Body yaw follows the head when moving or past ~50 degrees.
- Tested headless: all gaits + crouch + hands screenshots; multiplayer avatar 0.1 m from the other player. No protocol change (NET_PROTO 2).

### Terrain relief + phone version (done; in-game check needed)
- User: no trees (removed; never add scatter unasked). Terrain flat only at the complex, then gentle hills: `hills()` two fbm bands (4 km, 1.2 km) up to ~130 m, land only, shore-tapered, rising from the levelled footprint to full size ~4 km out. Measured slopes: mean 1.8 deg, max ~10 deg.
- Phones / tablets (`MOBILE` = coarse pointer, or `?mobile`): left thumb stick (rim = run), right thumb drag look, pinch zoom in flight, per-mode buttons that call `keyAction` (one input path for keys and touch). Hangar: panel 2x size, tap buttons, drag to scroll, chips drag, tap the 3D view to place; stick moves right. Pixel ratio 1.5, fullscreen + landscape on Play, VR button hidden without WebXR.
- `NET_PROTO` 3: device 'phone' in hello / packets (phones join PC / VR games the same way). Tested headless on an emulated Pixel 7 (touch events): walk, look, buttons, travel, board, hangar tap / scroll; multiplayer, editor mouse test, no page errors.

### Pass 3: map, nodes, re-entry heat, quicksave (done; in-game check needed)
- Map view (M / Map button / both VR grips): camera round the Earth's centre, north up; conic line + Ap / Pe / ship / node markers sized by distance; drag orbit, wheel / pinch zoom 1.6-80 RE.
- Manoeuvre node (Y: Ap → Pe → off): Δv prograde / normal / radial (U/J I/K O/L, hold) fixed in ECI at the node; remaining Δv tracks thrust Δv actually flown; SAS 4 points at it (RCS hint in vacuum); rails warp stops 30 s before burn start; burn time from the rocket equation. Predicted orbit drawn live.
- Re-entry heat: Sutton-Graves on the leading stack part (pointed 15 %, blunt 50 %), windward strip, wake ×0.2, re-radiation ε 0.8; shields facing the flow are their own node with an ablator (holds 2200 K, 30 MJ/kg). Per-material limits; HUD shows the hottest part and ablator %. Break-up uses min(α, π−α) so shield-first flight is legal.
- Quicksave F5 / quickload F9 (`fmttm.quicksave.v1`): craft, attached chunks, part states, vessel state; refused in multiplayer.
- Staging guard: a stage that drops the only command part needs a second press.
- Tested headless: Falcon 206 × 194 km; +100 m/s node at Ap → 546.5 × 206.0 km as planned; quickload 0 m error; deorbit + capsule entry shield 1572 K, 6.9 G, drogue ~12 km, main ~2.6 km; editor, phone, multiplayer and file:// regressions pass, no page errors.

### Code review pass (done)
- Full review (physics, input / map / save, multiplayer / editor / render); 30+ fixes, all tested headless:
  - Physics: the body stays put when the CoM moves (staging jump was 7 m, now 3 mm; propellant drain drift gone); fairings split into two clamshell halves pushed sideways; solar output uses the cell face normal; ground contact up to 9 km (high terrain); throttle up at on-rails warp drops to physics; a rails step stops at the atmosphere edge.
  - Nodes: radial sign fixed; editing a node during its burn adds only the change; periapsis time within one orbit (hyperbolic too); new 0 m/s node no longer retires at once; warp slows toward the node stop through warpCap (reaches the host in multiplayer).
  - Revert / leave clear node, map, debris and the staging confirm; leave after a crash or splashdown recovers to the pad (VR had no way out); quickload validates the whole save before applying and keeps the ascent assist.
  - Input: no game keys while typing in a text box; keys released on blur / hidden tab; held touch buttons released when the pad is rebuilt; VR hands bound by the controllers' connected events; trigger held while boarding no longer swallows the next press.
  - Multiplayer: a third player cannot steal the host's fast channel; 10 s timeout closes the link and pings run from a timer; packets fully validated (lengths, warp steps, device); joiner can join again and keeps its orbit through the clock jump; remote prediction and flames from engines actually burning.
  - Editor: symmetry ids and manual stage numbers from the craft (one stage per symmetric set, unique after reload); symmetry copies checked against each other for overlap; open nodes cached per change.
  - Allocation-free hot paths (walk, chutes, ground contact, LOD hole check, aero torque, burn time, VR input).

### Booster recovery + landing assist (done; in-game check needed)
- A dropped stage with >= 3 legs, grid fins (or a guidance ring), throttleable engines and no crew flies itself home (`DRONES`): the ascent assist cuts its engines (MECO) when its propellant reaches the landing reserve (BOOST_DV 900 m/s); after separation it flips engines-first, does a 3-engine entry burn (~450 m/s from 70 km), falls through the air, then a single-engine hoverslam onto a droneship (91 x 52 m, deck 3 m). Point mass with gravity, drag, thrust along its own axis (slew 8-15°/s), fixed 1/60 s steps; flown ahead once at separation with the same steps so the droneship waits where it comes down. Warp capped at 4x while it flies; V watches it.
- Shared guidance `landGuide`: hoverslam lit when a braking burn at 80 % thrust with drag (2-D look-ahead) would stop at ~15 m, braking to 3 m/s at 15 m, then held descent rate, horizontal speed nulled, tilt <= 15°; below minimum throttle it burns at minimum while too fast, else cuts.
- G while falling (in the air or on an impact path) = the player's landing assist with the same guidance. New preset: Hopper (F9R Dev class, grid fins keep the unpowered engines-first fall stable).
- Aerodynamic break-up (q·α) only for slender stacks (L > 3 D): blunt capsules take any angle. New pitch / yaw aero damping (½ρu·CdA·l²·ω for the leading face and open chutes): capsules hang still under chutes.
- Tested headless: Falcon still 207 x 191 km; booster MECO with 12 t, entry burn 2420 -> 2030 m/s, landing burn from 1.5 km at 200 m/s, touchdown 1.6 m/s upright, 0.0 m from the deck centre, 1.5 t left; hopper hop to 4.3 km, assist lands it softly; capsule re-entry with RCS on and off splashes down; regressions pass.
### Replayability: weather + mission board (done; in-game check needed)
- Weather `WX`: one seeded profile per 24 h day (mulberry32 from `WX.seed`): surface trades 2-11 m/s, a wind band aloft 5-50 m/s at 9-14 km, deterministic gusts (sines in time and height), nothing above 30 km. `windECI(r, t)` feeds drag, aero torque, heating, α and q (air-relative = v − ω×r − wind); ground contact and landing guidance stay surface-relative. Drones and the impact predictor use the same winds.
- Mission board `MIS` (P on foot, first bunker console; VR: console press takes the next offer): four contracts a day from the world seed (plane orbit with launch window, any-plane orbit, GTO, hop near the pad, sounding > 100 km and recover, splashdown near a recovery ship at sea). GO / NO-GO advice (surface 15 m/s, aloft 40 m/s). "Wait for the window" jumps the clock (host / single player, before launch).
- Ascent assist flies the contract: target height and plane normal `A.n` (window contracts: the exact plane; else azimuth from the inclination). Cross-track uses the same linear-acceleration law as the vertical (time to go from `burnTime`); during the pitch program it leans against Earth-rotation speed off the plane. Above 200 km: insert to an ellipse (200 km x target), coast (RCS on, warp stops 60 s before), circularise in the orbit's own plane.
- Scoring 700·accuracy + 300·Δv efficiency; records in localStorage `fmttm.records.v1`. Impact predictor `IMP` (1 Hz, Kepler to the air then drag + wind) shows on the HUD and map.
- NET_PROTO 4: the hello carries `ws` (weather and board seed); the joiner adopts the host's.
- Tested headless: plane contracts 15°, 28.5°, 40°, 51.6° at 300-600 km: inclination and node error 0.00°, scores 880-934; default Falcon still 207-211 x 191-195 km; Hopper hop contract scored, assist lands 6/6 in random winds; sounding impact prediction 1.3 km off; t11 entry, booster (0.1 m from deck centre), multiplayer, editor, mobile, file regressions pass.
### Engineering+ failures (done; in-game check needed)
- Toggle on the mission board (localStorage `fmttm.failures.v1`, change before launch); scores ×1.2 with it on. Own vessel only (each player simulates their own; no protocol change: a dead engine simply leaves the flame list).
- `FAIL`: turbopump engine-out 6e-5 per engine-second at full thrust (~1 % per 170 s), 1 in 12 uncontained (vehicle lost); hard start 0.4 % per engine ignition; throttle valve sticks (2e-5 /s) at its level for 4-14 s (it keeps burning even at throttle 0). Ignitions per engine type: RD-180 class 1, J-2 class 2, Merlin / MVac class 4, RL-10 class 15; shutting down with none left (propellant remaining) kills the engine.
- Part runtime: `out` (dead engines of n), `ign`, `fire`, `stuck`, `stuckT`, `outA` (angle of the dead engine: its missing thrust is an off-axis torque the gimbal must hold). All "burning" checks (assist staging, burnTime, warp, landing assist, booster spec) skip dead engines. Quicksave keeps out / ign.
- Ascent assist: through max-Q, if the path is flatter than the pitch program it may lead the airflow by up to 7° (still under the 15° break-up limit), so a 9-engine first stage with one engine out at T+40 s still reaches 213 x 193 km.
- Tested headless: engine-out ascent to orbit; Hopper relights 1-3 work, the 4th shutdown leaves it dead; stuck valve keeps 415 kN at throttle 0 then frees; failures off: Falcon 202 x 193 km, booster 0.0 m from deck centre, plane contract 0.00°, t11 entry, multiplayer, editor, mobile, file regressions pass.
### Part costs + career budget (done; in-game check needed)
- Every part has `cost` (USD): engines and crew parts at public-figure order (Merlin 1D 1 M, 9-cluster 9.5 M, RD-180 25 M, RL-10 17 M, J-2 class 20 M, MVac 2 M, Dragon-class capsule 90 M), structure by dry mass (tanks 1.2 k$/kg, LH2 tanks 2 k$/kg, pyros / legs / fairings 3 k$/kg, guidance avionics 12 k$/kg). Propellant: RP-1/LOX 0.5 $/kg, LH2/LOX 0.85 $/kg, hydrazine 200 $/kg. Falcon-class 154 M, Atlas-class 93 M, Hopper 12 M, sounding 2.6 M. Hangar HUD shows the cost.
- `CAR` (localStorage `fmttm.career.v1`, toggle on the board, off = sandbox): start 250 M. Paid at ignition on the pad (not enough money: the engines stay cold). Ending a flight (revert / new craft / quickload) with the vehicle landed or splashed refunds 90 % of its hardware; scrubbed on the pad refunds all plus the propellant left; a booster that lands itself refunds 90 % of its hardware at touchdown. Contracts pay once (orbit 60 M, plane orbit 80 M, GTO 120 M, hop 8 M, sounding 15 M, splash 50 M; 60 % + 40 % by accuracy, ×1.2 with failures). Flight ids (`vessel.flight`, in quicksave) stop double refunds through quickload. Per device; no protocol change.
- Tested headless: Hopper launch −12.35 M, landed and reverted +11.1 M; pad scrub refunds; 1 M funds keeps the Falcon on the clamps; Falcon −154 M, booster landing +45.5 M; regressions (errors, editor, mobile, file, fx, multiplayer, entry, booster 0.0 m) pass.

### Return to launch site: LZ-1 + RTLS contract (done; in-game check needed)
- LZ-1: levelled 80 × 80 m slab 2.1 km from the pad (local 1500, 1500), fast travel 7 (touch 'LZ-1', VR cycles 7). Contract "Return to launch site" pays 30 M, done when the booster lands within 40 m of the centre.
- With the contract active, the separated booster holds attitude 8 s (`RTLS_WAIT`) while `rtlsSolve` (generator, `RTLS_RATE` steps per sim second, never a frame spike) plans the boostback. Boostback guidance is the real kind: three engines push the drag-free impact point (`vacImpact`, Kepler to the LZ radius) onto an aim point, throttle back in the last 8 km, cut inside the 1/60 s step. The solver only moves the aim point (secant on the touchdown miss: first flown without the landing divert so the miss is smooth, then the last metres with it) and keeps the best tested aim. Fails over to a droneship with a note.
- The ascent assist keeps MECO propellant for RTLS: dry × (e^((900 + 1.5 vh + 1000) / ve) − 1).
- Fixes found on the way: the entry burn lights only once the booster has turned retrograde (it was thrusting during the flip, 30 km off); landing-burn ignition is checked adaptively (every step near ignition, was every 15 steps = 30 m of scatter); braking credits a third of the present drag (drag falls with v²; a heavy booster crashed at 30 m/s).
- Tested headless: 5 RTLS runs land 0.0-2.5 m from the centre, prediction = result; forced failure lands on the droneship 0.9 m; Falcon droneship 0.8 m; hopper, plane contract 0.00°, failures, career, t11 entry, multiplayer, editor, mobile, file regressions pass.

### Rendezvous contract (done; in-game check needed)
- Contract `rdv` (pays 90 M): a spent Centaur-class upper stage (3.05 × 12.7 m, tumbling 0.5-2.5 °/s) on a circular 320-480 km orbit, 28.5-63.4°. Done within 200 m at under 1 m/s relative. Its state is the exact circle from the contract epoch (`tgtAt`), identical on every client.
- Launch window (`rdvWindow`): of the next eight plane crossings, the one whose target phase needs the least catching up; the board shows the phasing time. The ascent assist flies into the target plane at `rdvPark` = target − 120 km (≥ 200 km): the lower orbit gains on the target.
- HUD: range, phase angle against the Hohmann phase from the present radius (far), relative and closing speed (near 20 km), next closest approach (1 Hz, 120 conic samples + golden section). Map: target orbit line + marker. Target rendered within 300 km.
- SAS 5 at the target, SAS 6 against the relative velocity (touch: Target, Kill rel). RCS translation in the flight view (I/K fore-aft, J/L sideways, U/O down-up; touch RCS fwd / back): a quarter of each block's nozzles push each way, monoprop by Isp, counted in Δv; node keys now work in the map only. Translation caps warp like thrust. NET_PROTO 5.
- Tested headless: assist lands in the target plane to 0.00°; scripted Hohmann from 275 km leaves 2.2 km at the target radius; kill / close / kill with main engine + RCS completes (score 844-877, ~200 kg monoprop). Regressions (errors, editor, mobile, file, fx, multiplayer, entry, droneship 0.8 m, RTLS 999, plane contract, failures, career, hopper) pass.

### Pass 4, step 1: walkable cabins + cockpit view (done; in-game check needed)
- `CABIN` (pod1 / cap3 / hab): lining inside the hull (`MAT.cabin`, BackSide: invisible from outside, merged per chunk), window gaps (pod 1 front, capsule 4, hab 2 + door), floor, ceiling, seats, console with the cockpit display (`SCREEN` canvas = the flight HUD, 10 Hz, one texture for all), hab airlock room behind the door.
- Boarding straps you into the roomiest crewed cabin (`CAB`); Tab cabin / outside; B unstrap / strap in (near a seat). Unstrapped: no flight controls; the player lives in the cabin frame (stationary proxy), felt gravity = minus the proper acceleration `vessel.aP` (1 g on the ground, thrust presses you to the floor, free fall floats you; handrails 0.8 m/s at 1 m/s²). Walls stop motion axis by axis. A dropped cabin moves you to the next one, else outside.
- VR: rig on the cabin floor under the eye (seated 1.2 m, standing 1.62 m), facing the seat's way. Touch: View, Seat.
- Tested headless: capsule seat + console screenshot, pod window, unstrapped stand-up 1.30 -> 2.02 m eye and walk, float push in free fall; regressions pass.

### Pass 4, step 2: EVA (done; in-game check needed)
- F unstrapped, in free fall above `ATM_TOP`, engines off: out through the hab airlock (must stand in it, x >= 1.3) or the capsule / pod hatch (`HATCH`, part frame). Push-off 0.2 m/s outward, facing the hatch.
- `EVA` body: own exact conic (`keplerStep`) plus MMU-class jets (15 N per axis, 11.8 kg N2, Isp 65 s, dry 298.2 kg suit + crew + unit: ~24.7 m/s). WASD / Space / C jets (body frame), mouse turns, Q/E roll; jets cap warp. Gas only by the rocket equation; nothing pulls you back.
- F within 2 m of the hatch: back in unstrapped (airlock / cabin floor / pod seat). Tab helmet / 4 m behind (suit mesh only in the behind view). Touch set 'eva'. No net message (EVA body local), NET_PROTO unchanged. Quicksave refused outside.
- Tested headless (eva.cjs): strapped F refused, drift 0.2 m/s holds, 3 s back jet = +0.145 m/s and 0.071 kg exactly as predicted, F at 4 m refused, F at 1 m returns, strap in; helmet horizon screenshot.

### Pass 4, step 3: creative toggles (done; in-game check needed)
- `CRE` (localStorage `fmttm.creative.v1`, buttons on the mission board, live): Infinite fuel (no propellant, monoprop or EVA gas drawn), Indestructible (no G / aero break-up / burn-through / engine-burst loss; parts cap at their temperature limit; any impact sets you down landed or splashed), Zero-G (your vessel and EVA only: no gravity, warp capped to physics, EVA drifts straight), Hangar jetpack (on foot: Space up, C down, neither hovers; thrust 0-1.6 g, 4 m/s climb / sink, ceiling 250 m), Instant orbit warp (9: one rails coast to 60 s before the next Ap / Pe / node stop, clipped at the air; single player).
- Fuel / indestructible / zero-G mark `vessel.creative` (in quicksave): contracts then report "not scored"; career refuses them (and career cannot start with them on). Jetpack and warp change no physics. No protocol change (own vessel only).
- Tested headless (cre.cjs): jetpack 3 s climb 11.5 -> 22.2 m, hover holds, C lands and the pack idles, off = no lift; fuel pool unchanged after 25 s at full thrust; indestructible falls from ~900 m and lands at 146 m/s; zero-G 10 s in orbit Δv 0; jump lands 59.6 s before apoapsis; board on PC and phone.

### Pass 4, step 4: VR comfort (done; in-headset check needed)
- `VRC` (localStorage `fmttm.vr.v1`; mission board buttons; in VR left grip + X / Y). Vignette (default on): a black cone mask 0.15 m ahead of the eyes (camera child, depth test off) closes from 58° to 24° with the rig's rotation rate (artificial turning only: cabin pitch-over, camera orbit; > 20 rad/s = a cut, ignored) and G above 1.5; in fast (8/s), out slow (1.5/s); flight only.
- Fixed horizon (default off): in the cabin the rig keeps the local vertical as up and turns only with the cabin's heading (`horizonQ`; facing straight up uses the head's direction).
- Tested headless (vrc.cjs): horizonQ up·vertical 1.0000 and heading 1.0000 at 0-85° pitch-over; vignette targets 0 / 0.37 / 0.85 at 0 / 0.5 / 1 rad/s, 0.5 at 4.5 G; 0.5 s of 1.2 rad/s turn → k 0.84, decays out of VR; shader compiles, darkened corners on screen.

### Art step 1: Earth + atmosphere (done; in-game check needed)
- Earth surface (far shell + all LOD patches, one `ShaderMaterial` each, `earthMat`): NASA Blue Marble NG July base map (no baked relief) as albedo, Black Marble 2016 lights (warm, night side only), ETOPO water mask (0.1°, from `DEM.g`) for GGX sun glint. Sampled by Earth-fixed direction with a seam-safe `textureGrad`. Lit by the sun through the air (`sunT`) plus a blue sky-light term.
- Atmosphere: two back-faced shells (depth test off, drawn after the Earth, before everything else): multiply by the view ray's transmittance (T^(1/2.2), display space), then add single scattering (16 steps, Rayleigh 8 km, Mie 1.2 km g 0.8, ozone 10-40 km, Bruneton 2017 coefficients) plus an isotropic multiple-scattering term (1.4/4π). Sun disc (0.533°) behind it, reddened by the same pass.
- CPU twin (`skyL`, `atSunT`): sun light colour, hemisphere sky light (π × mean of zenith and horizon radiance) and earthshine in orbit, fog colour (horizon sky as displayed; fog mixes after tone mapping), stars only when the zenith is darker than deep twilight.
- Assets: `earth_day.jpg` (858 KB), `earth_night.jpg` (408 KB), 4096 x 2048, made by `tools/make_earth_tex.py` (sources and credit in it: NASA Earth Observatory).
- Tested headless: pad at noon (blue sky, white horizon, green rainforest), 2° below horizon (red band, stars), orbit 200 km (blue limb with an orange band, haze over the ocean), map (continents, glint).

### Art step 2: launch complex + part materials (done; in-game check needed)
- Sky light is now `scene.environment` (`ENV`, `envUpdate`): a 64 px half-float cube of a sky dome (zenith / horizon radiance from `skyL`, below the horizon the lit ground at albedo 0.15, from space the Earth's disc at 0.3 below the limb dip), prefiltered by PMREM into one reused target every 30 frames. Replaces the hemisphere light; metals reflect the sky.
- Part looks (`tplGeo` keys; `tp.mat` stays the thermal class): white paint (kerolox tanks, fairings, nosecones, fins, SRB cases, chute cans), aged orange foam (hydrolox tanks), carbon (decouplers, interstages, guidance rings, legs, struts, SRB nozzles), steel thrust structures, heat-darkened bells, coated niobium vacuum bells, PICA (heat shields, capsule and pod bases), titanium (grid fins, pressurant spheres, monoprop tanks), aluminium (docking rings, separators, batteries, foot pads, array booms), blue cells, dark René 41 shingles (Mercury-class pod), white MLI (hab, cupola).
- Complex: concrete (ambientCG Concrete048, CC0, `assets/concrete.jpg` 512 px) mapped triplanar in the complex's own frame at 2 m and 13.7 m scales (no tile repeat, no swim with the floating origin); painted steel structure.
- Tested headless (art2.cjs): pad from the ground and the tower, rocket in orbit; regressions pass.
- Fix: splashdown judged by sink rate (< 12 m/s) and drift (< 20 m/s), not total speed; t11 lost a capsule sinking at 7 m/s in a 12 m/s wind.

### Art step 3: plumes, smoke, re-entry plasma (done; in-game check needed)
- Plumes (`PLUME`, `plumeMat`, `flameSet`): one additive shader cone per engine (per cluster part), shaped by exit / ambient pressure (sea-level bells 70 kPa, vacuum 4 kPa, solids 60 kPa): width √(pe/pa) (0.85-25), length grows as W^0.6, necks at sea level. Hot core (exit-plane gas, fixed length in metres) plus a body that spreads and cools (radiance / W^2.5); Mach diamonds on the axis near pe ≈ pa (spacing 2 De √(pe/pa)). Kerolox: orange soot ~2000 K (peak 14, sun disc ~4.7e4 in the same units); hydrolox: faint blue with strong diamonds; solid: white, 40.
- `PLUME_LIGHT`: one point light (always in the scene, so no shader recompiles) at the plumes' radiance-weighted centre, intensity = radiance × projected area, fuel colour: lights the rocket, pad and smoke at night.
- Smoke (`SMK`, `smokeTick`): 4096 camera-facing puffs in ECI doubles, drifting to the air's velocity (Earth's rotation + wind, τ 1.5 s), growing with √age, lit by sun through the air + sky + the plume; pulled toward the eye by their radius (no hard ground cut). Exhaust trail from each plume's tail below 40 km (≤ 20 puffs/s per plume; SRB dense white 150 s, kerolox thin grey, hydrolox faint vapour); pad steam (rolling white cloud) where a plume reaches the ground near the site. Time jumps clear it.
- Re-entry (`GLOW`, `glowPlace`): a glowing shock-layer shell and wake turned into the air-relative flow, sized to the frontal extent; brightness from Sutton-Graves stagnation flux (0.3 per MW/m², from 2.5 km/s), orange, pinker above 6 km/s.
- Sky light refreshes at once when the sun's elevation jumps (time jumps), else every 30 frames.
- Tested headless (art3.cjs): liftoff (pad steam, plume core), 30 / 80 km (expanded plume), night liftoff, Atlas SRB steam, capsule at 68 km 7 km/s (orange sheath and wake).


### Art step 4: clouds (done; in-game check needed)
- `assets/clouds.jpg` (2048 x 1024, 1.1 MB) by `tools/make_cloud_tex.py` from NASA GIBS infrared at 2026-12-01 12:00 UTC (public domain): GOES-East / West and Himawari 10.3 µm, each pixel from the satellite that sees it most directly (≤ 62° off nadir: the disc edge reads cold), gaps from Aqua MODIS band 31 (day pass in daylight). Clear-sky temperature per 2.8° block (92nd percentile, raised to the 11° 97th − 6 K under overcast); deficit ΔT → cover (3-13 K), mean optical depth (4 + 1.2 ΔT, ≤ 80), top height ΔT / 6.5 K/km (smoothed, carried into gaps). No cloud read over surfaces below ~250 K (no infrared contrast). Channels: R √(τ/80), G top / 16 km, B cover.
- Detail (`CLOUD_GLSL`, CPU twin `clTau`): 3-D value noise (4 / 2 / 1 / 0.5 km cells, PCG integer hash: GPU and CPU agree exactly) on the sea-level sphere, cut at its (1 − cover) quantile so the cloudy fraction is the data's cover, mean τ kept; fades to the mean where a pixel is wider than the cells; drifts with the weather model's 2 km wind.
- Layer (`CLOUD`): polar grid round the camera's nadir (72 geometric rings out to the clouds' horizon, map height by vertex fetch), drawn at the nearest cloud surface (top from above, base below: base = top − 1 km − τ/8 km, ≥ 600 m). Opacity 1 − e^(−τ/μv); two-stream light (g 0.85): reflected 1 − T from above, diffuse transmitted from below (direct sun and the sky behind show through the blend). Above 16 km it draws before the air passes (hazed by them), below after the opaque scene with the scene haze.
- Shadows: the ground (`earthMat`) takes the two-stream transmittance of the cloud where the sun ray crosses its mid height. CPU twin (`cloudLight`): sun light × e^(−τ/μs) on the sun ray, sky light and haze colour → the cloud base overhead / cloud sides toward the horizon, cloud tops below raise the ground light; inside a cloud: scene fog = the cloud's extinction plus a shell at 3 visibility lengths.
- Tested headless (cl.cjs, cl2.cjs): pad (clear, as the data), 9 / 25 / 90 km, orbit, map (real cloud systems); forced 50 % cover τ 10 at 3 km: broken cloud from below and above, sun shadowed; real overcast (Dec 5 data) and in-cloud fog with the rocket visible at 80 m; GPU = CPU hash.

### Moon pass, step 1: the real Moon, n-body flight, landing (done; in-game check needed)
- Clock: simT 0 = 2026-12-01 12:00 UTC (JD 2461376.0), TT = UT + 69.2 s; Earth rotation from GMST (Meeus 12.4). Sun: Meeus ch. 25. Moon: Meeus ch. 47 (ELP truncated); checked against JPL Horizons, < 40" and < 40 km. Ephemeris cache `EPH`: 600 s nodes, Hermite for the Moon, linear for the Sun.
- Moon orientation: IAU WGCCRE 2009 (E1-E13), precessed to date; sub-Earth point within 0.01° of Horizons. μ 4.9048695e12, R 1737.4 km, sphere of influence 66,100 km.
- Gravity: Earth + Moon + Sun (third bodies direct minus indirect) in RK4 physics and in an adaptive Dormand-Prince 5(4) `propagate` (1 mm + 1e-11 r per step) for rails, EVA, remote vessels and the map. Proper acceleration (G, felt weight) subtracts the third-body pull.
- Landing: below 12 km over the Moon (`MOON_LOW`) no rails, LOLA contact (legs < 6 m/s, tilt < 0.45 rad); landed craft ride the Moon's rotation (`vessel.body`); liftoff works. Quicksave v2 keeps the body. NET_PROTO 6 (packets att 2 = on the Moon).
- Map: B toggles Earth / Moon focus; conic when it is good enough, else a 10-day numeric path in up to 3 patches (each in its ruling body's frame) with the Moon closest approach; HUD "Moon closest X in T" / "MOON impact". SAS pro / retro, readouts and nodes relative to the ruling body (ground-relative low down).
- Look: `assets/moon.jpg` (LROC WAC colour 4096 px), `assets/moon_dem.bin.gz` (LOLA 0.25°, int16), `assets/moon_nrm.jpg` (LOLA slopes) by `tools/make_moon_tex.py`. Lommel-Seeliger with the Moon's phase law (0.026 α + 4e-9 α⁴), earthshine (Earth albedo 0.367), the Earth's umbra / penumbra. Displaced sphere far, LOD rings (`mPatches`, the Earth's `Patch` on LOLA heights) near, the sphere holed under them. Eclipses dim the sun light and solar power (`moonVeil`); regolith sky light near the surface (`envMoon`).
- Tested headless: Horizons comparison; 100 km lunar orbit ±0.4 km over a day; LEO a unchanged over 10 orbits; TLI 3193 m/s → 100 km pericynthion after 2.42 d, map prediction within 0.1 km; capture 2939 × 57 km; 20 m drop destroyed at 8 m/s, 5 m drop landed 4.0 m/s at 0.166 G; landed 3 days fixed; quickload on the Moon; liftoff; craft sits on the visible ground.

### Moon pass, step 2: craters, shadows, walking, landing assist (done; in-game check needed)
- Craters below the DEM (2 m - 16 km, `CR`, `crCell`, `moonHd`): Poisson per 3-D hash cell (shell one cell thick round the reference sphere: uniform per area, identical everywhere). Counts per octave from the Neukum et al. 2001 production function at N(1) of the Neukum chronology for the local age, capped by the standard lunar equilibrium (Trask 1966, 10^-1.1 D^-2 per km²); age from the LROC albedo (darkest tenth 3.5 Ga, brighter than the 30th percentile 4.1 Ga, `MAGE`). Shape: Pike 1977 fresh simple craters (depth 0.196 D^1.010, rim 0.036 D^1.014) times a degradation state 0.25-1, parabolic bowl, ejecta flank (r/R)^-3 to 2 R; 1 in 10 fresh with bright ejecta.
- Rings (`MoonPatch`): 250 m / 1 / 4 / 24 / 150 / 900 km, cells 2.5 m to 9.4 km; each splats the octaves its grid resolves, fading out at its edge those the next ring leaves out (no seams). Shading from the mesh normals; per-vertex sun shadows marched on the CPU along the sun's azimuth (exact chords, curvature, soft over the sun's disc), one ring refreshed per frame once the sun has moved 0.05°. Builds 7-24 ms, only when a ring snaps. Contact, radar and the assist use `moonHd`.
- Landing assist at the Moon (G once falling: periapsis in the ground or below 40 km): `landGuide` in vacuum brakes along retrograde, throttled so the predicted stop stays at the "high gate" (15 m + 5 % of the braking distance, ≤ 3 km), then the terminal descent with up to 30° of lean. `stopHeight` now includes the centrifugal relief of the speed over the curved ground and steps long burns coarser. Tested: three descents from a 15 km orbit land soft (~30 t propellant on the Hopper, ~1.7 km/s).
- Walking on the Moon (F unstrapped, landed on the Moon): down the ladder to the ground 1.5 m out from under the hatch. State from the Moon's centre (`EVA.mp / mu`): walk 1 m/s, Shift lope 2 m/s, traction 0.8 of the lunar weight, Space jump 1.3 m/s; F within 3 m of the ladder climbs back in. Warp capped to physics while walking. Tested: 1.00 / 2.00 m/s, hop apex 0.53 m in 1.58 s (theory 0.52 m, 1.60 s), back in at the ladder.

### Moon pass, step 3: lunar contracts, free return, lunar-return entry (done; in-game check needed)
- Shock-layer radiation on the leading part: Tauber & Sutton 1991 (J. Spacecraft Rockets 28(1)), q = 4.736e4 Rn^a rho^1.22 f(V) W/cm², f tabulated 9-16 km/s (`TS_F`, `radHeat`), added to Sutton-Graves. Zero below 9 km/s (LEO entries unchanged).
- Capsule lift: a heat shield as the widest bottom part makes a blunt body (`vessel.capRs`, sphere cap 1.2 D as Apollo 4.69 m / 3.91 m). Shield first, the face force leans CAP_W = 0.79 of the way from the drag line to the axis (Apollo 4 flight: α 25.5°, L/D 0.368, Hillje NASA TN D-5399) and acts through the sphere centre; ballast off the axis (`trim`, 0.25 m on the 3-crew capsule) trims it near 25° (tested 24-25°).
- Entry SAS: with the capsule in the air shield first, SAS rolls to hold the lift's bank about the air-relative velocity (`capEntry`, 0 = lift up; Q/E set a new bank); aero trims pitch / yaw. G on a falling capsule with no engines: entry assist, Apollo-style drag tracking at 4 g (Graves & Harpold, NASA TN D-6725), lift up below 2.5 km/s.
- Tested 11.0 km/s from 121.9 km: assist splashes at -5.0° (3.7 G), -5.6° (4.0 G), -6.5° (7.8 G); -7.2° exceeds the 9 G crew limit; lift up at -5.6° without the assist skips out (as it should).
- Lunar contracts: one a day beside the four Earth offers: free return (pass within X km, come home intact), lunar orbit (Pe > 15 km, Ap < X, engines off), landing (legs, < 3 m/s), landing and return. Launch window: the site under the Moon's orbit plane (`moonPlane`); the ascent assist flies into that plane. Δv scoring baselines 12.6 / 13.6 / 15.6 / 18.5 km/s. `vessel.minMoonAlt` (physics and rails, `railMoon`) and `moonLanded` are saved with quicksave.
- Y node cycle: Ap → Pe → Moon → off. From a parking orbit: `tliPlan` (sliced 6 ms a frame) finds a prograde burn whose n-body path passes behind the Moon at 150 km and falls back to a 45 km vacuum perigee: burn time for the signed lunar miss (regula falsi), burn size for the return perigee. On a translunar or return coast: `mccPlan`, a midcourse correction 10 min ahead (prograde + radial, Newton; under 0.3 m/s says on course). Plans in 60-150 ms.
- Preset "Heavy-class lunar": two side cores, hydrolox upper stage (J-2 class), 3-crew capsule; ~13.1 km/s.
- Tested end to end (moon11): window, ascent into the Moon's plane (0.00°), TLI 3167 m/s (136 s burn), MCC 15 / 1.5 / 2.2 m/s, Moon at 149 km after 2.89 d, back after 5.95 d at 11.0 km/s, perigee 47 km, entry assist peak 5.8 G, splash, contract 974 points.

### Art step 5: real command module + cozy cabins (done; in-game check needed)
- `assets/apollo_cm.glb` (3.6 MB) by `tools/make_capsule.mjs`: the Smithsonian NASM 3D scans of Apollo 11 "Columbia", exterior d8c6457e + interior d8c63e8a (CC0 1.0; credit: Smithsonian Institution, National Air and Space Museum), from the CC0 GLB repack huggingface.co/datasets/codepawl/smithsonian-3d-glb (lod1, 1024 px WebP, normal maps). Display tilt removed (exterior is then axis-aligned, Ø 3.91 m = the real CM), interior registered on the forward tunnel (+20 cm: 25-30 cm of wall all round), cut to 117 k triangles with meshoptimizer's permissive simplifier weighing UVs (the scans are ~2 vertices per triangle of UV islands: plain simplification stalls at the seams), meshopt-compressed. Loaded once (`CMX`, three's MeshoptDecoder), baked to Float32 in the part frame, one MAT key per scan material so it merges per chunk; the untextured window filler is dark glass (front side only: you look out through it).
- New part `cm.apollo` "3-crew command module (Apollo class)": NASA figures, 5,560 kg with 120 kg RCS propellant, 12 × 410 N at Isp 290 s, 3.4 kWh entry batteries (3 × 40 Ah), heat shield (blunt-body lift as the 3-crew capsule, sphere cap 1.2 D = Apollo's 4.69 m), 3 crew, 2.74 m (the scan has no forward heat shield: jettisoned before the chutes on every flight; top node = the tunnel rim). Editor size tab 3.75. Heavy-class lunar preset now flies it (2.5 m chute set ≈ Apollo's 3 × 25.5 m mains; two solar arrays on the upper stage power the coast): 13.8 km/s.
- Its cabin (`CABIN.cm`): couches side by side, crew on their backs, heads toward the side hatch, seats pitched 0.75 rad up at the main display console (`seats[i][4]`, also tilts the VR rig when strapped in); free volume above the aft bulkhead and up the tunnel; hatch on +Z for EVA; `CABIN[k].in` = where you come back in.
- Cozy (`COZY`, every cabin): a warm-white cabin lamp (`COZY_I`; always in the scene, intensity 0 outside) and a zero-g indicator like Demo-1's plush Earth: a 12 cm plush globe (Blue Marble map, embroidered face) on a tether, a pendulum in the felt gravity (minus the proper acceleration) with air drag and the cabin fan's swirl; unstrapped you can bat it. Anchor per cabin (`CABIN[k].plush`, the CM's raycast-checked clear of the scan).
- CM trim ballast 0.33 m (flown α 25.2°; Apollo 4 25.5°). Plush air: fan swirl 6 cm/s round the cabin axis plus a slow eddy, drag 1.5 /s. NET_PROTO 8 (new part).
- Tested headless: CM cabin loads (seat view of the scan, exterior on the pad), plush hangs under 1 g and drifts in orbit (texture uploaded, blue fleece oceans), Heavy lunar to 200 × 194 km with 678 W solar; 11.0 km/s CM entries with the assist: −5.6° 4.6 G 1978 K, −6.5° 7.9 G 2030 K, both splash; full free-return mission (moon11) with the CM: TLI 3167 m/s, Moon 143 km, home at 11.0 km/s, entry 6.0 G, splash, 975 points; regressions (errors, editor, mobile, file, fx, entry, droneship 0.9 m, career, failures, hopper, RTLS, cabins, EVA, creative, missions) pass.


### Cozy step: window views + simple HUD (done; in-game check needed)
- Tab: cabin → each window → outside. `CABIN[k].win` = glass centre + outward normal (part frame); the eye sits `WIN_IN` 0.35 m behind the pane, looking out (mouse still looks round; you can fly from any window; VR: rig at seated height facing the pane). CM windows from the scan's glass: 2 rendezvous, 2 side, the hatch window; capsule 4, hab 2, pod 1.
- Simple HUD (default; ` / touch Info: every number, remembered in `fmttm.hud.v1`): status, altitude, speed (ground speed in the air, orbital above), orbit high / low, Δv left and stage, G and warp, plus the situational lines (Moon, heat, node, impact, mission). Right: one suggestion for right now (`guideLine`), throttle and SAS. Warm rounded panels, sans-serif; the full HUD stays monospace.

### Art step 6: detail textures + obstruction lights (done; in-game check needed)
- `assets/detail_paint.jpg`, `detail_cloth.jpg`, `detail_carbon.jpg` (512 px) by `tools/make_detail_tex.py` from ambientCG PaintedMetal012, Fabric036, Fabric004 (CC0 1.0, credit ambientCG.com), scaled to mean luminance 0.5. `detail()` maps them triplanar in the object frame at two scales and multiplies the measured albedo by mix(1, 2 × texel, k): painted steel (gantry, VAB, consoles; worn chips), rocket paint (light), beta-cloth cabin lining (now off-white) and MLI, carbon twill.
- FAA L-864 class red obstruction lights (30 flashes a minute, night only): gantry tops and mid levels, VAB roof corners and mid height; one `Points` draw.

### Fun step: sound, camera shake, milestones (done; in-game check needed)
- Sound (`SND`, Web Audio, synthesised: looped noise through filters, no assets; starts on Play; mission board toggle, `fmttm.sound.v1`). Outside: rocket noise = 0.5 % of ½ F ve (Eldred, NASA SP-8072), Lp = Lw − 20 log d − 11 dB, through a delay line at 343 m/s (late roar, Doppler with range), duller with distance, × √(ρ/ρ0), nothing in vacuum; wind with dynamic pressure. Cabin: structure-borne rumble with acceleration and buffet (in vacuum too), muffled roar, fan hum. On foot: surf near the shore (a swell breaking every ~9.5 s), the trade wind. One-shots: pyro bolts at separation, clamp release, chute, touchdown, break-up (only where air or structure carries them); a soft tick on messages.
- Camera shake from the same vibration level (engine acceleration, ×2 below 300 m for the pad reflection, buffet with q): ≤ 0.35°, sum of incommensurate sines, never in VR or the map.
- Milestones (`milestone`, bits in `vessel.ms`, lifetime in `fmttm.milestones.v1`): space (100 km), orbit, the Moon's pull, lunar orbit, touchdown on the Moon, home from the Moon: chime + message, "a first for you!" the first time.
- Tested headless (snd.cjs): audio context runs; beach surf + wind; cabin at ignition (rumble, muffled roar, hum); max-Q (buffet, vibration 1.7); orbit: silence outside the cabin hum, milestones space + orbit fired.

### Cozy flight deck + eye adaptation (done; in-game check needed)
- User reference: a 1970s flight deck (cream padded walls and couches, ceiling light panels, a charcoal console with CRT screens and rows of lit push-button lamps under a wide window). The procedural cabins (pod, capsule, hab) now have padded cream couches (`RoundedBoxGeometry`: cushion, back, headrest, arms, pedestal; `MAT.seat` with the cloth detail), a charcoal console (`desk`: the cockpit display as a green-phosphor CRT with scan lines, a procedural lamp-button panel `MAT.keys`, emissive), warm diffuser light panels on the ceiling (`MAT.lightp`), cream lining. Hab: a second couch and a 0.85 × 0.45 m window over its control station (-X), first in the Tab window cycle.
- Eye adaptation: tone-mapping exposure follows the light at the eye (sun through air and clouds + sky; in a cabin 12 % of that through the windows plus the cabin lights), square-root law, 1-10 × the daylight 1.4; dark-adapts in ~3 s, back in ~0.5 s. Night interiors read warm and bright, the pad at night is dimly visible with its obstruction lights, day cabins show bright windows.

### Interior redo + smooth geometry (done; in-game check needed)
- User: window too small, geometry blocky. Capsule: a 2.1 × 0.96 m panoramic windscreen right over a lowered wide console (the whole window in view from every couch), round ports at the sides and behind; pod window and hab station window enlarged, hab side ports round.
- Windows (`CABIN[k].wins`: angle, height, half sizes, corner radius): rounded-rectangle padded frames (`winGeo`: bezel with a raised lip, jamb flaring out through the wall), dark glass on the hull's outer skin (front side only), Tab views derived from them. The lining is one grid over angle × height sharing every column (`cabinWall`: no cracks, cut only inside the frames). Consoles and pedestals rounded.
- Parts: Rao-like bell nozzles (open, both sides drawn), tangent-ogive nosecones, extruded fins with rounded edges, tube legs and struts, rounded RCS blocks with bell nozzles, lattice grid fins, rounded batteries / separators / hab airlock; 48-segment cylinders and lathes.
- Gantry: X-braced steel lattice on every face and storey; guard rails are open steel (top rail 1.07 m, mid rail, toe board, posts every 2 m) and still a solid 1.1 m box to walking.
- Tested headless: capsule / pod seat and window views, cabin walk and float, EVA, creative, file, mobile, staging (fx), entry (t11), mission (905 points), no page errors.

### Shadows + relief textures (done; in-game check needed)
- Sun shadows: one PCF shadow map (2048, phones 1024) on a box round the eye: 6 m in a cabin (sun patches through the windows), 45 m on foot, 90 m in flight; texel-snapped, 350 m up the sun's ray; redrawn only while the sun is up and the map is off (`shadowFit`, `shade()` flags every standard mesh; window glass casts none).
- Cabin materials take 15 % of the sky light (indoors: the sky only through the windows), so the lamps and the window light shape the room.
- Relief: every detail texture is also a height (luminance) for derivative bump mapping in metres (`DET_BUMP`, Mikkelsen 2010): paint chips, cloth weave, concrete, brushed metal. New ambientCG CC0 detail textures (`tools/make_detail_tex.py`): Metal009 brushed (steel, aluminium, titanium, niobium, shingles), Metal011 oxidised (engine bells), Cork002 (foam insulation grain), Cork004 (PICA ablator). Solar arrays: procedural 156 mm cells with busbars and fingers.
- Less blocky: chamfered launch-mount table, legs and gantry columns; EVA suit of capsules with a bubble helmet and dark visor, rounded MMU.
- Tested headless: shadows on the pad and in the trench, chamfers, bells from below; regressions (errors, cabins, EVA, mobile, creative, staging 3 mm, file, entry, mission 904) pass.

### Real-hardware exterior detail (done; in-game check needed)
- User: no generic geometry; every detail below is a real feature of the hardware class, at its real size.
- Tanks: elliptical domes (inside the neighbour when stacked, seen when a smaller part sits below), dome weld lands, ring frames every ~3 m, a full-length cable raceway plus a smaller conduit, LOX vent / umbilical plate (kerolox), vertical "FLY ME TO THE MOON" lettering on the 3.75 m first-stage tank (canvas decal, alpha-tested, no shadow).
- Engines: bells with manifold / stiffener rings; Merlin class: powerhead (thrust cone, turbopump with volute, chamber) and the gas-generator exhaust duct down the bell; 9-engine section: skirt, aft heat shield, a fabric boot round each nozzle, nine ducts; RD-180 class: one pump, two chambers, regen bells (staged combustion: no duct); vacuum class: dark regen section, niobium extension, ring, duct. SRBs: field joints between segments.
- Capsule (Dragon class): four faired SuperDraco pairs with nozzles, four Draco quads on the upper cone, nose-cap hinge line.
- Landing legs: tapered carbon box beam, telescoping damper (cylinder + piston rod, knee ball), dished foot pad on a socket; foot position unchanged.
- Tested headless: pad views (lettering reads bottom to top, raceway, rings, domes, legs, bells from below); regressions pass.

### Map design: handrails + pad furniture (done; in-game check needed)
- Guard rails to OSHA 1910.29 sizes: 48 mm safety-yellow pipe, top rail 1.07 m, mid rail 0.53 m, posts about every 2 m, toe board; stair handrails at 0.9 m on both sides of every flight, landings railed on three sides; pad-deck edge rails (open where the crawlerway arrives), rails round the flame trench.
- Crawlerway ramp is solid earth fill (a wedge to below grade) with sloped edge rails.
- Pad furniture at real scale: lightning mast with beacon on the gantry roof; water tower (6.5 m sphere at 60 m, battered braced legs, riser, 1.4 m water main to the pad); propellant farm (9.5 m LOX sphere on 8 braced columns, three horizontal RP-1 tanks on saddles, a 2.6 m pipe rack carrying the LOX and RP-1 lines to the pad); four 40 m floodlight masts aimed at the pad, lit only at night (beacons too).
- Tested headless: stairs, deck, ramp, farm, tower, floodlights; regressions pass.

### Cozy minimal consoles (done; in-game check needed)
- Cockpit console (pod, capsule, hab): one undistorted 8:3 amber-phosphor display (`screenDraw`): status, four big numbers (altitude with climb rate, speed, orbit high / low, Δv left with stage), the one suggestion in a band; four backlit keys STAGE / SAS / RCS / AUTO, labelled with their keyboard key, lit when on, plus a throttle bar (`keysDraw`, redrawn only on a change); a padded edge roll along the console's lower edge.
- Launch control room (bunker): three operator desks (0.75 m walnut worktop, cabinet, leg room, display leaning back 13°, keyboard), padded swivel chairs, carpet, six ceiling light panels, a 2.4 m UTC wall clock that shows the accepted mission's launch window. Each display says what its console does and F: mission board (offers / active mission), launch control (vehicle, status), launch weather (GO / NO-GO, winds; `wxNow`, shared with the board).
- Hangar console: a standing podium with its display sloped up toward you (vehicle on your pad, F: design and launch). Ground displays share one canvas (`STATION`, `stationQuad`), redrawn once a second on foot only.
- Tested headless: control room, desk, clock, hangar console, capsule and pod seat views; regressions pass.

### Control room level design (done; in-game check needed)
- Bunker rebuilt as a firing room looking at the pads: two 4.4 × 1.6 m laminated-glass windows in the east wall (sill 0.9 m, bronze mullions every 1.1 m, oak sills) either side of the door; every console faces the glass (flight director's desk at the back = mission board, launch control and weather desks at the windows); countdown / UTC clock over the door.
- Cozy interior: cream plaster over an oak wainscot to sill height, door casing, carpet, plaster ceiling (bounce light only) with eight warm panels. One warm point light (`C.roomLamp`, `ROOM_I`, in the scene from the start so no recompile) lights only while you are inside; eye adaptation treats the room as indoors (windows read bright). Interior materials take 30 % of the sky light.
- Back of the room: lounge (slate rug, rust wool sofa, coffee table with mugs, linen floor lamp, framed Blue Marble world map with the site pinned at its real latitude / longitude), kitchenette (oak base and wall units, stone top, coffee machine, mugs, refrigerator), round table with two chairs, bookshelf of flight-rule binders. Everything solid to walking. Fast travel 5 now stands you behind the director's desk facing the windows.
- Tested headless: room, windows (pad in view), lounge, kitchen, outside; regressions pass.

### Realistic site: roads, fences, real props (done; in-game check needed)
- `assets/props.glb` (1.2 MB) by `tools/make_props.mjs` from Poly Haven (CC0 1.0; authors in the script): 55 gal drum, precast concrete barrier, fire hydrant, split-system condenser, electrical cabinet, CCTV camera, path lamp, chain-link fence panel + line post. Cut to 0.3-3.3 k triangles each (meshoptimizer), 512 px WebP, meshopt-compressed. Poly Haven's glTFs leave out the opacity maps: the script packs `<part>_diff` + `<part>_opacity` into one RGBA image (fence wire, condenser grille).
- In game (`PROP`, `prop()`, `fence()`, `camPole()`): one InstancedMesh per prop piece and site area (pad A, pad B, bunker, VAB: each frustum-culled), solid to walking by the rotated footprint. Wire is blended (fades to a haze at range instead of vanishing).
- Each pad: a 2.4 m chain-link perimeter round pad, tower, water tower and farm (open where the crawlerway ramp passes), a gate toward the service road lined with barriers, CCTV poles on the corners and gate, power cabinets at the floodlight masts, hydrants, RP-1 drums by the fuel tanks.
- Service roads (FHWA 3.65 m lanes, white edge and yellow centre lines, ambientCG Asphalt031 detail `assets/detail_asphalt.jpg`): bunker car park with stalls, lamps and a vehicle-barrier line facing the pads, a road east to a T with the road between the two pad gates, on into each pad. Bunker: condensers on wall brackets, a cabinet, a camera over the door. VAB door: hydrants, lamps, cabinets.

### Realistic cabins back + map flicker fix (done; in-game check needed)
- User: the cozy / modern-cozy cabin redo is reverted; the cabins are the realistic flight deck again (cream lining and couches, charcoal console).
- Map: the cloud layer is hidden while the map is open (the map is a chart; from several Earth radii its km-scale detail speckled over the Earth and hid the orbit line). The Earth's own cloud shadows stay.

### PS1 style removed (done; in-game check needed)
- User (Dec 12): no PS1 / PSX style, it does not look good. Both PS1 steps reverted: full-resolution frame with anti-aliasing, filtered textures, shadow maps back, original segment counts, detail textures 512 px, props and the CM at their earlier detail.

### Fix: wreck flying round after a crash / break-up (done; in-game check needed)
- `destroy()` froze the vessel's inertial state, so the turning Earth (465 m/s) or the orbiting Moon swept under the camera: the view flew round after a crash or a failed landing. The wreck site is now pinned to the body under it (`ecef` / `qE` like a landing) and `attach()`ed every step and on warp. Tested: break-up at 2.9 km holds 0.0 m/s over the ground for 20 s; Hopper landing stays at 0.00 m/s.

### Professional menus + progression plan (done; in-game check needed)
- Start screen, controls (H) and mission board redesigned as one design system (`.pn` panels, `.card` contract cards, `.chip` status, `button.pri` / `button.tg` toggles, `kbd` keys; sans-serif, warm accent `#ffb45a`, panels above the VR button). Start: title, Play / host / join, quick-start key grid, credits in small print. Board: weather GO / NO-GO chip and winds, contract cards (name, terms, window, pay, best), then Game mode / Creative / Comfort toggle groups. Controls: section headings parsed from the text.
- `docs/PROGRESSION.md`: the earn-your-way-to-space plan (tiers unlocked by flying, hangar inventory and refurbishment, loans / insurance, reputation, engineering research, facilities, fun hooks). Not built yet.

### Crash break-up: fragments, fireball, smoke (done; in-game check needed)
- `WRECK` (`wreckBreak` from `destroy`, `wreckTick` in the sim step, `wreckPlace` in render): every part becomes a fragment (its own mesh) with the vehicle's velocity, the spin's tangential speed and a break-up kick ~25 √(1000 / m) m/s (2-60 m/s, light pieces fastest). Fragments fly ballistically: gravity of the body under them, drag with tumbling mean area (Cd·A 0.6 d h, dry mass), the wind; Kepler above the air; tumble; bounce (e 0.25, scrape 0.55) with dust puffs on fast hits, rest when slow and ride the Earth's / Moon's turn; at sea they splash (spray) and sink over 20 s.
- Fireball from the remaining propellant (High 1968, Saturn fireball tests): D = 9.56 W^0.325 ft, t = 0.196 W^0.349 s (W lb); buoyant rise D / 2t in air, boiling soot-orange shader that cools and darkens, dark soot puffs, lights the scene through `PLUME_LIGHT`; above 40 km a short flash only. Fragments still holding propellant trail smoke 6-10 s.
- On destroy the view leaves the cabin (no cabin view of a lost vehicle) and pulls back to 1.5 fireball diameters. Tested: break-up at 1 km (Falcon, 17 fragments, fireball 261 m / 24.5 s), all fragments at rest within 120 s.

### Trajectory planner: destinations in the map, the assist flies them (done; in-game check needed)
- Map (M) shows a Destination panel (`DEST`, `DEST_L`, `destDraw`; Tab in the map cycles, click / tap picks, touch 'Destination'): Mission / default (the contract or 200 km east), Low orbit 200 km, Space-station orbit 400 km 51.6°, Polar 600 km 90°, Geostationary transfer, The Moon. The planned orbit is drawn in amber (`destPreview`, `MAP.destL`) until you are there; the pad guide line names it.
- G flies it (`assistPlane` takes the destination first): ascent into that plane and height; then for a transfer (`A.xfer`) `xferPlan` places the burn and `xferFly` flies it (wait, hold the burn attitude, light at node − half the burn, throttle down for the last ~2 s, hand back with SAS prograde). GTO: prograde at the next equator crossing to a 35,786 km apoapsis, refused with a note if the vehicle's Δv is short. The Moon: waits on the pad for the lunar launch window (host / single player), parks in the Moon's plane, free-return injection (`tliPlan`), then a course check 2 h later (`mccPlan`, like Apollo's MCC) and hands back. Quicksave keeps `xfer`.
- Tested headless: Heavy-class GTO 35,680 × 198 km; Heavy-class Moon: TLI, MCC, Moon closest 263 km in 67 h.
### Minimal HUD + pop-ups (done; in-game check needed)
- Key hints left the HUD for a small bottom-left bar (`barDraw`): on foot Board / Missions / Multiplayer / Controls, in flight Map / Destination / Missions / Controls / All numbers; each button opens its pop-up (hidden on touch, in VR, building and while a pop-up is open).
- Destination is a pop-up (`#dest`, `destToggle`, Tab in the map, Escape closes): a card per destination with the Δv it needs (vacuum, from the pad, `DEST_DV`) against this vehicle's vacuum Δv (`dvSim`), enough / not enough; the default destination is previewed in amber too.
- Cabin console: 6 keys (STAGE SAS RCS AUTO MAP DEST); look at a key and click to press it (`keyUnder` raycasts the screen centre into the key texture's uv, hovered key outlined).

### Fast open-platform gantry lift (done; in-game check needed)
- User: an open-floor elevator closer to the rocket, fast, joined to the tower platforms. The gantry lift moved from the tower's back corner to its rocket face beside the crew arm (`elevH`, 3.2 × 3 m shaft clear of the corner column and the face bracing), opening north onto every level; you ride with the rocket in full view.
- `Elevator` is now an open hoist platform (rack-and-pinion tower class, both gantry and VAB): grated floor, OSHA rails on three sides, a rail gate on the door side that closes while moving, steel guide rails up the shaft, rail gates at each landing, railed shaft edges per level. Trapezoidal run at 6 m/s, 1.2 m/s² (`LIFT_V`, `LIFT_A`): deck to the top level (78 m) in 18 s (was 26 s at 3 m/s, no ramp).
- Tested headless (lift.cjs): ride 17.9 s, vmax 6.00, stays aboard; walk out at the top; call to level 3 from the landing; closed landing gate and car rail hold.

### Flash fix, fixed daylight, stand-up capsule, VR hands (done; in-game check needed)
- Flash: `place()` set the launch site's position before the floating-origin rebase, so on the rebase frame (every 2 km of the Earth's 465 m/s turn: ~4 s, sooner with warp) the whole site sat 2 km off for one frame. The site is placed after the rebase. Tested: 150 frames, no brightness spike (was one 3× spike per rebase).
- No day / night near the Earth (user): `SUN_T` is the true sun (physics: solar power), `SUN` the lit one. `sunLit()` keeps the real declination but turns the sun about the Earth's axis to 14:00 local solar time over the eye, easing back to the true sun between 100 and 300 km (orbit, the map and the Moon stay real). The site: sun 50° up at any clock time.
- Capsule (`cap.3`, now "stand-up cabin"): 5.0 m tall (was 4.1), steep 5° side wall to a shoulder at 4.3 m: 3.2 m across and ~2.6 m clear over the floor before the shoulder, couches moved forward, room to walk behind and round them. Windscreen 2.6 × 1.3 m (was 2.1 × 0.96), side / rear ports 0.8-0.9 m. Dry 9.9 t (taller pressure vessel). SuperDraco / Draco fairings and the nose hinge follow the new wall.
- VR hands (`HANDS`, `handPose`, `handsTick`): `assets/hand_left/right.glb` by `tools/make_hands.mjs` from the WebXR generic-hand models (@webxr-input-profiles/assets 1.0.19, MIT, Amazon; credited on the start screen), cream Nomex gloves, on each controller's grip space (wrist placed from the WebXR grip / joint axis definitions; rest = the skin's bind pose). Fingers: the other three wrap the handle and close with the grip button, the index rests on the trigger and curls with it; finger off the trigger, or building with the right hand, points it; the thumb settles when it touches a button. The index tip presses the cabin console keys it touches (4 cm probe, haptic tick).

### VR self-body (done; in-headset check needed)
- In VR you are the astronaut (`SELF`, `selfAvatar`, `framePose`): the same rigged Cooper body as remote players, posed every frame from your headset and controllers by `avatarPose` (leg clips + IK, crouch, arm IK). First person: its head and bare hands are folded away (bones scaled to 1e-3); the glove hands sit on the controllers, and the arms now reach the wrist (`GRIP_WRIST`, from the WebXR grip space) instead of the grip centre (remote avatars too). On foot in the site frame; in a cabin in the cabin part's frame (`SELF.frame` under `vessel.inner`), standing, or seated (`avatarPose(..., seat)`): hips on the front of the cushion, feet on the floor 0.45 m ahead (leg IK, knees forward), torso leaning back with the couch until its neck is under your real head, or forward with you. The CM's reclined couches, EVA, the map and window views: gloves only. No protocol change.
- Couches: cushion top 0.79 m under the eye (a 1.8 m astronaut's seated eye height; was 0.65); every seat's eye raised 0.14 m so the couches stay put.
- Tested headless (self.cjs, XR forced around the call, fake grips): on foot arms end at the gloves, wrist within 1 cm of the target; seated in the capsule hands on the console, head 10 cm under / 4 cm behind the eyes; standing in the cabin; regressions (errors, file, entry, mission 932, cabins, mobile, no flash) pass.

### Whole-game code review (done; in-game check needed)
- Six parallel reviews of every section; each finding checked against the code before fixing.
- Play: Moon walk reachable (F / VR Y after a Moon landing); map open during EVA or unstrapped no longer leaves jets stuck or hands the empty vessel your keys; outside view needs the seat; EVA from a window view; RCS-flown nodes retire; assist on the pad without career funds stops once; sound when entering VR straight from the start screen, resumed after a gesture.
- Physics: landing guidance tilt limit was commented out (now 15° air / 30° vacuum); crew, command and power count under a fairing; landing assist ignores dead engines; slender-body nose force on the leading end (engines-first: the base); a wreck no longer burns; dropped batteries take their charge; crash fragments keep the vehicle's velocity and spin; short steps while wreckage falls; smoke and clouds advance by the sim time actually stepped (time jumps clear smoke).
- Parts / site: SRB nose cap and nozzle were commented out (fell through to the ogive); GEM-40 thrust 499 kN (NG catalog average); leg mass at the leg's middle; foot pads on the contact point; hexagonal cupola; top gantry stairwell railed; gantry braces on the columns' outer faces (out of the stairs); lift retargets to a level it can brake for (one step of braking slack: called-level test 14.9 s); bunker door 2.1 m clear.
- Save / net / VR: quickload cannot refund or re-fly a career vehicle, re-plans a transfer in progress, validates throttle / stage / propellant / charge, keeps "never near the Moon"; host always flies from pad A; no clock jump while the other player flies; VR board takes the first offer first; VR HUD and vignette hidden after the session; fixed horizon no longer flips 180° facing up; remote avatars' hands no longer bent 90°.
- Render: water glint radiance (no extra n·l), water mask on texel centres with no seam at 180°, detail textures keep the measured albedo (were +12-20 %), shadows snapped on the light's own axes in the Earth-fixed frame (no crawl), no closures per call in the Moon rotation and cloud noise.
- Tested headless: no page errors, file, entry (splash 4.1 G), plane mission (917), cabins, mobile, no flash, lift, VR self-body, Hopper landing assist (lands soft with the nose force at the base).


### VR button map + wrist dashboard (done; in-headset check needed)
- `xrInput` rewritten per mode with edge-triggered A/B/X (`xedge`), Y = wrist panel everywhere, stick clicks = warp −/+. Held keys from sticks go through `XKEY`/`xkey` and are released every frame and on `sessionend`.
- Build: trigger drag, A remove, B undo, X size. Foot: snap turn, right stick Y rides the lift, trigger use, A board, B travel next, X next mission. EVA: sticks WASD/Space/C/E/Q, A = KeyF. Unstrapped cabin: left stick walk, A up, B down, X KeyB. Seated: A stage, B SAS, X assist; both grips = map.
- `WRIST`: 17×13 cm canvas panel over the left wrist (`WR_AT`), facing the head, drawn on top. Tap the back of the left wrist (`WR_TAP`, 3.5 cm, re-armed past 8 cm; from behind the panel when open) with the right index tip to toggle. Keys per situation from `wristKeys()` (build / foot / EVA / map / flight), 3×4 grid, poke press at 8 mm, release at 2 cm, haptic on press. Redraw every 250 ms or on hover change; zero per-frame allocations.
- Test: `rk/wrist.cjs` (tap opens, hover key 1, poke Board → flight).

### VR pointers, capsule hatch, launch-order console (done; in-headset check needed)
- Pointers (`PTR`, `pointerTick` after `wristTick`): a 4 mm beam on each controller's aim ray (`XR.rays`, `PTR_GEO` fades out 2 m ahead, `PTR_SOLID` amber to a dot when it meets something): right hand on the open wrist dashboard (rig frame, `WRIST.mi`), either hand on the cabin console keys (`keyHit`, 3 m), right hand in the hangar (`ED.rayD`). Trigger on a key presses it (haptic); `PTR.busy` keeps that trigger from also using the world.
- Console keys (`KEY_N`, 7 keys, `keysDraw` / `keyHit` / `keyPress`) in launch order: 1 DEST (VR: next destination, `destNext`), 2 MAP, 3 SAS, 4 RCS, 5 AUTO, 6 STAGE, then WALK (unstrap / strap in: walk the cabin in flight while the autopilot flies). `keyNext` outlines the next step on the pad (`DEST.set` once a destination is picked); the pad guide line names it. Console keys work by mouse unstrapped too. Wrist flight keys in the same order.
- Side hatch (`hatchGeo`, `CABIN[k].hatch`): capsule 1.4 × 2.3 m walk-in hatch round the +X port (sill at 0.55 m), pod 0.48 × 0.64 m; outside a dark seal groove, two hinges forward, a flush handle aft; inside a padded frame and latch lever.
- Open: the crew arm still meets the stack at the gantry level below the hatch, on the -Z side (the hatch faces +X).
- Tested headless: door outside / inside screenshots, pointer presses wrist Board and console RCS / AUTO / WALK (`rk/ptr.cjs`, `rk/ptr2.cjs`), unstrapped walk on the pad.

### Gap step 1: crew arm to the hatch, opening door (done; in-game check needed)
- `setArm`: the arm leaves the tower at the gantry level below the sill, climbs a 0.18 m-riser stair (`arm.ramp`, a preallocated entry in `ramps`, empty when off) and ends in a 1.8 m guard-railed white-room ring round the stack at sill height. Ring inner half-size from the parts at the hatch band, outer pushed out past wider stages below. 14 preallocated `arm.boxes`: floors, rails (gap where the arm joins), a keep-out box over the stack hole. Visual: one merged mesh per material (steps, stringers, OSHA posts / mid / top rail / toe board, canopy).
- `pad.hatch` / `pad.hatchU`: 0.7 m out from the hatch on the ring, along the hatch's outward direction (`HATCH`, part `ry`). `leave()` puts the crew on the ring facing the hatch.
- Doors: `hatchGeo` cuts the hull (`hullWall`, `latheGrid`) and builds the door as `door:` geometry; `chunkMesh` makes each a hinged group (`userData.doors`, hinge point / axis / sign). `doorTick` swings it open 1.75 rad at 1.2 rad/s when on foot within 4 m of the own pad's hatch or on EVA, shut otherwise; zero allocations.
- Tested headless: walk from the arm's tower end up the stair (feet 72 → rising), door open to the cabin from the ring, regressions err4 / file / t11 / mis / cap / fl / wrist / ptr2 / lift.

### Gap step 2: docking (done; in-game check needed)
- Contract `dock` (140 M): a crew station module (4.2 × 8 m in MLI, two 12 × 2.4 m arrays, `tgtMesh('dock')`) on a 380-420 km, 51.6° circle, held in LVLH (`tgtQuat`: +X up, +Y along track); aft IDSS port 4.9 m behind the centre facing back down the track (`STN`). Same window, phasing orbit, map line and SAS modes as `rdv` (`hasTgt`).
- Vessel port (`vesselPort`): the top of the highest part, if it is a docking port or an Apollo-class CM tunnel. Within 300 m the mission line gives port range, closing rate, off-axis distance and alignment; SAS 5 points the nose down the port axis.
- Soft capture: ports within 0.3 m, relative speed < 0.3 m/s, < 5° off: `vessel.docked` keeps the offset and attitude in the station frame; `step` then runs `dockHold` (rides the station's orbit: r, v + ω × offset, q), engines safe. Space (`stage`) undocks with a 5 cm/s spring push.
- Tested headless (`rk/dock.cjs`): 3 m out at 0.15 m/s with SAS 5 → captured in 18 s, held 200 s, undock opens the gap at 5 cm/s; screenshot docked. Regressions err4 / mis / t11 / ptr2 pass; `rk/rdv.cjs` fails its own phasing loop the same way on the previous commit (stale script).

### Gap step 3: walkable cupola (done; in-game check needed)
- `cupolaGeo`: ISS-class cupola, hexagonal base ring (MLI out, lining in), six trapezoidal side panes in 12 % forged frames (trim) sloping in to a round 0.8 m top pane, handrail ring, robotics workstation. Open below: it is entered from the module under it.
- Hab top end: hull ringed round a 0.84 m hatchway, a tunnel from the ceiling to the node (`CABIN.hab.top`). Its hatch (`lid:` geometry keys) is merged in shut unless a cupola stands on that node (`cupOn` in `chunkMesh`); `mergeByMat` reads any `prefix:mat` key.
- Floating up: `cabInside` lets the eye up the tunnel and into the dome (`CUP`, `cupR`: inscribed radius by height, head and shoulders up to just under the top ring) when `CAB.cup` (set in `cabEnter`) is still aboard. With gravity you stay on the hab floor.
- Tested headless (`rk/cup.cjs`): hab + cupola in orbit, unstrap, Space floats from 3.2 m up to 5.55 m (node 4.5); screenshots out of the side panes and down the hatchway into the hab. Regressions err4 / cap / file / mis / ptr2 / dock pass.

### Gap step 4: VR teleport (done; in-headset check needed)
- On foot, hold the right grip: `tpTick` throws an arc from the right hand in the site frame (8 m/s, 9.81 m/s², 0.05 s steps, 47 samples) and lands it on the first walkable surface it drops onto (`surfaceBelow`). Amber line + ring: somewhere to stand (not `blocked`, within 12 m up or down); grey: no landing. Release: the feet move there, haptic tick. Stick turning, lift riding and walking unchanged.
- Line and ring are created once, children of `complexRoot`; zero per-frame allocations. Hidden whenever not on foot in VR.
- Tested headless (`rk/tp.cjs`): aim from the deck lands 4.6 m ahead on the deck and teleports on release; aiming high gives no landing and no move. Regressions err4 / wrist / ptr2 / lift / file pass.

### Gap step 5: career tier ladder (done; in-game check needed)
- `docs/PROGRESSION.md` section 1. `CAR.tier` 0-8 (`TIERS`: name, what opens the next). `T[id].tier` per part: 0 sounding kit (Black Brant, fins, 1.25 nose / chutes / guidance ring), 1 small solids + 1.25 m kerolox tanks + pod, 2 Merlin-class + decouplers + RCS, 3 Falcon-class kerolox (2.5 / 3.75 m tanks, 9-engine cluster, MVac, fairings, interstages, arrays), 4 legs + grid fins, 5 capsule / hab / docking ports, 6 hydrolox tanks, RL-10, J-2, RD-180, 7 Apollo-class CM, 8 cupola. (3.75 m kerolox sits at tier 3 so the cluster has tanks; the plan had it at 6.)
- `tierCheck` (each HUD frame, career paid flights only, not creative) opens tiers strictly in order: 100 km; crew above 100 km and home; orbit; a booster landed (RTLS drone, or the vehicle on legs after 5 km); crew to orbit and home; GTO; Moon's pull and home; Moon landing and home. Chime and note.
- Hangar: locked parts listed greyed as `[tier N]`, a click says what unlocks them; header shows the tier. `careerLaunch` refuses a vehicle with a locked part. Mission board shows the tier and the next milestone. New careers start with 25 M$; careers from before the ladder get tier 3 / 1 / 0 from the milestones already flown.
- Tested headless (`rk/tier.cjs`, `rk/tier2.cjs`): tier list per part, Falcon refused at tier 0, 120 km → tier 1, crewed orbit then splash → tier 3 (in order), hangar panel screenshot. Regressions err4 / mis / t11 / file / car (car.cjs now sets tier 8; its hopper landing varies with boot timing, the same on the previous commit).

### Gap step 6: Venus and Mars
- `PLANETS` from JPL approximate elements (Table 1, ssd.jpl.nasa.gov/planets/approx_pos.html); `planetHelio` Kepler solve, precession, ecliptic → equator → game axes. Geocentric positions ride the `EPH` ring (stride `9+3*PLANETS.length`), linear.
- Third-body gravity from both in `perturb`; `relTo` hands over to a planet inside its SOI (`REL.pl`); impact destroys; `vessel.minMars` tracks closest pass.
- Warp to 100000× only in flight beyond 2·Moon SOI + Moon distance (`WARP_ORBIT` 1000× otherwise, and inside a planet SOI).
- Planets drawn true-scale within 1.5e9 m, scaled proxy plus a 3 px point beyond; shown above 60 km.
- Contract `mflyby` (within 100,000 km of Mars, 400 M, Δv 13.2 km/s); `marsPhase` lead vs Hohmann 44.3° gives the window.
- Check (mars.cjs): Mars 1.173 AU / lead 45.8° at simT 0 (law-of-cosines check 1.18 AU); flyby from 2e6 km hands over to Mars SOI, passes 23,894 km, mission done 916. err4, mis, t11, file, dock, wrist, ptr2, tier pass.

### Gap step 7: money loop (done; in-game check needed)
- `docs/PROGRESSION.md` section 2. Recovered hardware (vehicle landed / splashed, booster drone landed) goes into the hangar stock `CAR.inv` (by part id), not cash; `launchQuote` takes stock first at 10 % refurbishment, buys the rest new, adds propellant and the premium. Scrub on the clamps refunds every dollar of that launch (`CAR.cur`) and returns the stock.
- Bank (`loanTake` / `loanRepay` / `loanTick`): credit line 2× the last contract income (≥ 10 M$), 8 % a 30-day month compounding on sim time, auto-debited at the due date; short of funds = overdue, no new contracts until repaid.
- Insurance toggle: 7 % of the hardware (+2 % per insured loss, ≤ 20 %), `careerLoss` in `destroy` pays 80 % of the hardware lost, once per flight.
- Board: next-launch cost (stock parts, premium, contract pay, net), bank line, Insurance / Borrow / Repay buttons. Hangar: "N in stock" per part, header cost = the launch quote. `fmtT` shows days past 48 h.
- Tested headless (`rk/money.cjs`): scrub 12.35 M back; Hopper landed → 9 parts stocked, next quote 1.26 M; insured crash pays 9.85 M (80 %); loan 60 M owes 62.35 M at 15 days, overdue at 31 days blocks contracts, repay clears. err4, car, mis, file, tier, t11 pass.

### Gap step 8: reputation (done; in-game check needed)
- `docs/PROGRESSION.md` section 3. `CAR.rep` 0-5 stars (starts 1): moving average (`repAdd`, weight 0.25) of each career flight's outcome, contract score 0.6 + 0.4 × accuracy, a lost vehicle 0 (`careerLoss`, once per flight). Contracts pay ×(0.7 + 0.12 × stars) (`payOf`).
- Big clients want a record (`STARS`): GTO 2, rendezvous / docking / lunar flyby / lunar orbit 3, lunar landing / return 4, Mars 4; the card says so, Accept refuses.
- Lost crew: 2 more stars, crew flights grounded 3 days (`CAR.ground`, `careerLaunch` refuses crewed vehicles; uncrewed fly). Board: stars, pay factor, grounding left.
- Tested headless (`rk/rep.cjs`): GTO refused at 1 star (pays 98.4 M), after three 0.9 flights 3.0 stars (127.5 M) accepted; crewed crash 3.02 → 0.27 stars, grounded 3 d, crewed relaunch refused, Hopper flies. err4, mis, money pass.

### Gap step 9: research (done; in-game check needed)
- `docs/PROGRESSION.md` section 4. `PROVE`: 11 firsts (max-Q, staging, space, orbit, a relight (`part.lights`, `vessel.relit`), a landing burn, re-entry from orbit, docking, lunar flight, Moon landing, Mars flyby), each +10 telemetry points once per career (`proveCheck`, paid career flights); each contract +3.
- `RES` upgrades (`resBuy`, bits in `CAR.res`): engine uprate I / II (kerolox +5 % each), Al-Li tanks (liquid −10 % dry), deep throttling (hydrolox to 20 %, RL-10 CECE), more relights (+2 ignitions), densified propellant (kerolox +3 %). `compileCraft(craft, res)` applies them to a per-part engine copy (`resEng`) and the part's dry / propellant; own vehicles pass `resNow()` (career only), remote vessels compile stock. `boosterSpec` and the editor CoT read `part.eng`.
- Board: research cards with cost, firsts proven.
- Tested headless (`rk/res.cjs`): Falcon ascent proves max-Q / staging / space (30 pts); uprate II refused before I; all six: 981 → 1082 kN, ign 4 → 6, tank dry 5631 → 5068 kg, prop +3 %, hydrolox min throttle 0.2 (template untouched); sandbox stock. err4, mis, t11, car, file pass.

### Gap step 10: facilities (done; in-game check needed)
- `docs/PROGRESSION.md` section 5. `CAR.fac` (`FAC`, `facBuy`; sandbox `FAC_ALL`): high bay 40 / 70 / 110 m (0 / 30 / 80 M$; `careerLaunch` refuses taller vehicles), Landing Zone 1 (25 M$), droneship (40 M$), mission control (15 M$ manual burn planner: Y nodes; 30 M$ target tools: SAS 5 / 6). Destinations and the ascent assist stay free.
- In the world: LZ-1 is its own group and walking box (`C.lzG`, `C.lzBox` in `dyn`, `facApply`), shown when built; the droneship only sails when owned. A booster flies itself home only with somewhere to land (`landHome`: droneship, or an RTLS contract with LZ-1; `rtlsOn`); the assist keeps no landing reserve otherwise. RTLS contract needs LZ-1.
- Careers from before the facilities get them all; new careers start with none.
- Tested headless (`rk/fac.cjs`, `rk/facmig.cjs`): Falcon refused in the 40 m bay, flies in the 70 m; RTLS refused without LZ-1; LZ slab hidden / walkable when built; no droneship → no drone, droneship → drone; sandbox all; migration. err4, car (sets all facilities), mis, file pass.

### Gap step 11: fun hooks (done; in-game check needed)
- `docs/PROGRESSION.md` section 6. Named boosters (`CAR.fleet`, `fleetLaunch` / `fleetLand` / `fleetLost`): a booster that lands itself gets a name (B1001…) keyed by its parts; flown again from stock it keeps its flight count; lost at sea or still out at the next launch it leaves the fleet. Landing streak (`CAR.streak`): 3+ booster landings in a row, contracts pay +10 % (`payOf`); a lost booster resets it. Board: Fleet line.
- Control room patch wall (west wall beside the map): felt board canvas (`PATCH`, `MAT.patch`, `patchDraw`), an embroidered roundel per proven first, chalk outlines for the rest; redrawn on each first.
- Not built: the shared daily leaderboard (needs a server; the local per-contract best stays) and the AI rival bidder (cozy rule). Sandbox / creative stay one click away (unchanged).
- Tested headless (`rk/fleet.cjs`, `rk/patch.cjs`): three Falcon flights, B1001 lands each time (1 → 2 → 3 flights), streak 3 lifts orbit pay 63.6 → 70.0 M; patch wall screenshot. err4, mis, t11, file, money pass.

### Phase 1: solar-system map + Mars transfer autopilot (done; in-game check needed)
- Map: B cycles Earth / Moon / Sun. Sun view (`MAP.sun`, camera far 2e12 m, zoom to 6 AU): Venus / Earth / Mars orbits, planet markers, your path about the Sun, the planned transfer in amber. The map opens on the Sun when you are more than 2e9 m from the Earth. HUD Mars line (`marsLine`).
- Destination Mars (Δv 13.2 km/s from the pad). G on the pad: `marsPlan` (Lambert porkchop round the open and the next window, cost departure v∞ + 0.3 arrival v∞; a late window 0.6 km/s dearer waits for the next), then the clock jumps to the launch time whose parking orbit holds the departure asymptote (from Dec 2026: the Dec 2028 window, 306 d, v∞ 3.0 km/s).
- In orbit: injection placed ν∞ before the asymptote (`marsBurn`), refined on the true n-body path (`marsInj`, Newton on the departure v∞ to a B-plane miss < 50 km, sliced 6 ms a frame), flown closed loop onto that hyperbola (`hypV`, Battin's v∞ form). Course checks 3 days out, halfway, 45 and 10 days before Mars (`marsCorr`, minimum-norm Newton on the B-plane miss); trims under 2 m/s on the RCS, translating along body axes without turning, to 1 cm/s (`NODE.tol`, `rcsAcc`, `assist.rcsB`). Warp holds at 1× while a burn is planned.
- Attitude hold: the commanded turn rate is capped at √(α·angle) (α = control torque / inertia), so big craft on RCS stop on target instead of overshooting: an 18° slew of a 25 t upper stage used 16 kg of monoprop, now 2.6 kg.
- Tested headless (`rk/mars3.cjs`): Heavy-class to the 2028 window, plane through the asymptote (0.000 out of plane), injection 3646 m/s, checks 5.3 / 2.7 / 0.9 / 0.1 m/s, pass 22,398 km over Mars (aim ~21,750), 35 kg monoprop left; Sun map screenshot. err4, mis (905), t11, file, dock, mars (916), car, money, moon11 (974) pass.


### Empty pad until built (done; in-game check needed)
- User: no rocket until it is actually built. A fresh game has an empty pad and an empty hangar (`LAUNCH_CRAFT` null, `NO_CRAFT`, status `none`: no physics step, root hidden, crew arm retracted, B refused with a note). LAUNCH in the hangar rolls the design out; the rolled-out craft persists on the pad through reloads (`fmttm.pad.v1`, `padStore`) until it lifts off. After liftoff, recovery (F after a crash / splashdown) clears the pad (`padClear`); Backspace revert still re-flies the same vehicle. Multiplayer: an empty pad sends `craft: null` (other pad's arm retracts). NET_PROTO 9.
- Tested headless (`rk/empty.cjs`): fresh empty pad, no page errors; rollout → 10 parts, stored; reload keeps it; liftoff clears the store; crash + F → pad clear. Test scripts now set a preset first. err4, file, t11 (3.6 G splash), mis (883), car, money, dock (18.3 s) pass.

### Builder tools from the genre (done; in-game check needed)
- User: study other rocket-building games, then design the builder after them. Common tools across the genre (part-builder sandboxes): undo / redo, a part info window, pick up / move / re-attach, copy a subassembly, offset / rotate side-mounted parts, per-part tweaks (tank load, engine thrust limiter). Built our own way, cozy: one inspector block, one picked part.
- Undo / redo (`edChanged` snapshots every change, 60 steps; `edHistory`): Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z), panel buttons, VR B and wrist keys.
- Inspector (`edInspect`, panel 1480 px tall): the picked part, else the one under the pointer, else the one in hand or chosen in the list: size, dry / full mass, cost, tier; engines thrust sea level / vacuum, Isp, throttle range, gimbal, ignitions, fuel; tanks the load.
- Click a part on the rocket to pick it (amber box, `edPickBox`). Picked: Move (G) cuts it and everything under it into the hand (`edTake`), Copy (Ctrl+C) copies it; placed on any node with the symmetry setting (`edAssembly` turns the subassembly with each copy; copied rings get their own symmetry sets); Esc cancels (a Move goes back). Remove (X / Delete).
- Side-mounted parts: ◀ ▶ turn 15° round the parent, ▲ ▼ slide 0.25 m (arrow keys), the symmetry set and what hangs on it move along (`edNudge`, overlap checked).
- Tank load (`fill`, 0-100 % in 10 % steps; liquid and monoprop tanks) and engine thrust limiter (`lim`, down to the engine's lowest throttle in 5 % steps; `limEng`: lower maximum, same lowest thrust, mass flow scales, Isp unchanged); - / + keys. Both are craft data: Δv, TWR, cost, physics and the other player's copy follow. Solid motors take neither (a cast grain). NET_PROTO 10 (craft fields).
- Tested headless (`rk/bld.cjs`, `rk/bld2.cjs`): half-loaded first-stage tank 577 → 366 t, Δv 10696 → 9307 m/s, pad pool halves; limiter clamps at 40 % (minThr 1, same 3290 kN lowest thrust); undo / redo; fin ring turned 15° and up 0.25 m with its partners at 90° spacing; move chute (2 parts) and re-place; copy + cancel; move + cancel restores; real mouse click picks the tank, − key loads 90 %, Ctrl+Z restores. err4, file, empty, t11 (3.7 G splash), mis (922) pass.

### Hangar redesign: minimal, easy, fun (done; in-game check needed)
- User: easier, minimal, well designed, fun. The hangar panel is redrawn in the menus' design system (warm dark rounded cards, system sans-serif, accent `#ffb45a`, `UI` colours): name (click to rename) and launch cost; three tiles Δv / lift-off TWR (red < 1, amber < 1.15, green) / mass; a Reach bar (vacuum Δv against `DEST_DV` for orbit, GTO, the Moon, Mars, ticked when reached); one tip (`edTip`: the first thing that stops this rocket, in order: command part, engine, lift-off, slow lift-off, crew without chutes, unstable without fins, short of orbit; else what it can reach).
- Three views (`ED.view`): Parts (category pills, size and mirror segments, two columns of part cards with a drawn silhouette `edIcon` and the one figure that matters, the inspector under them), Staging (numbered rows from 1, chips with icons, drag to reorder, Automatic order), Designs (stock rockets and your saved rockets as cards, Save, New empty rocket). Footer: ↶ ↷, a big amber LAUNCH, Exit, one muted controls line. Panel 800 × 1300.
- In the bay: open nodes the part in hand fits glow and pulse (`edNodeMarks`, one InstancedMesh, rebuilt only when the craft or the part changes); the ghost is warm when it fits, red when it does not; a soft two-note snap on placing, a pop on removing (`BEEP`). The top-right line says only what to do now (placing / under the pointer). An empty hangar opens on the Command tab.
- Tested headless (`rk/ui.cjs` screenshots of all three views and an empty hangar, `rk/bld.cjs`, `rk/bld2.cjs` real mouse pick); phone (`rk/mob.cjs`): tap a part card selects it, a tap in the bay places it; err4, file, empty pass.

### VR wrist: remote launch control (done; in-headset check needed)
- User: launch, autopilot on / off and throttle on the wrist panel, to watch the rocket fly from the ground or anywhere. Every wrist page (on foot, EVA, flight) has `Rocket ▸`; the Rocket page (`WRIST.page`, `rocketKeys`): LAUNCH / Stage, Autopilot (lit when on), Dest, Throttle ▲ / ▼ (10 % steps), Full throttle / Cut engines, Warp − / +, SAS, ◀ Back, Close. Header: status, throttle %, auto. A hand on the throttle turns the autopilot off (like steering input). The vessel already flies whatever mode you are in (physics and the assist run on the shared clock); nothing new is simulated. Flight page: Dest moved to the Rocket page.
- Tested headless (`rk/remote.cjs`): empty pad refuses; on foot, Autopilot launches the Falcon: 2.9 km at 40 s, ~96 km at 200 s, staged; Cut engines hands back (assist off, throttle 0). wrist, ptr2, err4.

### Easy restart, watch spots, lighter HUD (done; in-game check needed)
- User: hard to restart after a crash, no way to watch the launch from elsewhere, HUD in the way. After a flight (`afterState`: destroyed, splashed, or landed at home) a small card (`#after`, `afterDraw`) bottom centre: Fly again (Enter; `flyAgain`: same design back on the pad, in the seat if you were flying, else it waits for a wrist / console launch), Change the design (`changeDesign`: the flown rocket loads in the hangar, pad cleared), Walk the site (F), Watch spots. The HUD panels hide behind it; the cursor is freed in flight. VR wrist Rocket page: New rocket in place of Stage.
- Watch spots (`SPEC`, `specSpots`, `specNext`, `specAim`; 0 / bar Watch / touch Watch, Esc back): pad fence, control room window, tracking camera 3 km, hangar roof, beach, LZ-1, for your own pad. A fixed eye 1.7 m over the surface there, a long lens that keeps the rocket ~45 % of the frame (fov 0.4-60°, eased; wheel / pinch zoom ×0.25-8); follows a watched booster (V). Flight keys still work (launch from the fence). No panels while watching: one caption (distance, height, speed, T+). Outside-view sound from the spot (delayed roar). `camAway()` keeps the cabin out of the way. VR: Watch spot stands you there facing your pad (the view never moves on its own). No protocol change.
- HUD: simple panels smaller and fainter (13 px), messages higher (9 %), the sun line gone on foot. Phone flight buttons: ten (Stage, Autopilot, Thr ±, Full, Cut, View, Watch, Map, More ▸), the rest behind More.
- Tested headless (`rk/watch.cjs`): every spot screenshot, tracking camera follows the ascent, crash → card → Enter boards a fresh rocket, Change the design opens the hangar with its 17 parts.

### GO: the game on three buttons (done; in-game check needed)
- User: build and fly with fewer than 4 buttons. GO (G on foot, bar / touch / wrist first button; after a flight it relaunches (Enter there is Fly again: seated, no autopilot); the hangar's LAUNCH in the hangar), Where (Tab on foot: the destination cards, now open on foot too; VR cycles), Watch (0).
- `quickGo`: pad clear → `quickPick` takes the cheapest stock rocket you may fly (career: unlocked tiers, fits the high bay) with lift-off TWR ≥ 1.15 whose vacuum Δv reaches `DEST_DV` for the destination (else the one that goes furthest, with a note), rolls it out, boards you and turns the autopilot on (it ignites on the pad). A rocket GO picked (`QUICK`) is re-picked when the destination changes while it waits; a rocket you built is never replaced. In flight GO = autopilot. After a flight it relaunches.
- Tested headless (`rk/go.cjs`): fresh game, one G → Atlas-class rolled out, crew aboard, autopilot: 177 km at 240 s; crash, Moon picked, G relaunches; picks for GTO / Mars / polar; career tier 0 refuses with a note (the sounding preset's decoupler is tier 2).
