import { INITIAL_SUBHEDARS, RECRUITABLE_SUBHEDAR_POOL } from '../data/subhedars';
import { computeStrategicRoute, SUBCONTINENT_NODES } from '../data/subcontinent';
import {
  CapturedTerritoryRecord,
  KingdomId,
  RegionId,
  StrategyWorldState,
  SubhedarDef,
  TerritoryState,
} from '../types/game';

const DEFAULT_HUB_BY_NODE_TERRAIN = (nodeId: string, hasPort: boolean): RegionId => {
  const node = SUBCONTINENT_NODES.find((n) => n.id === nodeId);
  if (node?.linkedHubId) return node.linkedHubId;
  if (hasPort || node?.terrain === 'coast' || node?.kind === 'port') return 'sindhudurg';
  if (node?.terrain === 'mountain') return 'pratapgad';
  if (node?.terrain === 'river_delta') return 'pune';
  return 'rajgad';
};

export function ensureSubhedarAndCaptureState(raw: StrategyWorldState): StrategyWorldState {
  const subhedars: SubhedarDef[] =
    Array.isArray(raw.subhedars) && raw.subhedars.length > 0
      ? raw.subhedars
      : INITIAL_SUBHEDARS.map((s) => ({ ...s, portrait: { ...s.portrait } }));

  const subhedarAssignments: Record<string, string> = raw.subhedarAssignments
    ? { ...raw.subhedarAssignments }
    : {};

  // Seed sensible initial appointments for core Swarajya hubs only when never assigned yet
  if (!raw.subhedarAssignments) {
    const starterMap: Record<string, string> = {
      sc_rajgad: 'sub_moropant',
      sc_pune: 'sub_firangoji',
      sc_torna: 'sub_tanaji',
      sc_raigad: 'sub_hiroji',
      sc_sindhudurg: 'sub_maynak',
      sc_shivneri: 'sub_ramchandra',
      sc_pratapgad: 'sub_yesaji',
      sc_panhala: 'sub_netaji',
    };
    for (const [nid, sid] of Object.entries(starterMap)) {
      if (raw.territories[nid]?.ownerId === raw.playerKingdomId) {
        subhedarAssignments[nid] = sid;
      }
    }
  }

  let capturedHistory: CapturedTerritoryRecord[] = Array.isArray(raw.capturedHistory)
    ? [...raw.capturedHistory]
    : [];

  if (capturedHistory.length === 0) {
    capturedHistory = Object.values(raw.territories)
      .filter((t) => t.ownerId === raw.playerKingdomId)
      .map((t) => ({
        nodeId: t.nodeId,
        previousOwnerId: raw.playerKingdomId,
        capturedTurn: 1,
        method: 'initial' as const,
        capturedBy: 'Swarajya Foundation',
      }));
  }

  // Non-destructively hydrate any newly added historical India map nodes into existing saves
  let territories = raw.territories;
  let missingAny = false;
  for (const node of SUBCONTINENT_NODES) {
    if (!territories[node.id]) {
      if (!missingAny) {
        territories = { ...raw.territories };
        missingAny = true;
      }
      const ownerId = node.defaultOwnerByEra[raw.era] || 'mughal';
      territories[node.id] = {
        nodeId: node.id,
        ownerId,
        population: node.basePopulation,
        foodSupply: ownerId === raw.playerKingdomId ? 82 : 72,
        waterSupply: 78,
        roadQuality: ownerId === raw.playerKingdomId ? 76 : 66,
        marketActivity: ownerId === raw.playerKingdomId ? 74 : 68,
        safetyIndex: ownerId === raw.playerKingdomId ? 82 : 66,
        taxRate: ownerId === raw.playerKingdomId ? 14 : 20,
        satisfaction: ownerId === raw.playerKingdomId ? 84 : 66,
        publicOrder: ownerId === raw.playerKingdomId ? 86 : 68,
        garrisonLevel: Math.max(1, Math.min(5, Math.round(node.garrisonStrength / 200))),
        fortified: node.kind === 'fort',
        tradeIncome: node.baseIncome,
      };
    }
  }

  return {
    ...raw,
    territories,
    subhedars,
    subhedarAssignments,
    capturedHistory,
    currentVisitedNodeId: raw.currentVisitedNodeId ?? null,
    visitedNodes: Array.isArray(raw.visitedNodes) ? raw.visitedNodes : ['sc_rajgad'],
  };
}

