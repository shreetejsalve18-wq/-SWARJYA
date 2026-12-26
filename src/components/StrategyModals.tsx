import React, { useMemo, useState } from 'react';
import {
  Anchor,
  CheckCircle2,
  Compass,
  Crown,
  Handshake,
  Landmark,
  Navigation,
  Plus,
  Shield,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { soundEngine } from '../audio/SoundEngine';
import { FORMATIONS, TREATY_LABELS, UNIT_CLASSES } from '../data/military';
import { getKingdomRuler, KINGDOM_BASE_DEFS, SUBCONTINENT_NODES } from '../data/subcontinent';
import {
  ActiveStrategicBattleSpec,
  ArmyFormation,
  KingdomId,
  Language,
  StrategyWorldState,
  TreatyType,
  UnitType,
  WeatherType,
} from '../types/game';
import { computeArmyPower } from '../utils/strategyEngine';

const ModalShell: React.FC<{
  title: string;
  subtitle?: string;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}> = ({ title, subtitle, onClose, wide, children }) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060A13]/88 p-3 md:p-5 overflow-y-auto">
    <div
      className={`w-full ${
        wide ? 'max-w-5xl' : 'max-w-2xl'
      } bg-[#0B111E] border border-[#D4A853]/40 rounded-2xl p-4 md:p-6 shadow-2xl space-y-4`}
    >
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#D4A853]/20">
        <div>
          <h2 className="font-display text-lg md:text-xl font-bold text-[#F5EFE6] flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#D96B27]" />
            {title}
          </h2>
          {subtitle && <p className="text-xs text-[#D4A853] mt-0.5">{subtitle}</p>}
        </div>
        <button
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="p-1.5 rounded-lg bg-[#162038] hover:bg-[#223154] text-[#F5EFE6]/80 cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {children}
    </div>
  </div>
);

/* ============================================================================
   1. ARMY RECRUITMENT, UNITS, COMMANDERS, FORMATIONS & 3D SQUAD DEPLOYMENT
   ============================================================================ */
interface ArmyModalProps {
  strategy: StrategyWorldState;
  language: Language;
  onClose: () => void;
  onRecruitUnits: (divisionId: string, unitType: UnitType, count: number) => void;
  onTrainTier: (divisionId: string, unitType: UnitType) => void;
  onAssignCommander: (divisionId: string, commanderId: string) => void;
  onCreateDivision: (name: string, locationNodeId: string, isNaval: boolean) => void;
  onSetFormation: (divisionId: string, formation: ArmyFormation) => void;
  onResupply: (divisionId: string) => void;
  onDispatchDivision: (divisionId: string, targetNodeId: string) => void;
  onDeploySquadTo3D: (friendlyCount: number, alliedCount: number, alliedColor: string) => void;
}

