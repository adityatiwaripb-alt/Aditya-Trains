import * as THREE from 'three';
import { createChaletWallTexture, createCobblestoneRoadTexture, createSparkleSnowTexture } from '../proceduralTextures';

export interface ObstacleCircle {
  x: number;
  z: number;
  radius: number;
}

export interface PlowTruckRig {
  group: THREE.Group;
  bladeGroup: THREE.Group;
  bladeMat: THREE.MeshStandardMaterial;
  saltSpreaderMesh: THREE.Mesh;
  beaconLight: THREE.PointLight;
  beaconMat: THREE.MeshStandardMaterial;
  headlightL: THREE.SpotLight;
  headlightR: THREE.SpotLight;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  updateVisualUpgrades: (bladeLvl: number, saltLvl: number, beaconLvl: number) => void;
}

export function buildSnowPlowTruck(): PlowTruckRig {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Object3D[] = [];

  const bodyRedMat = new THREE.MeshStandardMaterial({
    color: 0xd94826,
    roughness: 0.34,
    metalness: 0.25,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x222931,
    roughness: 0.65,
    metalness: 0.65,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.36,
    metalness: 0.58,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e3a5f,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.72,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x181b1f,
    roughness: 0.9,
    metalness: 0.08,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.85,
  });
  const woodBedMat = new THREE.MeshStandardMaterial({
    color: 0x7c4d2b,
    roughness: 0.82,
    metalness: 0.05,
  });

  // Heavy steel chassis frame
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.28, 3.8), chassisMat);
  chassis.position.set(0, 0.52, 0);
  chassis.castShadow = true;
  group.add(chassis);

  // Hood (front faces -Z)
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.66, 1.25), bodyRedMat);
  hood.position.set(0, 0.94, -1.18);
  hood.castShadow = true;
  group.add(hood);

  // Front chrome grille
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.42, 0.1), rimMat);
  grille.position.set(0, 0.9, -1.8);
  group.add(grille);

  // Cab body + roof cap
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.86, 1.32), bodyRedMat);
  cab.position.set(0, 1.28, -0.05);
  cab.castShadow = true;
  group.add(cab);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.16, 1.36), new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.4,
    metalness: 0.15,
  }));
  cabRoof.position.set(0, 1.76, -0.05);
  group.add(cabRoof);

  // Cab windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.48, 0.08), glassMat);
  windshield.position.set(0, 1.44, -0.71);
  group.add(windshield);
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.44, 0.92), glassMat);
  sideWin.position.set(0, 1.44, -0.05);
  group.add(sideWin);

  // Rear wooden pickup cargo bed
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.56, 1.38), woodBedMat);
  bedFloor.position.set(0, 0.96, 1.24);
  bedFloor.castShadow = true;
  group.add(bedFloor);

  // Heated Salt Spreader Rig (visible when upgraded!)
  const saltSpreaderMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.28, 0.72, 10), bladeMat);
  saltSpreaderMesh.position.set(0, 1.35, 1.45);
  saltSpreaderMesh.castShadow = true;
  saltSpreaderMesh.visible = false;
  group.add(saltSpreaderMesh);

  // Exhaust pipe stack puffing warm air
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 8), rimMat);
  exhaust.position.set(0.86, 1.38, 0.58);
  group.add(exhaust);

  // Amber roof safety beacon
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.24, 10), beaconMat);
  beacon.position.set(0, 1.96, -0.1);
  group.add(beacon);

  const beaconLight = new THREE.PointLight(0xffaa22, 6, 12, 1.5);
  beaconLight.position.set(0, 2.35, -0.1);
  group.add(beaconLight);

  // Warm glowing headlights
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffe49e,
    emissiveIntensity: 2.2,
  });
  [-0.58, 0.58].forEach((hx) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.08), hlMat);
    lamp.position.set(hx, 0.92, -1.83);
    group.add(lamp);
  });

  const headlightL = new THREE.SpotLight(0xffe8b0, 14, 28, Math.PI / 5, 0.6, 1.2);
  headlightL.position.set(-0.55, 0.92, -1.85);
  headlightL.target.position.set(-0.55, 0.1, -14);
  group.add(headlightL, headlightL.target);

  const headlightR = new THREE.SpotLight(0xffe8b0, 14, 28, Math.PI / 5, 0.6, 1.2);
  headlightR.position.set(0.55, 0.92, -1.85);
  headlightR.target.position.set(0.55, 0.1, -14);
  group.add(headlightR, headlightR.target);

  // Rear red tail lights
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 });
  [-0.64, 0.64].forEach((tx) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.08), tailMat);
    tl.position.set(tx, 0.88, 1.94);
    group.add(tl);
  });

  // 4 chunkier snow-chained tires
  const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 14);
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.36, 8);
  hubGeo.rotateZ(Math.PI / 2);
  [
    [-0.9, 0.42, -1.16, true],
    [0.9, 0.42, -1.16, true],
    [-0.9, 0.42, 1.18, false],
    [0.9, 0.42, 1.18, false],
  ].forEach(([wx, wy, wz, isFront]) => {
    const pivot = new THREE.Group();
    pivot.position.set(wx as number, wy as number, wz as number);
    const wheel = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, rimMat);
    wheel.add(tire, hub);
    pivot.add(wheel);
    group.add(pivot);
    wheels.push(wheel);
    if (isFront) frontWheelPivots.push(pivot);
  });

  // Expandable Curved Steel V-Plow Blade on front arms
  const bladeGroup = new THREE.Group();
  bladeGroup.position.set(0, 0.48, -2.18);

  const armGeo = new THREE.BoxGeometry(0.12, 0.12, 0.62);
  [-0.55, 0.55].forEach((ax) => {
    const arm = new THREE.Mesh(armGeo, chassisMat);
    arm.position.set(ax, 0.08, 0.28);
    bladeGroup.add(arm);
  });

  const leftWing = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.72, 0.16), bladeMat);
  leftWing.position.set(-0.68, 0.06, -0.06);
  leftWing.rotation.y = 0.22;
  leftWing.castShadow = true;

  const rightWing = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.72, 0.16), bladeMat);
  rightWing.position.set(0.68, 0.06, -0.06);
  rightWing.rotation.y = -0.22;
  rightWing.castShadow = true;

  // Rubber scraper lip along bottom edge
  const lip = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.1, 0.18), chassisMat);
  lip.position.set(0, -0.32, 0.04);

  bladeGroup.add(leftWing, rightWing, lip);
  group.add(bladeGroup);

  const updateVisualUpgrades = (bladeLvl: number, saltLvl: number, beaconLvl: number) => {
    bladeGroup.scale.set(1 + bladeLvl * 0.16, 1 + bladeLvl * 0.04, 1);
    if (bladeLvl >= 4) {
      bladeMat.color.setHex(0xfbbf24);
      bladeMat.metalness = 0.82;
      bladeMat.roughness = 0.2;
    } else if (bladeLvl >= 2) {
      bladeMat.color.setHex(0xf97316);
      bladeMat.metalness = 0.65;
    } else {
      bladeMat.color.setHex(0xf59e0b);
    }
    saltSpreaderMesh.visible = saltLvl > 0;
    beaconLight.distance = 12 + beaconLvl * 3.5;
    headlightL.intensity = 14 + beaconLvl * 4;
    headlightR.intensity = 14 + beaconLvl * 4;
  };

  return {
    group,
    bladeGroup,
    bladeMat,
    saltSpreaderMesh,
    beaconLight,
    beaconMat,
    headlightL,
    headlightR,
    wheels,
    frontWheelPivots,
    updateVisualUpgrades,
  };
}

