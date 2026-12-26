import * as THREE from 'three';
import { HorseCoat, HorseCustomization } from '../types/game';
import { createBrassGoldMaterial, createSteelMaterial } from './materials';
import { createContactShadowTexture } from './textures';

export interface HorseRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  neckGroup: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group;
  riderMount: THREE.Group;
  legFL: THREE.Group;
  legFR: THREE.Group;
  legBL: THREE.Group;
  legBR: THREE.Group;
  kneeFL: THREE.Group;
  kneeFR: THREE.Group;
  kneeBL: THREE.Group;
  kneeBR: THREE.Group;
}

const COAT_COLORS: Record<HorseCoat, { coat: number; mane: number }> = {
  bhimthadi_bay: { coat: 0x6e3b23, mane: 0x1e1410 },
  kathiawari_chestnut: { coat: 0x8f4621, mane: 0x4c2411 },
  royal_white: { coat: 0xeae5dc, mane: 0xd4cec2 },
  midnight_black: { coat: 0x1d1d22, mane: 0x111114 },
  dappled_grey: { coat: 0x999ea6, mane: 0x454950 },
};

export function buildHorseRig(config: HorseCustomization): HorseRig {
  const root = new THREE.Group();

  const shadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.0), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const palette = COAT_COLORS[config.coat] || COAT_COLORS.bhimthadi_bay;
  const coatMat = new THREE.MeshStandardMaterial({
    color: palette.coat,
    roughness: 0.58,
    metalness: 0.06,
  });
  const maneMat = new THREE.MeshStandardMaterial({
    color: palette.mane,
    roughness: 0.88,
  });
  const hoofMat = new THREE.MeshStandardMaterial({
    color: 0x221d1a,
    roughness: 0.75,
  });
  const saddleMat = new THREE.MeshStandardMaterial({
    color: config.saddleColor,
    roughness: 0.65,
    metalness: 0.08,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x3b2416,
    roughness: 0.6,
  });
  const goldMat = createBrassGoldMaterial(0xd4a853, 0.25);
  const steelMat = createSteelMaterial(0xc8d0d8, 0.2);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 1.18;
  root.add(bodyGroup);

  // Barrel torso (primary silhouette)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 1.42, 16), coatMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.scale.set(0.92, 1, 1.05);
  barrel.castShadow = true;
  bodyGroup.add(barrel);

  // Chest & Hindquarters
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), coatMat);
  chest.position.set(0, 0.02, 0.64);
  chest.scale.set(0.9, 1.02, 1.05);
  chest.castShadow = true;
  bodyGroup.add(chest);

  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.39, 14, 12), coatMat);
  rump.position.set(0, 0.03, -0.65);
  rump.scale.set(0.92, 1.02, 1.08);
  rump.castShadow = true;
  bodyGroup.add(rump);

  // Traditional Maratha Saddle & Caparison
  const saddleCloth = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.42, 0.88), saddleMat);
  saddleCloth.position.set(0, 0.14, -0.02);
  saddleCloth.castShadow = true;
  bodyGroup.add(saddleCloth);

  if (config.saddle === 'war_caparison') {
    const frontCaparison = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.44, 0.56, 12, 1, true), saddleMat);
    frontCaparison.rotation.x = Math.PI / 2;
    frontCaparison.position.set(0, 0.02, 0.52);
    frontCaparison.material.side = THREE.DoubleSide;
    bodyGroup.add(frontCaparison);
  }

  const saddleSeat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.58), leatherMat);
  saddleSeat.position.set(0, 0.36, 0.02);
  bodyGroup.add(saddleSeat);

  const pommel = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.16, 8), goldMat);
  pommel.position.set(0, 0.44, 0.25);
  bodyGroup.add(pommel);

  const riderMount = new THREE.Group();
  riderMount.position.set(0, 0.34, 0.02);
  bodyGroup.add(riderMount);

  // Neck & Head
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.16, 0.72);
  bodyGroup.add(neckGroup);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.27, 0.76, 12), coatMat);
  neckMesh.position.set(0, 0.32, 0.16);
  neckMesh.rotation.x = 0.55;
  neckMesh.castShadow = true;
  neckGroup.add(neckMesh);

  // Mane ridge
  for (let i = 0; i < 6; i++) {
    const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.11), maneMat);
    tuft.position.set(0, 0.1 + i * 0.1, -0.02 + i * 0.055);
    tuft.rotation.x = 0.55;
    neckGroup.add(tuft);
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.64, 0.36);
  neckGroup.add(headGroup);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.36), coatMat);
  skull.position.set(0, 0, 0.08);
  skull.rotation.x = 0.38;
  skull.castShadow = true;
  headGroup.add(skull);

  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.3, 10), coatMat);
  muzzle.rotation.x = Math.PI / 2 + 0.38;
  muzzle.position.set(0, -0.1, 0.28);
  muzzle.castShadow = true;
  headGroup.add(muzzle);

  // Kathiawari inward-curved ears
  [-0.08, 0.08].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.14, 6), coatMat);
    ear.position.set(ex, 0.16, -0.02);
    ear.rotation.z = ex < 0 ? -0.18 : 0.18;
    headGroup.add(ear);
  });

  // Bridle & Reins
  const bridle = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.014, 6, 14), leatherMat);
  bridle.rotation.x = 0.38;
  bridle.position.set(0, -0.08, 0.25);
  headGroup.add(bridle);

  if (config.chamfronArmour) {
    const chamfron = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.34), steelMat);
    chamfron.rotation.x = 0.38;
    chamfron.position.set(0, 0.06, 0.18);
    headGroup.add(chamfron);
  }

  if (config.decorativePlume) {
    const plumeBase = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), goldMat);
    plumeBase.position.set(0, 0.18, 0.06);
    headGroup.add(plumeBase);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 8), saddleMat);
    plume.position.set(0, 0.28, 0.04);
    plume.rotation.x = -0.25;
    headGroup.add(plume);
  }

  // Tail
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.16, -0.92);
  bodyGroup.add(tailGroup);
  const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.85, 8), maneMat);
  tailMesh.position.set(0, -0.4, -0.08);
  tailMesh.rotation.x = -0.18;
  tailGroup.add(tailMesh);

  // 4 Articulated Two-Segment Legs
  const buildHorseLeg = (x: number, z: number) => {
    const hip = new THREE.Group();
    hip.position.set(x, -0.14, z);
    bodyGroup.add(hip);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.52, 10), coatMat);
    upper.position.y = -0.26;
    upper.castShadow = true;
    hip.add(upper);

    const knee = new THREE.Group();
    knee.position.y = -0.52;
    hip.add(knee);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.48, 10), coatMat);
    lower.position.y = -0.24;
    lower.castShadow = true;
    knee.add(lower);

    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.09, 10), hoofMat);
    hoof.position.y = -0.48;
    hoof.castShadow = true;
    knee.add(hoof);

    return { hip, knee };
  };

  const fl = buildHorseLeg(-0.22, 0.62);
  const fr = buildHorseLeg(0.22, 0.62);
  const bl = buildHorseLeg(-0.22, -0.62);
  const br = buildHorseLeg(0.22, -0.62);

  return {
    root,
    bodyGroup,
    neckGroup,
    headGroup,
    tailGroup,
    riderMount,
    legFL: fl.hip,
    legFR: fr.hip,
    legBL: bl.hip,
    legBR: br.hip,
    kneeFL: fl.knee,
    kneeFR: fr.knee,
    kneeBL: bl.knee,
    kneeBR: br.knee,
  };
}