export const ArmyModal: React.FC<ArmyModalProps> = ({
  strategy,
  language,
  onClose,
  onRecruitUnits,
  onTrainTier,
  onAssignCommander,
  onCreateDivision,
  onSetFormation,
  onResupply,
  onDispatchDivision,
  onDeploySquadTo3D,
}) => {
  const swarajyaDivisions = useMemo(
    () => strategy.armies.filter((a) => a.ownerKingdomId === strategy.playerKingdomId || a.isAlliedSupport),
    [strategy.armies, strategy.playerKingdomId]
  );
  const [selectedDivId, setSelectedDivId] = useState<string>(swarajyaDivisions[0]?.id || '');
  const [marchDestId, setMarchDestId] = useState<string>('sc_pune');
  const [newRegName, setNewRegName] = useState('');

  const div = swarajyaDivisions.find((a) => a.id === selectedDivId) || swarajyaDivisions[0];
  const power = div ? computeArmyPower(div, strategy.commanders) : 0;
  const activeCommanders = strategy.commanders.filter(
    (c) => c.kingdomId === strategy.playerKingdomId && c.status === 'active'
  );
  const alliedActive = strategy.armies.find((a) => a.isAlliedSupport);
  const alliedColor = alliedActive?.sourceAllyKingdomId
    ? KINGDOM_BASE_DEFS[alliedActive.sourceAllyKingdomId]?.color || '#1F7A8C'
    : '#1F7A8C';

  return (
    <ModalShell
      title="Swarajya Military Command & Army Management"
      subtitle={`Treasury: ${strategy.treasury} · Food: ${strategy.foodReserve} · Horses: ${strategy.horsesReserve} · Iron: ${strategy.ironReserve}`}
      onClose={onClose}
      wide
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 max-h-[70vh] overflow-y-auto pr-1">
        {/* Divisions Sidebar */}
        <div className="lg:col-span-4 space-y-2.5">
          <div className="space-y-1.5">
            {swarajyaDivisions.map((d) => {
              const pwr = computeArmyPower(d, strategy.commanders);
              const nodeName = SUBCONTINENT_NODES.find((n) => n.id === d.locationNodeId)?.name.en || d.locationNodeId;
              return (
                <button
                  key={d.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedDivId(d.id);
                  }}
                  className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    div?.id === d.id
                      ? 'bg-[#1D2D4C] border-[#D96B27]'
                      : 'bg-[#121C30] border-[#D4A853]/20 hover:border-[#D4A853]/55'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold text-white">
                    <span className="truncate flex items-center gap-1.5">
                      {d.isNaval ? <Anchor className="w-3.5 h-3.5 text-sky-300" /> : <Users className="w-3.5 h-3.5 text-[#E8925A]" />}
                      {d.name}
                    </span>
                    <span className="font-mono-tabular text-[#D4A853]">{pwr}</span>
                  </div>
                  <div className="text-[11px] text-[#F5EFE6]/70 mt-1 flex items-center justify-between">
                    <span className="truncate">{nodeName}</span>
                    {d.isAlliedSupport && <span className="text-cyan-300 font-semibold">Allied Force</span>}
                  </div>
                  {d.targetNodeId && (
                    <div className="text-[10px] text-amber-300 mt-0.5">
                      Marching ({d.etaTurns} turn ETA)
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Commission New Regiment */}
          <div className="bg-[#121C30] border border-[#D4A853]/25 rounded-xl p-3 space-y-2">
            <div className="text-xs font-semibold text-[#D4A853]">Commission New Division</div>
            <input
              type="text"
              value={newRegName}
              onChange={(e) => setNewRegName(e.target.value)}
              placeholder="Regiment name..."
              className="w-full rounded-lg bg-[#0B111E] border border-[#D4A853]/30 px-2.5 py-1.5 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => {
                  onCreateDivision(newRegName || 'Mavala Column', 'sc_rajgad', false);
                  setNewRegName('');
                }}
                className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#D96B27] hover:bg-[#E57933] text-white text-[11px] font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Land (250)
              </button>
              <button
                onClick={() => {
                  onCreateDivision(newRegName || 'Konkan Fleet', 'sc_sindhudurg', true);
                  setNewRegName('');
                }}
                className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#1F4A6E] hover:bg-[#285E8B] text-white text-[11px] font-semibold cursor-pointer"
              >
                <Anchor className="w-3.5 h-3.5" /> Fleet (360)
              </button>
            </div>
          </div>

          {/* Deploy Personal 3D Escort Squad */}
          <button
            onClick={() => onDeploySquadTo3D(4, alliedActive ? 3 : 0, alliedColor)}
            className="w-full py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Shield className="w-4 h-4" />
            Deploy Escort Squad into 3D Open World
          </button>
        </div>

        {/* Active Division Detail & 9-Class Recruitment */}
        {div && (
          <div className="lg:col-span-8 space-y-3">
            <div className="bg-[#121C30] border border-[#D4A853]/35 rounded-xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-white">{div.name}</h3>
                  <div className="text-xs text-[#D4A853] font-mono-tabular">
                    Combat Power: {power} · Morale: {div.morale}% · Supplies: {div.supplies}%
                  </div>
                </div>
                <button
                  onClick={() => onResupply(div.id)}
                  className="px-3 py-1.5 rounded-lg bg-[#1B3A2C] hover:bg-[#244E3B] text-emerald-100 text-xs font-semibold cursor-pointer"
                >
                  Replenish Supplies
                </button>
              </div>

              {/* Commander & Formation & March */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-[#D4A853] mb-1">Assigned Commander</label>
                  <select
                    disabled={div.isAlliedSupport}
                    value={div.commanderId || ''}
                    onChange={(e) => onAssignCommander(div.id, e.target.value)}
                    className="w-full rounded-lg bg-[#0B111E] border border-[#D4A853]/30 px-2 py-1.5 text-xs text-white"
                  >
                    <option value="">-- Select Commander --</option>
                    {activeCommanders.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (Cmd {c.commandSkill})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] text-[#D4A853] mb-1">Tactical Formation</label>
                  <select
                    value={div.formation}
                    onChange={(e) => onSetFormation(div.id, e.target.value as ArmyFormation)}
                    className="w-full rounded-lg bg-[#0B111E] border border-[#D4A853]/30 px-2 py-1.5 text-xs text-white"
                  >
                    {(Object.keys(FORMATIONS) as ArmyFormation[]).map((fk) => (
                      <option key={fk} value={fk}>
                        {FORMATIONS[fk].name[language] || FORMATIONS[fk].name.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] text-[#D4A853] mb-1">March Destination</label>
                  <div className="flex gap-1">
                    <select
                      value={marchDestId}
                      onChange={(e) => setMarchDestId(e.target.value)}
                      className="flex-1 rounded-lg bg-[#0B111E] border border-[#D4A853]/30 px-2 py-1.5 text-xs text-white"
                    >
                      {SUBCONTINENT_NODES.filter((n) => !div.isNaval || n.hasPort).map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name.en}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => onDispatchDivision(div.id, marchDestId)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#D96B27] hover:bg-[#E57933] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Current Units in Division */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#F5EFE6]/85">Active Troops</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {div.units.map((u) => {
                    const def = UNIT_CLASSES[u.type];
                    return (
                      <div
                        key={u.type}
                        className="bg-[#0B111E] border border-white/10 rounded-lg p-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-white">
                            {def.name[language] || def.name.en}
                          </div>
                          <div className="text-[11px] text-[#D4A853] font-mono-tabular">
                            {u.count} soldiers · Tier {u.level}/3
                          </div>
                        </div>
                        {!div.isAlliedSupport && u.level < 3 && (
                          <button
                            onClick={() => onTrainTier(div.id, u.type)}
                            className="px-2 py-1 rounded bg-[#1D2D4C] hover:bg-[#293F69] text-[#D4A853] text-[10px] font-semibold cursor-pointer"
                          >
                            Drill ({220 * u.level})
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Recruit All 9 Unit Classes */}
            {!div.isAlliedSupport && (
              <div className="bg-[#121C30] border border-[#D4A853]/30 rounded-xl p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-[#D4A853] uppercase tracking-wider">
                  Recruit & Train Units ({div.isNaval ? 'Naval Squadron' : 'Land Regiment'})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {(Object.keys(UNIT_CLASSES) as UnitType[])
                    .filter((ut) => UNIT_CLASSES[ut].isNaval === div.isNaval)
                    .map((ut) => {
                      const def = UNIT_CLASSES[ut];
                      const batch = ut === 'naval_unit' ? 4 : ut === 'artillery' ? 10 : 25;
                      const cost = def.recruitCost * Math.max(1, Math.round(batch / 10));
                      return (
                        <div
                          key={ut}
                          className="bg-[#0B111E] border border-[#D4A853]/20 rounded-lg p-2.5 flex flex-col justify-between gap-2"
                        >
                          <div>
                            <div className="text-xs font-bold text-white">
                              {def.name[language] || def.name.en}
                            </div>
                            <div className="text-[10px] text-[#F5EFE6]/65 mt-0.5">{def.terrainBonus}</div>
                            <div className="text-[10px] text-[#D4A853] font-mono-tabular mt-1">
                              ATK {def.attack} · DEF {def.defense} · Cost {cost}
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              soundEngine.playClick();
                              onRecruitUnits(div.id, ut, batch);
                            }}
                            className="w-full py-1.5 rounded bg-[#D96B27] hover:bg-[#E57933] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Recruit +{batch}
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
};

/* ============================================================================
   2. DIPLOMACY & INDEPENDENT ALLIED KINGDOMS MODAL
   ============================================================================ */
interface DiplomacyModalProps {
  strategy: StrategyWorldState;
  language: Language;
  onClose: () => void;
  onProposeTreaty: (kingdomId: KingdomId, treaty: TreatyType) => void;
}

export const DiplomacyModal: React.FC<DiplomacyModalProps> = ({
  strategy,
  language,
  onClose,
  onProposeTreaty,
}) => {
  const externalKingdoms = (Object.keys(KINGDOM_BASE_DEFS) as KingdomId[]).filter(
    (k) => k !== strategy.playerKingdomId
  );
  const [selectedKingdomId, setSelectedKingdomId] = useState<KingdomId>(externalKingdoms[0]);
  const kingdom = strategy.kingdoms[selectedKingdomId];
  const rel = strategy.relations[selectedKingdomId];
  const ruler = getKingdomRuler(selectedKingdomId, strategy.era);

  return (
    <ModalShell
      title="Subcontinent Diplomacy, Treaties & Sovereign Alliances"
      subtitle="Allied kingdoms remain independent under their own rulers and may dispatch separate supporting armies."
      onClose={onClose}
      wide
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 max-h-[70vh] overflow-y-auto pr-1">
        <div className="lg:col-span-5 space-y-1.5">
          {externalKingdoms.map((kid) => {
            const k = strategy.kingdoms[kid];
            const r = strategy.relations[kid];
            return (
              <button
                key={kid}
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedKingdomId(kid);
                }}
                className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  selectedKingdomId === kid
                    ? 'bg-[#1D2D4C] border-[#D96B27]'
                    : 'bg-[#121C30] border-[#D4A853]/20 hover:border-[#D4A853]/55'
                }`}
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  <span
                    className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/40"
                    style={{ backgroundColor: k.color }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {k.name[language] || k.name.en}
                    </div>
                    <div className="text-[10px] text-[#F5EFE6]/65 truncate">
                      {getKingdomRuler(kid, strategy.era)}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0 text-[11px] font-mono-tabular">
                  {r.atWar ? (
                    <span className="text-red-400 font-bold">AT WAR</span>
                  ) : (
                    <span className={r.opinion >= 20 ? 'text-emerald-300' : 'text-[#D4A853]'}>
                      {r.opinion >= 0 ? `+${r.opinion}` : r.opinion}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 space-y-3">
          <div className="bg-[#121C30] border border-[#D4A853]/35 rounded-xl p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  {kingdom.name[language] || kingdom.name.en}
                </h3>
                <div className="text-xs text-[#D4A853]">
                  Sovereign Ruler ({strategy.era} CE): {ruler}
                </div>
              </div>
              <span
                className="px-2.5 py-1 rounded text-xs font-bold text-white font-mono-tabular"
                style={{ backgroundColor: kingdom.color }}
              >
                Army Power {kingdom.armyPower}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs font-mono-tabular bg-[#0B111E] rounded-lg p-2.5 border border-white/10">
              <span>Opinion: {rel.opinion}</span>
              <span>Trade: +{rel.tradeVolume}/turn</span>
              <span>
                Expedition: {rel.alliedExpeditionActive ? 'Deployed' : 'Standby'}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {rel.activeTreaties.length === 0 ? (
                <span className="text-[#F5EFE6]/55">No formal treaties signed yet.</span>
              ) : (
                rel.activeTreaties.map((tr) => (
                  <span
                    key={tr}
                    className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/45 text-emerald-200 font-semibold"
                  >
                    {TREATY_LABELS[tr].name[language] || TREATY_LABELS[tr].name.en}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(Object.keys(TREATY_LABELS) as TreatyType[]).map((tr) => {
              const info = TREATY_LABELS[tr];
              const active = rel.activeTreaties.includes(tr);
              return (
                <button
                  key={tr}
                  onClick={() => {
                    soundEngine.playClick();
                    onProposeTreaty(selectedKingdomId, tr);
                  }}
                  className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#132924] border-emerald-500/50'
                      : 'bg-[#121C30] hover:bg-[#192844] border-[#D4A853]/25 hover:border-[#D96B27]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-xs font-bold text-white">
                    <span className="flex items-center gap-1.5">
                      <Handshake className="w-3.5 h-3.5 text-[#D4A853]" />
                      {info.name[language] || info.name.en}
                    </span>
                    {active && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                  </div>
                  <p className="text-[11px] text-[#F5EFE6]/70 mt-1">{info.description}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

/* ============================================================================
   3. WAR, SIEGE & 3D REAL-TIME BATTLE COMMANDER MODAL
   ============================================================================ */
interface WarBattleModalProps {
  strategy: StrategyWorldState;
  language: Language;
  onClose: () => void;
  onDeclareWar: (targetNodeId: string, reason: string) => void;
  onLaunch3DBattle: (spec: ActiveStrategicBattleSpec, alliedColor: string) => void;
}

export const WarBattleModal: React.FC<WarBattleModalProps> = ({
  strategy,
  language,
  onClose,
  onDeclareWar,
  onLaunch3DBattle,
}) => {
  const unresolvedWars = strategy.wars.filter((w) => !w.battleResolved);
  const hostileTargets = SUBCONTINENT_NODES.filter(
    (n) => strategy.territories[n.id]?.ownerId !== strategy.playerKingdomId
  );

  const [selectedWarId, setSelectedWarId] = useState<string>(unresolvedWars[0]?.id || '');
  const [declareTargetId, setDeclareTargetId] = useState<string>(hostileTargets[0]?.id || 'sc_bijapur');
  const [playerDivId, setPlayerDivId] = useState<string>(
    strategy.armies.find((a) => a.ownerKingdomId === strategy.playerKingdomId && !a.isNaval)?.id ||
      strategy.armies[0]?.id ||
      ''
  );
  const [alliedDivId, setAlliedDivId] = useState<string>(
    strategy.armies.find((a) => a.isAlliedSupport)?.id || ''
  );
  const [formation, setFormation] = useState<ArmyFormation>('skirmish');
  const [approach, setApproach] = useState<ActiveStrategicBattleSpec['approach']>('flanking');
  const [weather, setWeather] = useState<WeatherType>('golden');

  const activeWar = unresolvedWars.find((w) => w.id === selectedWarId) || unresolvedWars[0] || null;
  const playerDivs = strategy.armies.filter((a) => a.ownerKingdomId === strategy.playerKingdomId);
  const alliedDivs = strategy.armies.filter((a) => a.isAlliedSupport);

  const pDiv = playerDivs.find((d) => d.id === playerDivId) || playerDivs[0];
  const aDiv = alliedDivs.find((d) => d.id === alliedDivId) || null;
  const node = activeWar ? SUBCONTINENT_NODES.find((n) => n.id === activeWar.contestedNodeId) : null;
  const terr = activeWar ? strategy.territories[activeWar.contestedNodeId] : null;
  const enemyPow = node ? Math.round(node.garrisonStrength * (terr?.fortified ? 1.15 : 0.95)) : 0;
  const pPow = pDiv ? computeArmyPower(pDiv, strategy.commanders) : 0;
  const aPow = aDiv ? computeArmyPower(aDiv, strategy.commanders) : 0;

  return (
    <ModalShell
      title="War Planning & Real-Time 3D Battle Command"
      subtitle="Declare war, assign formations, bring independent allied expedition forces, and command the live 3D siege or field battle."
      onClose={onClose}
      wide
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 max-h-[70vh] overflow-y-auto pr-1">
        <div className="lg:col-span-5 space-y-3">
          <div className="bg-[#121C30] border border-red-500/30 rounded-xl p-3 space-y-2">
            <div className="text-xs font-bold text-red-300">Declare New Campaign / Siege</div>
            <select
              value={declareTargetId}
              onChange={(e) => setDeclareTargetId(e.target.value)}
              className="w-full rounded-lg bg-[#0B111E] border border-[#D4A853]/30 px-2.5 py-1.5 text-xs text-white"
            >
              {hostileTargets.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name.en} ({KINGDOM_BASE_DEFS[strategy.territories[n.id].ownerId].name.en})
                </option>
              ))}
            </select>
            <button
              onClick={() => {
                soundEngine.playClick();
                onDeclareWar(declareTargetId, 'Strategic expansion of Swarajya borders');
              }}
              className="w-full py-2 rounded-lg bg-[#A82E22] hover:bg-[#C83B2B] text-white text-xs font-bold cursor-pointer"
            >
              Declare War on Target Territory
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#D4A853]">Active Wars ({unresolvedWars.length})</div>
            {unresolvedWars.length === 0 ? (
              <div className="text-xs text-[#F5EFE6]/60 bg-[#121C30] p-3 rounded-xl border border-white/10">
                No active unresolved wars. Declare war above or via the Subcontinent Map.
              </div>
            ) : (
              unresolvedWars.map((w) => {
                const wn = SUBCONTINENT_NODES.find((n) => n.id === w.contestedNodeId);
                return (
                  <button
                    key={w.id}
                    onClick={() => setSelectedWarId(w.id)}
                    className={`w-full text-left p-3 rounded-xl border cursor-pointer ${
                      activeWar?.id === w.id
                        ? 'bg-[#2B161B] border-[#D96B27]'
                        : 'bg-[#121C30] border-[#D4A853]/20'
                    }`}
                  >
                    <div className="text-xs font-bold text-white">
                      {wn?.name[language] || wn?.name.en || w.contestedNodeId}
                    </div>
                    <div className="text-[11px] text-[#D4A853]">
                      vs {strategy.kingdoms[w.defenderId].name.en}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-7">
          {activeWar && node && pDiv ? (
            <div className="bg-[#121C30] border border-[#D4A853]/35 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-white">
                  {node.kind === 'fort' ? 'Fort Siege:' : 'Field Battle:'} {node.name[language] || node.name.en}
                </h3>
                <span className="text-xs text-red-300 font-semibold">
                  {strategy.kingdoms[activeWar.defenderId].name.en}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center bg-[#0B111E] rounded-lg p-3 border border-white/10 font-mono-tabular">
                <div>
                  <div className="text-[10px] text-[#D4A853]">Swarajya Power</div>
                  <div className="text-base font-bold text-white">{pPow}</div>
                </div>
                <div>
                  <div className="text-[10px] text-cyan-300">Allied Support</div>
                  <div className="text-base font-bold text-cyan-200">{aPow}</div>
                </div>
                <div>
                  <div className="text-[10px] text-red-300">Enemy Garrison</div>
                  <div className="text-base font-bold text-red-300">{enemyPow}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="block text-[10px] text-[#D4A853] mb-1">Lead Swarajya Army</label>
                  <select
                    value={pDiv.id}
                    onChange={(e) => setPlayerDivId(e.target.value)}
                    className="w-full rounded-lg bg-[#0B111E] border border-[#D4A853]/30 px-2.5 py-1.5 text-white"
                  >
                    {playerDivs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} (Power {computeArmyPower(d, strategy.commanders)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] text-cyan-300 mb-1">Independent Allied Force</label>
                  <select
                    value={alliedDivId}
                    onChange={(e) => setAlliedDivId(e.target.value)}
                    className="w-full rounded-lg bg-[#0B111E] border border-[#D4A853]/30 px-2.5 py-1.5 text-white"
                  >
                    <option value="">None (Swarajya Alone)</option>
                    {alliedDivs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} (Power {computeArmyPower(d, strategy.commanders)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] text-[#D4A853] mb-1">Formation</label>
                  <select
                    value={formation}
                    onChange={(e) => setFormation(e.target.value as ArmyFormation)}
                    className="w-full rounded-lg bg-[#0B111E] border border-[#D4A853]/30 px-2.5 py-1.5 text-white"
                  >
                    {(Object.keys(FORMATIONS) as ArmyFormation[]).map((f) => (
                      <option key={f} value={f}>
                        {FORMATIONS[f].name[language] || FORMATIONS[f].name.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] text-[#D4A853] mb-1">Tactical Approach & Weather</label>
                  <div className="flex gap-1.5">
                    <select
                      value={approach}
                      onChange={(e) => setApproach(e.target.value as ActiveStrategicBattleSpec['approach'])}
                      className="flex-1 rounded-lg bg-[#0B111E] border border-[#D4A853]/30 px-2 py-1.5 text-white"
                    >
                      <option value="flanking">Ganimi Flanking</option>
                      <option value="frontal_assault">Frontal Charge</option>
                      <option value="siege_bombard">Cannon Bombard</option>
                      <option value="ambush">Pass Ambush</option>
                    </select>
                    <select
                      value={weather}
                      onChange={(e) => setWeather(e.target.value as WeatherType)}
                      className="rounded-lg bg-[#0B111E] border border-[#D4A853]/30 px-2 py-1.5 text-white"
                    >
                      <option value="golden">Golden</option>
                      <option value="clear">Clear</option>
                      <option value="mist">Mist</option>
                      <option value="monsoon">Monsoon</option>
                      <option value="night">Night</option>
                    </select>
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  soundEngine.playClick();
                  const alliedColor = aDiv?.sourceAllyKingdomId
                    ? KINGDOM_BASE_DEFS[aDiv.sourceAllyKingdomId].color
                    : '#1F7A8C';
                  onLaunch3DBattle(
                    {
                      warId: activeWar.id,
                      targetNodeId: activeWar.contestedNodeId,
                      defenderKingdomId: activeWar.defenderId,
                      playerDivisionId: pDiv.id,
                      alliedDivisionId: aDiv?.id || null,
                      formation,
                      approach,
                      weather,
                      isSiege: node.kind === 'fort',
                      enemyPower: enemyPow,
                      playerPower: pPow,
                      alliedPower: aPow,
                      linkedHubId: node.linkedHubId || 'pratapgad',
                    },
                    alliedColor
                  );
                }}
                className="w-full py-3 rounded-xl bg-[#D96B27] hover:bg-[#E57933] text-white text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
              >
                <Swords className="w-4 h-4" />
                Command Real-Time 3D {node.kind === 'fort' ? 'Fort Siege' : 'Field Battle'}
              </button>
            </div>
          ) : (
            <div className="bg-[#121C30] border border-[#D4A853]/25 rounded-xl p-6 text-center text-sm text-[#F5EFE6]/70">
              Select or declare a war on the left to deploy Swarajya forces into real-time 3D combat.
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};

/* ============================================================================
   4. CONQUEST & HONORABLE PRISONER MANAGEMENT MODAL
   ============================================================================ */
interface ConquestModalProps {
  strategy: StrategyWorldState;
  onClose: () => void;
  onSoldierAction: (action: 'evaluate' | 'integrate' | 'garrison' | 'release') => void;
  onCommanderAction: (action: 'recruit' | 'negotiate' | 'imprison' | 'release') => void;
}

export const ConquestModal: React.FC<ConquestModalProps> = ({
  strategy,
  onClose,
  onSoldierAction,
  onCommanderAction,
}) => {
  const pool = strategy.pendingConquest;
  if (!pool) return null;
  const node = SUBCONTINENT_NODES.find((n) => n.id === pool.nodeId);

  return (
    <ModalShell
      title={`Victory & Conquest: ${node?.name.en || pool.nodeId}`}
      subtitle="Civilian population preserved under Swarajya charter. Resolve captured garrison troops and commander honorably."
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="bg-[#132924] border border-emerald-500/45 rounded-xl p-3 text-xs text-emerald-100">
          Territory transferred to Maratha Swarajya. Local villagers, temples, and markets remain unharmed and open for administration.
        </div>

        {/* Captured Soldiers */}
        {pool.soldiersCount > 0 ? (
          <div className="bg-[#121C30] border border-[#D4A853]/30 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-white">
                Captured Garrison Troops: {pool.soldiersCount}
              </div>
              <div className="text-xs font-mono-tabular text-[#D4A853]">
                Loyalty {pool.soldierLoyalty}% · Morale {pool.soldierMorale}%
              </div>
            </div>
            <div className="text-[11px] text-[#F5EFE6]/75">
              {pool.evaluated
                ? 'Evaluation completed: troops are assured and eligible for army integration.'
                : 'Soldiers must be evaluated for loyalty (>= 65%) before integrating into field armies.'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onSoldierAction('evaluate')}
                className="py-2 px-3 rounded-lg bg-[#1F4A6E] hover:bg-[#285E8B] text-white text-xs font-semibold cursor-pointer"
              >
                Evaluate Loyalty & Morale
              </button>
              <button
                onClick={() => onSoldierAction('integrate')}
                disabled={!pool.evaluated && pool.soldierLoyalty < 65}
                className={`py-2 px-3 rounded-lg text-xs font-semibold ${
                  pool.evaluated || pool.soldierLoyalty >= 65
                    ? 'bg-[#D96B27] hover:bg-[#E57933] text-white cursor-pointer'
                    : 'bg-[#0B111E] text-slate-500 border border-white/10 cursor-not-allowed'
                }`}
              >
                Integrate Loyal Soldiers
              </button>
              <button
                onClick={() => onSoldierAction('garrison')}
                className="py-2 px-3 rounded-lg bg-[#182640] hover:bg-[#223558] text-[#F5EFE6] text-xs font-semibold cursor-pointer"
              >
                Assign to Local Garrison
              </button>
              <button
                onClick={() => onSoldierAction('release')}
                className="py-2 px-3 rounded-lg bg-[#1B3A2C] hover:bg-[#244E3B] text-emerald-100 text-xs font-semibold cursor-pointer"
              >
                Release Safely Home
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-[#121C30] border border-white/10 rounded-xl p-3 text-xs text-emerald-300">
            Captured garrison troops resolved.
          </div>
        )}

        {/* Captured Enemy Commander */}
        {pool.capturedCommander && (
          <div className="bg-[#121C30] border border-[#D4A853]/35 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Crown className="w-4 h-4 text-[#D4A853]" />
                {pool.capturedCommander.name}
              </div>
              <span className="text-xs text-[#D4A853]">
                {pool.capturedCommander.title} (Skill {pool.capturedCommander.commandSkill})
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onCommanderAction('recruit')}
                className="py-2 px-3 rounded-lg bg-[#D96B27] hover:bg-[#E57933] text-white text-xs font-semibold cursor-pointer"
              >
                Recruit to Swarajya
              </button>
              <button
                onClick={() => onCommanderAction('negotiate')}
                className="py-2 px-3 rounded-lg bg-[#1F4A6E] hover:bg-[#285E8B] text-white text-xs font-semibold cursor-pointer"
              >
                Negotiate Indemnity (+600)
              </button>
              <button
                onClick={() => onCommanderAction('imprison')}
                className="py-2 px-3 rounded-lg bg-[#2A1C1F] hover:bg-[#3A252A] text-amber-100 text-xs font-semibold cursor-pointer"
              >
                Hold in Fort Custody
              </button>
              <button
                onClick={() => onCommanderAction('release')}
                className="py-2 px-3 rounded-lg bg-[#1B3A2C] hover:bg-[#244E3B] text-emerald-100 text-xs font-semibold cursor-pointer"
              >
                Release Honorably (+16 Op.)
              </button>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

/* ============================================================================
   5. KINGDOM & VILLAGE GOVERNANCE ADMINISTRATION MODAL
   ============================================================================ */
interface KingdomAdminModalProps {
  strategy: StrategyWorldState;
  language: Language;
  onClose: () => void;
  onAdminAction: (
    nodeId: string,
    action: 'food_water' | 'roads_markets' | 'safety_patrol' | 'tax_down' | 'tax_up'
  ) => void;
}

export const KingdomAdminModal: React.FC<KingdomAdminModalProps> = ({
  strategy,
  language,
  onClose,
  onAdminAction,
}) => {
  const ownedNodes = SUBCONTINENT_NODES.filter(
    (n) => strategy.territories[n.id]?.ownerId === strategy.playerKingdomId
  );

  return (
    <ModalShell
      title="Swarajya Kingdom & Village Administration"
      subtitle={`Manage taxes, grain, wells, roads, markets, and safety patrols. Treasury: ${strategy.treasury} · Food Reserve: ${strategy.foodReserve}`}
      onClose={onClose}
      wide
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[68vh] overflow-y-auto pr-1">
        {ownedNodes.map((n) => {
          const tState = strategy.territories[n.id];
          return (
            <div
              key={n.id}
              className="bg-[#121C30] border border-[#D4A853]/30 rounded-xl p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-sm font-bold text-white">
                    {n.name[language] || n.name.en}
                  </h4>
                  <div className="text-[11px] text-[#D4A853]">
                    Pop {tState.population.toLocaleString()} · Trade +{tState.tradeIncome}/turn
                  </div>
                </div>
                <span className="font-mono-tabular text-xs px-2 py-0.5 rounded bg-[#0B111E] border border-[#D4A853]/30 text-amber-200">
                  Tax {tState.taxRate}%
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono-tabular bg-[#0B111E] p-2 rounded-lg border border-white/10">
                <span>Food {tState.foodSupply}%</span>
                <span>Water {tState.waterSupply}%</span>
                <span>Roads {tState.roadQuality}%</span>
                <span>Market {tState.marketActivity}%</span>
                <span>Safety {tState.safetyIndex}%</span>
                <span className={tState.satisfaction >= 70 ? 'text-emerald-300' : 'text-amber-300'}>
                  Mood {tState.satisfaction}%
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <button
                  onClick={() => onAdminAction(n.id, 'food_water')}
                  className="px-2.5 py-1.5 rounded bg-[#1B3A2C] hover:bg-[#244E3B] text-emerald-100 font-semibold cursor-pointer"
                >
                  Grain & Wells (-180 Food)
                </button>
                <button
                  onClick={() => onAdminAction(n.id, 'roads_markets')}
                  className="px-2.5 py-1.5 rounded bg-[#1F4A6E] hover:bg-[#285E8B] text-white font-semibold cursor-pointer"
                >
                  Roads & Market (-240)
                </button>
                <button
                  onClick={() => onAdminAction(n.id, 'safety_patrol')}
                  className="px-2.5 py-1.5 rounded bg-[#182640] hover:bg-[#223558] text-[#F5EFE6] font-semibold cursor-pointer"
                >
                  Patrols (-180)
                </button>
                <button
                  onClick={() => onAdminAction(n.id, 'tax_down')}
                  className="px-2.5 py-1.5 rounded bg-[#D96B27] hover:bg-[#E57933] text-white font-semibold cursor-pointer"
                >
                  Tax -3%
                </button>
                <button
                  onClick={() => onAdminAction(n.id, 'tax_up')}
                  className="px-2.5 py-1.5 rounded bg-[#2A1C1F] hover:bg-[#3A252A] text-amber-200 font-semibold cursor-pointer"
                >
                  Tax +3%
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
};
