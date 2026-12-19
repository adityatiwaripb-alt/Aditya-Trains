import * as THREE from 'three';
import {
  createCabGaugeTexture,
  createLhbCoachSideTexture,
  createWap7FrontBadgeTexture,
  createWap7SideTexture,
} from '../proceduralTextures';

export interface LocoRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  headlightMeshes: THREE.Mesh[];
  headlightSpotLeft: THREE.SpotLight;
  headlightSpotRight: THREE.SpotLight;
  markerFrontMat: THREE.MeshStandardMaterial;
  markerRearMat: THREE.MeshStandardMaterial;
  flasherMeshes: THREE.Mesh[];
  flasherMat: THREE.MeshStandardMaterial;
  wiperLeft: THREE.Object3D;
  wiperRight: THREE.Object3D;
  throttleLever: THREE.Object3D;
  brakeLever: THREE.Object3D;
  reverserLever: THREE.Object3D;
  speedGaugeMat: THREE.MeshBasicMaterial;
  bpGaugeMat: THREE.MeshBasicMaterial;
  mrGaugeMat: THREE.MeshBasicMaterial;
  lockLampMat: THREE.MeshStandardMaterial;
  doors: THREE.Object3D[];
  cabEyeOffset: THREE.Vector3;
  updateGauges: (speed: number, bp: number, mr: number, force?: boolean) => void;
}

export interface CoachRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  doorsLeft: THREE.Object3D[];
  doorsRight: THREE.Object3D[];
  passengerEyeOffset: THREE.Vector3;
}

