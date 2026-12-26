import * as THREE from 'three';
import { CharacterCustomization, WeaponType } from '../types/game';
import { createBrassGoldMaterial, createSteelMaterial } from './materials';
import { createContactShadowTexture, createFabricTexture } from './textures';

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'roll'
  | 'climb'
  | 'attack_light'
  | 'attack_heavy'
  | 'block'
  | 'special'
  | 'salute'
  | 'ride';

export interface CharacterRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  weaponHand: THREE.Group;
  shieldHand: THREE.Group;
  contactShadow: THREE.Mesh;
}

export function buildCharacterRig(
  config: CharacterCustomization,
  activeWeapon: WeaponType = 'sword_shield',
  isEnemy = false
): CharacterRig {
  const root = new THREE.Group();

  // Contact shadow grounding plane
  const shadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.5,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const hips = new THREE.Group();
  hips.position.y = 0.94;
  root.add(hips);

  const skinMat = new THREE.MeshStandardMaterial({
    color: config.skinTone,
    roughness: 0.68,
    metalness: 0.04,
  });

  const fabricTex = createFabricTexture(config.primaryColor, config.accentColor);
  const primaryMat = new THREE.MeshStandardMaterial({
    color: config.primaryColor,
    map: fabricTex,
    roughness: 0.78,
    metalness: 0.05,
  });

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: config.secondaryColor,
    roughness: 0.72,
    metalness: 0.08,
  });

  const goldMat = createBrassGoldMaterial(new THREE.Color(config.accentColor).getHex(), 0.25);
  const steelMat = createSteelMaterial(0xcbd3dc, 0.22);
  const darkLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x3b261a,
    roughness: 0.65,
    metalness: 0.12,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: config.hairColor,
    roughness: 0.85,
    metalness: 0.02,
  });

  // Pelvis / Hips
  const pelvisMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.18, 12), secondaryMat);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  // Lower garment skirt / dhoti pleats
  if (config.lowerGarment === 'dhoti') {
    const dhotiWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.42, 14), new THREE.MeshStandardMaterial({ color: '#F5EFE2', roughness: 0.85 }));
    dhotiWrap.position.y = -0.18;
    dhotiWrap.castShadow = true;
    hips.add(dhotiWrap);
  } else if (config.lowerGarment === 'war_skirt') {
    const tassets = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.34, 12), secondaryMat);
    tassets.position.y = -0.14;
    tassets.castShadow = true;
    hips.add(tassets);
  }

  // Torso Group
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  hips.add(torso);

  const chestWidth = config.facePreset === 'commanding' ? 0.22 : config.facePreset === 'veteran' ? 0.24 : 0.2;
  const chestGeo = new THREE.CylinderGeometry(chestWidth, 0.17, 0.5, 14);
  const chestMesh = new THREE.Mesh(chestGeo, primaryMat);
  chestMesh.position.y = 0.25;
  chestMesh.scale.set(1.18, 1, 0.78);
  chestMesh.castShadow = true;
  torso.add(chestMesh);

  // Angarkha / Outfit variations
  if (config.outfitStyle === 'royal_angarkha' || config.outfitStyle === 'royal_coronation') {
    const coatSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.27, 0.44, 14, 1, true), primaryMat);
    coatSkirt.position.y = -0.14;
    coatSkirt.material.side = THREE.DoubleSide;
    coatSkirt.castShadow = true;
    torso.add(coatSkirt);

    // Diagonal Angarkha overlap & gold trim
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 0.3), secondaryMat);
    sash.position.set(0.03, 0.24, 0.02);
    sash.rotation.z = 0.25;
    torso.add(sash);

    if (config.outfitStyle === 'royal_coronation') {
      const royalCape = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.78, 0.03), secondaryMat);
      royalCape.position.set(0, 0.1, -0.16);
      royalCape.rotation.x = 0.09;
      royalCape.castShadow = true;
      torso.add(royalCape);

      const shoulderGoldL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), goldMat);
      shoulderGoldL.position.set(-0.24, 0.46, 0);
      torso.add(shoulderGoldL);
      const shoulderGoldR = shoulderGoldL.clone();
      shoulderGoldR.position.x = 0.24;
      torso.add(shoulderGoldR);
    }
  } else if (config.outfitStyle === 'light_armour') {
    const cuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.185, 0.38, 12), darkLeatherMat);
    cuirass.position.y = 0.26;
    cuirass.scale.set(1.15, 1, 0.8);
    cuirass.castShadow = true;
    torso.add(cuirass);

    const mirrorPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 12), steelMat);
    mirrorPlate.rotation.x = Math.PI / 2;
    mirrorPlate.position.set(0, 0.3, 0.15);
    torso.add(mirrorPlate);
  } else if (config.outfitStyle === 'heavy_armour') {
    const breastplate = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.19, 0.42, 12), steelMat);
    breastplate.position.y = 0.26;
    breastplate.scale.set(1.18, 1, 0.84);
    breastplate.castShadow = true;
    torso.add(breastplate);

    // Chaar Aina (4 mirror armour plates)
    const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.04), goldMat);
    frontPlate.position.set(0, 0.28, 0.16);
    torso.add(frontPlate);

    const pauldronL = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), steelMat);
    pauldronL.position.set(-0.25, 0.45, 0);
    pauldronL.rotation.z = 0.35;
    torso.add(pauldronL);
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 0.25;
    pauldronR.rotation.z = -0.35;
    torso.add(pauldronR);
  }

  // Belt / Kamarbandh
  const beltMat =
    config.beltStyle === 'royal_zari'
      ? goldMat
      : config.beltStyle === 'saffron_sash'
      ? new THREE.MeshStandardMaterial({ color: '#D96B27', roughness: 0.75 })
      : darkLeatherMat;
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.19, 0.09, 14), beltMat);
  belt.position.y = 0.03;
  belt.scale.set(1.12, 1, 0.84);
  torso.add(belt);

  if (config.beltStyle === 'royal_zari' || config.beltStyle === 'saffron_sash') {
    const sashTail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.025), beltMat);
    sashTail.position.set(0.14, -0.09, 0.12);
    sashTail.rotation.z = -0.15;
    torso.add(sashTail);
  }

  // Neck Accessories
  if (config.neckAccessory === 'pearl_mala') {
    const mala = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.015, 8, 18), new THREE.MeshStandardMaterial({ color: '#F7F3E8', roughness: 0.22, metalness: 0.15 }));
    mala.rotation.x = Math.PI / 2.3;
    mala.position.set(0, 0.48, 0.05);
    torso.add(mala);
  } else if (config.neckAccessory === 'rudraksha') {
    const rudra = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.016, 8, 16), new THREE.MeshStandardMaterial({ color: '#5A321C', roughness: 0.9 }));
    rudra.rotation.x = Math.PI / 2.3;
    rudra.position.set(0, 0.48, 0.05);
    torso.add(rudra);
  } else if (config.neckAccessory === 'gold_kantha') {
    const kantha = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 8, 18), goldMat);
    kantha.rotation.x = Math.PI / 2.2;
    kantha.position.set(0, 0.48, 0.05);
    torso.add(kantha);
  }

  // Neck & Head Group
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.1, 10), skinMat);
  neck.position.y = 0.54;
  torso.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.65;
  torso.add(headGroup);

  const headScaleX = config.facePreset === 'commanding' ? 1.04 : config.facePreset === 'veteran' ? 1.06 : 0.98;
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.128, 16, 14), skinMat);
  headMesh.scale.set(headScaleX, 1.12, 1.02);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Ears & Nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.048, 6), skinMat);
  nose.rotation.x = Math.PI / 2.2;
  nose.position.set(0, -0.005, 0.13);
  headGroup.add(nose);

  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), skinMat);
  earL.scale.set(0.45, 0.9, 0.65);
  earL.position.set(-0.128, -0.01, 0);
  headGroup.add(earL);
  const earR = earL.clone();
  earR.position.x = 0.128;
  headGroup.add(earR);

  // Eyes & Brows
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: '#F5F2EB', roughness: 0.3 });
  const irisMat = new THREE.MeshStandardMaterial({ color: config.eyeColor, roughness: 0.2 });
  [-0.045, 0.045].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), eyeWhiteMat);
    eye.scale.set(1.2, 0.75, 0.6);
    eye.position.set(ex, 0.022, 0.114);
    headGroup.add(eye);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), irisMat);
    pupil.position.set(ex, 0.022, 0.122);
    headGroup.add(pupil);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.009, 0.014), hairMat);
    brow.position.set(ex, 0.044, 0.116);
    brow.rotation.z = ex < 0 ? -0.1 : 0.1;
    headGroup.add(brow);
  });

  // Forehead Tilak
  if (config.tilakStyle === 'chandrakor') {
    const crescent = new THREE.Mesh(
      new THREE.TorusGeometry(0.018, 0.004, 6, 12, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#C82919', roughness: 0.5 })
    );
    crescent.rotation.z = Math.PI;
    crescent.position.set(0, 0.068, 0.122);
    headGroup.add(crescent);
  } else if (config.tilakStyle === 'tripundra') {
    const ashMat = new THREE.MeshStandardMaterial({ color: '#EAE6DF', roughness: 0.9 });
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.005, 0.006), ashMat);
      bar.position.set(0, 0.06 + i * 0.009, 0.122);
      headGroup.add(bar);
    }
  } else if (config.tilakStyle === 'tilak_dot') {
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.009, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#D2341D', roughness: 0.5 })
    );
    dot.position.set(0, 0.062, 0.124);
    headGroup.add(dot);
  }

  // Hairstyles (always built under or around turban; fully visible when turban = none)
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.132, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hairCap.position.y = 0.012;
  headGroup.add(hairCap);

  if (config.hairStyle === 'medium') {
    const backHair = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.115, 0.12, 10, 1, false, Math.PI * 0.65, Math.PI * 0.7), hairMat);
    backHair.position.set(0, -0.02, -0.01);
    headGroup.add(backHair);
  } else if (config.hairStyle === 'long') {
    const longLocks = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.135, 0.24, 12, 1, false, Math.PI * 0.55, Math.PI * 0.9), hairMat);
    longLocks.position.set(0, -0.08, -0.02);
    headGroup.add(longLocks);
  } else if (config.hairStyle === 'tied_back') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), hairMat);
    bun.position.set(0, 0.01, -0.145);
    headGroup.add(bun);
  } else if (config.hairStyle === 'warrior_topknot') {
    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 10), hairMat);
    knot.position.set(0, 0.15, -0.03);
    knot.rotation.x = -0.35;
    headGroup.add(knot);
  }

  // Beards
  if (config.beardStyle === 'light_stubble') {
    const stubble = new THREE.Mesh(
      new THREE.SphereGeometry(0.129, 14, 10, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.34),
      new THREE.MeshStandardMaterial({ color: config.hairColor, roughness: 0.95, transparent: true, opacity: 0.48 })
    );
    stubble.position.set(0, -0.015, 0.008);
    headGroup.add(stubble);
  } else if (config.beardStyle === 'short_beard') {
    const beard = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.08, 0.095, 12), hairMat);
    beard.position.set(0, -0.072, 0.04);
    beard.scale.set(0.95, 1, 0.92);
    headGroup.add(beard);
  } else if (config.beardStyle === 'medium_beard') {
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.14, 12), hairMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.095, 0.048);
    beard.scale.set(1.02, 1, 0.92);
    headGroup.add(beard);
  } else if (config.beardStyle === 'full_beard') {
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.118, 0.21, 12), hairMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.125, 0.052);
    beard.scale.set(1.08, 1, 0.95);
    headGroup.add(beard);
  }

  // Moustaches
  if (config.moustacheStyle !== 'none') {
    const buildMustacheSide = (sign: number) => {
      const mGroup = new THREE.Group();
      mGroup.position.set(0, -0.036, 0.124);
      if (config.moustacheStyle === 'thin') {
        const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.003, 0.048, 6), hairMat);
        strand.rotation.z = sign * (Math.PI / 2 - 0.18);
        strand.position.x = sign * 0.022;
        mGroup.add(strand);
      } else if (config.moustacheStyle === 'thick') {
        const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.007, 0.056, 8), hairMat);
        strand.rotation.z = sign * (Math.PI / 2 - 0.22);
        strand.position.x = sign * 0.026;
        mGroup.add(strand);
      } else if (config.moustacheStyle === 'curved') {
        const curve = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.007, 6, 10, Math.PI * 0.85), hairMat);
        curve.position.set(sign * 0.026, 0.005, 0);
        curve.rotation.z = sign > 0 ? -Math.PI * 0.9 : Math.PI * 0.05;
        mGroup.add(curve);
      } else if (config.moustacheStyle === 'royal_maratha') {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.006, 0.055, 8), hairMat);
        base.rotation.z = sign * (Math.PI / 2 - 0.15);
        base.position.set(sign * 0.025, 0, 0);
        mGroup.add(base);
        const curlTip = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.005, 6, 10, Math.PI * 1.1), hairMat);
        curlTip.position.set(sign * 0.053, 0.01, -0.006);
        curlTip.rotation.z = sign > 0 ? -0.4 : 2.5;
        mGroup.add(curlTip);
      }
      return mGroup;
    };
    headGroup.add(buildMustacheSide(1));
    headGroup.add(buildMustacheSide(-1));
  }

  // Turbans (Pagdi / Pheta / Jiretope)
  if (config.turbanStyle !== 'none') {
    const turbMat = new THREE.MeshStandardMaterial({
      color: config.turbanColor,
      roughness: 0.72,
      metalness: 0.08,
    });
    const turbGroup = new THREE.Group();
    turbGroup.position.y = 0.055;
    headGroup.add(turbGroup);

    if (config.turbanStyle === 'royal_pagdi') {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.135, 0.1, 16), turbMat);
      crown.position.y = 0.02;
      turbGroup.add(crown);

      const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.032, 10, 20), turbMat);
      band1.rotation.x = Math.PI / 2 + 0.14;
      band1.position.y = 0.01;
      turbGroup.add(band1);

      const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 10, 20), goldMat);
      band2.rotation.x = Math.PI / 2 - 0.14;
      band2.position.y = 0.04;
      turbGroup.add(band2);

      const topDome = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), turbMat);
      topDome.position.y = 0.055;
      turbGroup.add(topDome);

      if (config.turbanDecoration) {
        const kalgiBase = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), goldMat);
        kalgiBase.position.set(0, 0.085, 0.135);
        turbGroup.add(kalgiBase);

        const plume = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 8), new THREE.MeshStandardMaterial({ color: '#F5EFE6', roughness: 0.6 }));
        plume.position.set(0, 0.135, 0.13);
        plume.rotation.x = -0.2;
        turbGroup.add(plume);
      }
    } else if (config.turbanStyle === 'mavala_pheta') {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.044, 10, 20), turbMat);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.y = 0.025;
      turbGroup.add(wrap);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), turbMat);
      cap.position.y = 0.02;
      turbGroup.add(cap);

      // Pheta side tail (shimala)
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.025), turbMat);
      tail.position.set(-0.11, -0.05, -0.09);
      tail.rotation.z = 0.25;
      turbGroup.add(tail);

      if (config.turbanDecoration) {
        const crest = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.045, 0.015), goldMat);
        crest.position.set(0, 0.055, 0.145);
        turbGroup.add(crest);
      }
    } else if (config.turbanStyle === 'puneri_pagdi') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.036, 10, 20), turbMat);
      ring.rotation.x = Math.PI / 2 + 0.08;
      ring.position.y = 0.03;
      turbGroup.add(ring);

      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.26), turbMat);
      ridge.position.set(0, 0.06, 0);
      turbGroup.add(ridge);

      if (config.turbanDecoration) {
        const trim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.012, 8, 18), goldMat);
        trim.rotation.x = Math.PI / 2;
        trim.position.y = 0.01;
        turbGroup.add(trim);
      }
    } else if (config.turbanStyle === 'warrior_bandana') {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.136, 0.136, 0.065, 16, 1, true), turbMat);
      band.position.y = 0.01;
      band.material.side = THREE.DoubleSide;
      turbGroup.add(band);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), turbMat);
      knot.position.set(0, 0.01, -0.14);
      turbGroup.add(knot);
    }
  }

  // Helper to build arm accessory
  const armMat =
    config.armAccessory === 'steel_vambrace'
      ? steelMat
      : config.armAccessory === 'brass_bajuband'
      ? goldMat
      : config.armAccessory === 'cloth_wraps'
      ? secondaryMat
      : skinMat;

  // Left Arm
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(-0.25, 0.43, 0);
  torso.add(leftShoulder);

  const lUpperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.27, 10), primaryMat);
  lUpperArm.position.y = -0.135;
  lUpperArm.castShadow = true;
  leftShoulder.add(lUpperArm);

  if (config.armAccessory === 'brass_bajuband') {
    const bajuband = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.01, 6, 12), goldMat);
    bajuband.rotation.x = Math.PI / 2;
    bajuband.position.y = -0.12;
    leftShoulder.add(bajuband);
  }

  const leftElbow = new THREE.Group();
  leftElbow.position.y = -0.27;
  leftShoulder.add(leftElbow);

  const lForearm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.038, 0.25, 10),
    config.armAccessory === 'none' ? primaryMat : armMat
  );
  lForearm.position.y = -0.125;
  lForearm.castShadow = true;
  leftElbow.add(lForearm);

  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), skinMat);
  lHand.position.y = -0.26;
  leftElbow.add(lHand);

  const shieldHand = new THREE.Group();
  shieldHand.position.set(-0.04, -0.22, 0.02);
  leftElbow.add(shieldHand);

  // Right Arm
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.25, 0.43, 0);
  torso.add(rightShoulder);

  const rUpperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.27, 10), primaryMat);
  rUpperArm.position.y = -0.135;
  rUpperArm.castShadow = true;
  rightShoulder.add(rUpperArm);

  if (config.armAccessory === 'brass_bajuband') {
    const bajuband = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.01, 6, 12), goldMat);
    bajuband.rotation.x = Math.PI / 2;
    bajuband.position.y = -0.12;
    rightShoulder.add(bajuband);
  }

  const rightElbow = new THREE.Group();
  rightElbow.position.y = -0.27;
  rightShoulder.add(rightElbow);

  const rForearm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.038, 0.25, 10),
    config.armAccessory === 'none' ? primaryMat : armMat
  );
  rForearm.position.y = -0.125;
  rForearm.castShadow = true;
  rightElbow.add(rForearm);

  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), skinMat);
  rHand.position.y = -0.26;
  rightElbow.add(rHand);

  const weaponHand = new THREE.Group();
  weaponHand.position.set(0, -0.26, 0.03);
  rightElbow.add(weaponHand);

  // Build equipped Weapon & Shield
  attachWeaponsToRig(weaponHand, shieldHand, activeWeapon, config, isEnemy);

  // Legs
  const legMat =
    config.lowerGarment === 'dhoti'
      ? new THREE.MeshStandardMaterial({ color: '#F3EDE0', roughness: 0.85 })
      : config.lowerGarment === 'churidar'
      ? new THREE.MeshStandardMaterial({ color: config.primaryColor, roughness: 0.78 })
      : darkLeatherMat;

  const bootMat =
    config.footwearStyle === 'royal_mojari'
      ? goldMat
      : config.footwearStyle === 'leather_boots'
      ? darkLeatherMat
      : new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.85 });

  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.11, -0.06, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.42, 10), legMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.4, 10), legMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    knee.add(shin);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.065, 0.18), bootMat);
    foot.position.set(0, -0.42, 0.04);
    foot.castShadow = true;
    knee.add(foot);

    if (config.footwearStyle === 'royal_mojari') {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.06, 6), goldMat);
      tip.position.set(0, -0.4, 0.14);
      tip.rotation.x = Math.PI / 4;
      knee.add(tip);
    }

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  return {
    root,
    hips,
    torso,
    headGroup,
    leftShoulder,
    leftElbow,
    rightShoulder,
    rightElbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    weaponHand,
    shieldHand,
    contactShadow,
  };
}

