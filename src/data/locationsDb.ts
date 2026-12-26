import { Language, NavInstructionType, RegionId } from '../types/game';
import { REGIONS } from './worldLocations';

export type LocationCategory =
  | 'fort'
  | 'city'
  | 'village'
  | 'port'
  | 'market'
  | 'temple'
  | 'camp'
  | 'stable';

export interface WorldLocationEntry {
  id: string;
  regionId: RegionId;
  category: LocationCategory;
  name: Record<Language, string>;
  description: Record<Language, string>;
  worldX: number;
  worldZ: number;
  mapX: number; // 0-100 consistent projection from worldX
  mapY: number; // 0-100 consistent projection from worldZ
  missionHint?: string;
}

export interface RoadNode {
  id: string;
  x: number;
  z: number;
  neighbors: string[];
  isFortInterior?: boolean;
}

export interface HubWorldLayout {
  regionId: RegionId;
  fort: { x: number; z: number; radius: number; wallH: number; plateauY: number };
  village: { x: number; z: number };
  market: { x: number; z: number };
  temple: { x: number; z: number };
  camp: { x: number; z: number };
  stable: { x: number; z: number };
  blacksmith: { x: number; z: number };
  farms: { x: number; z: number };
}

export const WORLD_MIN_X = -280;
export const WORLD_MAX_X = 180;
export const WORLD_MIN_Z = -260;
export const WORLD_MAX_Z = 260;

export function worldToMapPercent(wx: number, wz: number): { x: number; y: number } {
  const x = Math.max(4, Math.min(96, ((wx - WORLD_MIN_X) / (WORLD_MAX_X - WORLD_MIN_X)) * 100));
  const y = Math.max(4, Math.min(96, ((wz - WORLD_MIN_Z) / (WORLD_MAX_Z - WORLD_MIN_Z)) * 100));
  return { x, y };
}

// Single Consistent Open-World Coordinate System for all 8 Maharashtra hubs
export const OPEN_WORLD_HUBS: Record<RegionId, HubWorldLayout> = {
  shivneri: {
    regionId: 'shivneri',
    fort: { x: 20, z: -222, radius: 21, wallH: 5.5, plateauY: 6.2 },
    village: { x: 16, z: -168 },
    market: { x: 28, z: -170 },
    temple: { x: 4, z: -174 },
    camp: { x: -4, z: -160 },
    stable: { x: 24, z: -186 },
    blacksmith: { x: 10, z: -158 },
    farms: { x: 32, z: -156 },
  },
  pune: {
    regionId: 'pune',
    fort: { x: 124, z: -84, radius: 20, wallH: 4.5, plateauY: 2.0 },
    village: { x: 88, z: -60 },
    market: { x: 100, z: -62 },
    temple: { x: 76, z: -66 },
    camp: { x: 104, z: -48 },
    stable: { x: 108, z: -76 },
    blacksmith: { x: 84, z: -48 },
    farms: { x: 74, z: -48 },
  },
  rajgad: {
    regionId: 'rajgad',
    fort: { x: 44, z: 38, radius: 23, wallH: 6.0, plateauY: 6.5 },
    village: { x: 4, z: 12 }, // Open-world starting hub: Gunjavane Village
    market: { x: 16, z: 14 },
    temple: { x: -8, z: 6 },
    camp: { x: -10, z: 22 },
    stable: { x: 18, z: 26 },
    blacksmith: { x: 6, z: 24 },
    farms: { x: -4, z: -2 },
  },
  torna: {
    regionId: 'torna',
    fort: { x: -48, z: 102, radius: 22, wallH: 6.0, plateauY: 7.2 },
    village: { x: -16, z: 66 }, // Velhe Village
    market: { x: -4, z: 68 },
    temple: { x: -28, z: 60 },
    camp: { x: -28, z: 76 },
    stable: { x: -28, z: 84 },
    blacksmith: { x: -10, z: 78 },
    farms: { x: -6, z: 54 },
  },
  raigad: {
    regionId: 'raigad',
    fort: { x: -144, z: 28, radius: 24, wallH: 6.2, plateauY: 7.5 },
    village: { x: -98, z: 52 }, // Pachad Village
    market: { x: -86, z: 50 },
    temple: { x: -110, z: 44 },
    camp: { x: -112, z: 62 },
    stable: { x: -118, z: 46 },
    blacksmith: { x: -92, z: 62 },
    farms: { x: -86, z: 38 },
  },
  pratapgad: {
    regionId: 'pratapgad',
    fort: { x: -114, z: 148, radius: 22, wallH: 5.8, plateauY: 6.4 },
    village: { x: -74, z: 136 },
    market: { x: -62, z: 138 },
    temple: { x: -84, z: 130 },
    camp: { x: -84, z: 148 },
    stable: { x: -88, z: 150 },
    blacksmith: { x: -66, z: 150 },
    farms: { x: -64, z: 124 },
  },
  panhala: {
    regionId: 'panhala',
    fort: { x: 56, z: 220, radius: 22, wallH: 5.5, plateauY: 6.0 },
    village: { x: 46, z: 174 },
    market: { x: 58, z: 174 },
    temple: { x: 34, z: 170 },
    camp: { x: 34, z: 186 },
    stable: { x: 48, z: 192 },
    blacksmith: { x: 42, z: 188 },
    farms: { x: 66, z: 164 },
  },
  sindhudurg: {
    regionId: 'sindhudurg',
    fort: { x: -246, z: 212, radius: 21, wallH: 5.2, plateauY: 1.5 },
    village: { x: -180, z: 204 }, // Malvan Coastal Village
    market: { x: -168, z: 204 },
    temple: { x: -188, z: 194 },
    camp: { x: -176, z: 216 },
    stable: { x: -192, z: 212 },
    blacksmith: { x: -164, z: 214 },
    farms: { x: -160, z: 192 },
  },
};

