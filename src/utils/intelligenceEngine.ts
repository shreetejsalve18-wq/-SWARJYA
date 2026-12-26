import {
  createInitialCounterIntelOfficers,
  createInitialFleets,
  createInitialSpies,
  GENERAL_ORDER_META,
  SHIP_CLASS_SPECS,
  SPY_DISGUISES,
} from '../data/intelligence';
import { computeStrategicRoute, SUBCONTINENT_NODES } from '../data/subcontinent';
import { ensureSubhedarAndCaptureState, recordTerritoryCapture } from './territoryEngine';
import {
  CounterIntelOfficer,
  EnemySpyEvent,
  GeneralOrder,
  GeneralOrderStatus,
  GeneralOrderType,
  IntelCategory,
  IntelCoverage,
  IntelReport,
  KingdomId,
  NavalFleet,
  NavalShip,
  OrderBriefing,
  PersonalSpyState,
  ShipClass,
  SpyAgent,
  SpyAlertStatus,
  SpyDisguise,
  SpyMissionType,
  StrategyWorldState,
} from '../types/game';

const SPY_NAMES = [
  'Keshavrao Naik',
  'Maloji Raje',
  'Naro Pant',
  'Tukaram Sawant',
  'Suryaji Patankar',
  'Govind Pant',
  'Yesaji Kank',
  'Ramaji Chitre',
];

const CI_NAMES = [
  'Anandrao Kotwal',
  'Bapuji Deshmukh',
  'Kondaji Watchman',
  'Nagoji Naik',
  'Trimbak Pant',
];

const ENEMY_SPY_NAMES = [
  'Qasim Mirza',
  'Rustom Khan',
  'Daud Beg',
  'Faizul Siddi',
  'Khwaja Jafar',
  'Vikram Rathore',
  'Lakshman Sen',
];

const MAX_INTEL_REPORTS = 48;
const MAX_GENERAL_ORDERS = 24;
const MAX_ENEMY_SPIES = 12;

function getKingdomTerritoryCount(state: StrategyWorldState, kingdomId: KingdomId): number {
  return Object.values(state.territories).filter((t) => t.ownerId === kingdomId).length;
}

function createBaselineIntelReports(state: StrategyWorldState): IntelReport[] {
  const reports: IntelReport[] = [];
  const marathaPower = state.kingdoms.maratha?.armyPower || 320;
  reports.push({
    id: 'intel_base_maratha',
    source: 'counter_intel',
    sourceName: 'Swarajya War Council',
    kingdomId: 'maratha',
    nodeId: 'sc_rajgad',
    category: 'military',
    summary: 'Full internal muster of Swarajya forts, divisions, and Konkan armada.',
    knownArmyPower: marathaPower,
    knownTreasury: state.treasury,
    knownFleetCount: 4,
    knownGarrison: state.territories.sc_rajgad?.garrisonLevel || 3,
    knownAllies: Object.values(state.relations)
      .filter((r) => r.activeTreaties.includes('military_alliance'))
      .map((r) => r.kingdomId),
    knownEnemies: Object.values(state.relations)
      .filter((r) => r.atWar)
      .map((r) => r.kingdomId),
    reliability: 100,
    createdTurn: state.turn,
    staleAfterTurn: state.turn + 12,
    snapshotArmyPower: marathaPower,
    snapshotTerritoryCount: getKingdomTerritoryCount(state, 'maratha'),
  });

  const bijapurPower = state.kingdoms.bijapur?.armyPower || 420;
  reports.push({
    id: 'intel_base_bijapur',
    source: 'ai_spy',
    sourceName: 'Bahirji Naik (Chief Scout)',
    kingdomId: 'bijapur',
    nodeId: 'sc_bijapur',
    category: 'military',
    summary: 'Initial scout report indicates active Adil Shahi frontier patrols near Pratapgad.',
    knownArmyPower: bijapurPower,
    knownTreasury: null,
    knownFleetCount: null,
    knownGarrison: state.territories.sc_pratapgad?.garrisonLevel || 2,
    knownAllies: [],
    knownEnemies: state.relations.bijapur?.atWar ? ['maratha'] : [],
    reliability: 74,
    createdTurn: state.turn,
    staleAfterTurn: state.turn + 4,
    snapshotArmyPower: bijapurPower,
    snapshotTerritoryCount: getKingdomTerritoryCount(state, 'bijapur'),
  });
  return reports;
}

export function ensureExtendedStrategyState(raw: StrategyWorldState): StrategyWorldState {
  const spies = Array.isArray(raw.spies) && raw.spies.length > 0 ? raw.spies : createInitialSpies();
  const counterIntelOfficers =
    Array.isArray(raw.counterIntelOfficers) && raw.counterIntelOfficers.length > 0
      ? raw.counterIntelOfficers
      : createInitialCounterIntelOfficers();
  const fleets =
    Array.isArray(raw.fleets) && raw.fleets.length > 0 ? raw.fleets : createInitialFleets();
  const intelReports =
    Array.isArray(raw.intelReports) && raw.intelReports.length > 0
      ? raw.intelReports.slice(0, MAX_INTEL_REPORTS)
      : createBaselineIntelReports(raw);
  const enemySpies = Array.isArray(raw.enemySpies) ? raw.enemySpies.slice(0, MAX_ENEMY_SPIES) : [];
  const generalOrders = Array.isArray(raw.generalOrders)
    ? raw.generalOrders.slice(0, MAX_GENERAL_ORDERS)
    : [];
  const personalSpy: PersonalSpyState = raw.personalSpy
    ? {
        active: Boolean(raw.personalSpy.active),
        disguise: raw.personalSpy.disguise || 'traveller',
        targetKingdomId: raw.personalSpy.targetKingdomId || 'bijapur',
        targetNodeId: raw.personalSpy.targetNodeId || null,
        suspicion: typeof raw.personalSpy.suspicion === 'number' ? raw.personalSpy.suspicion : 0,
        status: raw.personalSpy.status || 'hidden',
        observationsLogged:
          typeof raw.personalSpy.observationsLogged === 'number'
            ? raw.personalSpy.observationsLogged
            : 0,
        restrictedZoneWarnings:
          typeof raw.personalSpy.restrictedZoneWarnings === 'number'
            ? raw.personalSpy.restrictedZoneWarnings
            : 0,
      }
    : {
        active: false,
        disguise: 'traveller',
        targetKingdomId: 'bijapur',
        targetNodeId: 'sc_bijapur',
        suspicion: 0,
        status: 'hidden',
        observationsLogged: 0,
        restrictedZoneWarnings: 0,
      };

  return ensureSubhedarAndCaptureState({
    ...raw,
    spies,
    intelReports,
    enemySpies,
    counterIntelOfficers,
    hqSecurityLevel: typeof raw.hqSecurityLevel === 'number' ? raw.hqSecurityLevel : 68,
    generalOrders,
    fleets,
    personalSpy,
    navalIntel: raw.navalIntel ? { ...raw.navalIntel } : {},
  });
}

