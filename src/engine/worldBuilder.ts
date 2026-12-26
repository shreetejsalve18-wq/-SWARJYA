import * as THREE from 'three';
import { OPEN_WORLD_HUBS, OPEN_WORLD_ROAD_NODES, HubWorldLayout } from '../data/locationsDb';
import { REGIONS, RegionConfig } from '../data/worldLocations';
import { RegionId } from '../types/game';
import { createBrassGoldMaterial } from './materials';
import { createBhagwaFlagTexture, createGroundTexture, createStoneWallTexture } from './textures';

export const CHUNK_SIZE = 80;
export const CHUNK_MIN_X = -4; // -320m
export const CHUNK_MAX_X = 3;  // +240m -> +320m
export const CHUNK_MIN_Z = -4; // -320m
export const CHUNK_MAX_Z = 3;  // +320m

export interface WorldCollider {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  topY: number;
  isJumpable?: boolean;
}

export interface ClimbableSpot {
  x: number;
  z: number;
  radius: number;
  topY: number;
}

export interface WorldCollectible {
  id: string;
  title: string;
  x: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
}

export interface WorldBoard {
  id: string;
  x: number;
  z: number;
  mesh: THREE.Group;
}

export interface WorldSupplyProp {
  id: string;
  x: number;
  z: number;
  inspected: boolean;
  mesh: THREE.Group;
}

interface WorldChunk {
  key: string;
  cx: number;
  cz: number;
  group: THREE.Group;
  colliders: WorldCollider[];
}

export interface BuiltWorld {
  group: THREE.Group;
  colliders: WorldCollider[];
  climbables: ClimbableSpot[];
  collectibles: WorldCollectible[];
  boards: WorldBoard[];
  supplyProps: WorldSupplyProp[];
  waypointBeacon: THREE.Group;
  animatedFlags: THREE.Mesh[];
  waterMesh: THREE.Mesh | null;
  waterMeshes: THREE.Mesh[];
  rainPoints: THREE.Points | null;
  updateChunks: (px: number, pz: number, onHubLoaded?: (regionId: RegionId) => void) => void;
  getNearbyColliders: (px: number, pz: number) => WorldCollider[];
  dispose: () => void;
}

// Precompute road edge segments for terrain grading & tree clearance
const PRECOMPUTED_ROAD_EDGES: { ax: number; az: number; bx: number; bz: number }[] = (() => {
  const nodeMap = new Map(OPEN_WORLD_ROAD_NODES.map((n) => [n.id, n]));
  const seen = new Set<string>();
  const edges: { ax: number; az: number; bx: number; bz: number }[] = [];
  for (const n of OPEN_WORLD_ROAD_NODES) {
    for (const nbId of n.neighbors) {
      const k = [n.id, nbId].sort().join('--');
      if (seen.has(k)) continue;
      seen.add(k);
      const nb = nodeMap.get(nbId);
      if (nb) edges.push({ ax: n.x, az: n.z, bx: nb.x, bz: nb.z });
    }
  }
  return edges;
})();

const HUB_LIST = Object.values(OPEN_WORLD_HUBS);

function pointToSegmentDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 0.001) return Math.hypot(wx, wz);
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

function minDistanceToRoad(x: number, z: number): number {
  let minD = Infinity;
  for (let i = 0; i < PRECOMPUTED_ROAD_EDGES.length; i++) {
    const e = PRECOMPUTED_ROAD_EDGES[i];
    // Fast AABB reject
    const pad = 22;
    if (
      x < Math.min(e.ax, e.bx) - pad ||
      x > Math.max(e.ax, e.bx) + pad ||
      z < Math.min(e.az, e.bz) - pad ||
      z > Math.max(e.az, e.bz) + pad
    ) {
      continue;
    }
    const d = pointToSegmentDist(x, z, e.ax, e.az, e.bx, e.bz);
    if (d < minD) minD = d;
  }
  return minD;
}

// Single Continuous Maharashtra Topography Function across the whole Open World
export function getOpenWorldGroundHeight(x: number, z: number): number {
  // Base gentle valley undulation
  let h = Math.sin(x * 0.021) * Math.cos(z * 0.023) * 1.9 + Math.sin(x * 0.048 + z * 0.037) * 0.65;

  // Check proximity to road corridors & villages so all roads/villages are smoothly walkable
  const roadDist = minDistanceToRoad(x, z);
  const roadClear = THREE.MathUtils.clamp((roadDist - 6.5) / 14, 0, 1);

  // Sahyadri mountain peaks rise dramatically between valleys & away from roads
  const mtnRaw = Math.max(0, Math.sin(x * 0.036 + 0.5) * Math.cos(z * 0.034 - 0.3) + 0.15);
  h += mtnRaw * 16.5 * roadClear;

  // Check Hubs: flatten village plazas, and elevate Fort plateaus smoothly with accessible ramps
  for (let i = 0; i < HUB_LIST.length; i++) {
    const hub = HUB_LIST[i];
    const df = Math.hypot(x - hub.fort.x, z - hub.fort.z);
    if (df < hub.fort.radius + 3) {
      return hub.fort.plateauY;
    }
    if (df < hub.fort.radius + 22) {
      const t = (df - (hub.fort.radius + 3)) / 19;
      const blend = t * t * (3 - 2 * t);
      h = THREE.MathUtils.lerp(hub.fort.plateauY, h, blend);
    }

    // Keep village centers gently leveled for buildings, farms, wells, NPCs
    const dv = Math.hypot(x - hub.village.x, z - hub.village.z);
    if (dv < 24) {
      const vt = THREE.MathUtils.clamp((dv - 12) / 12, 0, 1);
      h = THREE.MathUtils.lerp(0.6, h, vt);
    }
  }

  // Keep inland road corridors above river level (-0.25m) for smooth riding & dry farmland
  if (x >= -200 && roadDist < 12) {
    const rt = THREE.MathUtils.clamp((roadDist - 5) / 7, 0, 1);
    const minRoadY = 0.45;
    if (h < minRoadY) {
      h = THREE.MathUtils.lerp(minRoadY, h, rt);
    }
  }

  // Konkan Coastline & Arabian Sea in the far West (x < -202), except Sindhudurg island & causeway
  if (x < -200) {
    const sindhu = OPEN_WORLD_HUBS.sindhudurg;
    const distSindhu = Math.hypot(x - sindhu.fort.x, z - sindhu.fort.z);
    const onCauseway = x >= -228 && x <= -196 && Math.abs(z - 212) < 4.5;
    if (onCauseway) {
      return 1.05;
    } else if (distSindhu >= sindhu.fort.radius + 18) {
      const seaBlend = THREE.MathUtils.clamp((-200 - x) / 16, 0, 1);
      h = THREE.MathUtils.lerp(h, -1.8, seaBlend);
    }
  }

  return h;
}

