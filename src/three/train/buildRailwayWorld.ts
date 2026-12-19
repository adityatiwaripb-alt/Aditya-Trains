import * as THREE from 'three';
import {
  createBallastTextures,
  createDepartureBoardTexture,
  createGroundFieldTexture,
  createPlatformSurfaceTexture,
  createStationBoardTexture,
} from '../proceduralTextures';
import { SignalAspect } from '../../types/app';

export interface SignalLightRef {
  zPos: number;
  redMat: THREE.MeshStandardMaterial;
  yellowMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
  setAspect: (aspect: SignalAspect) => void;
}

export interface RailwayWorldRef {
  signals: SignalLightRef[];
  stationPositions: { name: string; hindi: string; code: string; z: number }[];
  trackLength: number;
}

export const STATION_LIST = [
  { name: 'Chandigarh Jn', hindi: 'चंडीगढ़ जंक्शन', code: 'CDG', z: 0 },
  { name: 'New Delhi', hindi: 'नई दिल्ली', code: 'NDLS', z: -780 },
];

export function buildRailwayWorld(scene: THREE.Scene, maxAniso: number): RailwayWorldRef {
  const trackStartZ = 220;
  const trackEndZ = -1080;
  const trackLength = trackStartZ - trackEndZ;
  const trackCenterZ = (trackStartZ + trackEndZ) / 2;

  // Vast warm Indian plains terrain extending to horizon
  const fieldTex = createGroundFieldTexture(maxAniso);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 2200),
    new THREE.MeshStandardMaterial({
      map: fieldTex,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.18, trackCenterZ);
  ground.receiveShadow = true;
  scene.add(ground);

  // Crushed stone ballast embankment for double broad-gauge track
  const ballast = createBallastTextures(maxAniso, 6, 180);
  const ballastBed = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 0.24, trackLength),
    new THREE.MeshStandardMaterial({
      map: ballast.map,
      bumpMap: ballast.bumpMap,
      bumpScale: 0.08,
      roughness: 0.95,
      metalness: 0.02,
    })
  );
  ballastBed.position.set(2.4, -0.08, trackCenterZ);
  ballastBed.receiveShadow = true;
  scene.add(ballastBed);

  // Helper to build steel broad-gauge tracks at given X center
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xb0b8c2,
    roughness: 0.28,
    metalness: 0.88,
  });
  const sleeperMat = new THREE.MeshStandardMaterial({
    color: 0x7b7872,
    roughness: 0.9,
    metalness: 0.05,
  });

  const sleeperSpacing = 1.6;
  const sleeperCount = Math.floor(trackLength / sleeperSpacing);
  const sleeperGeo = new THREE.BoxGeometry(2.65, 0.12, 0.26);
  const dummy = new THREE.Object3D();

  const buildTrackLine = (centerX: number) => {
    const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
    sleepers.receiveShadow = true;
    for (let i = 0; i < sleeperCount; i++) {
      dummy.position.set(centerX, 0.01, trackStartZ - i * sleeperSpacing);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sleepers.setMatrixAt(i, dummy.matrix);
    }
    sleepers.instanceMatrix.needsUpdate = true;
    sleepers.computeBoundingSphere();
    scene.add(sleepers);

    // Two polished steel rails (Indian Broad Gauge 1.676m)
    const railGeo = new THREE.BoxGeometry(0.11, 0.16, trackLength);
    [-0.84, 0.84].forEach((offset) => {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(centerX + offset, 0.11, trackCenterZ);
      rail.receiveShadow = true;
      scene.add(rail);
    });
  };
  buildTrackLine(0); // Mainline PF1 (Player train)
  buildTrackLine(5.2); // Parallel mainline PF2

  // 25kV OHE Catenary Masts & Overhead Wires
  const mastMat = new THREE.MeshStandardMaterial({
    color: 0x6b7280,
    roughness: 0.55,
    metalness: 0.72,
  });
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1e293b });
  const mastSpacing = 44;
  const mastCount = Math.floor(trackLength / mastSpacing);

  const mastGeo = new THREE.BoxGeometry(0.24, 7.6, 0.24);
  const masts = new THREE.InstancedMesh(mastGeo, mastMat, mastCount * 2);
  const armGeo = new THREE.BoxGeometry(4.2, 0.14, 0.14);
  const arms = new THREE.InstancedMesh(armGeo, mastMat, mastCount * 2);

  let mIdx = 0;
  for (let i = 0; i < mastCount; i++) {
    const z = trackStartZ - i * mastSpacing - 12;
    // Left side mast servicing track 0
    dummy.position.set(-2.9, 3.8, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    masts.setMatrixAt(mIdx, dummy.matrix);

    dummy.position.set(-0.9, 6.2, z);
    dummy.updateMatrix();
    arms.setMatrixAt(mIdx, dummy.matrix);
    mIdx++;

    // Right side mast servicing track 5.2
    dummy.position.set(8.2, 3.8, z);
    dummy.updateMatrix();
    masts.setMatrixAt(mIdx, dummy.matrix);

    dummy.position.set(6.2, 6.2, z);
    dummy.updateMatrix();
    arms.setMatrixAt(mIdx, dummy.matrix);
    mIdx++;
  }
  masts.instanceMatrix.needsUpdate = true;
  arms.instanceMatrix.needsUpdate = true;
  masts.computeBoundingSphere();
  arms.computeBoundingSphere();
  scene.add(masts, arms);

  // Overhead contact wire + messenger wire above both tracks
  [0, 5.2].forEach((tx) => {
    const contactPts = [new THREE.Vector3(tx, 5.98, trackStartZ), new THREE.Vector3(tx, 5.98, trackEndZ)];
    const catPts = [new THREE.Vector3(tx, 6.65, trackStartZ), new THREE.Vector3(tx, 6.65, trackEndZ)];
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(contactPts), wireMat));
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(catPts), wireMat));
  });

  // Build Detailed Indian Railways Stations
  const platformTex = createPlatformSurfaceTexture(maxAniso);
  const platformMat = new THREE.MeshStandardMaterial({
    map: platformTex,
    roughness: 0.85,
    metalness: 0.04,
  });
  const yellowTactileMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.65,
    metalness: 0.05,
  });
  const canopyRoofMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.55,
    metalness: 0.45,
  });
  const benchWoodMat = new THREE.MeshStandardMaterial({
    color: 0x8b4513,
    roughness: 0.78,
    metalness: 0.08,
  });
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.6,
    metalness: 0.25,
  });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffdd88,
    emissiveIntensity: 1.4,
  });

  const buildStation = (name: string, hindi: string, code: string, centerZ: number) => {
    const stGroup = new THREE.Group();
    stGroup.position.set(0, 0, centerZ);
    const platLen = 180;
    const platW = 7.6;

    // Main Platform 1 on left side (-X) adjacent to Track 0
    const plat1 = new THREE.Mesh(new THREE.BoxGeometry(platW, 1.15, platLen), platformMat);
    plat1.position.set(-5.7, 0.55, 0);
    plat1.receiveShadow = true;
    plat1.castShadow = true;
    stGroup.add(plat1);

    // Yellow safety tactile edge line
    const edgeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, platLen), yellowTactileMat);
    edgeStrip.position.set(-2.15, 1.14, 0);
    stGroup.add(edgeStrip);

    // Canopy shelter columns & corrugated steel roof
    const canopyLen = 132;
    const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, canopyLen), canopyRoofMat);
    canopyRoof.position.set(-6.1, 5.1, 0);
    canopyRoof.rotation.z = 0.08;
    canopyRoof.castShadow = true;
    stGroup.add(canopyRoof);

    for (let z = -canopyLen / 2 + 8; z <= canopyLen / 2 - 8; z += 16) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.0, 10), pillarMat);
      col.position.set(-5.4, 3.1, z);
      col.castShadow = true;
      stGroup.add(col);

      // Platform lamp fixture under canopy
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.24), lampGlowMat);
      lamp.position.set(-4.3, 4.85, z);
      stGroup.add(lamp);
    }

    // Iconic Yellow Indian Railways Station Name Boards (at both ends + center)
    const boardTex = createStationBoardTexture(hindi, name.toUpperCase(), code, maxAniso);
    const boardMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.45, metalness: 0.05 });
    [-68, 0, 68].forEach((bz) => {
      const boardFrame = new THREE.Group();
      boardFrame.position.set(-4.8, 1.12, bz);
      const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8), pillarMat);
      poleL.position.set(-2.1, 1.6, 0);
      const poleR = poleL.clone();
      poleR.position.x = 2.1;
      const sign = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.72, 0.14), [
        yellowTactileMat,
        yellowTactileMat,
        yellowTactileMat,
        yellowTactileMat,
        boardMat,
        boardMat,
      ]);
      sign.position.set(0, 2.55, 0);
      sign.castShadow = true;
      boardFrame.add(poleL, poleR, sign);
      stGroup.add(boardFrame);
    });

    // Overhead digital departure board
    const depTex = createDepartureBoardTexture('SHATABDI EXP', '12006', 'ON TIME', maxAniso);
    const depBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.96, 0.16),
      new THREE.MeshBasicMaterial({ map: depTex })
    );
    depBoard.position.set(-3.6, 4.15, -24);
    stGroup.add(depBoard);

    // Steel/Wood platform benches
    for (let z = -60; z <= 60; z += 20) {
      const bench = new THREE.Group();
      bench.position.set(-6.9, 1.12, z);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 2.6), benchWoodMat);
      seat.position.set(0, 0.48, 0);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 2.6), benchWoodMat);
      back.position.set(-0.32, 0.8, 0);
      back.rotation.z = 0.14;
      [-1.0, 1.0].forEach((lz) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.48, 0.1), pillarMat);
        leg.position.set(0, 0.24, lz);
        bench.add(leg);
      });
      bench.add(seat, back);
      stGroup.add(bench);
    }

    // Foot-Over-Bridge (FOB) arching across both tracks
    const fobDeck = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.45, 3.6), canopyRoofMat);
    fobDeck.position.set(2.2, 8.2, 42);
    fobDeck.castShadow = true;
    stGroup.add(fobDeck);
    [-6.6, 11.2].forEach((fx) => {
      const fobCol = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8.2, 2.8), pillarMat);
      fobCol.position.set(fx, 4.1, 42);
      stGroup.add(fobCol);
    });

    // Stylized waiting passengers (composite capsule torso + head)
    const shirtColors = [0x0ea5e9, 0xf97316, 0x10b981, 0xe11d48, 0xf59e0b, 0x6366f1];
    for (let i = 0; i < 16; i++) {
      const pz = -64 + i * 8.5 + ((i * 7) % 5) - 2;
      const px = -3.4 - ((i * 13) % 28) * 0.1;
      const person = new THREE.Group();
      person.position.set(px, 1.12, pz);
      const pants = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.18, 0.85, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
      );
      pants.position.y = 0.42;
      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.19, 0.72, 8),
        new THREE.MeshStandardMaterial({ color: shirtColors[i % shirtColors.length], roughness: 0.75 })
      );
      torso.position.y = 1.18;
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0x9a6443, roughness: 0.65 })
      );
      head.position.y = 1.7;
      person.add(pants, torso, head);
      stGroup.add(person);
    }

    // Opposite Platform 2 on right side
    const plat2 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.12, platLen), platformMat);
    plat2.position.set(9.8, 0.54, 0);
    plat2.receiveShadow = true;
    stGroup.add(plat2);
    const edge2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, platLen), yellowTactileMat);
    edge2.position.set(7.15, 1.12, 0);
    stGroup.add(edge2);

    // Station main building behind Platform 1
    const building = new THREE.Mesh(
      new THREE.BoxGeometry(9.0, 7.2, 62),
      new THREE.MeshStandardMaterial({ color: 0xdfd3bf, roughness: 0.85, metalness: 0.02 })
    );
    building.position.set(-14.2, 3.6, -6);
    building.castShadow = true;
    building.receiveShadow = true;
    stGroup.add(building);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(9.3, 0.9, 62.6),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.6 })
    );
    trim.position.set(-14.2, 7.1, -6);
    stGroup.add(trim);

    scene.add(stGroup);
  };

  STATION_LIST.forEach((s) => buildStation(s.name, s.hindi, s.code, s.z));

  // Automatic 3-Aspect Indian Colour-Light Signals
  const signals: SignalLightRef[] = [];
  const signalZs = [-115, -360, -610, -895];
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5, metalness: 0.5 });

  signalZs.forEach((zPos) => {
    const sGroup = new THREE.Group();
    sGroup.position.set(2.35, 0, zPos);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.4, 10), pillarMat);
    pole.position.y = 2.7;
    sGroup.add(pole);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.48, 0.42), housingMat);
    head.position.set(0, 4.9, 0);
    sGroup.add(head);

    const redMat = new THREE.MeshStandardMaterial({ color: 0x3b0a0a, emissive: 0xef4444, emissiveIntensity: 0 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0x3b2c0a, emissive: 0xf59e0b, emissiveIntensity: 0 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x06351a, emissive: 0x22c55e, emissiveIntensity: 1.8 });

    const lensGeo = new THREE.CircleGeometry(0.14, 14);
    const rLens = new THREE.Mesh(lensGeo, redMat);
    rLens.position.set(0, 4.46, 0.22);
    const yLens = new THREE.Mesh(lensGeo, yellowMat);
    yLens.position.set(0, 4.9, 0.22);
    const gLens = new THREE.Mesh(lensGeo, greenMat);
    gLens.position.set(0, 5.34, 0.22);
    sGroup.add(rLens, yLens, gLens);

    const setAspect = (aspect: SignalAspect) => {
      redMat.emissiveIntensity = aspect === 'red' ? 2.4 : 0.05;
      yellowMat.emissiveIntensity = aspect === 'yellow' ? 2.2 : 0.05;
      greenMat.emissiveIntensity = aspect === 'green' ? 2.2 : 0.05;
    };
    setAspect('green');

    scene.add(sGroup);
    signals.push({ zPos, redMat, yellowMat, greenMat, setAspect });
  });

  // Instanced Indian Neem / Eucalyptus Trees flanking the corridor
  const treeCount = 150;
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 4.2, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
  const crownGeo = new THREE.IcosahedronGeometry(2.6, 1);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x3c5f31, roughness: 0.85 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  const cTmp = new THREE.Color();

  for (let i = 0; i < treeCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (22 + ((i * 29) % 75));
    const z = trackStartZ - ((i * 37) % Math.floor(trackLength - 40));
    const s = 0.82 + ((i * 19) % 35) / 100;

    dummy.position.set(x, 2.0 * s, z);
    dummy.rotation.set(0, (i * 1.1) % Math.PI, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 5.1 * s, z);
    dummy.scale.set(s * 1.15, s * 0.95, s * 1.05);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    cTmp.setHSL(0.26 + ((i % 7) - 3) * 0.012, 0.34, 0.28 + (i % 5) * 0.025);
    crowns.setColorAt(i, cTmp);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  scene.add(trunks, crowns);

  // Kilometer posts along mainline
  const kmMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.5 });
  for (let z = 0; z >= -900; z -= 100) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, 0.14), kmMat);
    post.position.set(-2.05, 0.42, z);
    scene.add(post);
  }

  return {
    signals,
    stationPositions: STATION_LIST,
    trackLength,
  };
}
