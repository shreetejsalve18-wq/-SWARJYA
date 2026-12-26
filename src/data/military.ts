import {
  ArmyDivision,
  ArmyFormation,
  CommanderDef,
  DiplomaticRelation,
  GamePlayMode,
  HistoricalEra,
  KingdomId,
  KingdomState,
  Language,
  StrategyWorldState,
  TerritoryState,
  TreatyType,
  UnitClassDef,
  UnitType,
} from '../types/game';
import { KINGDOM_BASE_DEFS, SUBCONTINENT_NODES } from './subcontinent';

export const UNIT_CLASSES: Record<UnitType, UnitClassDef> = {
  mavla_infantry: {
    type: 'mavla_infantry',
    name: { en: 'Mavla Mountain Infantry', mr: 'मावळा पायदळ', hi: 'मावला पहाड़ी पैदल सेना' },
    role: 'Agile mountain hill-warfare & fort assault shock troops',
    recruitCost: 110,
    upkeep: 14,
    attack: 22,
    defense: 16,
    speed: 1.25,
    moraleBase: 92,
    isNaval: false,
    terrainBonus: '+30% Mountain & Fort Terrain',
  },
  sword_fighter: {
    type: 'sword_fighter',
    name: { en: 'Talwar Swordsmen', mr: 'तलवारबाज योद्धे', hi: 'तलवारबाज़ योद्धा' },
    role: 'Close-quarters melee duelists & breach fighters',
    recruitCost: 100,
    upkeep: 12,
    attack: 24,
    defense: 14,
    speed: 1.05,
    moraleBase: 82,
    isNaval: false,
    terrainBonus: '+15% Melee Charge',
  },
  spearman: {
    type: 'spearman',
    name: { en: 'Bhala Spearmen', mr: 'भालाफेक व भालदार', hi: 'भाला सैनिक' },
    role: 'Anti-cavalry phalanx line & gateholders',
    recruitCost: 90,
    upkeep: 10,
    attack: 17,
    defense: 24,
    speed: 0.95,
    moraleBase: 80,
    isNaval: false,
    terrainBonus: '+40% vs Cavalry',
  },
  archer: {
    type: 'archer',
    name: { en: 'Bowmen & Sharpshooters', mr: 'धनुर्धर पथक', hi: 'धनुर्धर दल' },
    role: 'Long-range volleys from ramparts and hill crests',
    recruitCost: 95,
    upkeep: 11,
    attack: 21,
    defense: 9,
    speed: 1.0,
    moraleBase: 76,
    isNaval: false,
    terrainBonus: '+25% High Ground & Siege Wall Fire',
  },
  cavalry: {
    type: 'cavalry',
    name: { en: 'Bhimthadi Bargir Cavalry', mr: 'भीमथडी घोडदळ', hi: 'भीमथड़ी घुड़सवार सेना' },
    role: 'Rapid raiding, flanking, and mobile supply-line strikes',
    recruitCost: 175,
    upkeep: 22,
    attack: 29,
    defense: 17,
    speed: 1.75,
    moraleBase: 88,
    isNaval: false,
    terrainBonus: '+35% Open Plain & Flanking',
  },
  scout: {
    type: 'scout',
    name: { en: 'Bahirji Jasud Scouts', mr: 'जासूद व हेर पथक', hi: 'जासूद गुप्तचर दल' },
    role: 'Reconnaissance, pass guidance, and ambush detection',
    recruitCost: 85,
    upkeep: 9,
    attack: 13,
    defense: 11,
    speed: 1.65,
    moraleBase: 85,
    isNaval: false,
    terrainBonus: 'Reveals enemy supply & ambush routes',
  },
  fort_defender: {
    type: 'fort_defender',
    name: { en: 'Gadkari Fort Defenders', mr: 'गडकरी तटबंदी रक्षक', hi: 'गढ़करी दुर्ग रक्षक' },
    role: 'Heavy bastion garrison troops trained for siege endurance',
    recruitCost: 120,
    upkeep: 14,
    attack: 16,
    defense: 32,
    speed: 0.85,
    moraleBase: 90,
    isNaval: false,
    terrainBonus: '+45% Fort Wall Defence',
  },
  artillery: {
    type: 'artillery',
    name: { en: 'Topkhana Cannon Battery', mr: 'तोफखाना पथक', hi: 'तोपखाना टुकड़ी' },
    role: 'Heavy bronze cannon & mortar unit for wall breaches',
    recruitCost: 260,
    upkeep: 34,
    attack: 42,
    defense: 8,
    speed: 0.65,
    moraleBase: 78,
    isNaval: false,
    terrainBonus: '+50% Siege Wall Damage',
  },
  naval_unit: {
    type: 'naval_unit',
    name: { en: 'Gurab & Galbat Warships', mr: 'गुराब व गलबत आरमार', hi: 'गुराब व गलबत नौसेना' },
    role: 'Konkan coastal fleet for sea-lane patrols and port raids',
    recruitCost: 230,
    upkeep: 28,
    attack: 34,
    defense: 26,
    speed: 1.5,
    moraleBase: 88,
    isNaval: true,
    terrainBonus: 'Navigates Arabian Sea & Bay of Bengal lanes',
  },
};