// Build connected walkable road graph spanning every hub & mountain pass
function buildOpenWorldRoadNodes(): RoadNode[] {
  const nodes = new Map<string, RoadNode>();
  const addNode = (id: string, x: number, z: number, isFortInterior = false) => {
    if (!nodes.has(id)) {
      nodes.set(id, { id, x, z, neighbors: [], isFortInterior });
    }
  };
  const connect = (a: string, b: string) => {
    const na = nodes.get(a);
    const nb = nodes.get(b);
    if (!na || !nb) return;
    if (!na.neighbors.includes(b)) na.neighbors.push(b);
    if (!nb.neighbors.includes(a)) nb.neighbors.push(a);
  };

  // Per-hub local street & fort approach network (south gate entry avoids walls)
  (Object.keys(OPEN_WORLD_HUBS) as RegionId[]).forEach((rid) => {
    const h = OPEN_WORLD_HUBS[rid];
    const vId = `${rid}_village`;
    const mId = `${rid}_market`;
    const tId = `${rid}_temple`;
    const cId = `${rid}_camp`;
    const sId = `${rid}_stable`;
    const bId = `${rid}_smith`;
    const fId = `${rid}_farms`;
    const gId = `${rid}_gate`;
    const fortId = `${rid}_fort`;

    addNode(vId, h.village.x, h.village.z);
    addNode(mId, h.market.x, h.market.z);
    addNode(tId, h.temple.x, h.temple.z);
    addNode(cId, h.camp.x, h.camp.z);
    addNode(sId, h.stable.x, h.stable.z);
    addNode(bId, h.blacksmith.x, h.blacksmith.z);
    addNode(fId, h.farms.x, h.farms.z);

    // Sindhudurg gate sits on the East side facing Malvan causeway; all hill forts open South (+Z)
    if (rid === 'sindhudurg') {
      addNode(gId, h.fort.x + h.fort.radius + 7, h.fort.z);
      addNode(fortId, h.fort.x, h.fort.z, true);
    } else {
      addNode(gId, h.fort.x, h.fort.z + h.fort.radius + 7);
      addNode(fortId, h.fort.x, h.fort.z, true);
    }

    connect(vId, mId);
    connect(vId, tId);
    connect(vId, cId);
    connect(vId, bId);
    connect(mId, fId);
    connect(mId, sId);
    connect(bId, sId);
    connect(sId, gId);
    connect(vId, sId);
    connect(gId, fortId);
  });

  // Regional Sahyadri Highway & Mountain Pass Connectors
  // 1. Shivneri <-> Pune via Chakan Pass & Mutha Bridge
  addNode('pass_chakan', 56, -124);
  connect('shivneri_village', 'pass_chakan');
  connect('shivneri_farms', 'pass_chakan');
  connect('pass_chakan', 'pune_temple');
  connect('pass_chakan', 'pune_village');

  // 2. Pune <-> Rajgad (Gunjavane Village) via Saswad Valley & River Bridge
  addNode('pass_saswad', 50, -32);
  connect('pune_farms', 'pass_saswad');
  connect('pune_village', 'pass_saswad');
  connect('pass_saswad', 'rajgad_farms');
  connect('pass_saswad', 'rajgad_village');

  // 3. Rajgad (Gunjavane) <-> Torna (Velhe Village)
  addNode('pass_gunjavane_velhe', -4, 42);
  connect('rajgad_village', 'pass_gunjavane_velhe');
  connect('rajgad_camp', 'pass_gunjavane_velhe');
  connect('rajgad_stable', 'pass_gunjavane_velhe');
  connect('pass_gunjavane_velhe', 'torna_farms');
  connect('pass_gunjavane_velhe', 'torna_village');

  // 4. Rajgad <-> Raigad (Pachad Village) via Western Ghats
  addNode('pass_sahyadri_west', -52, 30);
  connect('rajgad_temple', 'pass_sahyadri_west');
  connect('rajgad_camp', 'pass_sahyadri_west');
  connect('pass_sahyadri_west', 'raigad_farms');
  connect('pass_sahyadri_west', 'raigad_market');

  // 5. Raigad (Pachad) <-> Torna (Velhe)
  addNode('pass_pachad_velhe', -56, 60);
  connect('raigad_market', 'pass_pachad_velhe');
  connect('pass_pachad_velhe', 'torna_temple');

  // 6. Torna <-> Pratapgad (Par & Javali Valley)
  addNode('pass_javali', -44, 134);
  connect('torna_gate', 'pass_javali');
  connect('torna_camp', 'pass_javali');
  connect('pass_javali', 'pratapgad_market');
  connect('pass_javali', 'pratapgad_farms');

  // 7. Raigad <-> Pratapgad via Western Forest Trail
  addNode('pass_konkan_north', -106, 98);
  connect('raigad_camp', 'pass_konkan_north');
  connect('pass_konkan_north', 'pratapgad_temple');

  // 8. Torna / Rajgad <-> Panhala via Krishna Valley Bridge
  addNode('pass_krishna_north', 22, 118);
  addNode('pass_krishna_south', 38, 148);
  connect('torna_market', 'pass_krishna_north');
  connect('rajgad_gate', 'pass_krishna_north');
  connect('pass_krishna_north', 'pass_krishna_south');
  connect('pass_krishna_south', 'panhala_farms');
  connect('pass_krishna_south', 'panhala_temple');

  // 9. Pratapgad <-> Panhala Southern Ridge Road
  addNode('pass_kolhapur', -14, 166);
  connect('pratapgad_market', 'pass_kolhapur');
  connect('pass_kolhapur', 'panhala_temple');

  // 10. Pratapgad <-> Sindhudurg (Malvan Coastal Village, Port Harbor & Sea Causeway Bridge)
  addNode('pass_konkan_south', -126, 184);
  addNode('malvan_causeway_east', -208, 212);
  addNode('sindhudurg_port', -194, 224);
  connect('pratapgad_camp', 'pass_konkan_south');
  connect('pratapgad_temple', 'pass_konkan_south');
  connect('pass_konkan_south', 'sindhudurg_farms');
  connect('pass_konkan_south', 'sindhudurg_village');
  connect('sindhudurg_stable', 'malvan_causeway_east');
  connect('sindhudurg_village', 'sindhudurg_port');
  connect('sindhudurg_camp', 'sindhudurg_port');
  connect('sindhudurg_port', 'malvan_causeway_east');
  connect('malvan_causeway_east', 'sindhudurg_gate');

  return Array.from(nodes.values());
}