// Keep legacy exported signature compatible across all modules
export function getGroundHeight(x: number, z: number, _region?: RegionConfig): number {
  return getOpenWorldGroundHeight(x, z);
}

export function buildWorldRegion(
  _region: RegionConfig,
  maxAnisotropy: number,
  collectedIds: string[]
): BuiltWorld {
  const group = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const climbables: ClimbableSpot[] = [];
  const collectibles: WorldCollectible[] = [];
  const boards: WorldBoard[] = [];
  const supplyProps: WorldSupplyProp[] = [];
  const animatedFlags: THREE.Mesh[] = [];
  const waterMeshes: THREE.Mesh[] = [];

  const chunks = new Map<string, WorldChunk>();
  const notifiedHubs = new Set<RegionId>();

  // Shared materials (reused across all streamed chunks for optimal GPU memory & performance)
  const stoneTex = createStoneWallTexture(0x6e6257, maxAnisotropy);
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.88, metalness: 0.05 });

  const lateriteTex = createStoneWallTexture(0x754f40, maxAnisotropy);
  const lateriteMat = new THREE.MeshStandardMaterial({ map: lateriteTex, roughness: 0.88, metalness: 0.05 });

  const groundTex = createGroundTexture(0x526b39, maxAnisotropy);
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.94, metalness: 0.02 });

  const roadTex = createGroundTexture(0x866a4b, maxAnisotropy);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.92,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.82 });
  const thatchMat = new THREE.MeshStandardMaterial({ color: 0x9b7e4f, roughness: 0.95 });
  const tileRoofMat = new THREE.MeshStandardMaterial({ color: 0x8d4126, roughness: 0.85 });
  const mudWallMat = new THREE.MeshStandardMaterial({ color: 0xcab394, roughness: 0.92 });
  const limeWallMat = new THREE.MeshStandardMaterial({ color: 0xe3d6c1, roughness: 0.88 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x563f2a, roughness: 0.95 });
  const cropGreenMat = new THREE.MeshStandardMaterial({ color: 0x4b7d2b, roughness: 0.85 });
  const goldMat = createBrassGoldMaterial(0xd4a853, 0.25);

  const seaMat = new THREE.MeshPhysicalMaterial({
    color: 0x16537e,
    roughness: 0.16,
    metalness: 0.12,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.88,
  });

  // Shared tree & boulder geometries for fast InstancedMesh per chunk
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.8, 7);
  trunkGeo.translate(0, 1.4, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3320, roughness: 0.9 });
  const canopyGeo = new THREE.DodecahedronGeometry(1.75, 1);
  canopyGeo.translate(0, 3.6, 0);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x3b6b33, roughness: 0.85 });
  const rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c5854, roughness: 0.92 });

  // Global Scenic Mutha & Krishna River Ribbons + Stone Bridges
  const buildRiverStrip = (rx: number, rz: number, w: number, len: number, rotY: number) => {
    const rMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, len, 4, 12), seaMat);
    rMesh.rotation.x = -Math.PI / 2;
    rMesh.rotation.z = rotY;
    rMesh.position.set(rx, -0.25, rz);
    group.add(rMesh);
    waterMeshes.push(rMesh);
  };
  buildRiverStrip(54, -95, 12, 220, 0.42);  // Mutha River near Pune & Chakan
  buildRiverStrip(-24, 148, 11, 240, -0.35); // Krishna River valley between Pratapgad & Panhala

  // 3D Destination Waypoint Beacon (global)
  const waypointBeacon = new THREE.Group();
  const beaconBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 1.0, 26, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xd96b27, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
  );
  beaconBeam.position.y = 13;
  waypointBeacon.add(beaconBeam);
  const beaconRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.6, 0.14, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xf4c55b })
  );
  beaconRing.rotation.x = Math.PI / 2;
  beaconRing.position.y = 0.25;
  waypointBeacon.add(beaconRing);
  const beaconCrown = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.65, 0),
    new THREE.MeshBasicMaterial({ color: 0xf4c55b })
  );
  beaconCrown.position.y = 3.8;
  waypointBeacon.add(beaconCrown);
  waypointBeacon.visible = false;
  group.add(waypointBeacon);

  const buildChunk = (cx: number, cz: number): WorldChunk => {
    const key = `${cx}_${cz}`;
    const cGroup = new THREE.Group();
    const cColliders: WorldCollider[] = [];

    const x0 = cx * CHUNK_SIZE;
    const z0 = cz * CHUNK_SIZE;
    const centerX = x0 + CHUNK_SIZE * 0.5;
    const centerZ = z0 + CHUNK_SIZE * 0.5;

    // 1. Seamless 80x80m Terrain Chunk with analytical normals across shared borders
    const segs = 16;
    const tGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, segs, segs);
    tGeo.rotateX(-Math.PI / 2);
    const pos = tGeo.attributes.position;
    const norm = tGeo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i) + centerX;
      const vz = pos.getZ(i) + centerZ;
      const vy = getOpenWorldGroundHeight(vx, vz);
      pos.setY(i, vy);
      // Smooth finite-difference normal guarantees zero seams at chunk boundaries
      const hxL = getOpenWorldGroundHeight(vx - 1.5, vz);
      const hxR = getOpenWorldGroundHeight(vx + 1.5, vz);
      const hzD = getOpenWorldGroundHeight(vx, vz - 1.5);
      const hzU = getOpenWorldGroundHeight(vx, vz + 1.5);
      const nx = hxL - hxR;
      const nz = hzD - hzU;
      const ny = 3.0;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      norm.setXYZ(i, nx / nLen, ny / nLen, nz / nLen);
    }
    const tMesh = new THREE.Mesh(tGeo, groundMat);
    tMesh.position.set(centerX, 0, centerZ);
    tMesh.receiveShadow = true;
    cGroup.add(tMesh);

    // Coastal Arabian Sea Plane for Western Konkan Chunks (cx <= -3)
    if (cx <= -3) {
      const seaMesh = new THREE.Mesh(new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, 2, 2), seaMat);
      seaMesh.rotation.x = -Math.PI / 2;
      seaMesh.position.set(centerX, -0.35, centerZ);
      seaMesh.receiveShadow = true;
      cGroup.add(seaMesh);
      waterMeshes.push(seaMesh);
    }

    // 2. Road Strips belonging to this chunk
    for (let i = 0; i < PRECOMPUTED_ROAD_EDGES.length; i++) {
      const e = PRECOMPUTED_ROAD_EDGES[i];
      const midX = (e.ax + e.bx) * 0.5;
      const midZ = (e.az + e.bz) * 0.5;
      if (midX < x0 || midX >= x0 + CHUNK_SIZE || midZ < z0 || midZ >= z0 + CHUNK_SIZE) continue;

      const dist = Math.hypot(e.bx - e.ax, e.bz - e.az);
      const steps = Math.max(2, Math.ceil(dist / 4.2));
      const yaw = Math.atan2(e.bx - e.ax, e.bz - e.az);
      for (let s = 0; s < steps; s++) {
        const t0 = s / steps;
        const t1 = (s + 1) / steps;
        const mx = THREE.MathUtils.lerp(e.ax, e.bx, (t0 + t1) * 0.5);
        const mz = THREE.MathUtils.lerp(e.az, e.bz, (t0 + t1) * 0.5);
        const y0 = getOpenWorldGroundHeight(THREE.MathUtils.lerp(e.ax, e.bx, t0), THREE.MathUtils.lerp(e.az, e.bz, t0));
        const y1 = getOpenWorldGroundHeight(THREE.MathUtils.lerp(e.ax, e.bx, t1), THREE.MathUtils.lerp(e.az, e.bz, t1));
        const segLen = dist / steps + 0.55;
        const segPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, segLen), roadMat);
        segPlane.position.set(mx, (y0 + y1) * 0.5 + 0.06, mz);
        segPlane.rotation.order = 'YXZ';
        segPlane.rotation.y = yaw;
        segPlane.rotation.x = -Math.PI / 2 - Math.atan2(y1 - y0, dist / steps);
        segPlane.receiveShadow = true;
        cGroup.add(segPlane);
      }
    }

    // Stone Causeway Bridge over Arabian Sea into Sindhudurg (in chunk containing x=-212, z=212)
    if (x0 <= -212 && x0 + CHUNK_SIZE > -212 && z0 <= 212 && z0 + CHUNK_SIZE > 212) {
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(34, 1.0, 5.5), lateriteMat);
      bridge.position.set(-212, 0.55, 212);
      bridge.receiveShadow = true;
      bridge.castShadow = true;
      cGroup.add(bridge);
    }

    // Mutha River Stone Bridge along Pune <-> Rajgad highway
    if (x0 <= 52 && x0 + CHUNK_SIZE > 52 && z0 <= -40 && z0 + CHUNK_SIZE > -40) {
      const mBridge = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.1, 14), stoneMat);
      mBridge.position.set(52, 0.25, -40);
      mBridge.receiveShadow = true;
      mBridge.castShadow = true;
      cGroup.add(mBridge);
    }

    // Krishna River Stone Bridge along Rajgad/Torna <-> Panhala highway
    if (x0 <= 30 && x0 + CHUNK_SIZE > 30 && z0 <= 134 && z0 + CHUNK_SIZE > 134) {
      const kBridge = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.1, 14), stoneMat);
      kBridge.position.set(30, 0.25, 134);
      kBridge.receiveShadow = true;
      kBridge.castShadow = true;
      cGroup.add(kBridge);
    }

    // Malvan Konkan Naval Port Dock & Anchored Gurab Warship (x=-194, z=224)
    if (x0 <= -194 && x0 + CHUNK_SIZE > -194 && z0 <= 224 && z0 + CHUNK_SIZE > 224) {
      const portGroup = new THREE.Group();
      portGroup.position.set(-194, 0.45, 224);
      const jetty = new THREE.Mesh(new THREE.BoxGeometry(10, 0.7, 4.4), woodMat);
      jetty.position.set(-4, 0, 2);
      jetty.castShadow = true;
      jetty.receiveShadow = true;
      portGroup.add(jetty);

      // Anchored Maratha Gurab Ship
      const hull = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.3, 2.8), woodMat);
      hull.position.set(-12, 0.1, 5.5);
      hull.castShadow = true;
      portGroup.add(hull);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 6.2, 8), woodMat);
      mast.position.set(-12, 3.3, 5.5);
      portGroup.add(mast);
      const sail = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 3.6),
        new THREE.MeshStandardMaterial({ color: 0xf0e6d2, side: THREE.DoubleSide, roughness: 0.85 })
      );
      sail.position.set(-12, 3.7, 5.65);
      portGroup.add(sail);
      const shipFlag = createBhagwaFlag(animatedFlags, goldMat, 0.7);
      shipFlag.position.set(-12, 3.6, 5.5);
      portGroup.add(shipFlag);
      cGroup.add(portGroup);
      cColliders.push({ x: -198, z: 226, halfW: 3.5, halfD: 2.0, topY: 1.0, isJumpable: true });
    }

    // 3. Build Forts belonging to this chunk
    for (const hub of HUB_LIST) {
      const fx = hub.fort.x;
      const fz = hub.fort.z;
      if (fx >= x0 && fx < x0 + CHUNK_SIZE && fz >= z0 && fz < z0 + CHUNK_SIZE) {
        buildFortInChunk(
          hub,
          REGIONS[hub.regionId],
          hub.regionId === 'sindhudurg' ? lateriteMat : stoneMat,
          woodMat,
          tileRoofMat,
          goldMat,
          cGroup,
          cColliders,
          climbables,
          animatedFlags,
          collectibles,
          boards,
          collectedIds
        );
      }

      // Build Village Complex if village center falls inside this chunk
      const vx = hub.village.x;
      const vz = hub.village.z;
      if (vx >= x0 && vx < x0 + CHUNK_SIZE && vz >= z0 && vz < z0 + CHUNK_SIZE) {
        buildVillageHubInChunk(
          hub,
          stoneMat,
          woodMat,
          thatchMat,
          tileRoofMat,
          mudWallMat,
          limeWallMat,
          soilMat,
          cropGreenMat,
          goldMat,
          cGroup,
          cColliders,
          supplyProps,
          animatedFlags
        );
      }
    }

    // 4. Procedural Sahyadri Trees & Basalt Boulders (InstancedMesh per chunk, strictly clear of roads/villages/forts/sea)
    const maxTrees = 18;
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
    const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, maxTrees);
    trunkInst.castShadow = true;
    canopyInst.castShadow = true;
    canopyInst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    let tCount = 0;

    for (let attempt = 0; attempt < 72 && tCount < maxTrees; attempt++) {
      const hashA = Math.abs(Math.sin((cx * 73.1 + cz * 139.7 + attempt * 19.3) * 12.9898) * 43758.5453) % 1;
      const hashB = Math.abs(Math.sin((cx * 37.9 + cz * 91.3 + attempt * 41.7) * 78.233) * 43758.5453) % 1;
      const tx = x0 + 5 + hashA * (CHUNK_SIZE - 10);
      const tz = z0 + 5 + hashB * (CHUNK_SIZE - 10);

      if (minDistanceToRoad(tx, tz) < 5.5) continue;
      const ty = getOpenWorldGroundHeight(tx, tz);
      if (ty < 0.1) continue; // avoid ocean/riverbed

      let blocked = false;
      for (let h = 0; h < HUB_LIST.length; h++) {
        const hub = HUB_LIST[h];
        if (
          Math.hypot(tx - hub.fort.x, tz - hub.fort.z) < hub.fort.radius + 8 ||
          Math.hypot(tx - hub.village.x, tz - hub.village.z) < 16 ||
          Math.hypot(tx - hub.market.x, tz - hub.market.z) < 11 ||
          Math.hypot(tx - hub.farms.x, tz - hub.farms.z) < 11 ||
          Math.hypot(tx - hub.temple.x, tz - hub.temple.z) < 10 ||
          Math.hypot(tx - hub.camp.x, tz - hub.camp.z) < 10 ||
          Math.hypot(tx - hub.stable.x, tz - hub.stable.z) < 9 ||
          Math.hypot(tx - hub.blacksmith.x, tz - hub.blacksmith.z) < 9
        ) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const sc = 0.85 + (attempt % 5) * 0.08;
      dummy.position.set(tx, ty, tz);
      dummy.rotation.set(0, hashA * Math.PI * 2, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(tCount, dummy.matrix);
      canopyInst.setMatrixAt(tCount, dummy.matrix);
      tint.setHSL(0.28 + ((attempt % 7) - 3) * 0.012, 0.42, 0.27 + (attempt % 4) * 0.03);
      canopyInst.setColorAt(tCount, tint);
      cColliders.push({ x: tx, z: tz, halfW: 0.55, halfD: 0.55, topY: ty + 3 });
      tCount++;
    }
    trunkInst.count = tCount;
    canopyInst.count = tCount;
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    cGroup.add(trunkInst);
    cGroup.add(canopyInst);

    // Rocks per chunk
    const maxRocks = 8;
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, maxRocks);
    rockInst.castShadow = true;
    let rCount = 0;
    for (let attempt = 0; attempt < 24 && rCount < maxRocks; attempt++) {
      const hA = Math.abs(Math.sin((cx * 17.3 + cz * 53.1 + attempt * 29.9) * 19.31) * 9152.17) % 1;
      const hB = Math.abs(Math.sin((cx * 61.7 + cz * 11.9 + attempt * 7.1) * 43.17) * 5182.39) % 1;
      const rx = x0 + 6 + hA * (CHUNK_SIZE - 12);
      const rz = z0 + 6 + hB * (CHUNK_SIZE - 12);
      if (minDistanceToRoad(rx, rz) < 5.5) continue;
      const ry = getOpenWorldGroundHeight(rx, rz);
      if (ry < 0.05) continue;
      let nearHub = false;
      for (const hub of HUB_LIST) {
        if (Math.hypot(rx - hub.fort.x, rz - hub.fort.z) < hub.fort.radius + 6 || Math.hypot(rx - hub.village.x, rz - hub.village.z) < 16) {
          nearHub = true;
          break;
        }
      }
      if (nearHub) continue;
      const s = 0.7 + (attempt % 4) * 0.25;
      dummy.position.set(rx, ry + s * 0.35, rz);
      dummy.rotation.set(hA, hB * 3, 0);
      dummy.scale.set(s * 1.2, s * 0.8, s);
      dummy.updateMatrix();
      rockInst.setMatrixAt(rCount, dummy.matrix);
      cColliders.push({ x: rx, z: rz, halfW: s * 0.9, halfD: s * 0.9, topY: ry + s, isJumpable: s < 1.1 });
      rCount++;
    }
    rockInst.count = rCount;
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.computeBoundingSphere();
    cGroup.add(rockInst);

    group.add(cGroup);
    const chunk: WorldChunk = { key, cx, cz, group: cGroup, colliders: cColliders };
    chunks.set(key, chunk);
    return chunk;
  };

  const updateChunks = (px: number, pz: number, onHubLoaded?: (regionId: RegionId) => void) => {
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);

    // Stream 5x5 chunks (~400m x 400m) centered on player
    for (let dcx = -2; dcx <= 2; dcx++) {
      for (let dcz = -2; dcz <= 2; dcz++) {
        const cx = THREE.MathUtils.clamp(pcx + dcx, CHUNK_MIN_X, CHUNK_MAX_X);
        const cz = THREE.MathUtils.clamp(pcz + dcz, CHUNK_MIN_Z, CHUNK_MAX_Z);
        const key = `${cx}_${cz}`;
        let ch = chunks.get(key);
        if (!ch) {
          ch = buildChunk(cx, cz);
        }
        ch.group.visible = true;
      }
    }

    if (onHubLoaded) {
      for (const hub of HUB_LIST) {
        if (notifiedHubs.has(hub.regionId)) continue;
        const hcx = THREE.MathUtils.clamp(Math.floor(hub.village.x / CHUNK_SIZE), CHUNK_MIN_X, CHUNK_MAX_X);
        const hcz = THREE.MathUtils.clamp(Math.floor(hub.village.z / CHUNK_SIZE), CHUNK_MIN_Z, CHUNK_MAX_Z);
        if (Math.abs(hcx - pcx) <= 2 && Math.abs(hcz - pcz) <= 2) {
          notifiedHubs.add(hub.regionId);
          onHubLoaded(hub.regionId);
        }
      }
    }

    // Hide faraway chunks cleanly while preserving memory & zero-recompute speed
    chunks.forEach((ch) => {
      if (Math.abs(ch.cx - pcx) > 2 || Math.abs(ch.cz - pcz) > 2) {
        ch.group.visible = false;
      }
    });
  };

  const getNearbyColliders = (px: number, pz: number): WorldCollider[] => {
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);
    const result: WorldCollider[] = [];
    for (let dcx = -1; dcx <= 1; dcx++) {
      for (let dcz = -1; dcz <= 1; dcz++) {
        const ch = chunks.get(`${pcx + dcx}_${pcz + dcz}`);
        if (ch) {
          for (let i = 0; i < ch.colliders.length; i++) {
            result.push(ch.colliders[i]);
          }
        }
      }
    }
    return result;
  };

  // Pre-build center chunks immediately
  updateChunks(0, 15);

  return {
    group,
    colliders,
    climbables,
    collectibles,
    boards,
    supplyProps,
    waypointBeacon,
    animatedFlags,
    waterMesh: waterMeshes[0] || null,
    waterMeshes,
    rainPoints: null,
    updateChunks,
    getNearbyColliders,
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
        }
      });
    },
  };
}