export const FORMATIONS: Record<
  ArmyFormation,
  { name: Record<Language, string>; attackMult: number; defenseMult: number; summary: string }
> = {
  wedge: {
    name: { en: 'Vajra Wedge', mr: 'वज्रव्यूह', hi: 'वज्र व्यूह' },
    attackMult: 1.18,
    defenseMult: 0.94,
    summary: 'Concentrated shock breakthrough (+18% Attack, -6% Defense)',
  },
  shield_wall: {
    name: { en: 'Dhal Shield Wall', mr: 'ढाल तटबंदी व्यूह', hi: 'ढाल रक्षा व्यूह' },
    attackMult: 0.94,
    defenseMult: 1.24,
    summary: 'Interlocked infantry guard (+24% Defense, -6% Attack)',
  },
  skirmish: {
    name: { en: 'Ganimi Kava Skirmish', mr: 'गनिमी कावा फळी', hi: 'गनिमी कावा व्यूह' },
    attackMult: 1.12,
    defenseMult: 1.08,
    summary: 'Mobile mountain ambush & flanking (+12% Attack, +8% Defense)',
  },
  crescent: {
    name: { en: 'Chandra Crescent', mr: 'चंद्रकोर व्यूह', hi: 'अर्धचंद्र व्यूह' },
    attackMult: 1.15,
    defenseMult: 1.02,
    summary: 'Encircling wings for cavalry & archers (+15% Attack)',
  },
  fort_garrison: {
    name: { en: 'Bastion Stand', mr: 'बुरुज रक्षक व्यूह', hi: 'दुर्ग प्राचीर व्यूह' },
    attackMult: 1.0,
    defenseMult: 1.3,
    summary: 'Hold fort walls & gates (+30% Defense inside forts)',
  },
};

export const TREATY_LABELS: Record<
  TreatyType,
  { name: Record<Language, string>; description: string }
> = {
  military_alliance: {
    name: { en: 'Military Alliance', mr: 'सैन्य मैत्री करार', hi: 'सैन्य गठबंधन' },
    description: 'Formal strategic pact; enables joint defence & expedition requests while keeping each kingdom independent.',
  },
  mutual_defence: {
    name: { en: 'Mutual Defence Pact', mr: 'परस्पर संरक्षण करार', hi: 'पारस्परिक रक्षा समझौता' },
    description: 'Pledge to reinforce one another if attacked by hostile empires.',
  },
  trade_agreement: {
    name: { en: 'Trade Agreement', mr: 'व्यापारी करार', hi: 'व्यापार समझौता' },
    description: 'Opens merchant caravans and sea trade between capitals (+Treasury & Market Growth).',
  },
  non_aggression: {
    name: { en: 'Non-Aggression Pact', mr: 'अनाक्रमण करार', hi: 'अनाक्रमण संधि' },
    description: 'Prevents border skirmishes and stabilizes frontier villages.',
  },
  shared_enemy: {
    name: { en: 'Shared Enemy Accord', mr: 'समान शत्रू करार', hi: 'साझा शत्रु संधि' },
    description: 'Coordinate deterrence against a mutually threatening empire.',
  },
  peace_treaty: {
    name: { en: 'Peace Treaty', mr: 'शांतता तह', hi: 'शांति संधि' },
    description: 'Ends active hostilities and restores civilian trade roads.',
  },
  military_assistance: {
    name: { en: 'Request Allied Military Support', mr: 'मित्र सैन्य मदत मागणी', hi: 'मित्र सैन्य सहायता अनुरोध' },
    description: 'Ask an allied ruler to dispatch an independent expeditionary division under their own commander.',
  },
  temporary_passage: {
    name: { en: 'Temporary Military Passage', mr: 'तात्पुरता मार्ग परवाना', hi: 'अस्थायी सैन्य मार्ग अनुमति' },
    description: 'Allows armies to cross allied border roads without triggering war.',
  },
  tribute: {
    name: { en: 'Tribute / Subsidy Exchange', mr: 'खंडणी व आर्थिक साहाय्य', hi: 'नज़राना व आर्थिक सहायता' },
    description: 'Pay 450 Treasury to raise diplomatic goodwill (+18 Opinion) immediately.',
  },
};