export const OPEN_WORLD_ROAD_NODES: RoadNode[] = buildOpenWorldRoadNodes();

const VILLAGE_NAMES: Record<RegionId, { en: string; mr: string; hi: string; desc: string }> = {
  shivneri: {
    en: 'Junnar Foothill Village',
    mr: 'जुन्नर पायथ्याचे गाव',
    hi: 'जुन्नर तलहटी गाँव',
    desc: 'Historic farming settlement along the road below Shivneri Fort.',
  },
  pune: {
    en: 'Kasba Peth Village',
    mr: 'कसबा पेठ गाव',
    hi: 'कसबा पेठ गाँव',
    desc: 'Restored agricultural and civic settlement beside the Mutha River.',
  },
  torna: {
    en: 'Velhe Village',
    mr: 'वेल्हे गाव',
    hi: 'वेल्हे गाँव',
    desc: 'Mountain valley village along the climb toward Torna Fort.',
  },
  rajgad: {
    en: 'Gunjavane Village',
    mr: 'गुंजवणे गाव',
    hi: 'गुंजवणे गाँव',
    desc: 'Loyal Mavala settlement beneath Rajgad with crossroads to all of Swarajya.',
  },
  pratapgad: {
    en: 'Par & Javali Village',
    mr: 'पार व जावळी गाव',
    hi: 'पार और जावली गाँव',
    desc: 'Forested valley village guarding the pass below Pratapgad.',
  },
  panhala: {
    en: 'Panhala Foothill Hamlet',
    mr: 'पन्हाळा पायथ्याची वस्ती',
    hi: 'पन्हाला तलहटी बस्ती',
    desc: 'Southern Sahyadri village on the road to Panhala & Pawan Khind.',
  },
  raigad: {
    en: 'Pachad Royal Village',
    mr: 'पाचाड गाव',
    hi: 'पाचाड गाँव',
    desc: 'Historic base settlement below Raigad Fort.',
  },
  sindhudurg: {
    en: 'Malvan Coastal Village',
    mr: 'मालवण किनारपट्टी गाव',
    hi: 'मालवण तटीय गाँव',
    desc: 'Konkan fishing & maritime craft village linked to Sindhudurg by causeway.',
  },
};