export function buildWap7Locomotive(maxAniso: number): LocoRig {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  // Shared PBR materials with distinct roughness / metalness contrast
  const whiteBodyMat = new THREE.MeshStandardMaterial({
    color: 0xe6eaee,
    roughness: 0.34,
    metalness: 0.18,
  });
  const sideLiveryTex = createWap7SideTexture(maxAniso);
  const sideLiveryMat = new THREE.MeshStandardMaterial({
    map: sideLiveryTex,
    roughness: 0.32,
    metalness: 0.18,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.38,
    metalness: 0.12,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x262d35,
    roughness: 0.58,
    metalness: 0.72,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4ae,
    roughness: 0.25,
    metalness: 0.88,
  });
  const hazardYellowMat = new THREE.MeshStandardMaterial({
    color: 0xd99400,
    roughness: 0.45,
    metalness: 0.15,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e3a4c,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const cabDashMat = new THREE.MeshStandardMaterial({
    color: 0x1f2730,
    roughness: 0.75,
    metalness: 0.2,
  });

  // Main chassis underframe (bottom-center grounded above wheel height)
  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.42, 19.6), darkMetalMat);
  frame.position.set(0, 1.15, 0);
  frame.castShadow = true;
  frame.receiveShadow = true;
  group.add(frame);

  // Underbody battery / transformer box
  const transformer = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.58, 5.4), darkMetalMat);
  transformer.position.set(0, 0.72, 0);
  transformer.castShadow = true;
  group.add(transformer);

  // Twin Co-Co bogies (3 axles each)
  const bogiePositions = [-5.8, 5.8];
  const wheelGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.18, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const axleGeo = new THREE.CylinderGeometry(0.11, 0.11, 2.05, 10);
  axleGeo.rotateZ(Math.PI / 2);

  bogiePositions.forEach((bz) => {
    const bogie = new THREE.Group();
    bogie.position.set(0, 0.55, bz);

    const sideFrameGeo = new THREE.BoxGeometry(0.24, 0.42, 4.9);
    const leftSide = new THREE.Mesh(sideFrameGeo, darkMetalMat);
    leftSide.position.set(-1.05, 0.12, 0);
    leftSide.castShadow = true;
    const rightSide = leftSide.clone();
    rightSide.position.x = 1.05;
    bogie.add(leftSide, rightSide);

    // Secondary coil springs
    [-1.6, 0, 1.6].forEach((az) => {
      const axleGroup = new THREE.Group();
      axleGroup.position.set(0, 0, az);

      const axle = new THREE.Mesh(axleGeo, darkMetalMat);
      axleGroup.add(axle);

      const wL = new THREE.Mesh(wheelGeo, steelMat);
      wL.position.set(-0.84, 0, 0);
      wL.castShadow = true;
      const wR = wL.clone();
      wR.position.x = 0.84;

      // Wheel spoke stripe for visible rotation
      const stripeGeo = new THREE.BoxGeometry(0.2, 0.12, 0.85);
      const sL = new THREE.Mesh(stripeGeo, darkMetalMat);
      sL.position.set(-0.84, 0, 0);
      const sR = sL.clone();
      sR.position.x = 0.84;

      axleGroup.add(wL, wR, sL, sR);
      bogie.add(axleGroup);
      wheels.push(axleGroup);

      // Coil suspension springs on sides
      [-1.08, 1.08].forEach((sx) => {
        const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 8), crimsonMat);
        spring.position.set(sx, 0.36, az);
        bogie.add(spring);
      });
    });

    group.add(bogie);
  });

  // Main body shell — left & right textured panels + roof + rear wall (cab nose hollowed for interior!)
  const bodyCore = new THREE.Mesh(new THREE.BoxGeometry(3.04, 2.38, 15.6), [
    sideLiveryMat,
    sideLiveryMat,
    whiteBodyMat,
    darkMetalMat,
    whiteBodyMat,
    whiteBodyMat,
  ]);
  bodyCore.position.set(0, 2.55, 1.4);
  bodyCore.castShadow = true;
  bodyCore.receiveShadow = true;
  group.add(bodyCore);

  // Forward cab walls & angled front hood (z around -6.4 to -9.8, facing -Z)
  const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.18, 3.4), darkMetalMat);
  cabFloor.position.set(0, 1.45, -8.0);
  group.add(cabFloor);

  // Lower front nose / apron facing -Z
  const frontNose = new THREE.Mesh(new THREE.BoxGeometry(3.04, 1.12, 1.1), whiteBodyMat);
  frontNose.position.set(0, 1.98, -9.2);
  frontNose.castShadow = true;
  group.add(frontNose);

  // Iconic WAP-7 crimson waist band across front nose
  const frontBand = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.32, 0.14), crimsonMat);
  frontBand.position.set(0, 2.25, -9.76);
  group.add(frontBand);

  // Front road number badge
  const badgeTex = createWap7FrontBadgeTexture(maxAniso);
  const frontBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.44),
    new THREE.MeshBasicMaterial({ map: badgeTex })
  );
  frontBadge.position.set(0, 1.88, -9.81);
  frontBadge.rotation.y = Math.PI;
  group.add(frontBadge);

  // Rear face crimson band & badge
  const rearBand = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.32, 0.14), crimsonMat);
  rearBand.position.set(0, 2.25, 9.25);
  group.add(rearBand);

  // Cab side pillars & windows (left/right)
  [-1.46, 1.46].forEach((px) => {
    const frontPillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.38, 0.24), whiteBodyMat);
    frontPillar.position.set(px, 3.12, -9.4);
    frontPillar.rotation.x = 0.2;
    group.add(frontPillar);

    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.32, 1.8), whiteBodyMat);
    sideWall.position.set(px, 2.02, -7.8);
    group.add(sideWall);

    const rearCabPillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.32, 0.55), whiteBodyMat);
    rearCabPillar.position.set(px, 3.08, -6.7);
    group.add(rearCabPillar);
  });

  // Center windshield mullion & roof header
  const centerMullion = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.24, 0.18), darkMetalMat);
  centerMullion.position.set(0, 3.12, -9.42);
  centerMullion.rotation.x = 0.2;
  group.add(centerMullion);

  const cabHeader = new THREE.Mesh(new THREE.BoxGeometry(3.06, 0.36, 3.4), whiteBodyMat);
  cabHeader.position.set(0, 3.74, -7.85);
  cabHeader.castShadow = true;
  group.add(cabHeader);

  // Tinted front windshield glass
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(2.84, 1.18), glassMat);
  windshield.position.set(0, 3.12, -9.36);
  windshield.rotation.y = Math.PI;
  windshield.rotation.x = -0.2;
  windshield.renderOrder = 3;
  group.add(windshield);

  // Animated windshield wipers
  const makeWiper = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 2.6, -9.55);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.72, 0.03), darkMetalMat);
    arm.position.set(0, 0.36, 0);
    pivot.add(arm);
    pivot.rotation.x = 0.2;
    group.add(pivot);
    return pivot;
  };
  const wiperLeft = makeWiper(-0.68);
  const wiperRight = makeWiper(0.68);

  // Slanted roof crown & equipment (AC units, dynamic brake resistors)
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.26, 18.2), darkMetalMat);
  roofCap.position.set(0, 3.92, -0.3);
  roofCap.castShadow = true;
  group.add(roofCap);

  [-3.8, 0, 3.8].forEach((rz) => {
    const unit = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.28, 2.2), steelMat);
    unit.position.set(0, 4.14, rz);
    unit.castShadow = true;
    group.add(unit);
  });

  // Two diamond 25kV Pantographs (rear one raised to touch overhead wire at y=6.0)
  const buildPantograph = (zPos: number, raised: boolean) => {
    const p = new THREE.Group();
    p.position.set(0, 4.08, zPos);

    // Ceramic insulators
    [-0.65, 0.65].forEach((ix) => {
      [-0.55, 0.55].forEach((iz) => {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.28, 8), crimsonMat);
        ins.position.set(ix, 0.14, iz);
        p.add(ins);
      });
    });

    const angle = raised ? 0.62 : 0.16;
    const armLen = 1.48;
    const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, armLen), darkMetalMat);
    lowerArm.position.set(0, 0.28 + Math.sin(angle) * armLen * 0.45, -0.32);
    lowerArm.rotation.x = angle;
    p.add(lowerArm);

    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, armLen), darkMetalMat);
    upperArm.position.set(0, 0.28 + Math.sin(angle) * armLen * 1.15, -0.32);
    upperArm.rotation.x = -angle;
    p.add(upperArm);

    const collectorY = 0.28 + Math.sin(angle) * armLen * 1.65 + (raised ? 0.24 : 0.15);
    const panBar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.12), steelMat);
    panBar.position.set(0, raised ? 1.88 : collectorY, -0.32);
    p.add(panBar);

    group.add(p);
  };
  buildPantograph(-4.8, false);
  buildPantograph(4.8, true);

  // Yellow cattle guard / cowcatcher (front & rear)
  const buildEndGear = (zDir: number) => {
    const zBase = zDir * 9.85;
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.56, 0.42), hazardYellowMat);
    skirt.position.set(0, 0.72, zBase - zDir * 0.12);
    skirt.rotation.x = zDir * 0.35;
    skirt.castShadow = true;
    group.add(skirt);

    // Dual buffers
    [-0.98, 0.98].forEach((bx) => {
      const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.55, 10), darkMetalMat);
      shank.rotation.x = Math.PI / 2;
      shank.position.set(bx, 1.08, zBase + zDir * 0.18);
      group.add(shank);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 12), steelMat);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(bx, 1.08, zBase + zDir * 0.45);
      group.add(disc);
    });

    // CBC Coupler
    const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.55), darkMetalMat);
    coupler.position.set(0, 1.06, zBase + zDir * 0.22);
    group.add(coupler);
  };
  buildEndGear(-1);
  buildEndGear(1);

  // Twin recessed headlights (top cab brow + nose)
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffeb99,
    emissiveIntensity: 1.6,
    roughness: 0.1,
    metalness: 0.1,
  });
  const headlightMeshes: THREE.Mesh[] = [];
  [
    [-0.22, 3.68, -9.62],
    [0.22, 3.68, -9.62],
    [-0.86, 1.56, -9.76],
    [0.86, 1.56, -9.76],
  ].forEach(([hx, hy, hz]) => {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 12), darkMetalMat);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(hx, hy, hz);
    group.add(housing);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), headlightMat);
    lens.position.set(hx, hy, hz - 0.065);
    lens.rotation.y = Math.PI;
    group.add(lens);
    headlightMeshes.push(lens);
  });

  // Real directional headlight SpotLights casting down the track (-Z)
  const headlightSpotLeft = new THREE.SpotLight(0xfff1c4, 18, 120, Math.PI / 7, 0.55, 1.2);
  headlightSpotLeft.position.set(-0.3, 3.6, -9.8);
  headlightSpotLeft.target.position.set(-0.3, 0.3, -65);
  group.add(headlightSpotLeft, headlightSpotLeft.target);

  const headlightSpotRight = new THREE.SpotLight(0xfff1c4, 14, 90, Math.PI / 6, 0.6, 1.2);
  headlightSpotRight.position.set(0.3, 1.6, -9.9);
  headlightSpotRight.target.position.set(0.3, 0.2, -55);
  group.add(headlightSpotRight, headlightSpotRight.target);

  // Marker lights (front & rear)
  const markerFrontMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.9,
  });
  const markerRearMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xef4444,
    emissiveIntensity: 1.4,
  });
  [-1.12, 1.12].forEach((mx) => {
    const fm = new THREE.Mesh(new THREE.CircleGeometry(0.065, 10), markerFrontMat);
    fm.position.set(mx, 1.56, -9.76);
    fm.rotation.y = Math.PI;
    group.add(fm);

    const rm = new THREE.Mesh(new THREE.CircleGeometry(0.07, 10), markerRearMat);
    rm.position.set(mx, 1.56, 9.26);
    group.add(rm);
  });

  // Emergency amber flasher beacons on cab nose & roof
  const flasherMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });
  const flasherMeshes: THREE.Mesh[] = [];
  [
    [0, 4.18, -8.5],
    [0, 2.52, -9.78],
  ].forEach(([fx, fy, fz]) => {
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.22, 12), flasherMat);
    dome.position.set(fx, fy, fz);
    group.add(dome);
    flasherMeshes.push(dome);
  });

  // First-person Cab Interior Console (detailed desk, animated levers, live CanvasTexture gauges)
  const cabDesk = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.62, 0.85), cabDashMat);
  cabDesk.position.set(0, 2.02, -8.92);
  group.add(cabDesk);

  const cabSlantedPanel = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.22, 0.56), darkMetalMat);
  cabSlantedPanel.position.set(0, 2.38, -8.88);
  cabSlantedPanel.rotation.x = 0.52;
  group.add(cabSlantedPanel);

  // Driver seat on left/right (Indian Railways driver sits on right side facing forward -Z -> +X)
  const seatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.55, 10), darkMetalMat);
  seatBase.position.set(0.68, 1.82, -7.75);
  const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.52), crimsonMat);
  seatCushion.position.set(0.68, 2.12, -7.75);
  group.add(seatBase, seatCushion);

  // Live analog/digital gauges mounted on the cab console
  const speedGaugeMat = new THREE.MeshBasicMaterial({
    map: createCabGaugeTexture('SPEED', 'KM/H', 0, 140, 0, '#f59e0b', maxAniso),
  });
  const bpGaugeMat = new THREE.MeshBasicMaterial({
    map: createCabGaugeTexture('BP AIR', 'KG/CM²', 0, 5.5, 5.0, '#22c55e', maxAniso),
  });
  const mrGaugeMat = new THREE.MeshBasicMaterial({
    map: createCabGaugeTexture('MR AIR', 'KG/CM²', 0, 10.0, 9.0, '#38bdf8', maxAniso),
  });

  const addGauge = (mat: THREE.MeshBasicMaterial, x: number) => {
    const g = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20), mat);
    g.position.set(x, 2.48, -8.8);
    g.rotation.x = -0.98;
    group.add(g);
  };
  addGauge(speedGaugeMat, 0.65);
  addGauge(bpGaugeMat, 0.28);
  addGauge(mrGaugeMat, -0.05);

  // Traction Lock indicator lamp on cab console
  const lockLampMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.5,
  });
  const lockLamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.04), lockLampMat);
  lockLamp.position.set(0.95, 2.47, -8.82);
  lockLamp.rotation.x = -0.98;
  group.add(lockLamp);

  // Animated Throttle Lever
  const throttleLever = new THREE.Group();
  throttleLever.position.set(0.32, 2.38, -8.58);
  const tShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.28, 8), steelMat);
  tShaft.position.y = 0.14;
  const tHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 10), hazardYellowMat);
  tHandle.rotation.z = Math.PI / 2;
  tHandle.position.y = 0.28;
  throttleLever.add(tShaft, tHandle);
  group.add(throttleLever);

  // Animated Brake Lever (Red)
  const brakeLever = new THREE.Group();
  brakeLever.position.set(1.02, 2.38, -8.58);
  const bShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.26, 8), steelMat);
  bShaft.position.y = 0.13;
  const bHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.13, 10), crimsonMat);
  bHandle.rotation.z = Math.PI / 2;
  bHandle.position.y = 0.26;
  brakeLever.add(bShaft, bHandle);
  group.add(brakeLever);

  // Reverser Lever
  const reverserLever = new THREE.Group();
  reverserLever.position.set(0.65, 2.38, -8.54);
  const rHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.09), darkMetalMat);
  rHandle.position.y = 0.06;
  reverserLever.add(rHandle);
  group.add(reverserLever);

  let lastGaugeUpdate = -1;
  const updateGauges = (speed: number, bp: number, mr: number, force = false) => {
    const key = Math.round(speed) * 10000 + Math.round(bp * 10) * 100 + Math.round(mr * 10);
    if (!force && key === lastGaugeUpdate) return;
    lastGaugeUpdate = key;

    const oldSpeed = speedGaugeMat.map;
    const oldBp = bpGaugeMat.map;
    const oldMr = mrGaugeMat.map;

    speedGaugeMat.map = createCabGaugeTexture('SPEED', 'KM/H', 0, 140, Math.abs(speed), '#f59e0b', maxAniso);
    bpGaugeMat.map = createCabGaugeTexture('BP AIR', 'KG/CM²', 0, 5.5, bp, bp >= 4.6 ? '#22c55e' : '#ef4444', maxAniso);
    mrGaugeMat.map = createCabGaugeTexture('MR AIR', 'KG/CM²', 0, 10.0, mr, '#38bdf8', maxAniso);

    speedGaugeMat.needsUpdate = true;
    bpGaugeMat.needsUpdate = true;
    mrGaugeMat.needsUpdate = true;
    oldSpeed?.dispose();
    oldBp?.dispose();
    oldMr?.dispose();
  };

  return {
    group,
    wheels,
    headlightMeshes,
    headlightSpotLeft,
    headlightSpotRight,
    markerFrontMat,
    markerRearMat,
    flasherMeshes,
    flasherMat,
    wiperLeft,
    wiperRight,
    throttleLever,
    brakeLever,
    reverserLever,
    speedGaugeMat,
    bpGaugeMat,
    mrGaugeMat,
    lockLampMat,
    doors: [],
    cabEyeOffset: new THREE.Vector3(0.62, 3.05, -7.85),
    updateGauges,
  };
}