export const INITIAL_COMMANDERS: CommanderDef[] = [
  {
    id: 'cmd_tanaji',
    name: 'Subhedar Tanaji Malusare',
    kingdomId: 'maratha',
    title: 'Mavala Strike Commander',
    commandSkill: 9,
    siegeSkill: 10,
    cavalrySkill: 6,
    loyalty: 98,
    status: 'active',
  },
  {
    id: 'cmd_hambirrao',
    name: 'Sarsenapati Hambirrao Mohite',
    kingdomId: 'maratha',
    title: 'Chief of Swarajya Cavalry',
    commandSkill: 9,
    siegeSkill: 7,
    cavalrySkill: 10,
    loyalty: 96,
    status: 'active',
  },
  {
    id: 'cmd_baji',
    name: 'Baji Prabhu Deshpande',
    kingdomId: 'maratha',
    title: 'Pass & Rearguard Hero',
    commandSkill: 9,
    siegeSkill: 8,
    cavalrySkill: 7,
    loyalty: 99,
    status: 'active',
  },
  {
    id: 'cmd_maynak',
    name: 'Maynak Bhandari',
    kingdomId: 'maratha',
    title: 'Maratha Naval Admiral',
    commandSkill: 8,
    siegeSkill: 7,
    cavalrySkill: 4,
    loyalty: 95,
    status: 'active',
  },
  {
    id: 'cmd_adil_khan',
    name: 'Rustam-e-Zaman',
    kingdomId: 'bijapur',
    title: 'Adil Shahi Sardar',
    commandSkill: 7,
    siegeSkill: 6,
    cavalrySkill: 8,
    loyalty: 72,
    status: 'active',
  },
  {
    id: 'cmd_mughal_mirza',
    name: 'Diler Khan',
    kingdomId: 'mughal',
    title: 'Mughal Deccan General',
    commandSkill: 8,
    siegeSkill: 9,
    cavalrySkill: 7,
    loyalty: 78,
    status: 'active',
  },
  {
    id: 'cmd_golconda_madanna',
    name: 'Akkanna (Golconda Commander)',
    kingdomId: 'golconda',
    title: 'Qutb Shahi General',
    commandSkill: 8,
    siegeSkill: 7,
    cavalrySkill: 7,
    loyalty: 85,
    status: 'active',
  },
  {
    id: 'cmd_rajput_durgadas',
    name: 'Veer Durgadas Rathore',
    kingdomId: 'rajput',
    title: 'Marwar Cavalry Chief',
    commandSkill: 9,
    siegeSkill: 6,
    cavalrySkill: 10,
    loyalty: 94,
    status: 'active',
  },
];