export function buildLocationsDatabase(): WorldLocationEntry[] {
  const list: WorldLocationEntry[] = [];

  (Object.keys(REGIONS) as RegionId[]).forEach((rid) => {
    const reg = REGIONS[rid];
    const hub = OPEN_WORLD_HUBS[rid];
    const vInfo = VILLAGE_NAMES[rid];
    const shortVillage = vInfo.en.split(' ')[0];

    const addEntry = (
      id: string,
      category: LocationCategory,
      name: Record<Language, string>,
      description: Record<Language, string>,
      wx: number,
      wz: number,
      missionHint?: string
    ) => {
      const m = worldToMapPercent(wx, wz);
      list.push({
        id,
        regionId: rid,
        category,
        name,
        description,
        worldX: wx,
        worldZ: wz,
        mapX: m.x,
        mapY: m.y,
        missionHint,
      });
    };

    // 1. Fort
    addEntry(
      `loc_${rid}_fort`,
      'fort',
      reg.name,
      reg.subtitle,
      hub.fort.x,
      hub.fort.z,
      'Fort Exploration & Campaign'
    );

    // 2. Village
    addEntry(
      `loc_${rid}_village`,
      'village',
      { en: vInfo.en, mr: vInfo.mr, hi: vInfo.hi },
      {
        en: vInfo.desc,
        mr: `${reg.name.mr} परिसरातील पारंपरिक मराठी गाव व शेतकरी वस्ती.`,
        hi: `${reg.name.hi} के पास पारंपरिक मराठी गाँव और किसान बस्ती।`,
      },
      hub.village.x,
      hub.village.z,
      'Village Side Missions'
    );

    // 3. Market
    addEntry(
      `loc_${rid}_market`,
      'market',
      {
        en: `${shortVillage} Bazaar`,
        mr: `${reg.name.mr} बाजारपेठ`,
        hi: `${reg.name.hi} बाज़ार`,
      },
      {
        en: 'Rural marketplace with grain merchants, pottery stalls, and supply carts.',
        mr: 'धान्य, भाजीपाला व पारंपरिक वस्तूंची ग्रामीण बाजारपेठ.',
        hi: 'अनाज, मिट्टी के बर्तन और वस्त्रों का ग्रामीण बाज़ार।',
      },
      hub.market.x,
      hub.market.z
    );

    // 4. Temple
    addEntry(
      `loc_${rid}_temple`,
      'temple',
      {
        en: `${shortVillage} Mandir`,
        mr: `${reg.name.mr} मंदिर`,
        hi: `${reg.name.hi} मंदिर`,
      },
      {
        en: 'Stone village temple with Deepstambh lamp pillar and community plaza.',
        mr: 'दगडी दीपमाळ व सभागृह असलेले ग्रामदैवत मंदिर.',
        hi: 'पत्थर के दीपस्तंभ वाला ग्राम मंदिर।',
      },
      hub.temple.x,
      hub.temple.z
    );

    // 5. Military Camp
    addEntry(
      `loc_${rid}_camp`,
      'camp',
      {
        en: `${shortVillage} Mavala Camp`,
        mr: `${reg.name.mr} मावळा छावणी`,
        hi: `${reg.name.hi} मावला शिविर`,
      },
      {
        en: 'Maratha patrol outpost with watch tents, dispatches, and soldiers.',
        mr: 'गस्त घालणारे मावळे सैनिक व संदेशवाहक छावणी.',
        hi: 'गश्ती मराठा सैनिकों और संदेशवाहकों की सैन्य चौकी।',
      },
      hub.camp.x,
      hub.camp.z,
      'Soldier Dispatches'
    );

    // 6. Horse Stables
    addEntry(
      `loc_${rid}_stable`,
      'stable',
      {
        en: `${shortVillage} Horse Stables`,
        mr: `${reg.name.mr} अश्वशाळा`,
        hi: `${reg.name.hi} अश्वशाला`,
      },
      {
        en: 'Bhimthadi warhorse stables beside the road.',
        mr: 'रस्त्याकडील भीमथडी घोड्यांचा तबेला.',
        hi: 'सड़क किनारे भीमथड़ी घोड़ों का अस्तबल।',
      },
      hub.stable.x,
      hub.stable.z
    );
  });

  // Regional City & Coastal Naval Port Entries
  const puneHub = OPEN_WORLD_HUBS.pune;
  const puneM = worldToMapPercent(puneHub.village.x + 6, puneHub.village.z + 2);
  list.push({
    id: 'loc_pune_city',
    regionId: 'pune',
    category: 'city',
    name: { en: 'Pune Kasba City', mr: 'पुणे कसबा नगर', hi: 'पुणे कसबा नगर' },
    description: {
      en: 'Historic civic capital center with Lal Mahal courts, merchant lanes, and river bridges.',
      mr: 'लाल महाल परिसर, बाजारपेठ व नदी पुलांनी जोडलेले ऐतिहासिक पुणे नगर.',
      hi: 'लाल महल परिसर, बाज़ार और नदी पुलों से जुड़ा ऐतिहासिक पुणे नगर।',
    },
    worldX: puneHub.village.x + 6,
    worldZ: puneHub.village.z + 2,
    mapX: puneM.x,
    mapY: puneM.y,
    missionHint: 'City Governance & Trade',
  });

  const malvanPortM = worldToMapPercent(-194, 224);
  list.push({
    id: 'loc_sindhudurg_port',
    regionId: 'sindhudurg',
    category: 'port',
    name: { en: 'Malvan Naval Port', mr: 'मालवण आरमार बंदर', hi: 'मालवण नौसेना बंदरगाह' },
    description: {
      en: 'Coastal Konkan harbor docking Maratha Gurab & Galbat ships beside the Sindhudurg sea causeway.',
      mr: 'सिंधुदुर्ग सागरी मार्गाशेजारील मराठा आरमाराचे मालवण बंदर.',
      hi: 'सिंधुदुर्ग समुद्री मार्ग के पास मराठा नौसेना का मालवण बंदरगाह।',
    },
    worldX: -194,
    worldZ: 224,
    mapX: malvanPortM.x,
    mapY: malvanPortM.y,
    missionHint: 'Naval Fleet & Sea Trade',
  });

  return list;
}