function buildFortInChunk(
  hub: HubWorldLayout,
  region: RegionConfig,
  stoneMat: THREE.Material,
  woodMat: THREE.Material,
  tileRoofMat: THREE.Material,
  goldMat: THREE.Material,
  group: THREE.Group,
  colliders: WorldCollider[],
  climbables: ClimbableSpot[],
  animatedFlags: THREE.Mesh[],
  collectibles: WorldCollectible[],
  boards: WorldBoard[],
  collectedIds: string[]
): void {
  const fc = hub.fort;
  const fortBaseY = fc.plateauY;

  const courtyard = new THREE.Mesh(
    new THREE.CylinderGeometry(fc.radius - 0.5, fc.radius, 0.3, 24),
    stoneMat
  );
  courtyard.position.set(fc.x, fortBaseY + 0.05, fc.z);
  courtyard.receiveShadow = true;
  group.add(courtyard);

  const segments = 12;
  const wallH = fc.wallH;
  const eastGate = hub.regionId === 'sindhudurg';

  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    const wx = fc.x + cosA * fc.radius;
    const wz = fc.z + sinA * fc.radius;

    // Gate opening: East (+X) for Sindhudurg facing Malvan Causeway; South (+Z) for hill forts
    const isGate = eastGate
      ? cosA > 0.85 && Math.abs(sinA) < 0.45
      : sinA > 0.85 && Math.abs(cosA) < 0.45;

    if (isGate) {
      [-4.2, 4.2].forEach((offset) => {
        const bastion = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.7, wallH + 1.4, 10), stoneMat);
        if (eastGate) {
          bastion.position.set(fc.x + fc.radius, fortBaseY + (wallH + 1.4) / 2, fc.z + offset);
        } else {
          bastion.position.set(fc.x + offset, fortBaseY + (wallH + 1.4) / 2, fc.z + fc.radius);
        }
        bastion.castShadow = true;
        group.add(bastion);
        colliders.push({ x: bastion.position.x, z: bastion.position.z, halfW: 2.4, halfD: 2.4, topY: fortBaseY + wallH + 1.4 });
      });

      const arch = new THREE.Mesh(
        eastGate ? new THREE.BoxGeometry(2.4, 1.8, 9.2) : new THREE.BoxGeometry(9.2, 1.8, 2.4),
        stoneMat
      );
      arch.position.set(
        eastGate ? fc.x + fc.radius : fc.x,
        fortBaseY + wallH + 0.4,
        eastGate ? fc.z : fc.z + fc.radius
      );
      arch.castShadow = true;
      group.add(arch);

      const gateFlag = createBhagwaFlag(animatedFlags, goldMat);
      gateFlag.position.set(arch.position.x, fortBaseY + wallH + 1.3, arch.position.z);
      group.add(gateFlag);
      continue;
    }

    const segLen = (2 * Math.PI * fc.radius) / segments + 1.2;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(segLen, wallH, 2.0), stoneMat);
    wall.position.set(wx, fortBaseY + wallH / 2, wz);
    wall.rotation.y = -angle + Math.PI / 2;
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    colliders.push({ x: wx, z: wz, halfW: 2.7, halfD: 2.7, topY: fortBaseY + wallH });

    if (i % 3 === 0) {
      const buruj = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.7, wallH + 1.2, 10), stoneMat);
      buruj.position.set(wx, fortBaseY + (wallH + 1.2) / 2, wz);
      buruj.castShadow = true;
      group.add(buruj);
      if (i === 9) {
        const mainFlag = createBhagwaFlag(animatedFlags, goldMat, 1.35);
        mainFlag.position.set(wx, fortBaseY + wallH + 1.2, wz);
        group.add(mainFlag);
      }
    }
  }

  // Climbable Watchtower inside fort
  const towerX = fc.x - fc.radius * 0.45;
  const towerZ = fc.z - fc.radius * 0.32;
  const towerH = 5.2;
  const watchtower = new THREE.Mesh(new THREE.BoxGeometry(4.0, towerH, 4.0), stoneMat);
  watchtower.position.set(towerX, fortBaseY + towerH / 2, towerZ);
  watchtower.castShadow = true;
  group.add(watchtower);
  colliders.push({ x: towerX, z: towerZ, halfW: 2.0, halfD: 2.0, topY: fortBaseY + towerH });

  const ladderGroup = new THREE.Group();
  ladderGroup.position.set(towerX, fortBaseY, towerZ + 2.1);
  [-0.35, 0.35].forEach((lx) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, towerH, 6), woodMat);
    rail.position.set(lx, towerH / 2, 0);
    ladderGroup.add(rail);
  });
  for (let r = 0.5; r < towerH; r += 0.55) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6), woodMat);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, r, 0);
    ladderGroup.add(rung);
  }
  group.add(ladderGroup);
  climbables.push({ x: towerX, z: towerZ + 2.4, radius: 1.6, topY: fortBaseY + towerH });

  // Royal Sabha Mandap inside Fort
  const mandapX = fc.x;
  const mandapZ = fc.z - 4;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.55, 6.8), stoneMat);
  plinth.position.set(mandapX, fortBaseY + 0.27, mandapZ);
  plinth.receiveShadow = true;
  group.add(plinth);
  [
    [-3.4, -2.5],
    [3.4, -2.5],
    [-3.4, 2.5],
    [3.4, 2.5],
  ].forEach(([px, pz]) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 3.6, 8), woodMat);
    pillar.position.set(mandapX + px, fortBaseY + 2.35, mandapZ + pz);
    pillar.castShadow = true;
    group.add(pillar);
    colliders.push({ x: mandapX + px, z: mandapZ + pz, halfW: 0.45, halfD: 0.45, topY: fortBaseY + 4.2 });
  });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2.1, 4), tileRoofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(mandapX, fortBaseY + 5.1, mandapZ);
  roof.castShadow = true;
  group.add(roof);
  const kalash = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), goldMat);
  kalash.position.set(mandapX, fortBaseY + 6.3, mandapZ);
  group.add(kalash);

  // Historical Info Board at fort courtyard entrance
  if (region.infoBoards[0]) {
    const b = region.infoBoards[0];
    const bx = fc.x + 6;
    const bz = fc.z + 7;
    const boardGroup = new THREE.Group();
    boardGroup.position.set(bx, fortBaseY, bz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.7, 8), woodMat);
    post.position.y = 0.85;
    boardGroup.add(post);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.12), goldMat);
    plaque.position.y = 1.65;
    boardGroup.add(plaque);
    group.add(boardGroup);
    boards.push({ id: b.id, x: bx, z: bz, mesh: boardGroup });
  }

  // Collectibles placed around fort & hillside
  region.collectiblePoints.forEach((c, idx) => {
    const isCollected = collectedIds.includes(c.id);
    const cxPos = idx === 0 ? fc.x + 11 : fc.x - 11;
    const czPos = idx === 0 ? fc.z - 8 : fc.z + 5;
    const colGroup = new THREE.Group();
    colGroup.position.set(cxPos, fortBaseY + 1.1, czPos);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 8, 16), goldMat);
    colGroup.add(ring);
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({ color: 0xd96b27, emissive: 0xd96b27, emissiveIntensity: 0.65 })
    );
    colGroup.add(gem);
    colGroup.visible = !isCollected;
    group.add(colGroup);
    collectibles.push({ id: c.id, title: c.title, x: cxPos, z: czPos, mesh: colGroup, collected: isCollected });
  });
}