export function createInitialStrategyState(
  mode: GamePlayMode,
  era: HistoricalEra
): StrategyWorldState {
  const kingdoms = {} as Record<KingdomId, KingdomState>;
  (Object.keys(KINGDOM_BASE_DEFS) as KingdomId[]).forEach((kid) => {
    const base = KINGDOM_BASE_DEFS[kid];
    kingdoms[kid] = {
      ...base,
      name: { ...base.name },
      rulerByEra: { ...base.rulerByEra },
    };
  });

  const territories: Record<string, TerritoryState> = {};
  for (const node of SUBCONTINENT_NODES) {
    const ownerId = node.defaultOwnerByEra[era];
    territories[node.id] = {
      nodeId: node.id,
      ownerId,
      population: node.basePopulation,
      foodSupply: ownerId === 'maratha' ? 84 : 74,
      waterSupply: 80,
      roadQuality: ownerId === 'maratha' ? 78 : 68,
      marketActivity: ownerId === 'maratha' ? 76 : 70,
      safetyIndex: ownerId === 'maratha' ? 85 : 66,
      taxRate: ownerId === 'maratha' ? 14 : 20,
      satisfaction: ownerId === 'maratha' ? 86 : 65,
      publicOrder: ownerId === 'maratha' ? 88 : 70,
      garrisonLevel: Math.max(1, Math.min(5, Math.round(node.garrisonStrength / 200))),
      fortified: node.kind === 'fort',
      tradeIncome: node.baseIncome,
    };
  }

  const relations = {} as Record<KingdomId, DiplomaticRelation>;
  (Object.keys(KINGDOM_BASE_DEFS) as KingdomId[]).forEach((kid) => {
    const opinionMap: Record<KingdomId, number> = {
      maratha: 100,
      mughal: era === 1646 ? -20 : -55,
      bijapur: era === 1646 ? -35 : era === 1659 ? -65 : -30,
      golconda: era === 1674 ? 52 : 24,
      rajput: 48,
      ahom: 42,
      mysore: 18,
      travancore: 32,
      bengal: -18,
      portuguese: -22,
    };

    const atWar = (era === 1659 && kid === 'bijapur') || (era === 1674 && kid === 'mughal');
    const treaties: TreatyType[] =
      kid === 'golconda' && era === 1674
        ? ['trade_agreement', 'mutual_defence']
        : kid === 'rajput'
        ? ['non_aggression', 'trade_agreement']
        : [];

    relations[kid] = {
      kingdomId: kid,
      opinion: opinionMap[kid] ?? 0,
      activeTreaties: treaties,
      atWar,
      tradeVolume: treaties.includes('trade_agreement') ? 320 : 0,
      tributePerTurn: 0,
      alliedExpeditionActive: false,
    };
  });

  const armies: ArmyDivision[] = [
    {
      id: 'army_swarajya_1',
      name: 'Rajgad Mavala Regiment',
      ownerKingdomId: 'maratha',
      commanderId: 'cmd_tanaji',
      units: [
        { type: 'mavla_infantry', count: 140, level: 2 },
        { type: 'sword_fighter', count: 80, level: 1 },
        { type: 'archer', count: 60, level: 1 },
        { type: 'cavalry', count: 45, level: 2 },
      ],
      formation: 'skirmish',
      locationNodeId: 'sc_rajgad',
      routeNodeIds: [],
      targetNodeId: null,
      etaTurns: 0,
      supplies: 92,
      morale: 90,
      isNaval: false,
      isAlliedSupport: false,
    },
    {
      id: 'army_swarajya_2',
      name: 'Pune Bhimthadi Cavalry',
      ownerKingdomId: 'maratha',
      commanderId: 'cmd_hambirrao',
      units: [
        { type: 'cavalry', count: 110, level: 2 },
        { type: 'scout', count: 35, level: 2 },
        { type: 'spearman', count: 60, level: 1 },
      ],
      formation: 'wedge',
      locationNodeId: 'sc_pune',
      routeNodeIds: [],
      targetNodeId: null,
      etaTurns: 0,
      supplies: 88,
      morale: 88,
      isNaval: false,
      isAlliedSupport: false,
    },
    {
      id: 'navy_swarajya_1',
      name: 'Konkan Armada Squadron',
      ownerKingdomId: 'maratha',
      commanderId: 'cmd_maynak',
      units: [{ type: 'naval_unit', count: 24, level: 2 }],
      formation: 'crescent',
      locationNodeId: era === 1674 ? 'sc_sindhudurg' : 'sc_raigad',
      routeNodeIds: [],
      targetNodeId: null,
      etaTurns: 0,
      supplies: 90,
      morale: 88,
      isNaval: true,
      isAlliedSupport: false,
    },
  ];

  const wars = [];
  if (era === 1659) {
    wars.push({
      id: 'war_bijapur_1659',
      attackerId: 'bijapur' as KingdomId,
      defenderId: 'maratha' as KingdomId,
      contestedNodeId: 'sc_pratapgad',
      reason: 'Adil Shahi Expedition toward Pratapgad & Javali',
      startedTurn: 1,
      battleResolved: false,
    });
  } else if (era === 1674) {
    wars.push({
      id: 'war_mughal_1674',
      attackerId: 'mughal' as KingdomId,
      defenderId: 'maratha' as KingdomId,
      contestedNodeId: 'sc_aurangabad',
      reason: 'Deccan Frontier Campaign',
      startedTurn: 1,
      battleResolved: false,
    });
  }

  return {
    mode,
    era,
    turn: 1,
    playerKingdomId: 'maratha',
    treasury: 4800,
    foodReserve: 3400,
    horsesReserve: 620,
    ironReserve: 740,
    kingdoms,
    territories,
    relations,
    armies,
    commanders: INITIAL_COMMANDERS.map((c) => ({ ...c })),
    wars,
    pendingConquest: null,
    lastEventLog: [
      mode === 'sandbox'
        ? `Alternate-History Sandbox initialized (${era} CE). All subcontinent kingdoms, treaties, wars & conquests are open.`
        : `Historical Campaign Strategy initialized (${era} CE). Guide Swarajya across forts, diplomacy & armies.`,
    ],
  };
}
