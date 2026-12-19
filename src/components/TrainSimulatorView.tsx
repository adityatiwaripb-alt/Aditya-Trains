import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  applyRoomEnvironment,
  createStudioRenderer,
  detectSoftwareGl,
  disposeScene,
  scheduleNextFrame,
} from '../three/webglUtils';
import { buildLhbCoach, buildWap7Locomotive } from '../three/train/buildLocomotive';
import { buildRailwayWorld, STATION_LIST } from '../three/train/buildRailwayWorld';
import { TrainAudioEngine } from '../audio/soundEngine';
import {
  AppPhase,
  HeadlightState,
  MarkerLightState,
  ReverserState,
  SignalAspect,
  TrainCameraMode,
  TrainControlActions,
  TrainHudState,
} from '../types/app';

interface Props {
  phase: AppPhase;
  muted: boolean;
  onHudUpdate: (state: TrainHudState) => void;
  actionsRef: React.MutableRefObject<TrainControlActions | null>;
}

const ANNOUNCEMENTS = {
  cdgDepart: {
    hi: 'कृपया ध्यान दें। गाड़ी संख्या एक दो शून्य शून्य छह, शताब्दी एक्सप्रेस, चंडीगढ़ जंक्शन प्लेटफ़ॉर्म क्रमांक एक से नई दिल्ली के लिए प्रस्थान करने को तैयार है।',
    en: 'May I have your attention please. Train number 1 2 0 0 6, Shatabdi Express, from Chandigarh Junction platform number 1 to New Delhi, is ready for departure.',
  },
  ndlsApproach: {
    hi: 'कृपया ध्यान दें। गाड़ी संख्या एक दो शून्य शून्य छह, शताब्दी एक्सप्रेस, कुछ ही समय में नई दिल्ली स्टेशन प्लेटफ़ॉर्म क्रमांक एक पर पहुँच रही है।',
    en: 'May I have your attention please. Train number 1 2 0 0 6, Shatabdi Express, is arriving shortly at New Delhi station platform number 1.',
  },
};