export function buildAlpineTown(scene: THREE.Scene, maxAniso: number): { obstacles: ObstacleCircle[]; chimneyTops: THREE.Vector3[] } {
  const obstacles: ObstacleCircle[] = [];
  const chimneyTops: THREE.Vector3[] = [];

  // Vast snowy alpine valley base extending far beyond playable village
  const snowTex = createSparkleSnowTexture(maxAniso, 14, 14);
  const valleyBase = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({
      map: snowTex,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  valleyBase.rotation.x = -Math.PI / 2;
  valleyBase.position.y = -0.05;
  valleyBase.receiveShadow = true;
  scene.add(valleyBase);

  // Cozy cobblestone town plaza & road base underneath the dynamic snow grid
  const cobble = createCobblestoneRoadTexture(maxAniso, 10, 10);
  const townSquare = new THREE.Mesh(
    new THREE.BoxGeometry(46, 0.08, 46),
    new THREE.MeshStandardMaterial({
      map: cobble.map,
      bumpMap: cobble.bumpMap,
      bumpScale: 0.05,
      roughness: 0.86,
      metalness: 0.06,
    })
  );
  townSquare.position.set(0, 0.0, 0);
  townSquare.receiveShadow = true;
  scene.add(townSquare);

  // Cozy timber chalet builder
  const roofSnowMat = new THREE.MeshStandardMaterial({
    color: 0xf4f8fc,
    roughness: 0.72,
    metalness: 0.05,
  });
  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a1,
    emissive: 0xffb347,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x6b7280,
    roughness: 0.9,
  });
  const chaletColors = ['#7c4f35', '#614231', '#8a5a3c', '#5b4c42'];

  const buildChalet = (x: number, z: number, w: number, d: number, rotY: number, colorHex: string) => {
    const ch = new THREE.Group();
    ch.position.set(x, 0, z);
    ch.rotation.y = rotY;

    const wallMat = new THREE.MeshStandardMaterial({
      map: createChaletWallTexture(maxAniso, colorHex),
      roughness: 0.82,
      metalness: 0.02,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 3.6, d), wallMat);
    body.position.y = 1.8;
    body.castShadow = true;
    body.receiveShadow = true;
    ch.add(body);

    // Pitched snowy gable roof
    const roofSlopeL = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.28, d + 0.9), roofSnowMat);
    roofSlopeL.position.set(-w * 0.26, 4.35, 0);
    roofSlopeL.rotation.z = 0.56;
    roofSlopeL.castShadow = true;
    const roofSlopeR = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.28, d + 0.9), roofSnowMat);
    roofSlopeR.position.set(w * 0.26, 4.35, 0);
    roofSlopeR.rotation.z = -0.56;
    roofSlopeR.castShadow = true;
    ch.add(roofSlopeL, roofSlopeR);

    // Stone chimney
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.2, 0.75), stoneMat);
    chimney.position.set(w * 0.22, 4.9, -d * 0.22);
    ch.add(chimney);
    chimneyTops.push(new THREE.Vector3(x + w * 0.18, 6.1, z));

    // Glowing amber windows on front & back
    [-w * 0.24, w * 0.24].forEach((wx) => {
      const winF = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.08), warmWindowMat);
      winF.position.set(wx, 1.9, d / 2 + 0.04);
      const winB = winF.clone();
      winB.position.z = -d / 2 - 0.04;
      ch.add(winF, winB);
    });

    scene.add(ch);
    obstacles.push({ x, z, radius: Math.max(w, d) * 0.56 });
  };

  // Ring of cozy alpine chalets framing the playable village square
  const chaletSpecs: [number, number, number, number, number][] = [
    [-26, -24, 7.2, 5.6, 0.2],
    [-12, -28, 6.8, 5.2, 0],
    [12, -28, 7.4, 5.4, 0],
    [27, -23, 6.6, 5.8, -0.35],
    [-28, 0, 6.4, 7.2, Math.PI / 2],
    [28, 2, 6.4, 7.2, -Math.PI / 2],
    [-24, 26, 7.6, 5.8, -0.15],
    [0, 29, 8.2, 5.8, 0],
    [25, 25, 7.2, 5.4, 0.25],
  ];
  chaletSpecs.forEach(([x, z, w, d, r], i) => {
    buildChalet(x, z, w, d, r, chaletColors[i % chaletColors.length]);
  });

  // Central Cozy Village Clocktower / Fountain Monument (gives joyful donut-drifting landmark!)
  const monument = new THREE.Group();
  monument.position.set(0, 0, 0);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.4, 0.65, 12), stoneMat);
  plinth.position.y = 0.32;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.45, 5.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x6b4c3a, roughness: 0.78 })
  );
  tower.position.y = 3.2;
  tower.castShadow = true;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.4, 8), roofSnowMat);
  spire.position.y = 6.9;
  spire.castShadow = true;
  const clockGlow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16), warmWindowMat);
  clockGlow.position.set(0, 4.9, 1.16);
  const clockGlow2 = clockGlow.clone();
  clockGlow2.position.set(1.16, 4.9, 0);
  clockGlow2.rotation.y = Math.PI / 2;
  monument.add(plinth, tower, spire, clockGlow, clockGlow2);
  scene.add(monument);
  obstacles.push({ x: 0, z: 0, radius: 3.8 });

  // Cozy village street lanterns around the plaza
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5, metalness: 0.75 });
  const lampPositions: [number, number][] = [
    [-19, -18], [19, -18], [-19, 18], [19, 18], [0, -19], [-19, 0], [19, 0],
  ];
  lampPositions.forEach(([lx, lz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.6, 8), poleMat);
    pole.position.set(lx, 1.8, lz);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), warmWindowMat);
    lantern.position.set(lx, 3.7, lz);
    const glow = new THREE.PointLight(0xffbb55, 5, 14, 1.5);
    glow.position.set(lx, 3.6, lz);
    scene.add(pole, lantern, glow);
  });

  // Instanced snow-dusted alpine pine forest perimeter
  const pineCount = 135;
  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 2.2, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.92 });
  const foliageGeo = new THREE.ConeGeometry(1.9, 4.4, 7);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x264c3d, roughness: 0.88 });
  const snowCapGeo = new THREE.ConeGeometry(1.45, 2.1, 7);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCount);
  const fols = new THREE.InstancedMesh(foliageGeo, foliageMat, pineCount);
  const caps = new THREE.InstancedMesh(snowCapGeo, roofSnowMat, pineCount);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  for (let i = 0; i < pineCount; i++) {
    const ang = (i / pineCount) * Math.PI * 2 + (i % 5) * 0.13;
    const rad = 36 + ((i * 17) % 34);
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const s = 0.82 + ((i * 23) % 45) / 100;

    dummy.position.set(x, 1.1 * s, z);
    dummy.rotation.set(0, ang, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 3.7 * s, z);
    dummy.updateMatrix();
    fols.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 5.1 * s, z);
    dummy.updateMatrix();
    caps.setMatrixAt(i, dummy.matrix);

    cTmp.setHSL(0.41 + ((i % 5) - 2) * 0.015, 0.36, 0.21 + (i % 4) * 0.03);
    fols.setColorAt(i, cTmp);
  }
  trunks.instanceMatrix.needsUpdate = true;
  fols.instanceMatrix.needsUpdate = true;
  caps.instanceMatrix.needsUpdate = true;
  if (fols.instanceColor) fols.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  fols.computeBoundingSphere();
  caps.computeBoundingSphere();
  scene.add(trunks, fols, caps);

  return { obstacles, chimneyTops };
}