export function attachWeaponsToRig(
  weaponHand: THREE.Group,
  shieldHand: THREE.Group,
  weapon: WeaponType,
  config: CharacterCustomization,
  isEnemy = false
): void {
  weaponHand.clear();
  shieldHand.clear();

  const steelMat = createSteelMaterial(isEnemy ? 0xb8bfc7 : 0xdbe2ea, 0.18);
  const goldMat = createBrassGoldMaterial(new THREE.Color(config.accentColor).getHex(), 0.22);

  if (weapon === 'sword_shield' || weapon === 'heavy_sword') {
    const isHeavy = weapon === 'heavy_sword' || config.swordAppearance === 'khanda_broad';
    const bladeLen =
      config.swordAppearance === 'firangi_long' ? 1.02 : isHeavy ? 0.94 : 0.85;
    const bladeWidth = isHeavy ? 0.065 : 0.042;

    const swordGroup = new THREE.Group();
    swordGroup.rotation.x = Math.PI / 2;

    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.16, 8), goldMat);
    hilt.position.y = -0.06;
    swordGroup.add(hilt);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.04), goldMat);
    guard.position.y = 0.02;
    swordGroup.add(guard);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, bladeLen, bladeWidth), steelMat);
    blade.position.y = 0.02 + bladeLen / 2;
    blade.castShadow = true;
    swordGroup.add(blade);

    if (config.swordAppearance === 'curved_shamshir' || config.swordAppearance === 'bhavani_talwar') {
      blade.rotation.x = -0.05;
    }

    weaponHand.add(swordGroup);

    if (weapon === 'sword_shield') {
      const shieldRadius = config.shieldAppearance === 'iron_buckler' ? 0.22 : 0.29;
      const shieldColor =
        config.shieldAppearance === 'royal_dhal'
          ? 0x2a1c17
          : config.shieldAppearance === 'saffron_emblem_dhal'
          ? 0x8f3317
          : 0x565c64;

      const dhalGroup = new THREE.Group();
      dhalGroup.rotation.y = -Math.PI / 2;

      const dhal = new THREE.Mesh(
        new THREE.CylinderGeometry(shieldRadius, shieldRadius * 0.92, 0.04, 18),
        new THREE.MeshStandardMaterial({ color: shieldColor, roughness: 0.45, metalness: 0.35 })
      );
      dhal.rotation.x = Math.PI / 2;
      dhal.castShadow = true;
      dhalGroup.add(dhal);

      // Brass bosses (4 traditional Dhal studs)
      const bossMat = config.shieldAppearance === 'iron_buckler' ? steelMat : goldMat;
      [
        [0.09, 0.09],
        [-0.09, 0.09],
        [0.09, -0.09],
        [-0.09, -0.09],
      ].forEach(([bx, by]) => {
        const boss = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), bossMat);
        boss.position.set(bx, by, 0.022);
        dhalGroup.add(boss);
      });

      const rim = new THREE.Mesh(new THREE.TorusGeometry(shieldRadius, 0.014, 8, 22), bossMat);
      rim.position.z = 0.01;
      dhalGroup.add(rim);

      shieldHand.add(dhalGroup);
    }
  } else if (weapon === 'spear') {
    const spearGroup = new THREE.Group();
    spearGroup.rotation.x = Math.PI / 2.2;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.02, 2.05, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 })
    );
    shaft.position.y = 0.4;
    shaft.castShadow = true;
    spearGroup.add(shaft);

    const spearHead = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.28, 6), steelMat);
    spearHead.position.y = 1.54;
    spearGroup.add(spearHead);

    weaponHand.add(spearGroup);
  } else if (weapon === 'bow') {
    const bowGroup = new THREE.Group();
    const bowLimb = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.018, 8, 18, Math.PI * 0.9),
      new THREE.MeshStandardMaterial({ color: 0x5b371d, roughness: 0.65 })
    );
    bowLimb.rotation.z = -Math.PI * 0.45;
    bowGroup.add(bowLimb);

    const stringGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.88, 4);
    const stringMesh = new THREE.Mesh(stringGeo, new THREE.MeshStandardMaterial({ color: '#E8DFCF' }));
    stringMesh.position.x = -0.05;
    bowGroup.add(stringMesh);

    shieldHand.add(bowGroup);

    // Arrow in right hand
    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.65, 6), new THREE.MeshStandardMaterial({ color: 0x8b6239 }));
    arrow.rotation.x = Math.PI / 2;
    arrow.position.z = 0.25;
    weaponHand.add(arrow);
  }
}

