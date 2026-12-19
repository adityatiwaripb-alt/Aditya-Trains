import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  applyRoomEnvironment,
  createStudioRenderer,
  detectSoftwareGl,
  disposeScene,
  scheduleNextFrame,
} from '../three/webglUtils';
import { buildAlpineTown, buildSnowPlowTruck } from '../three/snowplow/buildAlpineTown';
import { PlowAudioEngine } from '../audio/soundEngine';
import {
  AppPhase,
  getUpgradeCost,
  PLOW_UPGRADES,
  PlowControlActions,
  PlowHudState,
  PlowUpgradeId,
  PlowUpgradeLevels,
} from '../types/app';

interface Props {
  phase: AppPhase;
  muted: boolean;
  onHudUpdate: (state: PlowHudState) => void;
  actionsRef: React.MutableRefObject<PlowControlActions | null>;
}

const SAVE_KEY = 'alpine_plow_save_v1';

function loadSave(): { coins: number; bestScore: number; upgrades: PlowUpgradeLevels } {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        coins: Number(parsed.coins) || 0,
        bestScore: Number(parsed.bestScore) || 0,
        upgrades: {
          blade: Number(parsed.upgrades?.blade) || 0,
          engine: Number(parsed.upgrades?.engine) || 0,
          tires: Number(parsed.upgrades?.tires) || 0,
          salt: Number(parsed.upgrades?.salt) || 0,
          beacon: Number(parsed.upgrades?.beacon) || 0,
        },
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    coins: 0,
    bestScore: 0,
    upgrades: { blade: 0, engine: 0, tires: 0, salt: 0, beacon: 0 },
  };
}

function writeSave(coins: number, bestScore: number, upgrades: PlowUpgradeLevels) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ coins, bestScore, upgrades }));
  } catch {
    // ignore
  }
}