export function poseHorseRig(
  rig: HorseRig,
  gait: 'stand' | 'walk' | 'trot' | 'gallop' | 'reverse',
  time: number,
  steerAngle = 0,
  jumpHeight = 0
): void {
  rig.bodyGroup.position.y = 1.18 + jumpHeight;
  rig.bodyGroup.rotation.z = -steerAngle * 0.14;
  rig.neckGroup.rotation.y = steerAngle * 0.35;

  if (gait === 'stand') {
    const sway = Math.sin(time * 1.8) * 0.03;
    rig.neckGroup.rotation.x = sway;
    rig.tailGroup.rotation.z = Math.sin(time * 2.5) * 0.12;
    rig.bodyGroup.rotation.x = 0;
    [rig.legFL, rig.legFR, rig.legBL, rig.legBR].forEach((l) => (l.rotation.x = 0));
    [rig.kneeFL, rig.kneeFR, rig.kneeBL, rig.kneeBR].forEach((k) => (k.rotation.x = 0));
    return;
  }

  const freq = gait === 'gallop' ? 14 : gait === 'trot' ? 9.5 : 5.5;
  const amp = gait === 'gallop' ? 0.72 : gait === 'trot' ? 0.48 : 0.3;
  const phaseOffset = gait === 'gallop' ? 0.45 : Math.PI;

  const s1 = Math.sin(time * freq);
  const s2 = Math.sin(time * freq + phaseOffset);
  const s3 = Math.sin(time * freq + Math.PI);
  const s4 = Math.sin(time * freq + Math.PI + phaseOffset);

  rig.bodyGroup.position.y = 1.18 + jumpHeight + Math.abs(Math.cos(time * freq)) * (gait === 'gallop' ? 0.12 : 0.04);
  rig.bodyGroup.rotation.x = gait === 'gallop' ? Math.sin(time * freq) * 0.12 : 0;
  rig.neckGroup.rotation.x = gait === 'gallop' ? 0.18 + Math.cos(time * freq) * 0.14 : Math.sin(time * freq) * 0.06;
  rig.tailGroup.rotation.x = gait === 'gallop' ? 0.45 : 0.18;

  rig.legFL.rotation.x = s1 * amp;
  rig.legFR.rotation.x = s2 * amp;
  rig.legBL.rotation.x = s3 * amp;
  rig.legBR.rotation.x = s4 * amp;

  rig.kneeFL.rotation.x = Math.max(0, -s1 * amp * 0.95);
  rig.kneeFR.rotation.x = Math.max(0, -s2 * amp * 0.95);
  rig.kneeBL.rotation.x = Math.max(0, -s3 * amp * 0.95);
  rig.kneeBR.rotation.x = Math.max(0, -s4 * amp * 0.95);

  if (jumpHeight > 0.1) {
    rig.bodyGroup.rotation.x = -0.18;
    rig.legFL.rotation.x = -0.8;
    rig.legFR.rotation.x = -0.75;
    rig.legBL.rotation.x = 0.65;
    rig.legBR.rotation.x = 0.6;
  }
}
