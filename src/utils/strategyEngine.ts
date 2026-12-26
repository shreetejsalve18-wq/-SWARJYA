import {
  ActiveStrategicBattleSpec,
  ArmyDivision,
  ArmyFormation,
  CapturedPrisonerPool,
  HistoricalEra,
  KingdomId,
  StrategyWorldState,
  TerritoryState,
  TreatyType,
  UnitType,
  WeatherType,
} from '../types/game';
import { FORMATIONS, UNIT_CLASSES } from '../data/military';
import { computeStrategicRoute, getKingdomRuler, SUBCONTINENT_NODES } from '../data/subcontinent';
import { advanceIntelligenceAndOrdersTurn } from './intelligenceEngine';
import { applySubhedarTurnGovernance, ensureSubhedarAndCaptureState, recordTerritoryCapture } from './territoryEngine';

export function computeArmyPower(division: ArmyDivision, commanders: StrategyWorldState['commanders']): number {
  let raw = 0;
  for (const st of division.units) {
    const def = UNIT_CLASSES[st.type];
    const levelMult = 1 + (st.level - 1) * 0.18;
    raw += st.count * (def.attack + def.defense * 0.75) * levelMult * 0.22;
  }
  const cmd = division.commanderId ? commanders.find((c) => c.id === division.commanderId) : null;
  const cmdMult = cmd ? 1 + cmd.commandSkill * 0.035 : 1.0;
  const moraleMult = 0.65 + (division.morale / 100) * 0.45;
  const supplyMult = division.supplies < 25 ? 0.72 : 1.0;
  return Math.round(raw * cmdMult * moraleMult * supplyMult);
}