export function buildLhbCoach(coachNum: string, maxAniso: number): CoachRig {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const doorsLeft: THREE.Object3D[] = [];
  const doorsRight: THREE.Object3D[] = [];

  const sideTex = createLhbCoachSideTexture(coachNum, maxAniso);
  const sideMat = new THREE.MeshStandardMaterial({
    map: sideTex,
    roughness: 0.34,
    metalness: 0.22,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xbac2cb,
    roughness: 0.42,
    metalness: 0.65,
  });
  const endRedMat = new THREE.MeshStandardMaterial({
    color: 0x991b22,
    roughness: 0.42,
    metalness: 0.16,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x262d35,
    roughness: 0.6,
    metalness: 0.68,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.26,
    metalness: 0.85,
  });
  const doorMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.35,
    metalness: 0.28,
  });

  const coachLen = 21.6;
  const coachW = 3.02;

  // Main coach body shell
  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(coachW, 2.55, coachLen),
    [sideMat, sideMat, roofMat, darkMetalMat, endRedMat, endRedMat]
  );
  shell.position.set(0, 2.48, 0);
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);

  // Curved corrugated roof cap
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.24, coachLen + 0.08), roofMat);
  roof.position.set(0, 3.84, 0);
  roof.castShadow = true;
  group.add(roof);

  // Underframe AC & battery equipment pods
  const underPod = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 6.2), darkMetalMat);
  underPod.position.set(0, 0.92, 0);
  group.add(underPod);

  // Gangway vestibule bellows on both ends
  [-coachLen / 2 - 0.35, coachLen / 2 + 0.35].forEach((vz) => {
    const vestibule = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.15, 0.72), darkMetalMat);
    vestibule.position.set(0, 2.35, vz);
    group.add(vestibule);
  });

  // Two FIAT bogies with rotating wheels
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.16, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  [-7.2, 7.2].forEach((bz) => {
    const bFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.32, 3.0), darkMetalMat);
    bFrame.position.set(0, 0.72, bz);
    group.add(bFrame);

    [-1.1, 1.1].forEach((az) => {
      const axle = new THREE.Group();
      axle.position.set(0, 0.46, bz + az);
      const wL = new THREE.Mesh(wheelGeo, steelMat);
      wL.position.x = -0.84;
      const wR = wL.clone();
      wR.position.x = 0.84;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.7), darkMetalMat);
      bar.position.x = -0.84;
      const bar2 = bar.clone();
      bar2.position.x = 0.84;
      axle.add(wL, wR, bar, bar2);
      group.add(axle);
      wheels.push(axle);
    });
  });

  // Interactive sliding passenger doors (front & rear on both sides)
  const doorGeo = new THREE.BoxGeometry(0.08, 2.02, 0.92);
  const doorWindowMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.15,
    metalness: 0.3,
  });
  [-9.1, 9.1].forEach((dz) => {
    const dL = new THREE.Mesh(doorGeo, doorMat);
    dL.position.set(-coachW / 2 - 0.03, 2.22, dz);
    const wL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.62, 0.48), doorWindowMat);
    wL.position.set(-0.01, 0.34, 0);
    dL.add(wL);
    group.add(dL);
    doorsLeft.push(dL);

    const dR = new THREE.Mesh(doorGeo, doorMat);
    dR.position.set(coachW / 2 + 0.03, 2.22, dz);
    const wR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.62, 0.48), doorWindowMat);
    wR.position.set(0.01, 0.34, 0);
    dR.add(wR);
    group.add(dR);
    doorsRight.push(dR);

    // Boarding step strip underneath each door
    const stepL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.04), steelMat);
    stepL.position.set(-coachW / 2 - 0.08, 1.12, dz);
    const stepR = stepL.clone();
    stepR.position.x = coachW / 2 + 0.08;
    group.add(stepL, stepR);
  });

  return {
    group,
    wheels,
    doorsLeft,
    doorsRight,
    passengerEyeOffset: new THREE.Vector3(1.18, 2.75, 0.8),
  };
}