export function SnowPlowGameView({ phase, muted, onHudUpdate, actionsRef }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<AppPhase>(phase);
  const mutedRef = useRef<boolean>(muted);
  const onHudRef = useRef(onHudUpdate);
  phaseRef.current = phase;
  mutedRef.current = muted;
  onHudRef.current = onHudUpdate;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = createStudioRenderer(container, isSoftwareGl);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const twilightSky = 0x263b57;
    scene.background = new THREE.Color(twilightSky);
    scene.fog = new THREE.FogExp2(twilightSky, 0.011);
    applyRoomEnvironment(renderer, scene);

    // Classic cozy isometric telephoto camera (low FOV eliminates distortion while keeping crisp shadows!)
    const camera = new THREE.PerspectiveCamera(
      32,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      1,
      260
    );

    // Warm golden-hour alpine dusk key light + cool snowy sky fill
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x3b4252, 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffedd5, 1.85);
    key.position.set(28, 42, 24);
    key.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.left = -42;
      key.shadow.camera.right = 42;
      key.shadow.camera.top = 42;
      key.shadow.camera.bottom = -42;
      key.shadow.camera.near = 5;
      key.shadow.camera.far = 120;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.025;
    }
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x60a5fa, 0.7);
    rim.position.set(-28, 18, -32);
    scene.add(rim);

    // Build town & plow truck
    const town = buildAlpineTown(scene, maxAniso);
    const truck = buildSnowPlowTruck();
    scene.add(truck.group);

    // Dynamic Instanced Snow Blanket covering the 44x44 cobblestone village square
    const gridN = 36;
    const arenaHalf = 21.5;
    const cellSize = (arenaHalf * 2) / gridN;
    const totalCells = gridN * gridN;
    const snowHeight = new Float32Array(totalCells);
    const snowActive = new Uint8Array(totalCells);
    let clearableTotal = 0;
    let clearedCount = 0;

    const snowGeo = new THREE.BoxGeometry(cellSize * 1.06, 0.42, cellSize * 1.06);
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xeef5fc,
      roughness: 0.65,
      metalness: 0.05,
    });
    const snowMesh = new THREE.InstancedMesh(snowGeo, snowMat, totalCells);
    snowMesh.receiveShadow = true;
    snowMesh.castShadow = false;
    scene.add(snowMesh);

    const dummy = new THREE.Object3D();

    const resetSnowGrid = () => {
      clearableTotal = 0;
      clearedCount = 0;
      for (let gz = 0; gz < gridN; gz++) {
        for (let gx = 0; gx < gridN; gx++) {
          const idx = gz * gridN + gx;
          const wx = -arenaHalf + (gx + 0.5) * cellSize;
          const wz = -arenaHalf + (gz + 0.5) * cellSize;
          const insideMonument = Math.hypot(wx, wz) < 3.6;
          if (insideMonument) {
            snowActive[idx] = 0;
            snowHeight[idx] = 0;
            dummy.position.set(wx, -10, wz);
            dummy.scale.set(0.01, 0.01, 0.01);
          } else {
            snowActive[idx] = 1;
            const depth = 0.72 + Math.sin(wx * 0.25) * 0.16 + Math.cos(wz * 0.22) * 0.16;
            snowHeight[idx] = depth;
            clearableTotal++;
            dummy.position.set(wx, 0.04 + depth * 0.21, wz);
            dummy.scale.set(1, depth, 1);
          }
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          snowMesh.setMatrixAt(idx, dummy.matrix);
        }
      }
      snowMesh.instanceMatrix.needsUpdate = true;
      snowMesh.computeBoundingSphere();
    };
    resetSnowGrid();

    // Pooled joyful snow-spray burst particles
    const maxBurst = 140;
    const burstGeo = new THREE.DodecahedronGeometry(0.18, 0);
    const burstMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const burstMesh = new THREE.InstancedMesh(burstGeo, burstMat, maxBurst);
    burstMesh.frustumCulled = false;
    scene.add(burstMesh);
    const burstPos = Array.from({ length: maxBurst }, () => new THREE.Vector3(0, -20, 0));
    const burstVel = Array.from({ length: maxBurst }, () => new THREE.Vector3());
    const burstLife = new Float32Array(maxBurst);
    let burstCursor = 0;

    const spawnSnowBurst = (x: number, y: number, z: number, vxBase: number, vzBase: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const idx = burstCursor;
        burstCursor = (burstCursor + 1) % maxBurst;
        burstPos[idx].set(x + (Math.random() - 0.5) * 1.4, y, z + (Math.random() - 0.5) * 1.4);
        burstVel[idx].set(
          vxBase + (Math.random() - 0.5) * 6.5,
          3.2 + Math.random() * 4.0,
          vzBase + (Math.random() - 0.5) * 6.5
        );
        burstLife[idx] = 0.45 + Math.random() * 0.35;
      }
    };

    // Ambient gentle falling snow particles
    const flakeCount = 260;
    const flakeArr = new Float32Array(flakeCount * 3);
    for (let i = 0; i < flakeCount; i++) {
      flakeArr[i * 3] = (Math.random() - 0.5) * 70;
      flakeArr[i * 3 + 1] = Math.random() * 24;
      flakeArr[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    const flakeGeo = new THREE.BufferGeometry();
    flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakeArr, 3));
    const flakes = new THREE.Points(
      flakeGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 0.24, transparent: true, opacity: 0.8 })
    );
    scene.add(flakes);

    const audio = new PlowAudioEngine();
    const save = loadSave();

    const sim = {
      x: 0,
      z: 12,
      heading: Math.PI / 2, // Facing right/left along plaza
      vx: 0,
      vz: 0,
      steer: 0,
      wheelSpin: 0,
      coins: save.coins,
      score: 0,
      bestScore: save.bestScore,
      wave: 1,
      upgrades: { ...save.upgrades },
      shopOpen: false,
      isDrifting: false,
      driftCombo: 0,
      driftMultiplier: 1,
      comboTimer: 0,
      comboMaxTime: 2.8,
      driftPointsPending: 0,
      waveBannerText: '',
      waveBannerTimer: 0,
      beaconPhase: 0,
      shakeAmt: 0,
      lastHudEmit: 0,
    };

    truck.updateVisualUpgrades(sim.upgrades.blade, sim.upgrades.salt, sim.upgrades.beacon);

    const commitDriftCombo = () => {
      if (sim.driftPointsPending > 0) {
        const gained = Math.round(sim.driftPointsPending * sim.driftMultiplier);
        const coinBonus = Math.max(1, Math.round(gained / 18));
        sim.score += gained;
        sim.coins += coinBonus;
        if (sim.score > sim.bestScore) sim.bestScore = sim.score;
        writeSave(sim.coins, sim.bestScore, sim.upgrades);
        if (sim.driftMultiplier >= 2) audio.playDriftCash(sim.driftMultiplier);
        sim.driftPointsPending = 0;
      }
      sim.driftCombo = 0;
      sim.driftMultiplier = 1;
      sim.comboTimer = 0;
    };

    const startNextWaveInternal = () => {
      sim.wave += 1;
      const bonusCoins = 45 + sim.wave * 15;
      sim.coins += bonusCoins;
      sim.waveBannerText = `Wave ${sim.wave} Snowstorm · +${bonusCoins} Coins`;
      sim.waveBannerTimer = 3.2;
      resetSnowGrid();
      audio.playUpgradeChime();
      writeSave(sim.coins, sim.bestScore, sim.upgrades);
    };

    actionsRef.current = {
      buyUpgrade: (id: PlowUpgradeId) => {
        audio.unlock();
        const def = PLOW_UPGRADES.find((u) => u.id === id);
        if (!def) return;
        const cur = sim.upgrades[id];
        if (cur >= def.maxLevel) return;
        const cost = getUpgradeCost(def, cur);
        if (sim.coins < cost) return;
        sim.coins -= cost;
        sim.upgrades[id] = cur + 1;
        truck.updateVisualUpgrades(sim.upgrades.blade, sim.upgrades.salt, sim.upgrades.beacon);
        audio.playUpgradeChime();
        writeSave(sim.coins, sim.bestScore, sim.upgrades);
      },
      toggleShop: () => {
        audio.unlock();
        sim.shopOpen = !sim.shopOpen;
      },
      honkHorn: () => {
        audio.playTruckHorn();
      },
      startNextWave: () => {
        audio.unlock();
        startNextWaveInternal();
      },
      resetTown: () => {
        audio.unlock();
        sim.x = 0;
        sim.z = 12;
        sim.vx = 0;
        sim.vz = 0;
        sim.heading = Math.PI / 2;
        sim.driftCombo = 0;
        sim.driftMultiplier = 1;
        sim.driftPointsPending = 0;
        resetSnowGrid();
      },
    };

    const heldKeys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      heldKeys.add(k);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      if (phaseRef.current !== 'playing') return;
      if (k === 'h') actionsRef.current?.honkHorn();
      if (k === 'u' || k === 'b') actionsRef.current?.toggleShop();
    };
    const onKeyUp = (e: KeyboardEvent) => heldKeys.delete(e.key.toLowerCase());
    const onBlur = () => heldKeys.clear();
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onResize);

    const _camGoal = new THREE.Vector3();
    const _camTarget = new THREE.Vector3();
    let lastTime = performance.now();
    let disposed = false;
    const frameHandle = { id: 0, isTimeout: false };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      audio.setMuted(mutedRef.current);

      const isPlaying = phaseRef.current === 'playing' && !sim.shopOpen;
      const isTitle = phaseRef.current === 'title';

      if (sim.waveBannerTimer > 0) {
        sim.waveBannerTimer -= dt;
        if (sim.waveBannerTimer <= 0) sim.waveBannerText = '';
      }

      // Snow plow arcade driving physics with snappy handbrake drifting
      const fwdX = -Math.sin(sim.heading);
      const fwdZ = -Math.cos(sim.heading);
      const rightX = Math.cos(sim.heading);
      const rightZ = -Math.sin(sim.heading);

      let throttleInput = 0;
      let steerInput = 0;
      let handbrake = false;

      if (isPlaying) {
        audio.unlock();
        if (heldKeys.has('w') || heldKeys.has('arrowup')) throttleInput += 1;
        if (heldKeys.has('s') || heldKeys.has('arrowdown')) throttleInput -= 0.72;
        if (heldKeys.has('a') || heldKeys.has('arrowleft')) steerInput += 1;
        if (heldKeys.has('d') || heldKeys.has('arrowright')) steerInput -= 1;
        handbrake = heldKeys.has(' ');
      }

      const maxSpeed = 14.5 + sim.upgrades.engine * 2.6;
      const accelForce = 26 + sim.upgrades.engine * 4.5;
      const turnRate = 2.6 + sim.upgrades.tires * 0.25 + (handbrake ? 1.15 : 0);

      // Apply forward/reverse drive
      sim.vx += fwdX * throttleInput * accelForce * dt;
      sim.vz += fwdZ * throttleInput * accelForce * dt;

      // Decompose velocity into forward & lateral components for crisp snow drifting
      const fwdSpeed = sim.vx * fwdX + sim.vz * fwdZ;
      const latSpeed = sim.vx * rightX + sim.vz * rightZ;

      const speedSign = fwdSpeed >= -0.2 ? 1 : -1;
      const speedMag = Math.hypot(sim.vx, sim.vz);
      const steerEffectiveness = Math.min(1, speedMag / 2.2);
      sim.heading += steerInput * turnRate * steerEffectiveness * speedSign * dt;

      // Lower lateral grip when holding Space (handbrake) -> joyful tail-out drifts!
      const lateralGrip = handbrake ? 2.1 : 5.4 - sim.upgrades.tires * 0.22;
      const dampedLat = latSpeed * Math.exp(-lateralGrip * dt);
      const dampedFwd = THREE.MathUtils.clamp(fwdSpeed * Math.exp(-1.15 * dt), -maxSpeed * 0.5, maxSpeed);

      const nFwdX = -Math.sin(sim.heading);
      const nFwdZ = -Math.cos(sim.heading);
      const nRightX = Math.cos(sim.heading);
      const nRightZ = -Math.sin(sim.heading);

      sim.vx = nFwdX * dampedFwd + nRightX * dampedLat;
      sim.vz = nFwdZ * dampedFwd + nRightZ * dampedLat;

      sim.x += sim.vx * dt;
      sim.z += sim.vz * dt;

      // Keep inside cozy town square boundary
      const bound = arenaHalf - 1.3;
      if (sim.x < -bound) { sim.x = -bound; sim.vx *= -0.3; }
      if (sim.x > bound) { sim.x = bound; sim.vx *= -0.3; }
      if (sim.z < -bound) { sim.z = -bound; sim.vz *= -0.3; }
      if (sim.z > bound) { sim.z = bound; sim.vz *= -0.3; }

      // Collide gently with central clocktower monument
      for (const ob of town.obstacles) {
        const dx = sim.x - ob.x;
        const dz = sim.z - ob.z;
        const dist = Math.hypot(dx, dz);
        const minD = ob.radius + 1.25;
        if (dist < minD && dist > 0.001) {
          const nx = dx / dist;
          const nz = dz / dist;
          sim.x = ob.x + nx * minD;
          sim.z = ob.z + nz * minD;
          sim.vx += nx * 2.2;
          sim.vz += nz * 2.2;
          sim.shakeAmt = Math.max(sim.shakeAmt, 0.2);
        }
      }

      // Detect active snow drift!
      const isDrifting = isPlaying && speedMag > 5.0 && (Math.abs(latSpeed) > 2.4 || (handbrake && Math.abs(steerInput) > 0));
      sim.isDrifting = isDrifting;

      // Clear snow beneath front V-blade (+ optional rear heated salt spreader trail!)
      const bladeX = sim.x + nFwdX * 2.25;
      const bladeZ = sim.z + nFwdZ * 2.25;
      const plowRadius = 1.9 + sim.upgrades.blade * 0.42;
      let matrixDirty = false;
      let clearedThisFrame = 0;

      const clearAt = (cx: number, cz: number, rad: number) => {
        const gxMin = Math.max(0, Math.floor((cx - rad + arenaHalf) / cellSize));
        const gxMax = Math.min(gridN - 1, Math.floor((cx + rad + arenaHalf) / cellSize));
        const gzMin = Math.max(0, Math.floor((cz - rad + arenaHalf) / cellSize));
        const gzMax = Math.min(gridN - 1, Math.floor((cz + rad + arenaHalf) / cellSize));

        for (let gz = gzMin; gz <= gzMax; gz++) {
          for (let gx = gxMin; gx <= gxMax; gx++) {
            const idx = gz * gridN + gx;
            if (!snowActive[idx]) continue;
            const wx = -arenaHalf + (gx + 0.5) * cellSize;
            const wz = -arenaHalf + (gz + 0.5) * cellSize;
            if (Math.hypot(wx - cx, wz - cz) <= rad) {
              snowActive[idx] = 0;
              snowHeight[idx] = 0;
              clearedCount++;
              clearedThisFrame++;
              dummy.position.set(wx, -10, wz);
              dummy.scale.set(0.01, 0.01, 0.01);
              dummy.rotation.set(0, 0, 0);
              dummy.updateMatrix();
              snowMesh.setMatrixAt(idx, dummy.matrix);
              matrixDirty = true;
            }
          }
        }
      };

      if (isPlaying) {
        clearAt(bladeX, bladeZ, plowRadius);
        if (sim.upgrades.salt > 0) {
          clearAt(sim.x - nFwdX * 1.5, sim.z - nFwdZ * 1.5, 1.3 + sim.upgrades.salt * 0.28);
        }
      }

      if (matrixDirty) {
        snowMesh.instanceMatrix.needsUpdate = true;
      }

      // Score, Coins & Drift Combos
      sim.comboMaxTime = 2.6 + sim.upgrades.beacon * 0.55;
      if (clearedThisFrame > 0) {
        const coinPerPatch = 1 + Math.floor(sim.upgrades.salt * 0.65);
        sim.coins += clearedThisFrame * coinPerPatch;
        sim.driftCombo += clearedThisFrame;
        sim.driftMultiplier = Math.min(8, 1 + Math.floor(sim.driftCombo / (isDrifting ? 6 : 12)) + (isDrifting ? 1 : 0));
        sim.driftPointsPending += clearedThisFrame * (isDrifting ? 18 : 10);
        sim.comboTimer = sim.comboMaxTime;
        sim.shakeAmt = Math.min(0.28, sim.shakeAmt + 0.025);

        spawnSnowBurst(
          bladeX,
          0.55,
          bladeZ,
          nRightX * (Math.random() > 0.5 ? 1 : -1) * 4.5,
          nRightZ * 2.5,
          Math.min(12, clearedThisFrame * 3)
        );
        audio.playSnowPop(sim.driftMultiplier);
      } else if (sim.comboTimer > 0) {
        sim.comboTimer -= dt;
        if (sim.comboTimer <= 0) {
          commitDriftCombo();
        }
      }

      if (isDrifting && Math.random() < 0.65) {
        spawnSnowBurst(sim.x - nFwdX * 1.2, 0.35, sim.z - nFwdZ * 1.2, -sim.vx * 0.35, -sim.vz * 0.35, 2);
      }

      // Auto-trigger next cozy snowstorm wave at 92% cleared!
      const clearedPct = clearableTotal > 0 ? Math.min(100, (clearedCount / clearableTotal) * 100) : 0;
      if (isPlaying && clearedPct >= 92) {
        commitDriftCombo();
        startNextWaveInternal();
      }

      audio.updateDriving(Math.min(1, speedMag / maxSpeed), clearedThisFrame > 0, isDrifting);

      // Update truck visuals
      truck.group.position.set(sim.x, 0, sim.z);
      truck.group.rotation.y = sim.heading;
      // Subtle body roll during drifts
      truck.group.rotation.z = THREE.MathUtils.damp(truck.group.rotation.z, isDrifting ? -steerInput * 0.08 : 0, 10, dt);

      sim.wheelSpin += fwdSpeed * 2.2 * dt;
      truck.wheels.forEach((w) => { w.rotation.x = -sim.wheelSpin; });
      sim.steer = THREE.MathUtils.damp(sim.steer, steerInput * 0.45, 12, dt);
      truck.frontWheelPivots.forEach((p) => { p.rotation.y = sim.steer; });

      // Rotating amber beacon flash
      sim.beaconPhase += dt * 9.5;
      const bGlow = 1.2 + Math.sin(sim.beaconPhase) * 1.1;
      truck.beaconMat.emissiveIntensity = bGlow;
      truck.beaconLight.intensity = 4 + bGlow * 2.2;

      // Update snow spray burst particles
      for (let i = 0; i < maxBurst; i++) {
        if (burstLife[i] <= 0) {
          dummy.position.set(0, -30, 0);
          dummy.scale.set(0.01, 0.01, 0.01);
        } else {
          burstLife[i] -= dt;
          burstVel[i].y -= 13.5 * dt;
          burstPos[i].addScaledVector(burstVel[i], dt);
          const sc = Math.max(0.01, burstLife[i] * 1.6);
          dummy.position.copy(burstPos[i]);
          dummy.scale.set(sc, sc, sc);
          dummy.rotation.set(burstLife[i] * 5, burstLife[i] * 4, 0);
        }
        dummy.updateMatrix();
        burstMesh.setMatrixAt(i, dummy.matrix);
      }
      burstMesh.instanceMatrix.needsUpdate = true;

      // Drift falling snowflakes gently downward
      const posAttr = flakeGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < flakeCount; i++) {
        let fy = posAttr.getY(i) - dt * (1.8 + (i % 5) * 0.25);
        let fx = posAttr.getX(i) + Math.sin(now * 0.001 + i) * dt * 0.6;
        if (fy < 0) {
          fy = 24;
          fx = (Math.random() - 0.5) * 70;
        }
        posAttr.setXY(i, fx, fy);
      }
      posAttr.needsUpdate = true;

      // Damped Isometric Camera Rig (45° angled telephoto perspective)
      sim.shakeAmt = Math.max(0, sim.shakeAmt - dt * 1.2);
      const sx = (Math.random() - 0.5) * sim.shakeAmt;
      const sz = (Math.random() - 0.5) * sim.shakeAmt;

      if (isTitle) {
        const ang = now * 0.00018;
        _camGoal.set(Math.cos(ang) * 34, 28, Math.sin(ang) * 34);
        camera.position.lerp(_camGoal, 1 - Math.exp(-3 * dt));
        _camTarget.set(0, 1.5, 0);
        camera.lookAt(_camTarget);
      } else {
        _camGoal.set(sim.x + 26 + sx, 28, sim.z + 26 + sz);
        camera.position.lerp(_camGoal, 1 - Math.exp(-5.5 * dt));
        _camTarget.set(sim.x, 0.8, sim.z);
        camera.lookAt(_camTarget);
      }

      renderer.render(scene, camera);

      if (now - sim.lastHudEmit > 75) {
        sim.lastHudEmit = now;
        onHudRef.current({
          coins: sim.coins,
          score: sim.score,
          bestScore: sim.bestScore,
          clearedPct,
          wave: sim.wave,
          speedKmh: Math.round(speedMag * 3.4),
          isDrifting: sim.isDrifting,
          driftCombo: sim.driftCombo,
          driftMultiplier: sim.driftMultiplier,
          comboTimerPct: sim.comboTimer > 0 ? Math.min(100, (sim.comboTimer / sim.comboMaxTime) * 100) : 0,
          driftPointsPending: sim.driftPointsPending,
          upgrades: { ...sim.upgrades },
          shopOpen: sim.shopOpen,
          waveBannerText: sim.waveBannerText,
        });
      }

      scheduleNextFrame(renderer, isSoftwareGl, tick, frameHandle);
    };

    if (!isSoftwareGl) renderer.compile(scene, camera);
    scheduleNextFrame(renderer, isSoftwareGl, tick, frameHandle);

    return () => {
      disposed = true;
      if (frameHandle.isTimeout) clearTimeout(frameHandle.id);
      else cancelAnimationFrame(frameHandle.id);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      audio.dispose();
      disposeScene(scene, renderer);
      const dom = renderer.domElement;
      if (dom.parentNode === container) container.removeChild(dom);
      actionsRef.current = null;
    };
  }, [actionsRef]);

  return <div ref={mountRef} className="w-full h-full relative" />;
}
