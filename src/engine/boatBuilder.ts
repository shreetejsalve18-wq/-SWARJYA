import * as THREE from 'three';
import { ShipClass } from '../types/game';

export interface BuiltBoat {
  group: THREE.Group;
  sailPivot: THREE.Group | null;
  pennant: THREE.Mesh | null;
  hullHalfLength: number;
  hullHalfWidth: number;
}

/**
 * Builds a composite multi-part procedural 3D vessel for coastal sailing,
 * fishing boats, merchant ships, transport vessels, and Maratha Gurab warships.
 * Local forward direction is +Z (bow at +Z, stern at -Z).
 * Waterline sits cleanly at local y = 0.
 */
export function buildProceduralBoat(shipClass: ShipClass): BuiltBoat {
  const group = new THREE.Group();
  group.name = `boat_${shipClass}`;

  const isLarge =
    shipClass === 'warship' || shipClass === 'maratha_gurab' || shipClass === 'transport_ship';
  const isMedium = shipClass === 'sailing_vessel' || shipClass === 'merchant_ship';

  const len =
    shipClass === 'wooden_boat'
      ? 4.6
      : shipClass === 'fishing_boat'
      ? 5.6
      : shipClass === 'sailing_vessel'
      ? 8.2
      : shipClass === 'merchant_ship'
      ? 9.2
      : shipClass === 'transport_ship'
      ? 10.6
      : shipClass === 'maratha_gurab'
      ? 10.4
      : 11.4;

  const width =
    shipClass === 'wooden_boat'
      ? 1.75
      : shipClass === 'fishing_boat'
      ? 2.15
      : shipClass === 'sailing_vessel'
      ? 2.9
      : shipClass === 'merchant_ship'
      ? 3.6
      : shipClass === 'transport_ship'
      ? 4.1
      : shipClass === 'maratha_gurab'
      ? 3.7
      : 4.2;

  const hullHeight = isLarge ? 1.55 : isMedium ? 1.15 : 0.72;

  const hullColor =
    shipClass === 'maratha_gurab'
      ? 0x4b2c1a
      : shipClass === 'warship'
      ? 0x3b2416
      : shipClass === 'merchant_ship'
      ? 0x6b3e24
      : 0x5c361e;

  const woodMat = new THREE.MeshStandardMaterial({
    color: hullColor,
    roughness: 0.78,
    metalness: 0.05,
  });
  const trimWoodMat = new THREE.MeshStandardMaterial({
    color: shipClass === 'maratha_gurab' ? 0x8f4e21 : 0x7c4f2b,
    roughness: 0.65,
    metalness: 0.08,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x9c6e42,
    roughness: 0.85,
    metalness: 0.02,
  });
  const sailMat = new THREE.MeshStandardMaterial({
    color:
      shipClass === 'maratha_gurab'
        ? 0xf4e3be
        : shipClass === 'fishing_boat'
        ? 0xdfd3bc
        : 0xf7efe0,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const saffronMat = new THREE.MeshStandardMaterial({
    color: 0xe8641c,
    roughness: 0.75,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xbe9439,
    roughness: 0.32,
    metalness: 0.78,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2c3035,
    roughness: 0.45,
    metalness: 0.8,
  });

  // Main hull body
  const hullGeo = new THREE.BoxGeometry(width, hullHeight, len * 0.74);
  const hull = new THREE.Mesh(hullGeo, woodMat);
  hull.position.set(0, hullHeight * 0.22, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Keel running along bottom centerline
  const keel = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.42, len * 0.84),
    ironMat
  );
  keel.position.set(0, -hullHeight * 0.22, 0);
  group.add(keel);

  // Pointed bow prow (+Z)
  const bowGeo = new THREE.ConeGeometry(width * 0.68, len * 0.34, 4);
  bowGeo.rotateX(Math.PI / 2);
  bowGeo.rotateY(Math.PI / 4);
  const bow = new THREE.Mesh(bowGeo, woodMat);
  bow.scale.set(1, hullHeight / (width * 0.85), 1);
  bow.position.set(0, hullHeight * 0.24, len * 0.37 + len * 0.12);
  bow.castShadow = true;
  group.add(bow);

  // Curved beakhead bowsprit for sailing vessels & warships
  if (isMedium || isLarge) {
    const sprit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.11, len * 0.36, 8),
      trimWoodMat
    );
    sprit.rotation.x = Math.PI * 0.36;
    sprit.position.set(0, hullHeight * 0.78, len * 0.56);
    sprit.castShadow = true;
    group.add(sprit);
  }

  // Stern transom & raised quarterdeck (-Z)
  const stern = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.9, hullHeight * (isLarge ? 1.4 : 1.05), len * 0.22),
    woodMat
  );
  stern.position.set(0, hullHeight * (isLarge ? 0.52 : 0.34), -len * 0.39);
  stern.castShadow = true;
  group.add(stern);

  // Inner wooden deck
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.88, 0.12, len * 0.7),
    deckMat
  );
  deck.position.set(0, hullHeight * 0.68, 0);
  deck.receiveShadow = true;
  group.add(deck);

  // Side gunwale rails
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.34, len * 0.76),
      trimWoodMat
    );
    rail.position.set(side * (width * 0.45), hullHeight * 0.84, 0);
    rail.castShadow = true;
    group.add(rail);
  }

  // Rudder at stern (-Z)
  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.12, hullHeight * 0.95, 0.65), trimWoodMat);
  rudder.position.set(0, -0.05, -len * 0.52);
  group.add(rudder);

  // Rowing benches on small boats
  if (!isLarge && !isMedium) {
    for (const bz of [-len * 0.16, 0, len * 0.16]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.1, 0.42), trimWoodMat);
      bench.position.set(0, hullHeight * 0.75, bz);
      group.add(bench);
    }
    // Oars strapped to sides
    for (const side of [-1, 1]) {
      const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, len * 0.6, 6), trimWoodMat);
      oar.rotation.x = Math.PI / 2;
      oar.rotation.z = side * 0.08;
      oar.position.set(side * (width * 0.54), hullHeight * 0.78, 0);
      group.add(oar);
    }
  }

  // Deck cabin / cargo crates on medium/large vessels
  if (isLarge || shipClass === 'merchant_ship') {
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.68, 1.05, len * 0.24),
      trimWoodMat
    );
    cabin.position.set(0, hullHeight * 1.15, -len * 0.28);
    cabin.castShadow = true;
    group.add(cabin);

    const lantern = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      brassMat
    );
    lantern.position.set(0, hullHeight * 1.75, -len * 0.39);
    group.add(lantern);
  }

  if (shipClass === 'merchant_ship' || shipClass === 'transport_ship') {
    for (const [cx, cz] of [
      [-width * 0.18, len * 0.1],
      [width * 0.2, len * 0.14],
      [0, -len * 0.05],
    ]) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.85), trimWoodMat);
      crate.position.set(cx, hullHeight * 1.02, cz);
      crate.castShadow = true;
      group.add(crate);
    }
  }

  // Cannons on warships & Maratha Gurab
  if (shipClass === 'warship' || shipClass === 'maratha_gurab') {
    const gunPairs = shipClass === 'maratha_gurab' ? [-1.6, 0, 1.6] : [-2.2, -0.7, 0.8, 2.3];
    for (const gz of gunPairs) {
      for (const side of [-1, 1]) {
        const cannon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.12, 0.85, 8),
          ironMat
        );
        cannon.rotation.z = Math.PI / 2;
        cannon.position.set(side * (width * 0.52), hullHeight * 0.9, gz);
        group.add(cannon);
      }
    }
  }

  // Mast, yardarm, lateen/square sail, and saffron Maratha pennant
  let sailPivot: THREE.Group | null = null;
  let pennant: THREE.Mesh | null = null;

  if (shipClass !== 'wooden_boat') {
    const mastH = isLarge ? 8.2 : isMedium ? 6.4 : 4.2;
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.15, mastH, 10),
      trimWoodMat
    );
    mast.position.set(0, hullHeight * 0.7 + mastH / 2, len * 0.05);
    mast.castShadow = true;
    group.add(mast);

    sailPivot = new THREE.Group();
    sailPivot.position.set(0, hullHeight * 0.7 + mastH * 0.58, len * 0.05);
    group.add(sailPivot);

    const sailW = isLarge ? width * 1.15 : width * 1.05;
    const sailH = isLarge ? 4.4 : isMedium ? 3.5 : 2.3;
    const yard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, sailW + 0.6, 8),
      trimWoodMat
    );
    yard.rotation.z = Math.PI / 2;
    yard.position.set(0, sailH * 0.5, 0.18);
    sailPivot.add(yard);

    // Curved cloth sail plane
    const sailGeo = new THREE.PlaneGeometry(sailW, sailH, 6, 4);
    const posAttr = sailGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const billow = Math.cos((x / (sailW * 0.5)) * Math.PI * 0.5) * Math.cos((y / (sailH * 0.5)) * Math.PI * 0.5) * 0.65;
      posAttr.setZ(i, billow);
    }
    sailGeo.computeVertexNormals();
    const sail = new THREE.Mesh(sailGeo, sailMat);
    sail.position.set(0, 0, 0.24);
    sail.castShadow = true;
    sailPivot.add(sail);

    // Maratha saffron emblem stripe on Gurab/Warship sails
    if (shipClass === 'maratha_gurab' || shipClass === 'warship') {
      const stripe = new THREE.Mesh(
        new THREE.PlaneGeometry(sailW * 0.45, sailH * 0.28),
        saffronMat
      );
      stripe.position.set(0, sailH * 0.08, 0.91);
      sailPivot.add(stripe);
    }

    // Mast-top Bhagwa (Saffron) Swallowtail Pennant
    const flagGeo = new THREE.PlaneGeometry(1.75, 0.85, 4, 1);
    const flag = new THREE.Mesh(flagGeo, saffronMat);
    flag.position.set(0.88, hullHeight * 0.7 + mastH - 0.35, len * 0.05);
    group.add(flag);
    pennant = flag;
  } else {
    // Small bow saffron pennant for wooden boat
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.5, 6), trimWoodMat);
    pole.position.set(0, hullHeight * 0.7 + 0.75, len * 0.34);
    group.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.42), saffronMat);
    flag.position.set(0.42, hullHeight * 0.7 + 1.25, len * 0.34);
    group.add(flag);
    pennant = flag;
  }

  return {
    group,
    sailPivot,
    pennant,
    hullHalfLength: len * 0.5,
    hullHalfWidth: width * 0.5,
  };
}