function buildVillageHubInChunk(
  hub: HubWorldLayout,
  stoneMat: THREE.Material,
  woodMat: THREE.Material,
  thatchMat: THREE.Material,
  tileRoofMat: THREE.Material,
  mudWallMat: THREE.Material,
  limeWallMat: THREE.Material,
  soilMat: THREE.Material,
  cropGreenMat: THREE.Material,
  goldMat: THREE.Material,
  group: THREE.Group,
  colliders: WorldCollider[],
  supplyProps: WorldSupplyProp[],
  animatedFlags: THREE.Mesh[]
): void {
  const vx = hub.village.x;
  const vz = hub.village.z;

  // Traditional Marathi Houses clustered beside Village Square (leaving center street clear)
  const houseOffsets: [number, number, number, boolean][] = [
    [-6, -5, 0.25, true],
    [6, -5, -0.3, false],
    [-6, 6, 0.9, false],
  ];
  houseOffsets.forEach(([ox, oz, rot, isTiled]) => {
    const hx = vx + ox;
    const hz = vz + oz;
    const hy = getOpenWorldGroundHeight(hx, hz);
    const house = new THREE.Group();
    house.position.set(hx, hy, hz);
    house.rotation.y = rot;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.5, 3.6), isTiled ? limeWallMat : mudWallMat);
    wall.position.y = 1.25;
    wall.castShadow = true;
    wall.receiveShadow = true;
    house.add(wall);
    const hRoof = new THREE.Mesh(new THREE.ConeGeometry(3.5, 1.6, 4), isTiled ? tileRoofMat : thatchMat);
    hRoof.rotation.y = Math.PI / 4;
    hRoof.position.y = 3.3;
    hRoof.castShadow = true;
    house.add(hRoof);
    group.add(house);
    colliders.push({ x: hx, z: hz, halfW: 2.2, halfD: 2.0, topY: hy + 3.2 });
  });

  // Walk-in Accessible Village Chavadi / Patil Wada Manor (Open South Doorway)
  {
    const mx = vx + 6.5;
    const mz = vz + 6.0;
    const my = getOpenWorldGroundHeight(mx, mz);
    const manor = new THREE.Group();
    manor.position.set(mx, my, mz);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.2, 5.2), stoneMat);
    floor.position.y = 0.1;
    floor.receiveShadow = true;
    manor.add(floor);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.8, 0.35), limeWallMat);
    backWall.position.set(0, 1.5, -2.4);
    backWall.castShadow = true;
    manor.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.8, 5.2), limeWallMat);
    leftWall.position.set(-2.6, 1.5, 0);
    leftWall.castShadow = true;
    manor.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.8, 5.2), limeWallMat);
    rightWall.position.set(2.6, 1.5, 0);
    rightWall.castShadow = true;
    manor.add(rightWall);

    // Front lintel pillars leaving open walkable entrance on +Z
    [-1.9, 1.9].forEach((px) => {
      const fWall = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.8, 0.35), limeWallMat);
      fWall.position.set(px, 1.5, 2.4);
      manor.add(fWall);
    });
    const mRoof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.8, 4), tileRoofMat);
    mRoof.rotation.y = Math.PI / 4;
    mRoof.position.y = 3.8;
    mRoof.castShadow = true;
    manor.add(mRoof);

    // Interior desk & warm brass lamp
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 0.8), woodMat);
    desk.position.set(0, 0.55, -1.2);
    manor.add(desk);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.35, 8), goldMat);
    lamp.position.set(0.3, 1.08, -1.2);
    manor.add(lamp);

    group.add(manor);
    // Wall colliders only (doorway stays open!)
    colliders.push({ x: mx, z: mz - 2.4, halfW: 2.8, halfD: 0.35, topY: my + 3.0 });
    colliders.push({ x: mx - 2.6, z: mz, halfW: 0.35, halfD: 2.6, topY: my + 3.0 });
    colliders.push({ x: mx + 2.6, z: mz, halfW: 0.35, halfD: 2.6, topY: my + 3.0 });
  }

  // Stone Village Well (Barav)
  {
    const wx = vx - 3.5;
    const wz = vz + 0.5;
    const wy = getOpenWorldGroundHeight(wx, wz);
    const well = new THREE.Group();
    well.position.set(wx, wy, wz);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.4, 0.9, 12, 1, true), stoneMat);
    rim.position.y = 0.45;
    well.add(rim);
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(1.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e6b8a, roughness: 0.25 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.52;
    well.add(water);
    group.add(well);
    colliders.push({ x: wx, z: wz, halfW: 1.35, halfD: 1.35, topY: wy + 1.1 });
  }

  // Marketplace Stalls around hub.market
  [
    [2.5, -2.2, 0xd96b27],
    [2.5, 2.2, 0x1d5b88],
  ].forEach(([ox, oz, col]) => {
    const sx = hub.market.x + ox;
    const sz = hub.market.z + oz;
    const sy = getOpenWorldGroundHeight(sx, sz);
    const stall = new THREE.Group();
    stall.position.set(sx, sy, sz);
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 0.14, 2.0),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 })
    );
    awning.position.y = 2.3;
    stall.add(awning);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 0.9), woodMat);
    counter.position.y = 0.4;
    stall.add(counter);
    group.add(stall);
    colliders.push({ x: sx, z: sz, halfW: 1.4, halfD: 1.0, topY: sy + 1.4 });
  });

  // Blacksmith Forge at hub.blacksmith
  {
    const bx = hub.blacksmith.x + 2.5;
    const bz = hub.blacksmith.z;
    const by = getOpenWorldGroundHeight(bx, bz);
    const smithy = new THREE.Group();
    smithy.position.set(bx, by, bz);
    const sRoof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.25, 3.4), thatchMat);
    sRoof.position.y = 2.75;
    smithy.add(sRoof);
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 1.2), stoneMat);
    hearth.position.set(0.8, 0.5, -0.5);
    smithy.add(hearth);
    const embers = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.4, 0.15, 8),
      new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff4500, emissiveIntensity: 1.4 })
    );
    embers.position.set(0.8, 1.02, -0.5);
    smithy.add(embers);
    group.add(smithy);
    colliders.push({ x: bx, z: bz, halfW: 2.0, halfD: 1.6, topY: by + 2.6 });

    // Interactive Supply Crate beside blacksmith
    const cx = hub.blacksmith.x - 1.5;
    const cz = hub.blacksmith.z + 1.5;
    const cy = getOpenWorldGroundHeight(cx, cz);
    const crate = new THREE.Group();
    crate.position.set(cx, cy, cz);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 1.0), woodMat);
    box.position.y = 0.45;
    crate.add(box);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.12, 1.04), goldMat);
    band.position.y = 0.7;
    crate.add(band);
    group.add(crate);
    supplyProps.push({ id: `${hub.regionId}_supply`, x: cx, z: cz, inspected: false, mesh: crate });
  }

  // Village Mandir Temple at hub.temple
  {
    const tx = hub.temple.x - 3.5;
    const tz = hub.temple.z - 3.0;
    const ty = getOpenWorldGroundHeight(tx, tz);
    const temple = new THREE.Group();
    temple.position.set(tx, ty, tz);
    const sanctum = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.5, 3.4), stoneMat);
    sanctum.position.y = 1.25;
    sanctum.castShadow = true;
    temple.add(sanctum);
    const shikhara = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.2, 4), tileRoofMat);
    shikhara.rotation.y = Math.PI / 4;
    shikhara.position.y = 3.6;
    temple.add(shikhara);
    const tFlag = createBhagwaFlag(animatedFlags, goldMat, 0.65);
    tFlag.position.set(2.4, 1.0, 2.2);
    temple.add(tFlag);
    group.add(temple);
    colliders.push({ x: tx, z: tz, halfW: 1.9, halfD: 1.9, topY: ty + 4.5 });
  }

  // Military Camp Tents at hub.camp
  [
    [-3.5, -2.5],
    [-3.5, 2.8],
  ].forEach(([ox, oz]) => {
    const mx = hub.camp.x + ox;
    const mz = hub.camp.z + oz;
    const my = getOpenWorldGroundHeight(mx, mz);
    const tent = new THREE.Group();
    tent.position.set(mx, my, mz);
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(2.0, 2.0, 4),
      new THREE.MeshStandardMaterial({ color: 0xe6dac5, roughness: 0.9 })
    );
    canopy.rotation.y = Math.PI / 4;
    canopy.position.y = 1.5;
    tent.add(canopy);
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.8, 2.5),
      new THREE.MeshStandardMaterial({ color: 0xc26528, roughness: 0.88 })
    );
    base.position.y = 0.4;
    tent.add(base);
    group.add(tent);
    colliders.push({ x: mx, z: mz, halfW: 1.3, halfD: 1.3, topY: my + 2.2 });
  });

  // Stables at hub.stable
  {
    const sx = hub.stable.x + 3.0;
    const sz = hub.stable.z;
    const sy = getOpenWorldGroundHeight(sx, sz);
    const stable = new THREE.Group();
    stable.position.set(sx, sy, sz);
    const sRoof = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.3, 4.4), thatchMat);
    sRoof.position.y = 2.9;
    stable.add(sRoof);
    [
      [-2.6, -1.8],
      [2.6, -1.8],
      [-2.6, 1.8],
      [2.6, 1.8],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.9, 6), woodMat);
      post.position.set(px, 1.45, pz);
      stable.add(post);
    });
    group.add(stable);
  }

  // Farms, Cattle Shed & Bullock Cart at hub.farms
  {
    const fx = hub.farms.x;
    const fz = hub.farms.z;
    const fy = getOpenWorldGroundHeight(fx, fz);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.16, 3.2), soilMat);
    bed.position.set(fx + 3.5, fy + 0.08, fz - 2.5);
    group.add(bed);
    for (let r = -1.6; r <= 1.6; r += 0.8) {
      const crop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.5, 2.6), cropGreenMat);
      crop.position.set(fx + 3.5 + r, fy + 0.35, fz - 2.5);
      group.add(crop);
    }

    // Bullock cart
    const cx = fx - 3.0;
    const cz = fz + 2.0;
    const cy = getOpenWorldGroundHeight(cx, cz);
    const cart = new THREE.Group();
    cart.position.set(cx, cy, cz);
    const cBed = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 2.2), woodMat);
    cBed.position.y = 0.68;
    cart.add(cBed);
    [-0.78, 0.78].forEach((wx) => {
      const wh = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 6, 10), woodMat);
      wh.rotation.y = Math.PI / 2;
      wh.position.set(wx, 0.54, 0);
      cart.add(wh);
    });
    group.add(cart);
    colliders.push({ x: cx, z: cz, halfW: 1.0, halfD: 1.3, topY: cy + 1.2 });

    // Cattle Shed & Village Oxen/Cows beside Farms
    const csX = fx + 4.5;
    const csZ = fz + 3.5;
    const csY = getOpenWorldGroundHeight(csX, csZ);
    const shed = new THREE.Group();
    shed.position.set(csX, csY, csZ);
    const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 3.0), thatchMat);
    shedRoof.position.y = 2.2;
    shed.add(shedRoof);
    [-1.9, 1.9].forEach((px) => {
      [-1.2, 1.2].forEach((pz) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.2, 6), woodMat);
        post.position.set(px, 1.1, pz);
        shed.add(post);
      });
    });
    const cowMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.85 });
    [-0.9, 0.9].forEach((ox) => {
      const cowBody = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.72, 1.3), cowMat);
      cowBody.position.set(ox, 0.78, 0);
      shed.add(cowBody);
      const cowHead = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.45), cowMat);
      cowHead.position.set(ox, 0.95, 0.75);
      shed.add(cowHead);
    });
    group.add(shed);
    colliders.push({ x: csX, z: csZ, halfW: 2.1, halfD: 1.4, topY: csY + 2.2 });
  }
}

function createBhagwaFlag(
  animatedFlags: THREE.Mesh[],
  goldMat: THREE.Material,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * scale, 0.08 * scale, 5.2 * scale, 8), goldMat);
  pole.position.y = 2.6 * scale;
  g.add(pole);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14 * scale, 8, 8), goldMat);
  finial.position.y = 5.25 * scale;
  g.add(finial);

  const flagGeo = new THREE.PlaneGeometry(2.4 * scale, 1.3 * scale, 8, 2);
  flagGeo.translate(1.2 * scale, 0, 0);
  const flagMat = new THREE.MeshStandardMaterial({
    map: createBhagwaFlagTexture(),
    side: THREE.DoubleSide,
    roughness: 0.7,
  });
  const flag = new THREE.Mesh(flagGeo, flagMat);
  flag.position.set(0, 4.4 * scale, 0);
  g.add(flag);
  animatedFlags.push(flag);

  return g;
}