export function poseCharacterRig(
  rig: CharacterRig,
  state: CharacterAnimState,
  time: number,
  actionProgress = 0,
  isBlocking = false
): void {
  // Smooth reset baseline
  rig.hips.position.y = 0.94;
  rig.hips.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.headGroup.rotation.set(0, 0, 0);
  rig.leftHip.rotation.set(0, 0, 0);
  rig.rightHip.rotation.set(0, 0, 0);
  rig.leftKnee.rotation.set(0, 0, 0);
  rig.rightKnee.rotation.set(0, 0, 0);
  rig.leftShoulder.rotation.set(0, 0, 0.12);
  rig.rightShoulder.rotation.set(0, 0, -0.12);
  rig.leftElbow.rotation.set(-0.2, 0, 0);
  rig.rightElbow.rotation.set(-0.2, 0, 0);

  if (state === 'idle') {
    const breath = Math.sin(time * 2.2) * 0.015;
    rig.hips.position.y = 0.94 + breath;
    rig.torso.rotation.x = Math.sin(time * 2.2) * 0.02;
    rig.leftShoulder.rotation.x = -0.15;
    rig.rightShoulder.rotation.x = -0.12;
  } else if (state === 'walk' || state === 'run' || state === 'sprint') {
    const freq = state === 'sprint' ? 12.5 : state === 'run' ? 9.5 : 6.2;
    const amp = state === 'sprint' ? 0.85 : state === 'run' ? 0.65 : 0.42;
    const s = Math.sin(time * freq);
    const c = Math.cos(time * freq);

    rig.hips.position.y = 0.94 + Math.abs(c) * (state === 'sprint' ? 0.07 : 0.04);
    rig.torso.rotation.x = state === 'sprint' ? 0.24 : state === 'run' ? 0.14 : 0.05;
    rig.torso.rotation.y = -s * 0.12;

    rig.leftHip.rotation.x = s * amp;
    rig.rightHip.rotation.x = -s * amp;
    rig.leftKnee.rotation.x = Math.max(0, -c * amp * 0.9);
    rig.rightKnee.rotation.x = Math.max(0, c * amp * 0.9);

    rig.leftShoulder.rotation.x = -s * amp * 0.85;
    rig.rightShoulder.rotation.x = s * amp * 0.85;
    rig.leftElbow.rotation.x = -0.55;
    rig.rightElbow.rotation.x = -0.55;
  } else if (state === 'jump') {
    rig.torso.rotation.x = 0.12;
    rig.leftHip.rotation.x = -0.45;
    rig.leftKnee.rotation.x = 0.7;
    rig.rightHip.rotation.x = 0.25;
    rig.leftShoulder.rotation.x = -0.9;
    rig.rightShoulder.rotation.x = -0.9;
  } else if (state === 'roll') {
    rig.hips.position.y = 0.58;
    rig.hips.rotation.x = actionProgress * Math.PI * 2;
    rig.leftHip.rotation.x = -1.1;
    rig.rightHip.rotation.x = -1.1;
    rig.leftKnee.rotation.x = 1.6;
    rig.rightKnee.rotation.x = 1.6;
  } else if (state === 'climb') {
    const climbWave = Math.sin(time * 8);
    rig.torso.rotation.x = 0.18;
    rig.leftShoulder.rotation.x = -1.6 + climbWave * 0.6;
    rig.rightShoulder.rotation.x = -1.6 - climbWave * 0.6;
    rig.leftHip.rotation.x = -0.5 - climbWave * 0.4;
    rig.rightHip.rotation.x = -0.5 + climbWave * 0.4;
    rig.leftKnee.rotation.x = 0.8;
    rig.rightKnee.rotation.x = 0.8;
  } else if (state === 'attack_light') {
    const swing = Math.sin(actionProgress * Math.PI);
    rig.torso.rotation.y = -0.55 + swing * 1.15;
    rig.torso.rotation.x = 0.15;
    rig.rightShoulder.rotation.x = -1.4 + swing * 1.6;
    rig.rightShoulder.rotation.z = -0.4 - swing * 0.5;
    rig.rightElbow.rotation.x = -0.35;
    rig.leftShoulder.rotation.x = -0.6;
  } else if (state === 'attack_heavy') {
    const swing = Math.sin(actionProgress * Math.PI);
    rig.torso.rotation.x = -0.25 + swing * 0.65;
    rig.torso.rotation.y = -0.4 + swing * 1.0;
    rig.rightShoulder.rotation.x = -2.3 + swing * 2.4;
    rig.rightElbow.rotation.x = -0.2;
    rig.leftShoulder.rotation.x = -1.2 + swing * 1.1;
  } else if (state === 'special') {
    rig.torso.rotation.y = actionProgress * Math.PI * 2;
    rig.rightShoulder.rotation.x = -1.45;
    rig.rightShoulder.rotation.z = -1.1;
    rig.leftShoulder.rotation.x = -0.7;
  } else if (state === 'salute') {
    rig.torso.rotation.x = 0.08;
    rig.rightShoulder.rotation.x = -1.45;
    rig.rightShoulder.rotation.z = 0.45;
    rig.rightElbow.rotation.x = -1.45;
    rig.leftShoulder.rotation.x = -0.2;
  } else if (state === 'ride') {
    rig.hips.position.y = 0.72;
    rig.torso.rotation.x = 0.14;
    rig.leftHip.rotation.x = -0.75;
    rig.leftHip.rotation.z = -0.45;
    rig.rightHip.rotation.x = -0.75;
    rig.rightHip.rotation.z = 0.45;
    rig.leftKnee.rotation.x = 0.95;
    rig.rightKnee.rotation.x = 0.95;
    rig.leftShoulder.rotation.x = -0.75;
    rig.rightShoulder.rotation.x = -0.75;
    rig.leftElbow.rotation.x = -0.55;
    rig.rightElbow.rotation.x = -0.55;
  }

  if (isBlocking && state !== 'roll' && state !== 'ride') {
    rig.torso.rotation.y = 0.35;
    rig.leftShoulder.rotation.x = -1.15;
    rig.leftShoulder.rotation.z = 0.45;
    rig.leftElbow.rotation.x = -0.65;
  }
}