export const LOCATIONS_DATABASE: WorldLocationEntry[] = buildLocationsDatabase();

// A* walkable-path pathfinder over the unified Maharashtra road graph
export function computeWalkableRoute(
  startX: number,
  startZ: number,
  goalX: number,
  goalZ: number
): { x: number; z: number }[] {
  const nodes = OPEN_WORLD_ROAD_NODES;
  const nodeMap = new Map<string, RoadNode>();
  nodes.forEach((n) => nodeMap.set(n.id, n));

  const findNearestAccessibleNode = (px: number, pz: number, allowInterior: boolean): RoadNode => {
    let best = nodes[0];
    let bestDist = Infinity;
    for (const n of nodes) {
      if (!allowInterior && n.isFortInterior) continue;
      const d = Math.hypot(n.x - px, n.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = n;
      }
    }
    return best;
  };

  // If player is actually standing inside a fort (< 23m from center), allow starting from fort interior node
  let nearFort = false;
  for (const h of Object.values(OPEN_WORLD_HUBS)) {
    if (Math.hypot(startX - h.fort.x, startZ - h.fort.z) < h.fort.radius + 1) {
      nearFort = true;
      break;
    }
  }

  const startNode = findNearestAccessibleNode(startX, startZ, nearFort);
  const goalNode = findNearestAccessibleNode(goalX, goalZ, true);

  if (startNode.id === goalNode.id) {
    return [{ x: goalX, z: goalZ }];
  }

  const open = new Set<string>([startNode.id]);
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>();
  const fScore = new Map<string, number>();

  nodes.forEach((n) => {
    gScore.set(n.id, Infinity);
    fScore.set(n.id, Infinity);
  });
  gScore.set(startNode.id, 0);
  fScore.set(startNode.id, Math.hypot(goalNode.x - startNode.x, goalNode.z - startNode.z));

  while (open.size > 0) {
    let currentId = '';
    let lowestF = Infinity;
    for (const id of open) {
      const f = fScore.get(id) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        currentId = id;
      }
    }

    if (currentId === goalNode.id) {
      const path: { x: number; z: number }[] = [];
      let curr: string | undefined = currentId;
      while (curr) {
        const n = nodeMap.get(curr)!;
        path.unshift({ x: n.x, z: n.z });
        curr = cameFrom.get(curr);
      }
      const last = path[path.length - 1];
      if (!last || Math.hypot(last.x - goalX, last.z - goalZ) > 2.0) {
        path.push({ x: goalX, z: goalZ });
      }
      return path;
    }

    open.delete(currentId);
    const current = nodeMap.get(currentId)!;

    for (const neighborId of current.neighbors) {
      const neighbor = nodeMap.get(neighborId);
      if (!neighbor) continue;
      const tentativeG =
        (gScore.get(currentId) ?? Infinity) +
        Math.hypot(neighbor.x - current.x, neighbor.z - current.z);
      if (tentativeG < (gScore.get(neighborId) ?? Infinity)) {
        cameFrom.set(neighborId, currentId);
        gScore.set(neighborId, tentativeG);
        fScore.set(
          neighborId,
          tentativeG + Math.hypot(goalNode.x - neighbor.x, goalNode.z - neighbor.z)
        );
        open.add(neighborId);
      }
    }
  }

  return [{ x: goalX, z: goalZ }];
}