export function TrainSimulatorView({ phase, muted, onHudUpdate, actionsRef }: Props) {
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
    const skyColor = 0xc9dbe8;
    scene.background = new THREE.Color(skyColor);
    scene.fog = new THREE.FogExp2(skyColor, 0.0014);
    applyRoomEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      58,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.15,
      1400
    );

    // Warm golden-afternoon sun + cool sky HemisphereLight fill (balanced 3-point outdoor rig)
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x7a6855, 0.95);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 2.1);
    sun.position.set(55, 68, 45);
    sun.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 220;
      sun.shadow.camera.left = -75;
      sun.shadow.camera.right = 75;
      sun.shadow.camera.top = 75;
      sun.shadow.camera.bottom = -75;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.03;
    }
    scene.add(sun, sun.target);

    const rim = new THREE.DirectionalLight(0xa5b4fc, 0.55);
    rim.position.set(-40, 28, -40);
    scene.add(rim);

    // Build Indian Railways world & train consist
    const world = buildRailwayWorld(scene, maxAniso);
    const loco = buildWap7Locomotive(maxAniso);
    scene.add(loco.group);

    const coachLabels = ['C1', 'C2', 'C3', 'E1'];
    const coaches = coachLabels.map((lbl) => {
      const rig = buildLhbCoach(lbl, maxAniso);
      scene.add(rig.group);
      return rig;
    });

    const audio = new TrainAudioEngine();

    // Mutable simulation state (never causes React re-renders inside RAF)
    const sim = {
      trainZ: 0, // Loco front centered at CDG station initially
      speedMs: 0, // Negative Z is forward! Store signed forward speed (+ = moving toward -Z / NDLS)
      accelerationMs2: 0,
      throttle: 0, // 0..100
      brake: 45, // Starts applied so player feels authentic traction lock!
      reverser: 1 as ReverserState,
      bpPressure: 3.1, // Low because brakes start applied
      mrPressure: 9.0,
      headlights: 1 as HeadlightState,
      markerLights: 'white' as MarkerLightState,
      emergencyFlasher: false,
      doorsOpen: false,
      doorAnim: 0, // 0 closed, 1 open
      cameraMode: 'exterior' as TrainCameraMode,
      activeHorn: null as 'low' | 'high' | null,
      announcementText: '',
      announcementLang: null as 'hi' | 'en' | null,
      announcedApproach: false,
      journeyCompleted: false,
      // Camera orbit / walk state
      extYaw: 0.65,
      extPitch: 0.24,
      extDist: 28,
      walkPos: new THREE.Vector3(-4.2, 2.72, -16),
      walkYaw: 0.35,
      walkPitch: -0.05,
      lookYaw: 0,
      lookPitch: 0,
      flashPhase: 0,
      wiperPhase: 0,
      wheelAngle: 0,
      lastHudEmit: 0,
    };

    const heldKeys = new Set<string>();
    let isDragging = false;
    let lastPtrX = 0;
    let lastPtrY = 0;

    // Position consist helper
    const updateTrainTransforms = () => {
      loco.group.position.set(0, 0, sim.trainZ);
      coaches.forEach((c, idx) => {
        c.group.position.set(0, 0, sim.trainZ + 21.6 + idx * 22.4);
      });
    };
    updateTrainTransforms();

    const triggerAnnouncementInternal = (lang: 'both' | 'hi' | 'en' = 'both') => {
      audio.unlock();
      const approaching = sim.trainZ < -420;
      const msg = approaching ? ANNOUNCEMENTS.ndlsApproach : ANNOUNCEMENTS.cdgDepart;
      audio.playAnnouncement(msg.hi, msg.en, lang, (text, l) => {
        sim.announcementText = text;
        sim.announcementLang = l;
      });
    };

    const applyControls = (): TrainControlActions => ({
      setThrottle: (val: number) => {
        audio.unlock();
        sim.throttle = THREE.MathUtils.clamp(val, 0, 100);
      },
      setBrake: (val: number) => {
        audio.unlock();
        const prev = sim.brake;
        sim.brake = THREE.MathUtils.clamp(val, 0, 100);
        if (Math.abs(sim.brake - prev) > 10) audio.playBrakeHiss(0.45);
      },
      releaseBrakes: () => {
        audio.unlock();
        sim.brake = 0;
        audio.playBrakeHiss(0.8);
      },
      emergencyStop: () => {
        audio.unlock();
        sim.throttle = 0;
        sim.brake = 100;
        sim.emergencyFlasher = true;
        audio.playBrakeHiss(1.1);
      },
      cycleReverser: (dir: 1 | -1 = 1) => {
        audio.unlock();
        if (Math.abs(sim.speedMs) > 0.5) return; // Interlock: change reverser only when stopped
        const order: ReverserState[] = [-1, 0, 1];
        const idx = order.indexOf(sim.reverser);
        sim.reverser = order[(idx + dir + order.length) % order.length];
      },
      setHeadlights: (mode: HeadlightState) => {
        audio.unlock();
        sim.headlights = mode;
      },
      cycleMarkerLights: () => {
        audio.unlock();
        const next: Record<MarkerLightState, MarkerLightState> = {
          off: 'white',
          white: 'red',
          red: 'off',
        };
        sim.markerLights = next[sim.markerLights];
      },
      toggleEmergencyFlasher: () => {
        audio.unlock();
        sim.emergencyFlasher = !sim.emergencyFlasher;
      },
      toggleDoors: () => {
        audio.unlock();
        if (Math.abs(sim.speedMs) > 1.2) return; // Safety interlock
        sim.doorsOpen = !sim.doorsOpen;
        audio.playDoorChime(sim.doorsOpen);
      },
      cycleCamera: (mode?: TrainCameraMode) => {
        const order: TrainCameraMode[] = ['cab', 'exterior', 'passenger', 'walk'];
        sim.cameraMode = mode ?? order[(order.indexOf(sim.cameraMode) + 1) % order.length];
        if (sim.cameraMode === 'walk') {
          // Place player right beside the locomotive nose on Platform 1
          sim.walkPos.set(-4.3, 2.75, sim.trainZ - 14);
          sim.walkYaw = -0.35;
          sim.walkPitch = -0.02;
        }
      },
      triggerHorn: (type: 'low' | 'high', active: boolean) => {
        audio.unlock();
        sim.activeHorn = active ? type : null;
        audio.setHorn(sim.activeHorn);
      },
      triggerAnnouncement: (lang = 'both') => {
        triggerAnnouncementInternal(lang);
      },
      resetJourney: () => {
        sim.trainZ = 0;
        sim.speedMs = 0;
        sim.accelerationMs2 = 0;
        sim.throttle = 0;
        sim.brake = 45;
        sim.reverser = 1;
        sim.bpPressure = 3.1;
        sim.mrPressure = 9.0;
        sim.doorsOpen = false;
        sim.doorAnim = 0;
        sim.emergencyFlasher = false;
        sim.announcedApproach = false;
        sim.journeyCompleted = false;
        updateTrainTransforms();
      },
    });

    actionsRef.current = applyControls();

    // Pointer look / orbit controls on canvas
    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      audio.unlock();
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      if (sim.cameraMode === 'exterior') {
        sim.extYaw -= dx * 0.006;
        sim.extPitch = THREE.MathUtils.clamp(sim.extPitch + dy * 0.005, 0.06, 0.85);
      } else if (sim.cameraMode === 'walk') {
        sim.walkYaw -= dx * 0.005;
        sim.walkPitch = THREE.MathUtils.clamp(sim.walkPitch - dy * 0.004, -0.65, 0.65);
      } else {
        sim.lookYaw = THREE.MathUtils.clamp(sim.lookYaw - dx * 0.004, -1.1, 1.1);
        sim.lookPitch = THREE.MathUtils.clamp(sim.lookPitch - dy * 0.003, -0.45, 0.45);
      }
    };
    const onPointerUp = () => {
      isDragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      if (sim.cameraMode === 'exterior') {
        sim.extDist = THREE.MathUtils.clamp(sim.extDist + e.deltaY * 0.025, 10, 68);
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: true });

    // Keyboard bindings: W/S throttle, A/D brakes, R/Shift+R reverser, H/J horns, C camera, L/M/E/O controls
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing') return;
      const k = e.key.toLowerCase();
      heldKeys.add(k);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (e.repeat) return;

      if (k === 'c') {
        actionsRef.current?.cycleCamera();
      } else if (k === 'r') {
        actionsRef.current?.cycleReverser(e.shiftKey ? -1 : 1);
      } else if (k === 'h') {
        actionsRef.current?.triggerHorn(e.shiftKey ? 'high' : 'low', true);
      } else if (k === 'j') {
        actionsRef.current?.triggerHorn('high', true);
      } else if (k === 'l') {
        sim.headlights = (((sim.headlights + 1) % 3) as HeadlightState);
      } else if (k === 'm') {
        actionsRef.current?.cycleMarkerLights();
      } else if (k === 'e') {
        actionsRef.current?.toggleEmergencyFlasher();
      } else if (k === 'o') {
        actionsRef.current?.toggleDoors();
      } else if (k === ' ') {
        actionsRef.current?.emergencyStop();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      heldKeys.delete(k);
      if (k === 'h' || k === 'j') {
        actionsRef.current?.triggerHorn('low', false);
      }
    };

    const onBlur = () => {
      heldKeys.clear();
      isDragging = false;
      actionsRef.current?.triggerHorn('low', false);
    };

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

    // Pre-allocated scratch vectors for zero-GC animation loop
    const _camTarget = new THREE.Vector3();
    const _camGoal = new THREE.Vector3();
    const _walkFwd = new THREE.Vector3();
    const _walkRight = new THREE.Vector3();

    let lastTime = performance.now();
    let disposed = false;
    const frameHandle = { id: 0, isTimeout: false };

    // Jump straight into cab view when transitioning from title to playing
    let prevPhase: AppPhase = phaseRef.current;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      audio.setMuted(mutedRef.current);

      if (phaseRef.current === 'playing' && prevPhase === 'title') {
        audio.unlock();
        sim.cameraMode = 'cab';
        sim.lookYaw = 0;
        sim.lookPitch = 0;
      }
      prevPhase = phaseRef.current;

      const isPlaying = phaseRef.current === 'playing';
      const isTitle = phaseRef.current === 'title';

      // Continuous held controls when driving (not in walk mode)
      if (isPlaying && sim.cameraMode !== 'walk') {
        if (heldKeys.has('w') || heldKeys.has('arrowup')) {
          sim.throttle = Math.min(100, sim.throttle + 55 * dt);
        }
        if (heldKeys.has('s') || heldKeys.has('arrowdown')) {
          sim.throttle = Math.max(0, sim.throttle - 65 * dt);
        }
        if (heldKeys.has('a') || heldKeys.has('arrowleft')) {
          sim.brake = Math.max(0, sim.brake - 65 * dt);
        }
        if (heldKeys.has('d') || heldKeys.has('arrowright')) {
          sim.brake = Math.min(100, sim.brake + 65 * dt);
        }
      }

      // Walk mode first-person platform exploration
      if (isPlaying && sim.cameraMode === 'walk') {
        const walkSpeed = 6.5 * dt;
        _walkFwd.set(-Math.sin(sim.walkYaw), 0, -Math.cos(sim.walkYaw));
        _walkRight.set(Math.cos(sim.walkYaw), 0, -Math.sin(sim.walkYaw));
        if (heldKeys.has('w') || heldKeys.has('arrowup')) sim.walkPos.addScaledVector(_walkFwd, walkSpeed);
        if (heldKeys.has('s') || heldKeys.has('arrowdown')) sim.walkPos.addScaledVector(_walkFwd, -walkSpeed);
        if (heldKeys.has('d') || heldKeys.has('arrowright')) sim.walkPos.addScaledVector(_walkRight, walkSpeed);
        if (heldKeys.has('a') || heldKeys.has('arrowleft')) sim.walkPos.addScaledVector(_walkRight, -walkSpeed);
        sim.walkPos.x = THREE.MathUtils.clamp(sim.walkPos.x, -10.5, 11.5);
        sim.walkPos.z = THREE.MathUtils.clamp(sim.walkPos.z, -950, 140);
        // Stay on platform height or ballast height
        const onPlat = sim.walkPos.x < -2.1 || sim.walkPos.x > 7.1;
        const targetY = onPlat ? 2.75 : 1.72;
        sim.walkPos.y = THREE.MathUtils.damp(sim.walkPos.y, targetY, 10, dt);
      }

      // Air Brake Pressure Physics (BP & MR)
      const targetBp = 5.0 * (1 - sim.brake / 100);
      sim.bpPressure = THREE.MathUtils.damp(sim.bpPressure, targetBp, sim.brake > 0 ? 2.4 : 1.6, dt);
      const mrDrain = Math.abs(targetBp - sim.bpPressure) * 0.25;
      sim.mrPressure = THREE.MathUtils.clamp(
        THREE.MathUtils.damp(sim.mrPressure, 9.2 - mrDrain, 0.8, dt),
        6.5,
        9.5
      );

      // Authentic Traction Lock: cannot apply power until brakes released & doors closed & reverser engaged
      let tractionLock = false;
      let tractionLockReason = '';
      if (sim.doorsOpen) {
        tractionLock = true;
        tractionLockReason = 'Close passenger doors (O)';
      } else if (sim.brake > 4 || sim.bpPressure < 4.55) {
        tractionLock = true;
        tractionLockReason = 'Release air brakes (A) to build BP > 4.6';
      } else if (sim.reverser === 0) {
        tractionLock = true;
        tractionLockReason = 'Set reverser Forward/Reverse (R)';
      }

      // Train Longitudinal Physics (WAP-7 6350HP electric locomotive hauling 4 LHB coaches)
      const prevSpeed = sim.speedMs;
      if (!isTitle && isPlaying) {
        const tractiveAccel = tractionLock ? 0 : (sim.throttle / 100) * 1.15 * sim.reverser;
        const brakeDecel = (sim.brake / 100) * 1.65;
        const drag = sim.speedMs * 0.012 + Math.sign(sim.speedMs) * 0.015;

        let netAccel = tractiveAccel - drag;
        if (Math.abs(sim.speedMs) > 0.02) {
          netAccel -= Math.sign(sim.speedMs) * brakeDecel;
        }
        sim.speedMs += netAccel * dt;

        // Clamp speed to realistic 130 km/h (36.1 m/s) forward, 45 km/h reverse
        sim.speedMs = THREE.MathUtils.clamp(sim.speedMs, -12.5, 36.1);

        // Stop cleanly under braking at low speed
        if (Math.abs(sim.speedMs) < 0.06 && (tractionLock || sim.throttle < 2)) {
          sim.speedMs = 0;
        }

        // Advance train along track (-Z is forward toward New Delhi)
        sim.trainZ -= sim.speedMs * dt;
        // Clamp corridor ends
        if (sim.trainZ < -940) {
          sim.trainZ = -940;
          sim.speedMs = 0;
        }
        if (sim.trainZ > 110) {
          sim.trainZ = 110;
          sim.speedMs = 0;
        }
      }
      sim.accelerationMs2 = dt > 0 ? (sim.speedMs - prevSpeed) / dt : 0;

      // Audio update
      const speedKmh = sim.speedMs * 3.6;
      if (isPlaying) {
        audio.updateMotion(speedKmh, tractionLock ? 0 : sim.throttle, dt);
      }

      // Station approach announcement & completion trigger
      const ndlsDist = Math.abs(sim.trainZ - STATION_LIST[1].z);
      if (isPlaying && !sim.announcedApproach && sim.trainZ < -420 && sim.trainZ > -700) {
        sim.announcedApproach = true;
        triggerAnnouncementInternal('both');
      }
      if (isPlaying && ndlsDist < 28 && Math.abs(speedKmh) < 1.5 && sim.doorsOpen) {
        sim.journeyCompleted = true;
      }

      // Animate locomotive wheels, levers, wipers, lights, flashers & LHB doors
      sim.wheelAngle += (sim.speedMs / 0.55) * dt;
      loco.wheels.forEach((w) => {
        w.rotation.x = -sim.wheelAngle;
      });
      coaches.forEach((c) => {
        c.wheels.forEach((w) => {
          w.rotation.x = -(sim.wheelAngle * 1.18);
        });
      });

      loco.throttleLever.rotation.x = THREE.MathUtils.damp(
        loco.throttleLever.rotation.x,
        -(sim.throttle / 100) * 0.72,
        12,
        dt
      );
      loco.brakeLever.rotation.x = THREE.MathUtils.damp(
        loco.brakeLever.rotation.x,
        -(sim.brake / 100) * 0.72,
        12,
        dt
      );
      loco.reverserLever.rotation.x = THREE.MathUtils.damp(
        loco.reverserLever.rotation.x,
        sim.reverser * -0.45,
        12,
        dt
      );
      loco.lockLampMat.emissive.setHex(tractionLock ? 0xef4444 : 0x22c55e);
      loco.lockLampMat.color.setHex(tractionLock ? 0xef4444 : 0x22c55e);

      // Gentle wiper sweep while driving fast
      sim.wiperPhase += dt * (Math.abs(speedKmh) > 15 ? 2.4 : 0.25);
      const wiperAng = Math.abs(speedKmh) > 15 ? Math.sin(sim.wiperPhase) * 0.42 : 0.08;
      loco.wiperLeft.rotation.z = wiperAng;
      loco.wiperRight.rotation.z = wiperAng;

      // Headlights, marker lights & emergency flasher
      const hlIntensity = sim.headlights === 2 ? 28 : sim.headlights === 1 ? 12 : 0;
      loco.headlightSpotLeft.intensity = hlIntensity;
      loco.headlightSpotRight.intensity = hlIntensity * 0.75;
      loco.headlightMeshes.forEach((m) => {
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = sim.headlights === 2 ? 2.4 : sim.headlights === 1 ? 1.2 : 0.05;
      });
      loco.markerFrontMat.emissiveIntensity = sim.markerLights === 'off' ? 0.05 : 1.4;
      loco.markerFrontMat.emissive.setHex(sim.markerLights === 'red' ? 0xef4444 : 0xffffff);
      loco.markerRearMat.emissiveIntensity = sim.markerLights === 'off' ? 0.05 : 1.5;

      sim.flashPhase += dt * 7.5;
      const flashOn = sim.emergencyFlasher && Math.sin(sim.flashPhase) > 0;
      loco.flasherMat.emissiveIntensity = flashOn ? 3.2 : 0.05;

      // Interactive LHB coach sliding doors
      sim.doorAnim = THREE.MathUtils.damp(sim.doorAnim, sim.doorsOpen ? 1 : 0, 5.5, dt);
      coaches.forEach((c) => {
        c.doorsLeft.forEach((d, i) => {
          const baseZ = i === 0 ? -9.1 : 9.1;
          d.position.z = baseZ + (i === 0 ? 0.88 : -0.88) * sim.doorAnim;
          d.position.x = -1.54 - 0.07 * sim.doorAnim;
        });
        c.doorsRight.forEach((d, i) => {
          const baseZ = i === 0 ? -9.1 : 9.1;
          d.position.z = baseZ + (i === 0 ? 0.88 : -0.88) * sim.doorAnim;
          d.position.x = 1.54 + 0.07 * sim.doorAnim;
        });
      });

      // Update cab 3D CanvasTexture gauges
      loco.updateGauges(speedKmh, sim.bpPressure, sim.mrPressure);

      // Update automatic signals based on distance to New Delhi
      let aheadAspect: SignalAspect = 'green';
      world.signals.forEach((sig) => {
        const dist = sim.trainZ - sig.zPos;
        let aspect: SignalAspect = 'green';
        if (sig.zPos < -820) aspect = 'red';
        else if (dist > 0 && dist < 240 && sig.zPos < -550) aspect = 'yellow';
        else aspect = 'green';
        sig.setAspect(aspect);
        if (dist > 0 && dist < 280) aheadAspect = aspect;
      });

      updateTrainTransforms();

      // Keep shadow map tightly anchored near locomotive
      sun.position.set(sim.trainZ * 0 + 55, 68, sim.trainZ + 42);
      sun.target.position.set(0, 0, sim.trainZ - 12);

      // Camera Choreography (Smooth damped transitions)
      if (isTitle) {
        const orbitAng = 0.52 + Math.sin(now * 0.00022) * 0.28;
        _camGoal.set(
          Math.sin(orbitAng) * 26 - 4,
          6.8 + Math.sin(now * 0.0003) * 0.8,
          sim.trainZ - Math.cos(orbitAng) * 22
        );
        camera.position.lerp(_camGoal, 1 - Math.exp(-3.5 * dt));
        _camTarget.set(-1.5, 2.5, sim.trainZ + 4);
        camera.lookAt(_camTarget);
      } else if (sim.cameraMode === 'cab') {
        const bob = Math.abs(speedKmh) > 5 ? Math.sin(now * 0.015) * 0.014 * Math.min(1, Math.abs(speedKmh) / 60) : 0;
        camera.position.set(loco.cabEyeOffset.x, loco.cabEyeOffset.y + bob, sim.trainZ + loco.cabEyeOffset.z);
        const targetFov = 58 + Math.min(10, Math.abs(speedKmh) * 0.07);
        if (Math.abs(camera.fov - targetFov) > 0.1) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4, dt);
          camera.updateProjectionMatrix();
        }
        _camTarget.set(
          loco.cabEyeOffset.x - Math.sin(sim.lookYaw) * 24,
          loco.cabEyeOffset.y - 0.18 + Math.sin(sim.lookPitch) * 14,
          sim.trainZ - 32
        );
        camera.lookAt(_camTarget);
      } else if (sim.cameraMode === 'exterior') {
        if (Math.abs(camera.fov - 56) > 0.1) {
          camera.fov = THREE.MathUtils.damp(camera.fov, 56, 4, dt);
          camera.updateProjectionMatrix();
        }
        const ox = Math.sin(sim.extYaw) * Math.cos(sim.extPitch) * sim.extDist;
        const oy = Math.max(2.2, Math.sin(sim.extPitch) * sim.extDist);
        const oz = -Math.cos(sim.extYaw) * Math.cos(sim.extPitch) * sim.extDist;
        _camGoal.set(ox, oy + 1.8, sim.trainZ + oz);
        camera.position.lerp(_camGoal, 1 - Math.exp(-8 * dt));
        _camTarget.set(0, 2.4, sim.trainZ + 4);
        camera.lookAt(_camTarget);
      } else if (sim.cameraMode === 'passenger') {
        const c = coaches[0];
        camera.position.set(c.passengerEyeOffset.x + 0.15, c.passengerEyeOffset.y, c.group.position.z + 1.2);
        _camTarget.set(
          camera.position.x + 14,
          camera.position.y - 0.5 + Math.sin(sim.lookPitch) * 8,
          camera.position.z - 12 + Math.sin(sim.lookYaw) * 14
        );
        camera.lookAt(_camTarget);
      } else if (sim.cameraMode === 'walk') {
        camera.position.copy(sim.walkPos);
        _camTarget.set(
          sim.walkPos.x - Math.sin(sim.walkYaw) * 12,
          sim.walkPos.y + Math.sin(sim.walkPitch) * 10,
          sim.walkPos.z - Math.cos(sim.walkYaw) * 12
        );
        camera.lookAt(_camTarget);
      }

      renderer.render(scene, camera);

      // Throttled HUD update (~14Hz)
      if (now - sim.lastHudEmit > 70) {
        sim.lastHudEmit = now;
        const distFromCdg = Math.max(0, -sim.trainZ);
        const distToNdls = Math.max(0, sim.trainZ - STATION_LIST[1].z);
        const atCdg = Math.abs(sim.trainZ) < 65;
        const atNdls = Math.abs(sim.trainZ - STATION_LIST[1].z) < 65;
        onHudRef.current({
          speedKmh: Math.abs(speedKmh) < 0.2 ? 0 : speedKmh,
          accelerationMs2: sim.accelerationMs2,
          throttle: sim.throttle,
          brake: sim.brake,
          reverser: sim.reverser,
          bpPressure: sim.bpPressure,
          mrPressure: sim.mrPressure,
          tractionLock,
          tractionLockReason,
          headlights: sim.headlights,
          markerLights: sim.markerLights,
          emergencyFlasher: sim.emergencyFlasher,
          doorsOpen: sim.doorsOpen,
          cameraMode: sim.cameraMode,
          distanceM: distFromCdg,
          nextStationName: atNdls ? 'New Delhi (Arrived)' : 'New Delhi (NDLS)',
          nextStationDistM: distToNdls,
          signalAspect: aheadAspect,
          announcementText: sim.announcementText,
          announcementLang: sim.announcementLang,
          activeHorn: sim.activeHorn,
          atStation: atCdg || atNdls,
          stationName: atCdg ? 'Chandigarh Jn (CDG)' : atNdls ? 'New Delhi (NDLS)' : 'Mainline En Route',
          journeyCompleted: sim.journeyCompleted,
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
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      audio.dispose();
      disposeScene(scene, renderer);
      if (dom.parentNode === container) container.removeChild(dom);
      actionsRef.current = null;
    };
  }, [actionsRef]);

  return <div ref={mountRef} className="w-full h-full relative" />;
}