export function getKingdomIntelCoverage(
  stateRaw: StrategyWorldState,
  kingdomId: KingdomId
): IntelCoverage {
  const state = ensureExtendedStrategyState(stateRaw);
  if (kingdomId === state.playerKingdomId) return 'strong';

  const compromisedSpy = (state.spies || []).some(
    (s) =>
      s.targetKingdomId === kingdomId &&
      (s.status === 'compromised' || s.status === 'captured')
  );
  if (compromisedSpy) return 'compromised';

  const reports = (state.intelReports || []).filter((r) => r.kingdomId === kingdomId);
  if (reports.length === 0) return 'unknown';

  const latest = reports[0];
  const age = state.turn - latest.createdTurn;
  const currentPower = state.kingdoms[kingdomId]?.armyPower || 0;
  const currentTerritories = getKingdomTerritoryCount(state, kingdomId);
  const shifted =
    Math.abs(currentPower - latest.snapshotArmyPower) > 75 ||
    currentTerritories !== latest.snapshotTerritoryCount;

  if (age <= 2 && !shifted && latest.reliability >= 70) return 'strong';
  if (age <= 5 && latest.reliability >= 40) return 'limited';
  return 'limited';
}

export function getKingdomIntelColor(coverage: IntelCoverage): string {
  switch (coverage) {
    case 'strong':
      return '#22c55e'; // green
    case 'limited':
      return '#eab308'; // yellow
    case 'compromised':
      return '#ef4444'; // red
    default:
      return '#64748b'; // grey
  }
}

export interface KingdomIntelSnapshot {
  kingdomId: KingdomId;
  coverage: IntelCoverage;
  latestTurn: number | null;
  reliability: number;
  isStale: boolean;
  knownArmyPower: number | null;
  knownTreasury: number | null;
  knownFleetCount: number | null;
  knownAllies: KingdomId[];
  knownEnemies: KingdomId[];
  reportCount: number;
  latestSummary: string;
}

export function getKingdomIntelSummary(
  stateRaw: StrategyWorldState,
  kingdomId: KingdomId
): KingdomIntelSnapshot {
  const state = ensureExtendedStrategyState(stateRaw);
  const coverage = getKingdomIntelCoverage(state, kingdomId);

  if (kingdomId === state.playerKingdomId) {
    return {
      kingdomId,
      coverage: 'strong',
      latestTurn: state.turn,
      reliability: 100,
      isStale: false,
      knownArmyPower: state.kingdoms[kingdomId]?.armyPower || 0,
      knownTreasury: state.treasury,
      knownFleetCount: (state.fleets || []).reduce((sum, f) => sum + f.ships.length, 0),
      knownAllies: Object.values(state.relations)
        .filter((r) => r.activeTreaties.includes('military_alliance'))
        .map((r) => r.kingdomId),
      knownEnemies: Object.values(state.relations)
        .filter((r) => r.atWar)
        .map((r) => r.kingdomId),
      reportCount: (state.intelReports || []).filter((r) => r.kingdomId === kingdomId).length,
      latestSummary: 'Direct royal muster from Swarajya ministers & admirals.',
    };
  }

  const reports = (state.intelReports || []).filter((r) => r.kingdomId === kingdomId);
  if (reports.length === 0) {
    return {
      kingdomId,
      coverage,
      latestTurn: null,
      reliability: 0,
      isStale: true,
      knownArmyPower: null,
      knownTreasury: null,
      knownFleetCount: null,
      knownAllies: [],
      knownEnemies: [],
      reportCount: 0,
      latestSummary: 'No confirmed intelligence. Enter personally in disguise or dispatch an AI spy.',
    };
  }

  const latest = reports[0];
  const age = Math.max(0, state.turn - latest.createdTurn);
  const currentPower = state.kingdoms[kingdomId]?.armyPower || 0;
  const currentTerritories = getKingdomTerritoryCount(state, kingdomId);
  const worldChanged =
    Math.abs(currentPower - latest.snapshotArmyPower) > 60 ||
    currentTerritories !== latest.snapshotTerritoryCount;
  const effectiveRel = Math.max(12, latest.reliability - age * 8 - (worldChanged ? 18 : 0));
  const isStale = state.turn > latest.staleAfterTurn || worldChanged;

  const knownArmyPower = reports.find((r) => r.knownArmyPower !== null)?.knownArmyPower ?? null;
  const knownTreasury = reports.find((r) => r.knownTreasury !== null)?.knownTreasury ?? null;
  const knownFleetCount = reports.find((r) => r.knownFleetCount !== null)?.knownFleetCount ?? null;

  return {
    kingdomId,
    coverage,
    latestTurn: latest.createdTurn,
    reliability: effectiveRel,
    isStale,
    knownArmyPower,
    knownTreasury,
    knownFleetCount,
    knownAllies: latest.knownAllies,
    knownEnemies: latest.knownEnemies,
    reportCount: reports.length,
    latestSummary: isStale ? `[Outdated] ${latest.summary}` : latest.summary,
  };
}