export function recruitUnitsToDivision(
  state: StrategyWorldState,
  divisionId: string,
  unitType: UnitType,
  count: number
): { next: StrategyWorldState; ok: boolean; message: string } {
  const def = UNIT_CLASSES[unitType];
  const div = state.armies.find((a) => a.id === divisionId && a.ownerKingdomId === state.playerKingdomId);
  if (!div) return { next: state, ok: false, message: 'Select a valid Swarajya division.' };
  if (def.isNaval !== div.isNaval) {
    return {
      next: state,
      ok: false,
      message: def.isNaval ? 'Naval units can only join Naval Squadrons.' : 'Land troops cannot board naval ships directly.',
    };
  }
  const totalCost = def.recruitCost * Math.max(1, Math.round(count / 10));
  const horseNeed = unitType === 'cavalry' ? count : 0;
  const ironNeed = unitType === 'artillery' ? count * 4 : Math.round(count * 0.5);

  if (state.treasury < totalCost) {
    return { next: state, ok: false, message: `Insufficient Treasury (need ${totalCost}).` };
  }
  if (state.horsesReserve < horseNeed) {
    return { next: state, ok: false, message: `Insufficient Warhorses (need ${horseNeed}).` };
  }
  if (state.ironReserve < ironNeed) {
    return { next: state, ok: false, message: `Insufficient Iron/Forging supplies (need ${ironNeed}).` };
  }

  const nextArmies = state.armies.map((a) => {
    if (a.id !== divisionId) return a;
    const existing = a.units.find((u) => u.type === unitType);
    const updatedUnits = existing
      ? a.units.map((u) => (u.type === unitType ? { ...u, count: u.count + count } : u))
      : [...a.units, { type: unitType, count, level: 1 }];
    return { ...a, units: updatedUnits };
  });

  const msg = `Recruited ${count} ${def.name.en} into ${div.name}.`;
  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      treasury: state.treasury - totalCost,
      horsesReserve: state.horsesReserve - horseNeed,
      ironReserve: state.ironReserve - ironNeed,
      armies: nextArmies,
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function trainDivisionTier(
  state: StrategyWorldState,
  divisionId: string,
  unitType: UnitType
): { next: StrategyWorldState; ok: boolean; message: string } {
  const div = state.armies.find((a) => a.id === divisionId && a.ownerKingdomId === state.playerKingdomId);
  if (!div) return { next: state, ok: false, message: 'Division not found.' };
  const stack = div.units.find((u) => u.type === unitType);
  if (!stack || stack.level >= 3) {
    return { next: state, ok: false, message: 'Unit is already at maximum Tier 3 equipment & drill.' };
  }
  const upgradeCost = 220 * stack.level;
  if (state.treasury < upgradeCost) {
    return { next: state, ok: false, message: `Need ${upgradeCost} Treasury to drill & upgrade weapons.` };
  }
  const nextArmies = state.armies.map((a) =>
    a.id !== divisionId
      ? a
      : {
          ...a,
          morale: Math.min(100, a.morale + 5),
          units: a.units.map((u) => (u.type === unitType ? { ...u, level: u.level + 1 } : u)),
        }
  );
  const msg = `Upgraded ${UNIT_CLASSES[unitType].name.en} in ${div.name} to Tier ${stack.level + 1}.`;
  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      treasury: state.treasury - upgradeCost,
      armies: nextArmies,
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function assignCommanderToDivision(
  state: StrategyWorldState,
  divisionId: string,
  commanderId: string
): StrategyWorldState {
  const cmd = state.commanders.find((c) => c.id === commanderId && c.status === 'active');
  if (!cmd) return state;
  const nextArmies = state.armies.map((a) => {
    if (a.id === divisionId) return { ...a, commanderId };
    if (a.commanderId === commanderId) return { ...a, commanderId: null };
    return a;
  });
  return {
    ...state,
    armies: nextArmies,
    lastEventLog: [`Assigned ${cmd.name} to command ${nextArmies.find((x) => x.id === divisionId)?.name}.`, ...state.lastEventLog].slice(0, 12),
  };
}

export function createNewDivision(
  state: StrategyWorldState,
  name: string,
  locationNodeId: string,
  isNaval: boolean
): { next: StrategyWorldState; ok: boolean; message: string } {
  if (state.armies.length >= 24) {
    return { next: state, ok: false, message: 'Maximum active divisions limit reached (24).' };
  }
  const cost = isNaval ? 360 : 250;
  if (state.treasury < cost) {
    return { next: state, ok: false, message: `Need ${cost} Treasury to commission a new regiment.` };
  }
  const newDiv: ArmyDivision = {
    id: `army_swarajya_${Date.now().toString(36)}`,
    name: name.trim() || (isNaval ? 'Swarajya Armada Fleet' : 'Swarajya Field Column'),
    ownerKingdomId: state.playerKingdomId,
    commanderId: null,
    units: isNaval
      ? [{ type: 'naval_unit', count: 8, level: 1 }]
      : [{ type: 'mavla_infantry', count: 50, level: 1 }],
    formation: isNaval ? 'crescent' : 'skirmish',
    locationNodeId,
    routeNodeIds: [],
    targetNodeId: null,
    etaTurns: 0,
    supplies: 100,
    morale: 85,
    isNaval,
    isAlliedSupport: false,
  };
  return {
    ok: true,
    message: `Commissioned ${newDiv.name}.`,
    next: {
      ...state,
      treasury: state.treasury - cost,
      armies: [...state.armies, newDiv],
      lastEventLog: [`Commissioned ${newDiv.name} at ${locationNodeId}.`, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function setDivisionFormation(
  state: StrategyWorldState,
  divisionId: string,
  formation: ArmyFormation
): StrategyWorldState {
  return {
    ...state,
    armies: state.armies.map((a) => (a.id === divisionId ? { ...a, formation } : a)),
    lastEventLog: [`${FORMATIONS[formation].name.en} formation adopted.`, ...state.lastEventLog].slice(0, 12),
  };
}

export function resupplyDivision(
  state: StrategyWorldState,
  divisionId: string
): { next: StrategyWorldState; ok: boolean; message: string } {
  const div = state.armies.find((a) => a.id === divisionId);
  if (!div) return { next: state, ok: false, message: 'Division not found.' };
  const foodNeed = Math.max(40, Math.round((100 - div.supplies) * 4));
  if (state.foodReserve < foodNeed) {
    return { next: state, ok: false, message: `Need ${foodNeed} Food Reserve to replenish rations.` };
  }
  return {
    ok: true,
    message: `${div.name} supplies replenished to 100%.`,
    next: {
      ...state,
      foodReserve: state.foodReserve - foodNeed,
      armies: state.armies.map((a) =>
        a.id === divisionId ? { ...a, supplies: 100, morale: Math.min(100, a.morale + 4) } : a
      ),
    },
  };
}

export function dispatchDivisionAlongRoute(
  state: StrategyWorldState,
  divisionId: string,
  targetNodeId: string
): { next: StrategyWorldState; ok: boolean; message: string } {
  const div = state.armies.find((a) => a.id === divisionId);
  if (!div) return { next: state, ok: false, message: 'Division not found.' };
  if (div.locationNodeId === targetNodeId) {
    return { next: state, ok: false, message: 'Division is already stationed there.' };
  }
  const route = computeStrategicRoute(div.locationNodeId, targetNodeId, div.isNaval);
  if (route.length < 2) {
    return {
      next: state,
      ok: false,
      message: div.isNaval ? 'No navigable sea lane connects those ports.' : 'No land route available.',
    };
  }
  const destNode = SUBCONTINENT_NODES.find((n) => n.id === targetNodeId);
  const msg = `${div.name} marching toward ${destNode?.name.en || targetNodeId} (${route.length - 1} stages).`;
  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      armies: state.armies.map((a) =>
        a.id === divisionId
          ? {
              ...a,
              routeNodeIds: route.slice(1),
              targetNodeId,
              etaTurns: route.length - 1,
            }
          : a
      ),
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

// Evaluate AI Kingdom Diplomatic Decision (Independent Sovereign Rulers — zero territory merger!)
export function evaluateTreatyProposal(
  state: StrategyWorldState,
  targetKingdomId: KingdomId,
  treaty: TreatyType
): { next: StrategyWorldState; accepted: boolean; reason: string } {
  if (targetKingdomId === state.playerKingdomId) {
    return { next: state, accepted: false, reason: 'Cannot propose treaty to own kingdom.' };
  }
  const rel = state.relations[targetKingdomId];
  const targetKingdom = state.kingdoms[targetKingdomId];
  const ruler = getKingdomRuler(targetKingdomId, state.era);
  const playerPower = state.armies
    .filter((a) => a.ownerKingdomId === state.playerKingdomId)
    .reduce((acc, a) => acc + computeArmyPower(a, state.commanders), 0);

  if (treaty === 'tribute') {
    if (state.treasury < 450) {
      return { next: state, accepted: false, reason: 'Insufficient Treasury (requires 450) for diplomatic gift.' };
    }
    const nextRel = {
      ...rel,
      opinion: Math.min(100, rel.opinion + 18),
    };
    const msg = `${ruler} (${targetKingdom.name.en}) received Swarajya envoy tribute (+18 Opinion).`;
    return {
      accepted: true,
      reason: msg,
      next: {
        ...state,
        treasury: state.treasury - 450,
        kingdoms: {
          ...state.kingdoms,
          [targetKingdomId]: { ...targetKingdom, treasury: targetKingdom.treasury + 450 },
        },
        relations: { ...state.relations, [targetKingdomId]: nextRel },
        lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
      },
    };
  }

  if (treaty === 'peace_treaty') {
    if (!rel.atWar) {
      return { next: state, accepted: false, reason: `${targetKingdom.name.en} is not currently at war with Swarajya.` };
    }
    const accepted = rel.opinion >= -75 || playerPower >= targetKingdom.armyPower * 0.65;
    if (!accepted) {
      return {
        next: state,
        accepted: false,
        reason: `${ruler} rejected peace — strengthen Swarajya forces or send a diplomatic gift first.`,
      };
    }
    const nextTreaties = rel.activeTreaties.includes('peace_treaty')
      ? rel.activeTreaties
      : [...rel.activeTreaties, 'peace_treaty' as TreatyType];
    const msg = `Peace Treaty ratified between Swarajya and ${targetKingdom.name.en} (${ruler}).`;
    return {
      accepted: true,
      reason: msg,
      next: {
        ...state,
        relations: {
          ...state.relations,
          [targetKingdomId]: {
            ...rel,
            atWar: false,
            opinion: Math.max(-20, rel.opinion + 15),
            activeTreaties: nextTreaties,
          },
        },
        wars: state.wars.filter(
          (w) => !(w.attackerId === targetKingdomId || w.defenderId === targetKingdomId)
        ),
        lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
      },
    };
  }

  if (rel.atWar) {
    return {
      next: state,
      accepted: false,
      reason: `Active war prevents ${treaty.replace('_', ' ')}. Sign a Peace Treaty first.`,
    };
  }

  if (treaty === 'military_assistance') {
    const isAllied =
      rel.activeTreaties.includes('military_alliance') ||
      rel.activeTreaties.includes('mutual_defence');
    if (!isAllied || rel.opinion < 30) {
      return {
        next: state,
        accepted: false,
        reason: `${ruler} requires an active Military Alliance or Mutual Defence Pact (Opinion >= 30) to send independent forces.`,
      };
    }
    if (rel.alliedExpeditionActive) {
      return {
        next: state,
        accepted: false,
        reason: `${targetKingdom.name.en} already has an independent allied force deployed in support.`,
      };
    }
    // Spawn independent allied support division (retains its own ownerKingdomId & returns after campaign!)
    const allyDiv: ArmyDivision = {
      id: `ally_${targetKingdomId}_${Date.now().toString(36)}`,
      name: `${targetKingdom.name.en.split(' ')[0]} Expeditionary Force`,
      ownerKingdomId: targetKingdomId,
      commanderId: state.commanders.find((c) => c.kingdomId === targetKingdomId)?.id || null,
      units: [
        { type: 'sword_fighter', count: 70, level: 2 },
        { type: 'cavalry', count: 45, level: 2 },
        { type: 'archer', count: 35, level: 1 },
      ],
      formation: 'crescent',
      locationNodeId: 'sc_rajgad',
      routeNodeIds: [],
      targetNodeId: null,
      etaTurns: 0,
      supplies: 100,
      morale: 88,
      isNaval: false,
      isAlliedSupport: true,
      sourceAllyKingdomId: targetKingdomId,
      returnHomeTurnsLeft: 4,
    };
    const msg = `${ruler} dispatched an independent ${targetKingdom.name.en} force to assist Swarajya (remains under ${targetKingdom.name.en} command).`;
    return {
      accepted: true,
      reason: msg,
      next: {
        ...state,
        armies: [...state.armies, allyDiv],
        relations: {
          ...state.relations,
          [targetKingdomId]: { ...rel, alliedExpeditionActive: true },
        },
        lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
      },
    };
  }

  // Already signed?
  if (rel.activeTreaties.includes(treaty)) {
    return {
      next: state,
      accepted: false,
      reason: `${targetKingdom.name.en} already maintains this treaty with Swarajya.`,
    };
  }

  // Power & Opinion thresholds
  const thresholds: Record<TreatyType, number> = {
    temporary_passage: -10,
    trade_agreement: 0,
    non_aggression: 5,
    shared_enemy: 15,
    mutual_defence: 25,
    military_alliance: 35,
    peace_treaty: -100,
    military_assistance: 30,
    tribute: -100,
  };
  const reqOpinion = thresholds[treaty];
  const powerBonus = playerPower >= targetKingdom.armyPower * 0.75 ? 10 : 0;
  if (rel.opinion + powerBonus < reqOpinion) {
    return {
      next: state,
      accepted: false,
      reason: `${ruler} declined ${treaty.replace('_', ' ')} (Opinion ${rel.opinion}, needs ${reqOpinion}). Send trade or gifts to build trust.`,
    };
  }

  const nextTreaties = [...rel.activeTreaties, treaty];
  const tradeBoost = treaty === 'trade_agreement' ? 280 : rel.tradeVolume;
  const msg = `${ruler} accepted ${treaty.replace('_', ' ')} with Swarajya. Both kingdoms remain sovereign and independent.`;

  return {
    accepted: true,
    reason: msg,
    next: {
      ...state,
      relations: {
        ...state.relations,
        [targetKingdomId]: {
          ...rel,
          opinion: Math.min(100, rel.opinion + 10),
          activeTreaties: nextTreaties,
          tradeVolume: tradeBoost,
        },
      },
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function declareWarOnTerritory(
  state: StrategyWorldState,
  targetNodeId: string,
  reason: string
): { next: StrategyWorldState; warId: string | null; error?: string } {
  const terr = state.territories[targetNodeId];
  if (!terr) return { next: state, warId: null, error: 'Territory not found.' };
  if (terr.ownerId === state.playerKingdomId) {
    return { next: state, warId: null, error: 'Swarajya already governs this territory.' };
  }
  const defenderId = terr.ownerId;
  const warId = `war_${defenderId}_${Date.now().toString(36)}`;
  const rel = state.relations[defenderId];
  const msg = `War declared against ${state.kingdoms[defenderId].name.en} over ${targetNodeId}: ${reason}`;

  return {
    warId,
    next: {
      ...state,
      relations: {
        ...state.relations,
        [defenderId]: {
          ...rel,
          atWar: true,
          opinion: Math.max(-100, rel.opinion - 35),
          activeTreaties: rel.activeTreaties.filter(
            (t) => t !== 'military_alliance' && t !== 'mutual_defence' && t !== 'non_aggression'
          ),
        },
      },
      wars: [
        ...state.wars,
        {
          id: warId,
          attackerId: state.playerKingdomId,
          defenderId,
          contestedNodeId: targetNodeId,
          reason,
          startedTurn: state.turn,
          battleResolved: false,
        },
      ],
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function buildBattleSpec(
  state: StrategyWorldState,
  warId: string,
  playerDivisionId: string,
  alliedDivisionId: string | null,
  formation: ArmyFormation,
  approach: ActiveStrategicBattleSpec['approach'],
  weather: WeatherType
): ActiveStrategicBattleSpec | null {
  const war = state.wars.find((w) => w.id === warId);
  const pDiv = state.armies.find((a) => a.id === playerDivisionId);
  if (!war || !pDiv) return null;

  const node = SUBCONTINENT_NODES.find((n) => n.id === war.contestedNodeId);
  const terr = state.territories[war.contestedNodeId];
  const aDiv = alliedDivisionId ? state.armies.find((a) => a.id === alliedDivisionId) : null;

  const pPow = computeArmyPower(pDiv, state.commanders);
  const aPow = aDiv ? computeArmyPower(aDiv, state.commanders) : 0;
  const enemyPow = Math.round((node?.garrisonStrength || 450) * (terr?.fortified ? 1.15 : 0.95));

  return {
    warId,
    targetNodeId: war.contestedNodeId,
    defenderKingdomId: terr?.ownerId || war.defenderId,
    playerDivisionId,
    alliedDivisionId,
    formation,
    approach,
    weather,
    isSiege: node?.kind === 'fort',
    enemyPower: enemyPow,
    playerPower: pPow,
    alliedPower: aPow,
    linkedHubId: node?.linkedHubId || 'pratapgad',
  };
}

export function applyBattleVictoryAndConquest(
  state: StrategyWorldState,
  spec: ActiveStrategicBattleSpec,
  playerWon: boolean
): StrategyWorldState {
  if (!playerWon) {
    const nextArmies = state.armies.map((a) =>
      a.id === spec.playerDivisionId
        ? { ...a, morale: Math.max(30, a.morale - 20), supplies: Math.max(20, a.supplies - 25) }
        : a
    );
    return {
      ...state,
      armies: nextArmies,
      lastEventLog: [`Repulsed at ${spec.targetNodeId}. Regroup, resupply, or reinforce.`, ...state.lastEventLog].slice(0, 12),
    };
  }

  const terr = state.territories[spec.targetNodeId];
  const node = SUBCONTINENT_NODES.find((n) => n.id === spec.targetNodeId);
  const prevOwner = terr.ownerId;

  // Transfer strategic ownership, preserve civilian population, capture spoils
  const updatedTerr: TerritoryState = {
    ...terr,
    ownerId: state.playerKingdomId,
    safetyIndex: Math.max(55, terr.safetyIndex - 10),
    publicOrder: Math.max(58, terr.publicOrder - 12),
    garrisonLevel: Math.max(1, terr.garrisonLevel - 1),
  };

  const capturedCommander =
    state.commanders.find((c) => c.kingdomId === prevOwner && c.status === 'active') || null;

  const prisonerPool: CapturedPrisonerPool = {
    warId: spec.warId,
    nodeId: spec.targetNodeId,
    fromKingdomId: prevOwner,
    soldiersCount: Math.max(40, Math.round((node?.garrisonStrength || 300) * 0.28)),
    soldierLoyalty: 54,
    soldierMorale: 58,
    evaluated: false,
    capturedCommander: capturedCommander ? { ...capturedCommander, status: 'captured' } : null,
    resolved: false,
  };

  const lootGold = Math.round((node?.baseIncome || 400) * 0.75);
  const lootFood = Math.round((node?.baseFoodYield || 300) * 0.5);
  const lootHorses = Math.round((node?.baseHorses || 60) * 0.5);

  const msg = `Victory! Captured ${node?.name.en || spec.targetNodeId} (+${lootGold} Treasury, +${lootFood} Food, +${lootHorses} Horses). Civilian population preserved.`;

  return recordTerritoryCapture(
    {
      ...state,
      treasury: state.treasury + lootGold,
      foodReserve: state.foodReserve + lootFood,
      horsesReserve: state.horsesReserve + lootHorses,
      territories: { ...state.territories, [spec.targetNodeId]: updatedTerr },
      armies: state.armies.map((a) =>
        a.id === spec.playerDivisionId
          ? { ...a, locationNodeId: spec.targetNodeId, morale: Math.min(100, a.morale + 10) }
          : a
      ),
      commanders: capturedCommander
        ? state.commanders.map((c) =>
            c.id === capturedCommander.id ? { ...c, status: 'captured' } : c
          )
        : state.commanders,
      wars: state.wars.map((w) => (w.id === spec.warId ? { ...w, battleResolved: true } : w)),
      pendingConquest: prisonerPool,
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
    spec.targetNodeId,
    'battle',
    state.armies.find((a) => a.id === spec.playerDivisionId)?.name || 'Swarajya Field Army',
    prevOwner
  );
}

export function resolveCapturedSoldiersAction(
  state: StrategyWorldState,
  action: 'evaluate' | 'integrate' | 'garrison' | 'release'
): { next: StrategyWorldState; ok: boolean; message: string } {
  const pool = state.pendingConquest;
  if (!pool) return { next: state, ok: false, message: 'No active prisoner pool.' };

  if (action === 'evaluate') {
    const nextPool: CapturedPrisonerPool = {
      ...pool,
      evaluated: true,
      soldierLoyalty: Math.min(95, pool.soldierLoyalty + 20),
      soldierMorale: Math.min(95, pool.soldierMorale + 18),
    };
    return {
      ok: true,
      message: `Evaluated ${pool.soldiersCount} troops: Loyalty raised to ${nextPool.soldierLoyalty}%, Morale ${nextPool.soldierMorale}%.`,
      next: { ...state, pendingConquest: nextPool },
    };
  }

  if (action === 'integrate') {
    if (!pool.evaluated && pool.soldierLoyalty < 65) {
      return {
        next: state,
        ok: false,
        message: 'Evaluate & assure captured troops first (Loyalty >= 65 required before integrating into regular field armies).',
      };
    }
    const targetArmy = state.armies.find(
      (a) => a.ownerKingdomId === state.playerKingdomId && !a.isNaval
    );
    const addCount = Math.round(pool.soldiersCount * 0.65);
    const nextArmies = targetArmy
      ? state.armies.map((a) => {
          if (a.id !== targetArmy.id) return a;
          const existing = a.units.find((u) => u.type === 'sword_fighter');
          const units = existing
            ? a.units.map((u) => (u.type === 'sword_fighter' ? { ...u, count: u.count + addCount } : u))
            : [...a.units, { type: 'sword_fighter' as UnitType, count: addCount, level: 1 }];
          return { ...a, units };
        })
      : state.armies;
    const msg = `Integrated ${addCount} loyal soldiers into ${targetArmy?.name || 'Swarajya Regiment'}.`;
    return {
      ok: true,
      message: msg,
      next: {
        ...state,
        armies: nextArmies,
        pendingConquest: { ...pool, soldiersCount: 0, resolved: pool.capturedCommander === null },
        lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
      },
    };
  }

  if (action === 'garrison') {
    const t = state.territories[pool.nodeId];
    const msg = `Assigned ${pool.soldiersCount} troops to reinforce garrison & road security at ${pool.nodeId}.`;
    return {
      ok: true,
      message: msg,
      next: {
        ...state,
        territories: t
          ? {
              ...state.territories,
              [pool.nodeId]: {
                ...t,
                garrisonLevel: Math.min(5, t.garrisonLevel + 1),
                safetyIndex: Math.min(100, t.safetyIndex + 10),
              },
            }
          : state.territories,
        pendingConquest: { ...pool, soldiersCount: 0, resolved: pool.capturedCommander === null },
        lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
      },
    };
  }

  // release home
  const rel = state.relations[pool.fromKingdomId];
  const msg = `Released ${pool.soldiersCount} captured soldiers safely home (+12 Opinion with ${state.kingdoms[pool.fromKingdomId]?.name.en}).`;
  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      relations: rel
        ? {
            ...state.relations,
            [pool.fromKingdomId]: { ...rel, opinion: Math.min(100, rel.opinion + 12) },
          }
        : state.relations,
      pendingConquest: { ...pool, soldiersCount: 0, resolved: pool.capturedCommander === null },
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function resolveCapturedCommanderAction(
  state: StrategyWorldState,
  action: 'recruit' | 'negotiate' | 'imprison' | 'release'
): { next: StrategyWorldState; message: string } {
  const pool = state.pendingConquest;
  const cmd = pool?.capturedCommander;
  if (!pool || !cmd) return { next: state, message: 'No captured commander.' };

  let nextCommanders = state.commanders;
  let nextRelations = state.relations;
  let nextTreasury = state.treasury;
  let msg = '';

  if (action === 'recruit') {
    nextCommanders = state.commanders.map((c) =>
      c.id === cmd.id ? { ...c, kingdomId: state.playerKingdomId, status: 'active', loyalty: 78 } : c
    );
    msg = `${cmd.name} pledged service to Swarajya as an active Commander!`;
  } else if (action === 'negotiate') {
    nextTreasury += 600;
    nextCommanders = state.commanders.map((c) =>
      c.id === cmd.id ? { ...c, status: 'released' } : c
    );
    const rel = state.relations[pool.fromKingdomId];
    if (rel) {
      nextRelations = {
        ...state.relations,
        [pool.fromKingdomId]: { ...rel, opinion: Math.min(100, rel.opinion + 10) },
      };
    }
    msg = `Diplomatic negotiation completed with ${cmd.name} (+600 Treasury indemnity, +10 Opinion).`;
  } else if (action === 'imprison') {
    msg = `${cmd.name} held respectfully in fort custody under watch.`;
  } else {
    nextCommanders = state.commanders.map((c) =>
      c.id === cmd.id ? { ...c, status: 'released' } : c
    );
    const rel = state.relations[pool.fromKingdomId];
    if (rel) {
      nextRelations = {
        ...state.relations,
        [pool.fromKingdomId]: { ...rel, opinion: Math.min(100, rel.opinion + 16) },
      };
    }
    msg = `${cmd.name} released honorably (+16 Opinion).`;
  }

  const shouldClosePool = pool.soldiersCount === 0;
  return {
    message: msg,
    next: {
      ...state,
      treasury: nextTreasury,
      commanders: nextCommanders,
      relations: nextRelations,
      pendingConquest: shouldClosePool ? null : { ...pool, capturedCommander: null, resolved: pool.soldiersCount === 0 },
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function updateTerritoryAdministration(
  state: StrategyWorldState,
  nodeId: string,
  action: 'food_water' | 'roads_markets' | 'safety_patrol' | 'tax_down' | 'tax_up'
): { next: StrategyWorldState; ok: boolean; message: string } {
  const t = state.territories[nodeId];
  if (!t || t.ownerId !== state.playerKingdomId) {
    return { next: state, ok: false, message: 'Only Swarajya territories can be directly administered.' };
  }

  let nextTreasury = state.treasury;
  let nextFood = state.foodReserve;
  let updated = { ...t };
  let msg = '';

  if (action === 'food_water') {
    if (nextFood < 180) return { next: state, ok: false, message: 'Need 180 Food Reserve.' };
    nextFood -= 180;
    updated.foodSupply = Math.min(100, updated.foodSupply + 15);
    updated.waterSupply = Math.min(100, updated.waterSupply + 14);
    updated.satisfaction = Math.min(100, updated.satisfaction + 8);
    msg = `Supplied grain & repaired wells at ${nodeId}.`;
  } else if (action === 'roads_markets') {
    if (nextTreasury < 240) return { next: state, ok: false, message: 'Need 240 Treasury.' };
    nextTreasury -= 240;
    updated.roadQuality = Math.min(100, updated.roadQuality + 14);
    updated.marketActivity = Math.min(100, updated.marketActivity + 15);
    updated.tradeIncome = Math.round(updated.tradeIncome * 1.08);
    msg = `Upgraded roads & marketplace stalls at ${nodeId}.`;
  } else if (action === 'safety_patrol') {
    if (nextTreasury < 180) return { next: state, ok: false, message: 'Need 180 Treasury.' };
    nextTreasury -= 180;
    updated.safetyIndex = Math.min(100, updated.safetyIndex + 16);
    updated.publicOrder = Math.min(100, updated.publicOrder + 12);
    msg = `Reinforced Mavala village patrols at ${nodeId}.`;
  } else if (action === 'tax_down') {
    updated.taxRate = Math.max(5, updated.taxRate - 3);
    updated.satisfaction = Math.min(100, updated.satisfaction + 9);
    updated.publicOrder = Math.min(100, updated.publicOrder + 6);
    msg = `Lowered tax rate at ${nodeId} to ${updated.taxRate}% (Villagers pleased).`;
  } else {
    updated.taxRate = Math.min(35, updated.taxRate + 3);
    updated.satisfaction = Math.max(15, updated.satisfaction - 10);
    updated.publicOrder = Math.max(20, updated.publicOrder - 7);
    msg = `Raised tax rate at ${nodeId} to ${updated.taxRate}%.`;
  }

  return {
    ok: true,
    message: msg,
    next: {
      ...state,
      treasury: nextTreasury,
      foodReserve: nextFood,
      territories: { ...state.territories, [nodeId]: updated },
      lastEventLog: [msg, ...state.lastEventLog].slice(0, 12),
    },
  };
}

export function advanceStrategicTurn(state: StrategyWorldState): StrategyWorldState {
  let income = 0;
  let foodGain = 0;
  let horseGain = 0;
  let upkeepTotal = 0;

  const nextTerritories: Record<string, TerritoryState> = {};
  for (const [nid, t] of Object.entries(state.territories)) {
    const node = SUBCONTINENT_NODES.find((n) => n.id === nid);
    if (t.ownerId === state.playerKingdomId) {
      const taxFactor = t.taxRate / 15;
      income += Math.round(t.tradeIncome * taxFactor * (t.marketActivity / 80));
      foodGain += Math.round((node?.baseFoodYield || 250) * 0.35);
      horseGain += Math.round((node?.baseHorses || 40) * 0.25);
    }
    const orderDelta = t.taxRate > 25 ? -3 : t.safetyIndex > 75 && t.foodSupply > 65 ? 2 : 0;
    nextTerritories[nid] = {
      ...t,
      satisfaction: Math.max(15, Math.min(100, t.satisfaction + orderDelta)),
      publicOrder: Math.max(20, Math.min(100, t.publicOrder + orderDelta)),
    };
  }

  for (const rel of Object.values(state.relations)) {
    income += rel.tradeVolume;
  }

  const nextRelations = { ...state.relations };
  const nextArmies: ArmyDivision[] = [];
  const logs: string[] = [];

  for (const a of state.armies) {
    if (a.ownerKingdomId === state.playerKingdomId) {
      for (const st of a.units) {
        upkeepTotal += Math.round(st.count * UNIT_CLASSES[st.type].upkeep * 0.08);
      }
    }

    // Advance marching divisions step by step along routeNodeIds
    let locId = a.locationNodeId;
    let route = [...a.routeNodeIds];
    let targetId = a.targetNodeId;
    let eta = a.etaTurns;
    let supplies = Math.max(10, a.supplies - (route.length > 0 ? 8 : 2));

    if (route.length > 0) {
      locId = route.shift()!;
      eta = route.length;
      if (route.length === 0) {
        targetId = null;
        const n = SUBCONTINENT_NODES.find((x) => x.id === locId);
        logs.push(`${a.name} arrived at ${n?.name.en || locId}.`);
      }
    }

    // Allied expedition forces remain independent and return home after campaign turns
    if (a.isAlliedSupport && typeof a.returnHomeTurnsLeft === 'number') {
      const left = a.returnHomeTurnsLeft - 1;
      if (left <= 0) {
        if (a.sourceAllyKingdomId && nextRelations[a.sourceAllyKingdomId]) {
          nextRelations[a.sourceAllyKingdomId] = {
            ...nextRelations[a.sourceAllyKingdomId],
            alliedExpeditionActive: false,
          };
        }
        logs.push(`${a.name} concluded its expedition and returned home under its kingdom's command.`);
        continue;
      }
      nextArmies.push({
        ...a,
        locationNodeId: locId,
        routeNodeIds: route,
        targetNodeId: targetId,
        etaTurns: eta,
        supplies,
        returnHomeTurnsLeft: left,
      });
      continue;
    }

    nextArmies.push({
      ...a,
      locationNodeId: locId,
      routeNodeIds: route,
      targetNodeId: targetId,
      etaTurns: eta,
      supplies,
    });
  }

  const netGold = income - upkeepTotal;
  const turnMsg = `Season Turn ${state.turn + 1}: +${income} Revenue, -${upkeepTotal} Military Upkeep (Net ${netGold >= 0 ? '+' : ''}${netGold}).`;

  return applySubhedarTurnGovernance(
    ensureSubhedarAndCaptureState(
      advanceIntelligenceAndOrdersTurn({
        ...state,
        turn: state.turn + 1,
        treasury: Math.max(0, state.treasury + netGold),
        foodReserve: Math.max(0, state.foodReserve + foodGain),
        horsesReserve: state.horsesReserve + horseGain,
        territories: nextTerritories,
        relations: nextRelations,
        armies: nextArmies,
        lastEventLog: [turnMsg, ...logs, ...state.lastEventLog].slice(0, 12),
      })
    )
  );
}

export function switchStrategyEra(state: StrategyWorldState, era: HistoricalEra): StrategyWorldState {
  const nextTerritories: Record<string, TerritoryState> = { ...state.territories };
  if (state.turn === 1) {
    for (const node of SUBCONTINENT_NODES) {
      const ownerId = node.defaultOwnerByEra[era];
      nextTerritories[node.id] = {
        ...nextTerritories[node.id],
        ownerId,
      };
    }
  }
  return {
    ...state,
    era,
    territories: nextTerritories,
    lastEventLog: [`Timeline set to ${era} CE.`, ...state.lastEventLog].slice(0, 12),
  };
}