export function getSubhedarForTerritory(
  stateRaw: StrategyWorldState,
  nodeId: string
): SubhedarDef | null {
  const state = ensureSubhedarAndCaptureState(stateRaw);
  const subId = state.subhedarAssignments?.[nodeId];
  if (!subId) return null;
  return (state.subhedars || []).find((s) => s.id === subId) || null;
}

export function getTerritoryAssignedToSubhedar(
  stateRaw: StrategyWorldState,
  subhedarId: string
): string | null {
  const state = ensureSubhedarAndCaptureState(stateRaw);
  for (const [nid, sid] of Object.entries(state.subhedarAssignments || {})) {
    if (sid === subhedarId) return nid;
  }
  return null;
}

export function appointSubhedar(
  stateRaw: StrategyWorldState,
  nodeId: string,
  subhedarId: string
): { next: StrategyWorldState; ok: boolean; message: string } {
  const state = ensureSubhedarAndCaptureState(stateRaw);
  const terr = state.territories[nodeId];
  if (!terr || terr.ownerId !== state.playerKingdomId) {
    return { next: state, ok: false, message: 'You can only appoint a Subhedar to a Swarajya-controlled territory.' };
  }
  const sub = (state.subhedars || []).find((s) => s.id === subhedarId);
  if (!sub) return { next: state, ok: false, message: 'Subhedar not found.' };

  const nextAssign = { ...(state.subhedarAssignments || {}) };
  // Remove subhedar from any previous territory so each Subhedar governs one active district cleanly
  for (const [k, v] of Object.entries(nextAssign)) {
    if (v === subhedarId && k !== nodeId) {
      delete nextAssign[k];
    }
  }
  nextAssign[nodeId] = subhedarId;

  const nodeName = SUBCONTINENT_NODES.find((n) => n.id === nodeId)?.name.en || nodeId;
  const msg = `Appointed ${sub.name} as Subhedar of ${nodeName}.`;

  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      subhedarAssignments: nextAssign,
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 14),
    },
  };
}

export function transferSubhedar(
  stateRaw: StrategyWorldState,
  subhedarId: string,
  fromNodeId: string,
  toNodeId: string
): { next: StrategyWorldState; ok: boolean; message: string } {
  const state = ensureSubhedarAndCaptureState(stateRaw);
  if (fromNodeId === toNodeId) {
    return { next: state, ok: false, message: 'Select a different destination territory.' };
  }
  const destTerr = state.territories[toNodeId];
  if (!destTerr || destTerr.ownerId !== state.playerKingdomId) {
    return { next: state, ok: false, message: 'Destination must be Swarajya-controlled.' };
  }
  const res = appointSubhedar(state, toNodeId, subhedarId);
  if (!res.ok) return res;
  const sub = (state.subhedars || []).find((s) => s.id === subhedarId);
  const fromName = SUBCONTINENT_NODES.find((n) => n.id === fromNodeId)?.name.en || fromNodeId;
  const toName = SUBCONTINENT_NODES.find((n) => n.id === toNodeId)?.name.en || toNodeId;
  const msg = `Transferred Subhedar ${sub?.name || subhedarId} from ${fromName} to ${toName}.`;
  return {
    ok: true,
    message: msg,
    next: {
      ...res.next,
      lastEventLog: [msg, ...res.next.lastEventLog].slice(0, 14),
    },
  };
}