export interface RouteNavigationAnalysis {
  remainingDistance: number;
  etaSeconds: number;
  turnInstruction: NavInstructionType;
  distanceToNextTurn: number;
  offRouteDistance: number;
}

function pointSegDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 0.001) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

export function analyzeNavigationRoute(
  playerX: number,
  playerZ: number,
  routePoints: { x: number; z: number }[],
  waypointIndex: number,
  speedMps: number,
  destCategory: LocationCategory
): RouteNavigationAnalysis {
  if (routePoints.length === 0) {
    return {
      remainingDistance: 0,
      etaSeconds: 0,
      turnInstruction: 'arrived',
      distanceToNextTurn: 0,
      offRouteDistance: 0,
    };
  }

  const idx = Math.max(0, Math.min(routePoints.length - 1, waypointIndex));
  const wp = routePoints[idx];
  let remainingDistance = Math.hypot(wp.x - playerX, wp.z - playerZ);
  for (let i = idx; i < routePoints.length - 1; i++) {
    remainingDistance += Math.hypot(
      routePoints[i + 1].x - routePoints[i].x,
      routePoints[i + 1].z - routePoints[i].z
    );
  }

  let offRouteDistance = Math.hypot(wp.x - playerX, wp.z - playerZ);
  if (idx > 0) {
    offRouteDistance = Math.min(
      offRouteDistance,
      pointSegDist(
        playerX,
        playerZ,
        routePoints[idx - 1].x,
        routePoints[idx - 1].z,
        wp.x,
        wp.z
      )
    );
  }
  if (idx < routePoints.length - 1) {
    offRouteDistance = Math.min(
      offRouteDistance,
      pointSegDist(
        playerX,
        playerZ,
        wp.x,
        wp.z,
        routePoints[idx + 1].x,
        routePoints[idx + 1].z
      )
    );
  }

  const effectiveSpeed = Math.max(4.5, speedMps);
  const etaSeconds = Math.max(1, Math.round(remainingDistance / effectiveSpeed));
  const distToWp = Math.hypot(wp.x - playerX, wp.z - playerZ);

  let turnInstruction: NavInstructionType = 'straight';

  if (remainingDistance <= 6.2) {
    turnInstruction = 'arrived';
  } else if (
    (playerX < -195 && playerX > -235 && Math.abs(playerZ - 212) < 16) ||
    (Math.abs(wp.x - -208) < 14 && Math.abs(wp.z - 212) < 14)
  ) {
    turnInstruction = 'bridge';
  } else if (destCategory === 'fort' && remainingDistance < 28) {
    turnInstruction = 'enter_fort';
  } else if (idx < routePoints.length - 1 && distToWp < 32) {
    const seg1x = wp.x - playerX;
    const seg1z = wp.z - playerZ;
    const nextWp = routePoints[idx + 1];
    const seg2x = nextWp.x - wp.x;
    const seg2z = nextWp.z - wp.z;
    const l1 = Math.hypot(seg1x, seg1z) || 1;
    const l2 = Math.hypot(seg2x, seg2z) || 1;
    const dot = (seg1x * seg2x + seg1z * seg2z) / (l1 * l2);
    // In Three.js XZ (x right, -z forward): cross > 0 indicates left turn, cross < 0 indicates right turn
    const cross = (seg1x * seg2z - seg1z * seg2x) / (l1 * l2);
    if (dot < 0.84) {
      turnInstruction = cross < 0 ? 'left' : 'right';
    } else {
      turnInstruction = 'straight';
    }
  } else if (remainingDistance > 60) {
    turnInstruction = 'mountain';
  }

  return {
    remainingDistance: Math.round(remainingDistance),
    etaSeconds,
    turnInstruction,
    distanceToNextTurn: Math.round(distToWp),
    offRouteDistance,
  };
}