export function updatePersonalSpyState(
  stateRaw: StrategyWorldState,
  patch: Partial<{
    active: boolean;
    disguise: SpyDisguise;
    targetKingdomId: KingdomId;
    targetNodeId: string | null;
    suspicion: number;
    status: SpyAlertStatus;
  }>
): StrategyWorldState {
  const state = ensureExtendedStrategyState(stateRaw);
  const current = state.personalSpy!;
  const nextSpy: PersonalSpyState = {
    ...current,
    ...patch,
    suspicion:
      typeof patch.suspicion === 'number'
        ? Math.max(0, Math.min(100, Math.round(patch.suspicion)))
        : current.suspicion,
  };
  return {
    ...state,
    personalSpy: nextSpy,
  };
}

export function recordPersonalSpyObservation(
  stateRaw: StrategyWorldState,
  params: {
    kingdomId: KingdomId;
    nodeId?: string | null;
    category: IntelCategory;
    detail: string;
    source?: 'personal_spy' | 'npc_rumour' | 'naval_spy';
    sourceName?: string;
    disguise?: SpyDisguise;
  }
): { next: StrategyWorldState; report: IntelReport } {
  const state = ensureExtendedStrategyState(stateRaw);
  const k = state.kingdoms[params.kingdomId];
  const nodeId = params.nodeId || k?.capitalNodeId || null;
  const disguise = params.disguise || state.personalSpy?.disguise || 'traveller';
  const bonus = SPY_DISGUISES[disguise]?.portBonus && params.category === 'naval' ? 12 : 0;
  const courtBonus =
    SPY_DISGUISES[disguise]?.courtAccess && params.category === 'political' ? 15 : 0;
  const baseRel =
    params.source === 'npc_rumour' ? 62 : params.source === 'naval_spy' ? 84 : 88;
  const reliability = Math.min(99, baseRel + bonus + courtBonus);
  const territoryCount = getKingdomTerritoryCount(state, params.kingdomId);
  const actualFleetCount = Math.max(
    1,
    Math.round(
      SUBCONTINENT_NODES.filter(
        (n) => n.hasPort && state.territories[n.id]?.ownerId === params.kingdomId
      ).length * 2
    )
  );
  const actualGarrison = nodeId ? state.territories[nodeId]?.garrisonLevel || 2 : null;
  const knownAllies: KingdomId[] =
    params.category === 'political' || params.source === 'personal_spy'
      ? Object.values(state.relations)
          .filter(
            (r) =>
              r.kingdomId !== params.kingdomId &&
              r.opinion >= 35 &&
              r.activeTreaties.includes('military_alliance')
          )
          .map((r) => r.kingdomId)
      : [];
  const knownEnemies: KingdomId[] =
    params.category === 'political' || params.source === 'personal_spy'
      ? Object.values(state.relations)
          .filter((r) => r.atWar && r.kingdomId === params.kingdomId)
          .map(() => state.playerKingdomId)
      : [];

  const report: IntelReport = {
    id: `intel_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    source: params.source || 'personal_spy',
    sourceName: params.sourceName || `Shivaji Maharaj (${SPY_DISGUISES[disguise].name.en})`,
    kingdomId: params.kingdomId,
    nodeId,
    category: params.category,
    summary: params.detail,
    knownArmyPower:
      params.category === 'military' || params.category === 'fortification'
        ? k?.armyPower ?? null
        : null,
    knownTreasury: params.category === 'economic' ? k?.treasury ?? null : null,
    knownFleetCount: params.category === 'naval' ? actualFleetCount : null,
    knownGarrison: actualGarrison,
    knownAllies,
    knownEnemies,
    reliability,
    createdTurn: state.turn,
    staleAfterTurn: state.turn + 5,
    snapshotArmyPower: k?.armyPower || 0,
    snapshotTerritoryCount: territoryCount,
  };

  const nextNavalIntel = { ...(state.navalIntel || {}) };
  if (params.category === 'naval' && nodeId) {
    nextNavalIntel[nodeId] = {
      lastScoutedTurn: state.turn,
      shipsSeen: actualFleetCount,
      portDefenses: actualGarrison && actualGarrison >= 3 ? 'Heavy Sea Bastion' : 'Light Dock Watch',
      ownerId: state.territories[nodeId]?.ownerId || params.kingdomId,
    };
  }

  return {
    report,
    next: {
      ...state,
      intelReports: [report, ...(state.intelReports || [])].slice(0, MAX_INTEL_REPORTS),
      navalIntel: nextNavalIntel,
      personalSpy: {
        ...state.personalSpy!,
        observationsLogged: (state.personalSpy?.observationsLogged || 0) + 1,
      },
      lastEventLog: [
        `Intel Logged (${k?.name.en || params.kingdomId}): ${params.detail}`,
        ...state.lastEventLog,
      ].slice(0, 12),
    },
  };
}

export function recruitAiSpy(
  stateRaw: StrategyWorldState,
  coverIdentity: SpyDisguise = 'merchant'
): { next: StrategyWorldState; ok: boolean; message: string } {
  const state = ensureExtendedStrategyState(stateRaw);
  const cost = 220;
  if (state.treasury < cost) {
    return { next: state, ok: false, message: `Need ${cost} Treasury to recruit an intelligence spy.` };
  }
  const idx = (state.spies || []).length % SPY_NAMES.length;
  const newSpy: SpyAgent = {
    id: `spy_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    name: `${SPY_NAMES[idx]} #${(state.spies || []).length + 1}`,
    coverIdentity,
    skill: 5 + ((state.spies || []).length % 4),
    loyalty: 86 + ((state.spies || []).length % 10),
    xp: 0,
    suspicion: 0,
    status: 'idle',
    targetKingdomId: null,
    targetNodeId: null,
    missionType: null,
    intelCategory: null,
    turnsRemaining: 0,
    missionsCompleted: 0,
    lastReportTurn: state.turn,
    history: [`Recruited into Swarajya Intelligence as ${SPY_DISGUISES[coverIdentity].name.en}.`],
  };
  const msg = `Recruited ${newSpy.name} (${SPY_DISGUISES[coverIdentity].name.en}).`;
  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      treasury: state.treasury - cost,
      spies: [...(state.spies || []), newSpy],
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function dispatchAiSpy(
  stateRaw: StrategyWorldState,
  spyId: string,
  targetKingdomId: KingdomId,
  missionType: SpyMissionType,
  targetNodeId?: string
): { next: StrategyWorldState; ok: boolean; message: string } {
  const state = ensureExtendedStrategyState(stateRaw);
  const spy = (state.spies || []).find((s) => s.id === spyId);
  if (!spy) return { next: state, ok: false, message: 'Spy not found.' };
  if (spy.status === 'captured') {
    return { next: state, ok: false, message: `${spy.name} is captured and cannot be deployed.` };
  }
  if (targetKingdomId === state.playerKingdomId) {
    return { next: state, ok: false, message: 'Assign foreign kingdoms for espionage missions.' };
  }
  const nodeId = targetNodeId || state.kingdoms[targetKingdomId]?.capitalNodeId || null;
  const catMap: Record<SpyMissionType, IntelCategory> = {
    observe_troops: 'military',
    scout_fort: 'fortification',
    monitor_port: 'naval',
    political_court: 'political',
    economic_trade: 'economic',
    sabotage_morale: 'military',
  };
  const turns = spy.skill >= 8 ? 1 : 2;
  const nextSpies = (state.spies || []).map((s) =>
    s.id === spyId
      ? {
          ...s,
          status: 'active' as const,
          targetKingdomId,
          targetNodeId: nodeId,
          missionType,
          intelCategory: catMap[missionType],
          turnsRemaining: turns,
          history: [
            `Dispatched to ${state.kingdoms[targetKingdomId].name.en} (${missionType.replace('_', ' ')}).`,
            ...s.history,
          ].slice(0, 8),
        }
      : s
  );
  const msg = `${spy.name} dispatched to ${state.kingdoms[targetKingdomId].name.en} (${turns} turn ETA).`;
  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      spies: nextSpies,
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function recallAiSpy(stateRaw: StrategyWorldState, spyId: string): StrategyWorldState {
  const state = ensureExtendedStrategyState(stateRaw);
  return {
    ...state,
    spies: (state.spies || []).map((s) =>
      s.id === spyId && s.status !== 'captured'
        ? {
            ...s,
            status: 'idle',
            targetKingdomId: null,
            targetNodeId: null,
            missionType: null,
            turnsRemaining: 0,
            suspicion: Math.max(0, s.suspicion - 25),
          }
        : s
    ),
  };
}

export function recruitCounterIntelOfficer(
  stateRaw: StrategyWorldState,
  assignedNodeId: string = 'sc_rajgad'
): { next: StrategyWorldState; ok: boolean; message: string } {
  const state = ensureExtendedStrategyState(stateRaw);
  const cost = 260;
  if (state.treasury < cost) {
    return { next: state, ok: false, message: `Need ${cost} Treasury to hire a counterintelligence officer.` };
  }
  const idx = (state.counterIntelOfficers || []).length % CI_NAMES.length;
  const officer: CounterIntelOfficer = {
    id: `ci_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    name: `${CI_NAMES[idx]}`,
    rank: 'Counter-Spy Inspector',
    skill: 6 + ((state.counterIntelOfficers || []).length % 4),
    assignedNodeId,
    loyalty: 94,
    capturesCount: 0,
    status: 'active',
  };
  const msg = `Assigned ${officer.name} to counterintelligence at ${SUBCONTINENT_NODES.find((n) => n.id === assignedNodeId)?.name.en || assignedNodeId}.`;
  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      treasury: state.treasury - cost,
      counterIntelOfficers: [...(state.counterIntelOfficers || []), officer],
      hqSecurityLevel: Math.min(100, (state.hqSecurityLevel || 68) + 6),
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function boostHqSecurity(
  stateRaw: StrategyWorldState
): { next: StrategyWorldState; ok: boolean; message: string } {
  const state = ensureExtendedStrategyState(stateRaw);
  const cost = 240;
  if (state.treasury < cost) {
    return { next: state, ok: false, message: `Need ${cost} Treasury to reinforce HQ & fort security.` };
  }
  const nextSec = Math.min(100, (state.hqSecurityLevel || 68) + 12);
  const msg = `Reinforced fort watch, gate checks & codebooks (HQ Security ${nextSec}%).`;
  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      treasury: state.treasury - cost,
      hqSecurityLevel: nextSec,
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function investigateEnemySpy(
  stateRaw: StrategyWorldState,
  enemySpyId: string
): { next: StrategyWorldState; ok: boolean; message: string } {
  const state = ensureExtendedStrategyState(stateRaw);
  const target = (state.enemySpies || []).find((e) => e.id === enemySpyId);
  if (!target) return { next: state, ok: false, message: 'Suspect not found.' };
  const topOfficerSkill = Math.max(
    5,
    ...(state.counterIntelOfficers || []).map((o) => o.skill)
  );
  const boost = 24 + topOfficerSkill * 3;
  const nextSusp = Math.min(100, target.suspicionFound + boost);
  const nextStatus = nextSusp >= 75 ? 'detected' : 'questioned';
  const nextEnemySpies = (state.enemySpies || []).map((e) =>
    e.id === enemySpyId
      ? {
          ...e,
          suspicionFound: nextSusp,
          status: nextStatus as EnemySpyEvent['status'],
          lastSeenNote:
            nextStatus === 'detected'
              ? `Exposed as a ${state.kingdoms[e.fromKingdomId].name.en} agent disguised as ${e.coverDisguise}!`
              : `Questioned at gate checkpoint (Suspicion ${nextSusp}%).`,
        }
      : e
  );
  const msg =
    nextStatus === 'detected'
      ? `Counterintelligence exposed ${target.spyName} (${state.kingdoms[target.fromKingdomId].name.en})!`
      : `Investigated ${target.spyName} (Suspicion raised to ${nextSusp}%).`;
  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      enemySpies: nextEnemySpies,
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function captureEnemySpy(
  stateRaw: StrategyWorldState,
  enemySpyId: string
): { next: StrategyWorldState; ok: boolean; message: string } {
  const state = ensureExtendedStrategyState(stateRaw);
  const target = (state.enemySpies || []).find((e) => e.id === enemySpyId);
  if (!target) return { next: state, ok: false, message: 'Suspect not found.' };
  if (target.status === 'captured') {
    return { next: state, ok: false, message: 'Agent already in custody.' };
  }
  const nextEnemySpies = (state.enemySpies || []).map((e) =>
    e.id === enemySpyId
      ? {
          ...e,
          status: 'captured' as const,
          suspicionFound: 100,
          lastSeenNote: `Arrested & interrogated. Confessed orders from ${state.kingdoms[e.fromKingdomId].name.en}.`,
        }
      : e
  );
  const nextOfficers = (state.counterIntelOfficers || []).map((o, idx) =>
    idx === 0 ? { ...o, capturesCount: o.capturesCount + 1 } : o
  );
  const intercepted = recordPersonalSpyObservation(
    {
      ...state,
      enemySpies: nextEnemySpies,
      counterIntelOfficers: nextOfficers,
    },
    {
      kingdomId: target.fromKingdomId,
      nodeId: target.targetNodeId,
      category: 'military',
      source: 'counter_intel' as 'personal_spy',
      sourceName: 'Counterintelligence Interrogation',
      detail: `Captured enemy spy ${target.spyName} revealed ${target.objective.replace('_', ' ')} plans from ${state.kingdoms[target.fromKingdomId].name.en}.`,
    }
  );
  intercepted.next.intelReports = (intercepted.next.intelReports || []).map((r, i) =>
    i === 0 ? { ...r, source: 'counter_intel' as const } : r
  );
  const msg = `Captured enemy spy ${target.spyName}! Extracted intelligence on ${state.kingdoms[target.fromKingdomId].name.en}.`;
  return {
    ok: true,
    message: msg,
    next: {
      ...intercepted.next,
      lastEventLog: [msg, ...intercepted.next.lastEventLog].slice(0, 12),
    },
  };
}

export function buildOrderBriefing(
  stateRaw: StrategyWorldState,
  armyId: string,
  targetNodeId: string
): OrderBriefing {
  const state = ensureExtendedStrategyState(stateRaw);
  const army = state.armies.find((a) => a.id === armyId);
  const targetNode = SUBCONTINENT_NODES.find((n) => n.id === targetNodeId);
  const ownerId = state.territories[targetNodeId]?.ownerId || state.playerKingdomId;
  const intel = getKingdomIntelSummary(state, ownerId);
  const routeIds = army
    ? computeStrategicRoute(army.locationNodeId, targetNodeId, army.isNaval)
    : [targetNodeId];
  const alliesAvailable = Object.values(state.relations).some(
    (r) => r.activeTreaties.includes('military_alliance') || r.alliedExpeditionActive
  );
  const routeNames = routeIds.map(
    (id) => SUBCONTINENT_NODES.find((n) => n.id === id)?.name.en || id
  );
  return {
    targetOwner: ownerId,
    intelConfidence: intel.coverage,
    estimatedEnemyPower:
      intel.knownArmyPower !== null
        ? `~${intel.knownArmyPower} (${intel.reliability}% rel.)`
        : 'Unknown — Send Spy first',
    terrain: targetNode?.terrain || 'mountain',
    distanceSteps: Math.max(1, routeIds.length - 1),
    routeNames,
    alliedSupportAvailable: alliesAvailable,
    supplyStatus:
      army && army.supplies >= 70
        ? `Strong (${army.supplies}%)`
        : `Moderate (${army?.supplies ?? 60}%)`,
  };
}

export function issueGeneralOrder(
  stateRaw: StrategyWorldState,
  params: {
    commanderId: string;
    armyId: string;
    orderType: GeneralOrderType;
    targetNodeId: string;
    notes?: string;
  }
): { next: StrategyWorldState; ok: boolean; message: string; order?: GeneralOrder } {
  const state = ensureExtendedStrategyState(stateRaw);
  const commander = state.commanders.find((c) => c.id === params.commanderId);
  const army = state.armies.find((a) => a.id === params.armyId);
  if (!commander) return { next: state, ok: false, message: 'Select an active general.' };
  if (!army) return { next: state, ok: false, message: 'Select an army division to command.' };
  const effectiveTargetId =
    params.orderType === 'return_capital' ? state.kingdoms[state.playerKingdomId].capitalNodeId : params.targetNodeId;
  const targetOwner = state.territories[effectiveTargetId]?.ownerId || state.playerKingdomId;
  const meta = GENERAL_ORDER_META[params.orderType];
  const briefing = buildOrderBriefing(state, army.id, effectiveTargetId);
  const totalTurnsNeeded = Math.max(meta.baseTurns, briefing.distanceSteps);

  const routeIds = computeStrategicRoute(
    army.locationNodeId,
    effectiveTargetId,
    army.isNaval
  );
  const nextRoute = routeIds.slice(1);

  const order: GeneralOrder = {
    id: `ord_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    commanderId: commander.id,
    armyId: army.id,
    orderType: params.orderType,
    targetNodeId: effectiveTargetId,
    targetKingdomId: targetOwner,
    status: 'accepted',
    issuedTurn: state.turn,
    progressTurns: 0,
    totalTurnsNeeded,
    notes: params.notes || meta.description,
    briefing,
  };

  // Replace previous active order on the same army so orders stay clean
  const filteredOrders = (state.generalOrders || []).map((o) =>
    o.armyId === army.id &&
    !['completed', 'failed', 'cancelled'].includes(o.status)
      ? { ...o, status: 'cancelled' as const }
      : o
  );

  const nextArmies = state.armies.map((a) =>
    a.id === army.id
      ? {
          ...a,
          commanderId: commander.id,
          targetNodeId: effectiveTargetId,
          routeNodeIds: nextRoute,
          etaTurns: nextRoute.length,
        }
      : a
  );

  const targetName = SUBCONTINENT_NODES.find((n) => n.id === effectiveTargetId)?.name.en || effectiveTargetId;
  const msg = `Order Accepted: ${commander.name} → ${meta.label.en} at ${targetName} (${totalTurnsNeeded} turns).`;
  return {
    ok: true,
    message: msg,
    order,
    next: {
      ...state,
      armies: nextArmies,
      generalOrders: [order, ...filteredOrders].slice(0, MAX_GENERAL_ORDERS),
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function cancelGeneralOrder(stateRaw: StrategyWorldState, orderId: string): StrategyWorldState {
  const state = ensureExtendedStrategyState(stateRaw);
  const target = (state.generalOrders || []).find((o) => o.id === orderId);
  return {
    ...state,
    generalOrders: (state.generalOrders || []).map((o) =>
      o.id === orderId ? { ...o, status: 'cancelled' as const } : o
    ),
    armies: target
      ? state.armies.map((a) =>
          a.id === target.armyId ? { ...a, targetNodeId: null, routeNodeIds: [], etaTurns: 0 } : a
        )
      : state.armies,
  };
}

export function buildShip(
  stateRaw: StrategyWorldState,
  fleetId: string,
  shipClass: ShipClass,
  customName?: string
): { next: StrategyWorldState; ok: boolean; message: string } {
  const state = ensureExtendedStrategyState(stateRaw);
  const spec = SHIP_CLASS_SPECS[shipClass];
  if (state.treasury < spec.buildCost || state.ironReserve < spec.ironCost) {
    return {
      next: state,
      ok: false,
      message: `Need ${spec.buildCost} Treasury & ${spec.ironCost} Iron to build ${spec.name.en}.`,
    };
  }
  const fleet = (state.fleets || []).find((f) => f.id === fleetId);
  if (!fleet) return { next: state, ok: false, message: 'Fleet not found.' };
  const ship: NavalShip = {
    id: `ship_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    name: customName?.trim() || `${spec.name.en} #${fleet.ships.length + 1}`,
    shipClass,
    hp: spec.hullHp,
    maxHp: spec.hullHp,
    crew: spec.crewRequired,
    guns: spec.guns,
    speedKnots: spec.speedKnots,
    status: 'docked',
  };
  const nextFleets = (state.fleets || []).map((f) =>
    f.id === fleetId
      ? {
          ...f,
          ships: [...f.ships, ship],
          sailors: Math.max(f.sailors, f.ships.reduce((s, sh) => s + sh.crew, 0) + ship.crew),
        }
      : f
  );
  const msg = `Constructed ${ship.name} (${spec.name.en}) for ${fleet.name}.`;
  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      treasury: state.treasury - spec.buildCost,
      ironReserve: state.ironReserve - spec.ironCost,
      fleets: nextFleets,
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function recruitSailors(
  stateRaw: StrategyWorldState,
  fleetId: string,
  count: number = 25
): { next: StrategyWorldState; ok: boolean; message: string } {
  const state = ensureExtendedStrategyState(stateRaw);
  const cost = count * 4;
  if (state.treasury < cost) {
    return { next: state, ok: false, message: `Need ${cost} Treasury to recruit ${count} sailors.` };
  }
  const nextFleets = (state.fleets || []).map((f) =>
    f.id === fleetId ? { ...f, sailors: f.sailors + count, morale: Math.min(100, f.morale + 4) } : f
  );
  const msg = `Recruited ${count} Konkan sailors to fleet.`;
  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      treasury: state.treasury - cost,
      fleets: nextFleets,
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function assignFleetAdmiral(
  stateRaw: StrategyWorldState,
  fleetId: string,
  commanderId: string
): StrategyWorldState {
  const state = ensureExtendedStrategyState(stateRaw);
  return {
    ...state,
    fleets: (state.fleets || []).map((f) =>
      f.id === fleetId ? { ...f, admiralId: commanderId } : f
    ),
  };
}

export function dispatchFleetMission(
  stateRaw: StrategyWorldState,
  fleetId: string,
  targetNodeId: string,
  mission: NavalFleet['mission']
): { next: StrategyWorldState; ok: boolean; message: string } {
  const state = ensureExtendedStrategyState(stateRaw);
  const fleet = (state.fleets || []).find((f) => f.id === fleetId);
  if (!fleet) return { next: state, ok: false, message: 'Fleet not found.' };
  const targetNode = SUBCONTINENT_NODES.find((n) => n.id === targetNodeId);
  if (!targetNode || !targetNode.hasPort) {
    return { next: state, ok: false, message: 'Select a coastal port or sea fort destination.' };
  }
  const routeIds = computeStrategicRoute(fleet.locationNodeId, targetNodeId, true);
  const nextRoute = routeIds.slice(1);
  const eta = Math.max(1, nextRoute.length || 1);
  const nextFleets = (state.fleets || []).map((f) =>
    f.id === fleetId
      ? {
          ...f,
          targetNodeId,
          routeNodeIds: nextRoute,
          mission,
          etaTurns: eta,
          ships: f.ships.map((s) => ({
            ...s,
            status: mission === 'port_spy' ? ('spy_mission' as const) : ('patrolling' as const),
          })),
        }
      : f
  );
  const msg = `${fleet.name} set sail for ${targetNode.name.en} (${mission.replace('_', ' ')}, ETA ${eta} turn${eta > 1 ? 's' : ''}).`;
  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      fleets: nextFleets,
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function advanceIntelligenceAndOrdersTurn(stateRaw: StrategyWorldState): StrategyWorldState {
  let state = ensureExtendedStrategyState(stateRaw);
  const logs: string[] = [];

  // 1. Advance AI Spies
  const nextSpies: SpyAgent[] = [];
  for (const spy of state.spies || []) {
    if (spy.status !== 'active' || !spy.targetKingdomId || !spy.intelCategory) {
      nextSpies.push({
        ...spy,
        suspicion: Math.max(0, spy.suspicion - 6),
      });
      continue;
    }

    const left = Math.max(0, spy.turnsRemaining - 1);
    const suspGain = Math.max(6, 22 - spy.skill * 1.4);
    const nextSusp = Math.min(100, spy.suspicion + suspGain);

    if (nextSusp >= 92) {
      logs.push(`ALERT: Spy ${spy.name} was compromised inside ${state.kingdoms[spy.targetKingdomId].name.en}!`);
      nextSpies.push({
        ...spy,
        status: 'compromised',
        suspicion: nextSusp,
        turnsRemaining: 0,
        history: [`Compromised in ${state.kingdoms[spy.targetKingdomId].name.en}.`, ...spy.history].slice(0, 8),
      });
      continue;
    }

    if (left === 0) {
      const k = state.kingdoms[spy.targetKingdomId];
      const obs = recordPersonalSpyObservation(state, {
        kingdomId: spy.targetKingdomId,
        nodeId: spy.targetNodeId,
        category: spy.intelCategory,
        source: 'personal_spy',
        sourceName: spy.name,
        disguise: spy.coverIdentity,
        detail: `${spy.name} confirmed ${spy.intelCategory} intelligence in ${k.name.en} (Army ~${k.armyPower}, Treasury ~${k.treasury}).`,
      });
      // Mark source properly as ai_spy
      obs.next.intelReports = (obs.next.intelReports || []).map((r, idx) =>
        idx === 0 ? { ...r, source: 'ai_spy' as const, reliability: Math.min(96, 58 + spy.skill * 4) } : r
      );
      state = obs.next;
      logs.push(`${spy.name} delivered ${spy.intelCategory} report from ${k.name.en}.`);
      nextSpies.push({
        ...spy,
        status: 'idle',
        suspicion: nextSusp,
        xp: spy.xp + 45,
        skill: Math.min(10, spy.skill + (spy.xp + 45 >= 240 ? 1 : 0)),
        missionsCompleted: spy.missionsCompleted + 1,
        lastReportTurn: state.turn,
        turnsRemaining: 0,
        history: [
          `Completed ${spy.intelCategory} mission in ${k.name.en} (Turn ${state.turn}).`,
          ...spy.history,
        ].slice(0, 8),
      });
    } else {
      nextSpies.push({ ...spy, turnsRemaining: left, suspicion: nextSusp });
    }
  }
  state = { ...state, spies: nextSpies };

  // 2. Enemy Spy Infiltration & Counterintelligence
  const nextEnemySpies: EnemySpyEvent[] = [...(state.enemySpies || [])];
  const rivalIds = (Object.keys(state.kingdoms) as KingdomId[]).filter(
    (id) => id !== state.playerKingdomId && (state.relations[id]?.atWar || (state.relations[id]?.opinion ?? 0) < 0)
  );
  const sec = state.hqSecurityLevel || 68;
  const activeCount = nextEnemySpies.filter(
    (e) => e.status === 'suspected' || e.status === 'detected' || e.status === 'questioned'
  ).length;
  if (rivalIds.length > 0 && activeCount < 3 && (state.turn % 2 === 0 || activeCount === 0)) {
    const fromK = rivalIds[state.turn % rivalIds.length];
    const playerNodes = Object.values(state.territories).filter((t) => t.ownerId === state.playerKingdomId);
    const targetNode = playerNodes[state.turn % Math.max(1, playerNodes.length)]?.nodeId || 'sc_rajgad';
    const baseSusp = sec >= 80 ? 52 : sec >= 65 ? 36 : 20;
    const enemyEvt: EnemySpyEvent = {
      id: `espy_${state.turn}_${Math.floor(Math.random() * 999)}`,
      spyName: ENEMY_SPY_NAMES[state.turn % ENEMY_SPY_NAMES.length],
      fromKingdomId: fromK,
      targetNodeId: targetNode,
      coverDisguise: (['merchant', 'traveller', 'sailor', 'messenger'] as SpyDisguise[])[state.turn % 4],
      objective: (['steal_plans', 'scout_fort', 'incite_unrest', 'port_recon'] as EnemySpyEvent['objective'][])[state.turn % 4],
      suspicionFound: baseSusp,
      status: baseSusp >= 50 ? 'detected' : 'suspected',
      enteredTurn: state.turn,
      lastSeenNote: `Suspicious stranger spotted near ${SUBCONTINENT_NODES.find((n) => n.id === targetNode)?.name.en || targetNode}.`,
    };
    nextEnemySpies.unshift(enemyEvt);
    logs.push(`Counter-Intel Alert: Possible enemy scout near ${SUBCONTINENT_NODES.find((n) => n.id === targetNode)?.name.en || targetNode}.`);
  }
  state = { ...state, enemySpies: nextEnemySpies.slice(0, MAX_ENEMY_SPIES) };

  // 3. Advance General Orders Lifecycle
  const nextOrders: GeneralOrder[] = [];
  const nextTerritories = { ...state.territories };
  const nextArmies = [...state.armies];

  for (const order of state.generalOrders || []) {
    if (['completed', 'failed', 'cancelled'].includes(order.status)) {
      nextOrders.push(order);
      continue;
    }
    const nextProg = order.progressTurns + 1;
    const ratio = nextProg / Math.max(1, order.totalTurnsNeeded);
    let status: GeneralOrderStatus = 'preparing';
    if (nextProg >= order.totalTurnsNeeded) {
      status = 'completed';
    } else if (ratio >= 0.72) {
      status = GENERAL_ORDER_META[order.orderType].isHostile ? 'engaged' : 'approaching';
    } else if (ratio >= 0.35) {
      status = 'moving';
    } else if (nextProg === 1) {
      status = 'preparing';
    }

    if (status === 'completed') {
      const cmd = state.commanders.find((c) => c.id === order.commanderId);
      const tNode = nextTerritories[order.targetNodeId];
      const nodeName = SUBCONTINENT_NODES.find((n) => n.id === order.targetNodeId)?.name.en || order.targetNodeId;
      const meta = GENERAL_ORDER_META[order.orderType];

      if (meta.isHostile && tNode && tNode.ownerId !== state.playerKingdomId) {
        const armyIdx = nextArmies.findIndex((a) => a.id === order.armyId);
        const armyPower = armyIdx >= 0
          ? nextArmies[armyIdx].units.reduce((s, u) => s + u.count * (u.level + 1), 0)
          : 250;
        const defenderPower = Math.max(120, tNode.garrisonLevel * 110);
        if (armyPower >= defenderPower * 0.75) {
          const prevOwner = tNode.ownerId;
          nextTerritories[order.targetNodeId] = {
            ...tNode,
            ownerId: state.playerKingdomId,
            garrisonLevel: Math.max(2, tNode.garrisonLevel - 1),
            publicOrder: 58,
          };
          state = recordTerritoryCapture(
            state,
            order.targetNodeId,
            'order',
            cmd?.name || 'Swarajya General',
            prevOwner
          );
          if (armyIdx >= 0) {
            nextArmies[armyIdx] = {
              ...nextArmies[armyIdx],
              locationNodeId: order.targetNodeId,
              targetNodeId: null,
              routeNodeIds: [],
              etaTurns: 0,
            };
          }
          logs.push(`Order Complete: ${cmd?.name || 'General'} captured ${nodeName} for Swarajya!`);
        } else {
          status = 'failed';
          logs.push(`Order Failed: ${cmd?.name || 'General'} was repelled at ${nodeName}. Reinforce division.`);
        }
      } else if (order.orderType === 'request_reinforcements') {
        const armyIdx = nextArmies.findIndex((a) => a.id === order.armyId);
        if (armyIdx >= 0) {
          nextArmies[armyIdx] = {
            ...nextArmies[armyIdx],
            supplies: 100,
            morale: Math.min(100, nextArmies[armyIdx].morale + 10),
          };
        }
        logs.push(`Order Complete: Reinforcements & supplies arrived for ${cmd?.name || 'General'}.`);
      } else if (order.orderType === 'patrol_border' || order.orderType === 'defend_territory') {
        if (tNode) {
          nextTerritories[order.targetNodeId] = {
            ...tNode,
            safetyIndex: Math.min(100, tNode.safetyIndex + 10),
            publicOrder: Math.min(100, tNode.publicOrder + 6),
          };
        }
        logs.push(`Order Complete: ${cmd?.name || 'General'} secured ${nodeName}.`);
      } else {
        logs.push(`Order Complete: ${cmd?.name || 'General'} finished ${meta.label.en} at ${nodeName}.`);
      }
    }

    nextOrders.push({
      ...order,
      progressTurns: nextProg,
      status,
    });
  }

  // 4. Advance Naval Fleets & Coastal Spy Missions
  const nextFleets: NavalFleet[] = [];
  for (const f of state.fleets || []) {
    if (!f.targetNodeId || f.etaTurns <= 0) {
      nextFleets.push(f);
      continue;
    }
    const route = [...f.routeNodeIds];
    let locId = f.locationNodeId;
    if (route.length > 0) locId = route.shift()!;
    const eta = Math.max(0, f.etaTurns - 1);
    if (eta === 0) {
      const targetNode = SUBCONTINENT_NODES.find((n) => n.id === f.targetNodeId);
      const ownerId = nextTerritories[f.targetNodeId]?.ownerId || state.playerKingdomId;
      if (f.mission === 'port_spy' && ownerId !== state.playerKingdomId) {
        const scouted = recordPersonalSpyObservation(state, {
          kingdomId: ownerId,
          nodeId: f.targetNodeId,
          category: 'naval',
          source: 'naval_spy',
          sourceName: f.name,
          detail: `Naval reconnaissance of ${targetNode?.name.en || f.targetNodeId} mapped harbor defenses and moored vessels.`,
        });
        state = scouted.next;
        logs.push(`Naval Spy Report: ${f.name} scouted enemy port ${targetNode?.name.en || f.targetNodeId}.`);
      } else {
        logs.push(`${f.name} arrived at port ${targetNode?.name.en || f.targetNodeId}.`);
      }
      nextFleets.push({
        ...f,
        locationNodeId: f.targetNodeId,
        targetNodeId: null,
        routeNodeIds: [],
        etaTurns: 0,
        mission: 'patrol',
        ships: f.ships.map((s) => ({ ...s, status: 'docked' as const })),
      });
    } else {
      nextFleets.push({
        ...f,
        locationNodeId: locId,
        routeNodeIds: route,
        etaTurns: eta,
      });
    }
  }

  return {
    ...state,
    territories: nextTerritories,
    armies: nextArmies,
    generalOrders: nextOrders,
    fleets: nextFleets,
    lastEventLog: [...logs, ...state.lastEventLog].slice(0, 14),
  };
}