export function recruitNewSubhedar(
  stateRaw: StrategyWorldState,
  customName?: string,
  customTitle?: string
): { next: StrategyWorldState; ok: boolean; message: string } {
  const state = ensureSubhedarAndCaptureState(stateRaw);
  const cost = 250;
  if (state.treasury < cost) {
    return { next: state, ok: false, message: `Need ${cost} Treasury to appoint a new Subhedar.` };
  }
  const existingCount = (state.subhedars || []).length;
  const template = RECRUITABLE_SUBHEDAR_POOL[existingCount % RECRUITABLE_SUBHEDAR_POOL.length];
  const colors = ['#c95a22', '#9c2d1e', '#1f5370', '#d4a853', '#6b4226'];
  const robes = ['#efe6d5', '#3f2e24', '#2d3b4e', '#4e392c', '#5c4033'];

  const sub: SubhedarDef = {
    id: `sub_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    name: customName?.trim() || `${template.name}${existingCount >= INITIAL_SUBHEDARS.length + RECRUITABLE_SUBHEDAR_POOL.length ? ` ${existingCount}` : ''}`,
    title: customTitle?.trim() || template.title,
    adminSkill: 6 + (existingCount % 4),
    defenseSkill: 6 + ((existingCount + 1) % 4),
    developmentSkill: 6 + ((existingCount + 2) % 4),
    loyalty: 88 + (existingCount % 10),
    bio: template.bio,
    portrait: {
      skinTone: ['#c68e63', '#b87f55', '#ae744b'][existingCount % 3],
      turbanColor: colors[existingCount % colors.length],
      robeColor: robes[existingCount % robes.length],
      accentColor: '#d4a853',
      hasFullBeard: existingCount % 2 === 0,
      hasTilak: true,
    },
  };

  const msg = `Appointed new Subhedar: ${sub.name} (${sub.title}).`;
  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      treasury: state.treasury - cost,
      subhedars: [...(state.subhedars || []), sub],
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 14),
    },
  };
}

export function runSubhedarDevelopment(
  stateRaw: StrategyWorldState,
  nodeId: string,
  focus: 'water' | 'roads' | 'farms' | 'safety' | 'garrison'
): { next: StrategyWorldState; ok: boolean; message: string } {
  const state = ensureSubhedarAndCaptureState(stateRaw);
  const terr = state.territories[nodeId];
  if (!terr || terr.ownerId !== state.playerKingdomId) {
    return { next: state, ok: false, message: 'Territory is not controlled by Swarajya.' };
  }
  const sub = getSubhedarForTerritory(state, nodeId);
  if (!sub) {
    return { next: state, ok: false, message: 'Appoint a Subhedar to this territory first.' };
  }
  const cost = focus === 'garrison' ? 280 : 180;
  if (state.treasury < cost) {
    return { next: state, ok: false, message: `Need ${cost} Treasury for Subhedar development work.` };
  }

  const devBonus = Math.round(sub.developmentSkill * 1.4);
  const defBonus = Math.round(sub.defenseSkill * 1.3);
  const admBonus = Math.round(sub.adminSkill * 1.2);
  const updated: TerritoryState = { ...terr };
  let label = '';

  if (focus === 'water') {
    updated.waterSupply = Math.min(100, updated.waterSupply + 10 + devBonus);
    updated.satisfaction = Math.min(100, updated.satisfaction + Math.min(10, Math.round(admBonus * 0.5)));
    label = 'Wells & Water Supply';
  } else if (focus === 'roads') {
    updated.roadQuality = Math.min(100, updated.roadQuality + 10 + devBonus);
    updated.marketActivity = Math.min(100, updated.marketActivity + 8 + admBonus);
    updated.tradeIncome = Math.round(updated.tradeIncome * 1.07);
    label = 'Roads & Bazaar Trade';
  } else if (focus === 'farms') {
    updated.foodSupply = Math.min(100, updated.foodSupply + 12 + devBonus);
    updated.population += Math.round(120 + devBonus * 25);
    label = 'Agriculture & Granaries';
  } else if (focus === 'safety') {
    updated.safetyIndex = Math.min(100, updated.safetyIndex + 10 + defBonus);
    updated.publicOrder = Math.min(100, updated.publicOrder + 8 + admBonus);
    label = 'Local Patrols & Order';
  } else {
    updated.garrisonLevel = Math.min(5, updated.garrisonLevel + 1);
    updated.fortified = true;
    updated.safetyIndex = Math.min(100, updated.safetyIndex + 8);
    label = 'Fort Bastion & Garrison';
  }

  const nodeName = SUBCONTINENT_NODES.find((n) => n.id === nodeId)?.name.en || nodeId;
  const msg = `${sub.name} improved ${label} at ${nodeName}.`;
  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      treasury: state.treasury - cost,
      territories: { ...state.territories, [nodeId]: updated },
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 14),
    },
  };
}

export function recordTerritoryCapture(
  stateRaw: StrategyWorldState,
  nodeId: string,
  method: CapturedTerritoryRecord['method'],
  capturedBy: string,
  previousOwnerOverride?: KingdomId
): StrategyWorldState {
  const state = ensureSubhedarAndCaptureState(stateRaw);
  const terr = state.territories[nodeId];
  if (!terr) return state;

  const previousOwnerId = previousOwnerOverride ?? terr.ownerId;
  const nextTerr: TerritoryState = {
    ...terr,
    ownerId: state.playerKingdomId,
  };

  const existing = (state.capturedHistory || []).filter((c) => c.nodeId !== nodeId);
  const rec: CapturedTerritoryRecord = {
    nodeId,
    previousOwnerId,
    capturedTurn: state.turn,
    method,
    capturedBy,
  };

  const nodeName = SUBCONTINENT_NODES.find((n) => n.id === nodeId)?.name.en || nodeId;
  const msg = `Territory Recorded: ${nodeName} now flies the Swarajya flag (${method}).`;

  return {
    ...state,
    territories: { ...state.territories, [nodeId]: nextTerr },
    capturedHistory: [rec, ...existing].slice(0, 40),
    lastEventLog: [msg, ...state.lastEventLog].slice(0, 14),
  };
}

export function applySubhedarTurnGovernance(stateRaw: StrategyWorldState): StrategyWorldState {
  const state = ensureSubhedarAndCaptureState(stateRaw);
  const nextTerritories: Record<string, TerritoryState> = { ...state.territories };
  const notes: string[] = [];

  for (const [nodeId, subId] of Object.entries(state.subhedarAssignments || {})) {
    const t = nextTerritories[nodeId];
    if (!t || t.ownerId !== state.playerKingdomId) continue;
    const sub = (state.subhedars || []).find((s) => s.id === subId);
    if (!sub) continue;

    const admGain = sub.adminSkill >= 8 ? 2 : 1;
    const devGain = sub.developmentSkill >= 8 ? 2 : 1;
    const defGain = sub.defenseSkill >= 8 ? 2 : 1;

    nextTerritories[nodeId] = {
      ...t,
      satisfaction: Math.min(100, t.satisfaction + admGain),
      publicOrder: Math.min(100, t.publicOrder + admGain),
      foodSupply: Math.min(100, t.foodSupply + devGain),
      waterSupply: Math.min(100, t.waterSupply + (sub.developmentSkill >= 7 ? 1 : 0)),
      safetyIndex: Math.min(100, t.safetyIndex + defGain),
    };
  }

  const governedCount = Object.keys(state.subhedarAssignments || {}).filter(
    (nid) => nextTerritories[nid]?.ownerId === state.playerKingdomId
  ).length;
  if (governedCount > 0) {
    notes.push(`Subhedar Governance: ${governedCount} Swarajya territories developed & stabilized.`);
  }

  return {
    ...state,
    territories: nextTerritories,
    lastEventLog: [...notes, ...state.lastEventLog].slice(0, 14),
  };
}

export interface TerritoryTravelOptions {
  targetNodeId: string;
  targetName: string;
  hubRegionId: RegionId;
  isDirectHub: boolean;
  hasPortOrCoast: boolean;
  originNodeId: string;
  landAvailable: boolean;
  landRouteIds: string[];
  landRouteNames: string[];
  seaAvailable: boolean;
  seaRouteIds: string[];
  seaRouteNames: string[];
}

export function getAvailableTravelOptions(
  stateRaw: StrategyWorldState,
  targetNodeId: string
): TerritoryTravelOptions {
  const state = ensureSubhedarAndCaptureState(stateRaw);
  const target = SUBCONTINENT_NODES.find((n) => n.id === targetNodeId);
  const originNodeId =
    state.currentVisitedNodeId && state.territories[state.currentVisitedNodeId]?.ownerId === state.playerKingdomId
      ? state.currentVisitedNodeId
      : state.kingdoms[state.playerKingdomId]?.capitalNodeId || 'sc_rajgad';

  const hasPortOrCoast = Boolean(target && (target.hasPort || target.terrain === 'coast' || target.kind === 'port'));
  const landRouteIds = computeStrategicRoute(originNodeId, targetNodeId, false);
  const landRouteNames = landRouteIds.map(
    (id) => SUBCONTINENT_NODES.find((n) => n.id === id)?.name.en || id
  );

  // Compute nearest coastal departure port for sea voyages when geographically reachable
  const coastalOrigin =
    SUBCONTINENT_NODES.find((n) => n.id === originNodeId && n.hasPort)?.id || 'sc_sindhudurg';
  const seaRouteIds = hasPortOrCoast
    ? computeStrategicRoute(coastalOrigin, targetNodeId, true)
    : [];
  const seaAvailable = hasPortOrCoast && seaRouteIds.length >= 1;
  const seaRouteNames = seaRouteIds.map(
    (id) => SUBCONTINENT_NODES.find((n) => n.id === id)?.name.en || id
  );

  return {
    targetNodeId,
    targetName: target?.name.en || targetNodeId,
    hubRegionId: DEFAULT_HUB_BY_NODE_TERRAIN(targetNodeId, hasPortOrCoast),
    isDirectHub: Boolean(target?.linkedHubId),
    hasPortOrCoast,
    originNodeId,
    landAvailable: landRouteIds.length >= 1,
    landRouteIds,
    landRouteNames,
    seaAvailable,
    seaRouteIds,
    seaRouteNames,
  };
}
