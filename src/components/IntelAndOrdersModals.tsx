import React, { useMemo, useState } from 'react';
import {
  Anchor,
  Compass,
  Eye,
  Flag,
  Lock,
  Radio,
  ScrollText,
  Shield,
  ShieldAlert,
  Ship,
  Swords,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  GENERAL_ORDER_META,
  SHIP_CLASS_SPECS,
  SPY_DISGUISES,
} from '../data/intelligence';
import { getKingdomRuler, SUBCONTINENT_NODES } from '../data/subcontinent';
import {
  GeneralOrderType,
  KingdomId,
  Language,
  NavalFleet,
  ShipClass,
  SpyAlertStatus,
  SpyDisguise,
  SpyMissionType,
  StrategyWorldState,
} from '../types/game';
import {
  assignFleetAdmiral,
  boostHqSecurity,
  buildOrderBriefing,
  buildShip,
  cancelGeneralOrder,
  captureEnemySpy,
  dispatchAiSpy,
  dispatchFleetMission,
  ensureExtendedStrategyState,
  getKingdomIntelColor,
  getKingdomIntelSummary,
  investigateEnemySpy,
  issueGeneralOrder,
  recallAiSpy,
  recruitAiSpy,
  recruitCounterIntelOfficer,
  recruitSailors,
} from '../utils/intelligenceEngine';

interface CommonProps {
  strategy: StrategyWorldState;
  language: Language;
  onUpdate: (next: StrategyWorldState) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const MODAL_SHELL =
  'fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm';
const MODAL_CARD =
  'flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-amber-500/35 bg-[#120d0a]/95 text-amber-50 shadow-2xl';
const BTN_GOLD =
  'rounded-lg border border-amber-400/50 bg-amber-600/85 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-500 disabled:opacity-40';
const BTN_GHOST =
  'rounded-lg border border-amber-500/25 bg-white/5 px-3 py-1.5 text-xs font-medium text-amber-100 transition hover:bg-white/10';

export const IntelHeadquartersModal: React.FC<
  CommonProps & { onOpenSpyNetwork: () => void; onOpenCounterIntel: () => void }
> = ({ strategy: rawStrategy, language, onClose, onOpenSpyNetwork, onOpenCounterIntel }) => {
  const strategy = useMemo(() => ensureExtendedStrategyState(rawStrategy), [rawStrategy]);
  const kingdomIds = Object.keys(strategy.kingdoms) as KingdomId[];
  const summaries = useMemo(
    () => kingdomIds.map((kid) => getKingdomIntelSummary(strategy, kid)),
    [strategy, kingdomIds]
  );
  const [selectedK, setSelectedK] = useState<KingdomId>('bijapur');
  const activeSummary = summaries.find((s) => s.kingdomId === selectedK) || summaries[0];
  const reportsForSelected = (strategy.intelReports || []).filter(
    (r) => r.kingdomId === selectedK
  );

  return (
    <div className={MODAL_SHELL}>
      <div className={MODAL_CARD}>
        <div className="flex items-center justify-between border-b border-amber-500/20 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Eye className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-serif text-lg font-bold tracking-wide text-amber-200">
                Intelligence Headquarters (Guptaher Vibhag)
              </h2>
              <p className="text-[11px] text-amber-200/70">
                Turn {strategy.turn} · Subcontinent Coverage Map & Verified Reports
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onOpenSpyNetwork} className={BTN_GOLD}>
              Spy Network & Disguise
            </button>
            <button onClick={onOpenCounterIntel} className={BTN_GHOST}>
              Counter-Intel ({(strategy.enemySpies || []).filter((e) => e.status !== 'captured').length})
            </button>
            <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/10" aria-label="Close">
              <X className="h-5 w-5 text-amber-200" />
            </button>
          </div>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Left: Coverage Map & Legend */}
          <div className="flex flex-col gap-3 lg:col-span-5">
            <div className="rounded-xl border border-amber-500/20 bg-black/40 p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-amber-200">
                <span>Subcontinent Intelligence Map</span>
                <div className="flex items-center gap-2 text-[10px]">
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" /> Strong
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-yellow-400" /> Limited
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-red-500" /> Compromised
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-slate-500" /> Unknown
                  </span>
                </div>
              </div>
              <svg viewBox="0 0 100 100" className="h-64 w-full rounded-lg bg-[#091521]">
                <rect x="0" y="0" width="100" height="100" fill="#0b1d2c" />
                <path
                  d="M22,8 L45,10 L62,18 L86,24 L92,38 L78,44 L66,54 L54,75 L43,92 L35,78 L27,54 L16,38 L12,24 Z"
                  fill="#1f2937"
                  stroke="#64748b"
                  strokeWidth="0.6"
                />
                {SUBCONTINENT_NODES.map((n) => {
                  const ownerId = strategy.territories[n.id]?.ownerId || n.defaultOwnerByEra[strategy.era];
                  const cov = summaries.find((s) => s.kingdomId === ownerId)?.coverage || 'unknown';
                  const color = getKingdomIntelColor(cov);
                  const active = ownerId === selectedK;
                  return (
                    <g
                      key={n.id}
                      className="cursor-pointer"
                      onClick={() => setSelectedK(ownerId)}
                    >
                      <circle
                        cx={n.mapX}
                        cy={n.mapY}
                        r={active ? 2.9 : n.kind === 'fort' || n.kind === 'port' ? 2.1 : 1.7}
                        fill={color}
                        stroke={active ? '#fff' : '#0f172a'}
                        strokeWidth={active ? 0.8 : 0.4}
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {summaries.map((s) => {
                const k = strategy.kingdoms[s.kingdomId];
                const col = getKingdomIntelColor(s.coverage);
                const selected = s.kingdomId === selectedK;
                return (
                  <button
                    key={s.kingdomId}
                    onClick={() => setSelectedK(s.kingdomId)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      selected
                        ? 'border-amber-400 bg-amber-500/15'
                        : 'border-amber-500/15 bg-black/30 hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-semibold text-amber-100">
                        {k.name[language] || k.name.en}
                      </span>
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: col }}
                      />
                    </div>
                    <div className="mt-1 text-[10px] text-amber-200/70">
                      {s.coverage.toUpperCase()} · {s.reliability}% rel.
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Detailed Dossier & Report Feed */}
          <div className="flex flex-col gap-3 lg:col-span-7">
            <div className="rounded-xl border border-amber-500/25 bg-black/40 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-serif text-base font-bold text-amber-200">
                    {strategy.kingdoms[selectedK].name[language] || strategy.kingdoms[selectedK].name.en}
                  </h3>
                  <p className="text-xs text-amber-200/70">
                    Ruler: {getKingdomRuler(selectedK, strategy.era)} · Capital:{' '}
                    {SUBCONTINENT_NODES.find(
                      (n) => n.id === strategy.kingdoms[selectedK].capitalNodeId
                    )?.name.en || strategy.kingdoms[selectedK].capitalNodeId}
                  </p>
                </div>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-950"
                  style={{ backgroundColor: getKingdomIntelColor(activeSummary.coverage) }}
                >
                  {activeSummary.coverage}
                  {activeSummary.isStale ? ' · Aging' : ''}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg bg-white/5 p-2.5">
                  <div className="text-[10px] uppercase text-amber-200/60">Army Power</div>
                  <div className="mt-0.5 text-sm font-bold text-amber-100">
                    {activeSummary.knownArmyPower !== null
                      ? `~${activeSummary.knownArmyPower}`
                      : 'Unknown'}
                  </div>
                </div>
                <div className="rounded-lg bg-white/5 p-2.5">
                  <div className="text-[10px] uppercase text-amber-200/60">Treasury</div>
                  <div className="mt-0.5 text-sm font-bold text-amber-100">
                    {activeSummary.knownTreasury !== null
                      ? `~${activeSummary.knownTreasury}`
                      : 'Unknown'}
                  </div>
                </div>
                <div className="rounded-lg bg-white/5 p-2.5">
                  <div className="text-[10px] uppercase text-amber-200/60">Naval Ships</div>
                  <div className="mt-0.5 text-sm font-bold text-amber-100">
                    {activeSummary.knownFleetCount !== null
                      ? `${activeSummary.knownFleetCount} ships`
                      : 'Unknown'}
                  </div>
                </div>
                <div className="rounded-lg bg-white/5 p-2.5">
                  <div className="text-[10px] uppercase text-amber-200/60">Last Update</div>
                  <div className="mt-0.5 text-sm font-bold text-amber-100">
                    {activeSummary.latestTurn !== null
                      ? `Turn ${activeSummary.latestTurn}`
                      : 'Never'}
                  </div>
                </div>
              </div>

              <p className="mt-3 rounded-lg border border-amber-500/15 bg-black/30 p-2.5 text-xs text-amber-100/90">
                {activeSummary.latestSummary}
              </p>
            </div>

            <div className="flex-1 rounded-xl border border-amber-500/20 bg-black/35 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Verified Field Reports ({reportsForSelected.length})
                </h4>
              </div>
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {reportsForSelected.length === 0 ? (
                  <p className="py-6 text-center text-xs text-amber-200/50">
                    No spy reports yet for this kingdom. Enter personally in disguise or dispatch an AI spy.
                  </p>
                ) : (
                  reportsForSelected.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-lg border border-amber-500/15 bg-white/5 p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between text-[10px] text-amber-300/80">
                        <span className="font-semibold uppercase">
                          {r.category} · {r.sourceName}
                        </span>
                        <span>
                          Turn {r.createdTurn} · {r.reliability}% rel.
                        </span>
                      </div>
                      <p className="mt-1 text-amber-50/90">{r.summary}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SpyNetworkModal: React.FC<
  CommonProps & {
    activeRole: string;
    spyDisguise: SpyDisguise;
    spySuspicion: number;
    spyStatus: SpyAlertStatus;
    onEnterPersonalSpy: (disguise: SpyDisguise, targetKingdomId: KingdomId) => void;
    onChangeDisguise: (disguise: SpyDisguise, targetKingdomId: KingdomId) => void;
    onObserveNow: () => void;
  }
> = ({
  strategy: rawStrategy,
  language,
  onUpdate,
  onClose,
  onToast,
  activeRole,
  spyDisguise,
  spySuspicion,
  spyStatus,
  onEnterPersonalSpy,
  onChangeDisguise,
  onObserveNow,
}) => {
  const strategy = useMemo(() => ensureExtendedStrategyState(rawStrategy), [rawStrategy]);
  const [targetK, setTargetK] = useState<KingdomId>(strategy.personalSpy?.targetKingdomId || 'bijapur');
  const [selectedDisguise, setSelectedDisguise] = useState<SpyDisguise>(spyDisguise || 'traveller');
  const [missionType, setMissionType] = useState<SpyMissionType>('observe_troops');
  const [newCover, setNewCover] = useState<SpyDisguise>('merchant');
  const foreignKingdoms = (Object.keys(strategy.kingdoms) as KingdomId[]).filter(
    (k) => k !== strategy.playerKingdomId
  );

  return (
    <div className={MODAL_SHELL}>
      <div className={MODAL_CARD}>
        <div className="flex items-center justify-between border-b border-amber-500/20 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Radio className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="font-serif text-lg font-bold text-amber-200">
                Personal Spy & Global AI Spy Network
              </h2>
              <p className="text-[11px] text-amber-200/70">
                Infiltrate kingdoms yourself in disguise or deploy multiple AI spies simultaneously.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/10">
            <X className="h-5 w-5 text-amber-200" />
          </button>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Personal Spy Mode */}
          <div className="flex flex-col gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-base font-bold text-emerald-300">
                Personal Spy Mode ("I Become the Spy")
              </h3>
              <span className="rounded bg-black/40 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-200">
                {activeRole === 'spy' ? spyStatus : 'Standby'}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block text-amber-200/80">Target Kingdom</label>
              <select
                value={targetK}
                onChange={(e) => setTargetK(e.target.value as KingdomId)}
                className="w-full rounded-lg border border-amber-500/30 bg-black/60 px-3 py-2 text-amber-50"
              >
                {foreignKingdoms.map((kid) => (
                  <option key={kid} value={kid}>
                    {strategy.kingdoms[kid].name[language] || strategy.kingdoms[kid].name.en}
                  </option>
                ))}
              </select>

              <label className="block pt-1 text-amber-200/80">Choose Disguise Identity</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(SPY_DISGUISES) as SpyDisguise[]).map((d) => {
                  const def = SPY_DISGUISES[d];
                  const active = selectedDisguise === d;
                  return (
                    <button
                      key={d}
                      onClick={() => {
                        setSelectedDisguise(d);
                        onChangeDisguise(d, targetK);
                      }}
                      className={`rounded-lg border px-2 py-1.5 text-left text-[11px] transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                          : 'border-white/10 bg-black/35 text-amber-100/80 hover:bg-white/5'
                      }`}
                    >
                      <div className="font-semibold">{def.name.en}</div>
                      <div className="text-[9px] opacity-70">Risk ×{def.suspicionMult.toFixed(2)}</div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2">
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="text-amber-200/80">Live Guard Suspicion</span>
                  <span className="font-bold text-emerald-300">{spySuspicion}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-black/50">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${spySuspicion}%`,
                      backgroundColor:
                        spySuspicion >= 72 ? '#ef4444' : spySuspicion >= 40 ? '#eab308' : '#22c55e',
                    }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  onClick={() => onEnterPersonalSpy(selectedDisguise, targetK)}
                  className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  Enter 3D World in Disguise
                </button>
                <button
                  onClick={onObserveNow}
                  className="rounded-lg border border-emerald-400/50 bg-black/40 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20"
                >
                  Observe [O]
                </button>
              </div>
            </div>
          </div>

          {/* Global AI Spy Network */}
          <div className="flex flex-col gap-3 rounded-xl border border-amber-500/25 bg-black/35 p-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-base font-bold text-amber-200">
                Active Spy Roster ({(strategy.spies || []).length})
              </h3>
              <div className="flex items-center gap-2">
                <select
                  value={newCover}
                  onChange={(e) => setNewCover(e.target.value as SpyDisguise)}
                  className="rounded border border-amber-500/30 bg-black/60 px-2 py-1 text-[11px]"
                >
                  <option value="merchant">Merchant Cover</option>
                  <option value="traveller">Traveller Cover</option>
                  <option value="sailor">Sailor Cover</option>
                  <option value="messenger">Messenger Cover</option>
                  <option value="royal_envoy">Envoy Cover</option>
                </select>
                <button
                  onClick={() => {
                    const res = recruitAiSpy(strategy, newCover);
                    onToast(res.message);
                    if (res.ok) onUpdate(res.next);
                  }}
                  className={BTN_GOLD}
                >
                  Recruit Spy (220)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-white/5 p-2 text-xs">
              <span className="text-amber-200/75">Mission Type:</span>
              <select
                value={missionType}
                onChange={(e) => setMissionType(e.target.value as SpyMissionType)}
                className="rounded border border-amber-500/30 bg-black/60 px-2 py-1 text-xs"
              >
                <option value="observe_troops">Observe Troops (Military)</option>
                <option value="scout_fort">Scout Fort (Fortification)</option>
                <option value="monitor_port">Monitor Port (Naval)</option>
                <option value="political_court">Court Intrigue (Political)</option>
                <option value="economic_trade">Track Markets (Economic)</option>
              </select>
              <span className="text-[11px] text-amber-200/60">
                Target: <b>{strategy.kingdoms[targetK].name.en}</b>
              </span>
            </div>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {(strategy.spies || []).map((spy) => (
                <div
                  key={spy.id}
                  className="rounded-xl border border-amber-500/15 bg-white/5 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-amber-100">{spy.name}</span>
                      <span className="ml-2 text-[10px] text-amber-300/80">
                        Skill {spy.skill}/10 · Loyalty {spy.loyalty}% · XP {spy.xp}
                      </span>
                    </div>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        spy.status === 'compromised' || spy.status === 'captured'
                          ? 'bg-red-500/25 text-red-200'
                          : spy.status === 'active'
                          ? 'bg-emerald-500/25 text-emerald-200'
                          : 'bg-white/10 text-amber-100'
                      }`}
                    >
                      {spy.status}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-200/75">
                    <span>
                      Cover: {SPY_DISGUISES[spy.coverIdentity].name.en} · Suspicion: {Math.round(spy.suspicion)}% · Done: {spy.missionsCompleted}
                      {spy.status === 'active' && spy.targetKingdomId
                        ? ` · In ${strategy.kingdoms[spy.targetKingdomId].name.en} (${spy.turnsRemaining}t left)`
                        : ''}
                    </span>
                    <div className="flex gap-1.5">
                      {spy.status === 'idle' && (
                        <button
                          onClick={() => {
                            const res = dispatchAiSpy(strategy, spy.id, targetK, missionType);
                            onToast(res.message);
                            if (res.ok) onUpdate(res.next);
                          }}
                          className={BTN_GOLD}
                        >
                          Deploy to {strategy.kingdoms[targetK].name.en.split(' ')[0]}
                        </button>
                      )}
                      {spy.status === 'active' && (
                        <button
                          onClick={() => {
                            onUpdate(recallAiSpy(strategy, spy.id));
                            onToast(`Recalled ${spy.name}.`);
                          }}
                          className={BTN_GHOST}
                        >
                          Recall
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const CounterIntelModal: React.FC<CommonProps> = ({
  strategy: rawStrategy,
  onUpdate,
  onClose,
  onToast,
}) => {
  const strategy = useMemo(() => ensureExtendedStrategyState(rawStrategy), [rawStrategy]);
  const sec = strategy.hqSecurityLevel || 68;

  return (
    <div className={MODAL_SHELL}>
      <div className={MODAL_CARD}>
        <div className="flex items-center justify-between border-b border-amber-500/20 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 text-red-400" />
            <div>
              <h2 className="font-serif text-lg font-bold text-amber-200">
                Counterintelligence & Fort Security
              </h2>
              <p className="text-[11px] text-amber-200/70">
                Detect, question, and capture rival kingdom spies operating inside Swarajya.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const res = boostHqSecurity(strategy);
                onToast(res.message);
                if (res.ok) onUpdate(res.next);
              }}
              className={BTN_GOLD}
            >
              Reinforce Security (240)
            </button>
            <button
              onClick={() => {
                const res = recruitCounterIntelOfficer(strategy, 'sc_rajgad');
                onToast(res.message);
                if (res.ok) onUpdate(res.next);
              }}
              className={BTN_GHOST}
            >
              Hire Officer (260)
            </button>
            <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/10">
              <X className="h-5 w-5 text-amber-200" />
            </button>
          </div>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-5 lg:grid-cols-12">
          <div className="rounded-xl border border-amber-500/20 bg-black/40 p-4 lg:col-span-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-amber-300">HQ Security Level</span>
              <span className="text-lg font-bold text-emerald-300">{sec}%</span>
            </div>
            <div className="mb-4 h-2.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-emerald-500" style={{ width: `${sec}%` }} />
            </div>
            <h4 className="mb-2 text-xs font-bold uppercase text-amber-200/80">
              Security Officers ({(strategy.counterIntelOfficers || []).length})
            </h4>
            <div className="space-y-2">
              {(strategy.counterIntelOfficers || []).map((o) => (
                <div key={o.id} className="rounded-lg border border-white/10 bg-white/5 p-2.5 text-xs">
                  <div className="flex justify-between font-semibold text-amber-100">
                    <span>{o.name}</span>
                    <span>Skill {o.skill}/10</span>
                  </div>
                  <div className="text-[10px] text-amber-200/70">
                    {o.rank} · Captures: {o.capturesCount}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-red-500/25 bg-black/40 p-4 lg:col-span-7">
            <h4 className="mb-3 text-xs font-bold uppercase text-red-300">
              Suspected & Detected Enemy Spies ({(strategy.enemySpies || []).length})
            </h4>
            <div className="space-y-2.5">
              {(strategy.enemySpies || []).length === 0 ? (
                <p className="py-8 text-center text-xs text-amber-200/55">
                  No enemy spies reported yet. Advance turns or maintain border watch to catch infiltrators.
                </p>
              ) : (
                (strategy.enemySpies || []).map((e) => (
                  <div
                    key={e.id}
                    className="rounded-xl border border-red-500/20 bg-red-950/15 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-amber-100">{e.spyName}</span>
                        <span className="ml-2 text-[10px] text-red-200">
                          {strategy.kingdoms[e.fromKingdomId].name.en} · {e.coverDisguise}
                        </span>
                      </div>
                      <span className="rounded bg-black/40 px-2 py-0.5 text-[10px] font-bold uppercase text-red-200">
                        {e.status} ({e.suspicionFound}%)
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-amber-100/80">{e.lastSeenNote}</p>
                    {e.status !== 'captured' && (
                      <div className="mt-2 flex gap-2">
                        <button
                          onClick={() => {
                            const res = investigateEnemySpy(strategy, e.id);
                            onToast(res.message);
                            if (res.ok) onUpdate(res.next);
                          }}
                          className={BTN_GHOST}
                        >
                          Investigate / Question
                        </button>
                        <button
                          onClick={() => {
                            const res = captureEnemySpy(strategy, e.id);
                            onToast(res.message);
                            if (res.ok) onUpdate(res.next);
                          }}
                          className="rounded-lg bg-red-600/85 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500"
                        >
                          Capture & Interrogate
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const GeneralOrdersModal: React.FC<
  CommonProps & { onAdvanceTurn: () => void }
> = ({ strategy: rawStrategy, onUpdate, onClose, onToast, onAdvanceTurn }) => {
  const strategy = useMemo(() => ensureExtendedStrategyState(rawStrategy), [rawStrategy]);
  const playerArmies = strategy.armies.filter((a) => a.ownerKingdomId === strategy.playerKingdomId);
  const playerCmds = strategy.commanders.filter(
    (c) => c.kingdomId === strategy.playerKingdomId && c.status === 'active'
  );
  const [armyId, setArmyId] = useState(playerArmies[0]?.id || '');
  const [cmdId, setCmdId] = useState(playerCmds[0]?.id || '');
  const [orderType, setOrderType] = useState<GeneralOrderType>('attack_fort');
  const [targetNodeId, setTargetNodeId] = useState('sc_bijapur');

  const briefing = useMemo(
    () => (armyId && targetNodeId ? buildOrderBriefing(strategy, armyId, targetNodeId) : null),
    [strategy, armyId, targetNodeId]
  );

  return (
    <div className={MODAL_SHELL}>
      <div className={MODAL_CARD}>
        <div className="flex items-center justify-between border-b border-amber-500/20 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <ScrollText className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-serif text-lg font-bold text-amber-200">
                Supreme Commander — Orders to Generals
              </h2>
              <p className="text-[11px] text-amber-200/70">
                Issue simultaneous orders across multiple armies and generals with live intel briefings.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onAdvanceTurn} className={BTN_GOLD}>
              Advance Turn ({strategy.turn} → {strategy.turn + 1})
            </button>
            <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/10">
              <X className="h-5 w-5 text-amber-200" />
            </button>
          </div>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Left: Issue Order + Pre-Order Briefing */}
          <div className="space-y-3 rounded-xl border border-amber-500/25 bg-black/40 p-4 text-xs lg:col-span-5">
            <h3 className="font-serif text-base font-bold text-amber-200">Assign New Order</h3>
            <div>
              <label className="mb-1 block text-amber-200/75">General / Commander</label>
              <select
                value={cmdId}
                onChange={(e) => setCmdId(e.target.value)}
                className="w-full rounded-lg border border-amber-500/30 bg-black/60 px-3 py-2"
              >
                {playerCmds.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Cmd {c.commandSkill}, Siege {c.siegeSkill})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-amber-200/75">Division / Regiment</label>
              <select
                value={armyId}
                onChange={(e) => setArmyId(e.target.value)}
                className="w-full rounded-lg border border-amber-500/30 bg-black/60 px-3 py-2"
              >
                {playerArmies.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({SUBCONTINENT_NODES.find((n) => n.id === a.locationNodeId)?.name.en || a.locationNodeId})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-amber-200/75">Order Type</label>
              <select
                value={orderType}
                onChange={(e) => setOrderType(e.target.value as GeneralOrderType)}
                className="w-full rounded-lg border border-amber-500/30 bg-black/60 px-3 py-2"
              >
                {(Object.keys(GENERAL_ORDER_META) as GeneralOrderType[]).map((ot) => (
                  <option key={ot} value={ot}>
                    {GENERAL_ORDER_META[ot].label.en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-amber-200/75">Target Location</label>
              <select
                value={targetNodeId}
                onChange={(e) => setTargetNodeId(e.target.value)}
                className="w-full rounded-lg border border-amber-500/30 bg-black/60 px-3 py-2"
              >
                {SUBCONTINENT_NODES.map((n) => {
                  const owner = strategy.territories[n.id]?.ownerId;
                  return (
                    <option key={n.id} value={n.id}>
                      {n.name.en} ({n.kind}) — {strategy.kingdoms[owner]?.name.en || owner}
                    </option>
                  );
                })}
              </select>
            </div>

            {briefing && (
              <div className="rounded-xl border border-amber-500/20 bg-amber-950/20 p-3 space-y-1 text-[11px]">
                <div className="font-bold text-amber-300">Pre-Order Intelligence Briefing</div>
                <div>Owner: {strategy.kingdoms[briefing.targetOwner]?.name.en}</div>
                <div>
                  Intel Estimate: <span className="font-semibold">{briefing.estimatedEnemyPower}</span> ({briefing.intelConfidence})
                </div>
                <div>
                  Terrain: {briefing.terrain} · Distance: {briefing.distanceSteps} turn step(s)
                </div>
                <div>Route: {briefing.routeNames.join(' → ')}</div>
                <div>
                  Supply: {briefing.supplyStatus} · Allied Support:{' '}
                  {briefing.alliedSupportAvailable ? 'Available' : 'None active'}
                </div>
              </div>
            )}

            <button
              onClick={() => {
                const res = issueGeneralOrder(strategy, {
                  commanderId: cmdId,
                  armyId,
                  orderType,
                  targetNodeId,
                });
                onToast(res.message);
                if (res.ok) onUpdate(res.next);
              }}
              className="w-full rounded-lg bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-500"
            >
              Issue Royal Order
            </button>
          </div>

          {/* Right: Active Orders Tracker */}
          <div className="rounded-xl border border-amber-500/20 bg-black/35 p-4 lg:col-span-7">
            <h3 className="mb-3 font-serif text-base font-bold text-amber-200">
              Active & Recent Campaign Orders ({(strategy.generalOrders || []).length})
            </h3>
            <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
              {(strategy.generalOrders || []).length === 0 ? (
                <p className="py-10 text-center text-xs text-amber-200/50">
                  No orders issued yet. Assign simultaneous missions to Tanaji, Hambirrao, Baji Prabhu, and Maynak Bhandari.
                </p>
              ) : (
                (strategy.generalOrders || []).map((ord) => {
                  const cmd = strategy.commanders.find((c) => c.id === ord.commanderId);
                  const army = strategy.armies.find((a) => a.id === ord.armyId);
                  const node = SUBCONTINENT_NODES.find((n) => n.id === ord.targetNodeId);
                  return (
                    <div
                      key={ord.id}
                      className="rounded-xl border border-amber-500/20 bg-white/5 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-amber-100">{cmd?.name || ord.commanderId}</span>
                          <span className="ml-2 text-amber-300/80">
                            {GENERAL_ORDER_META[ord.orderType].label.en} → {node?.name.en || ord.targetNodeId}
                          </span>
                        </div>
                        <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-200">
                          {ord.status}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-amber-200/70">
                        <span>
                          {army?.name} · Progress {Math.min(ord.progressTurns, ord.totalTurnsNeeded)}/{ord.totalTurnsNeeded} turns
                        </span>
                        {!['completed', 'failed', 'cancelled'].includes(ord.status) && (
                          <button
                            onClick={() => {
                              onUpdate(cancelGeneralOrder(strategy, ord.id));
                              onToast('Order cancelled.');
                            }}
                            className="text-red-300 hover:underline"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const NavalFleetModal: React.FC<
  CommonProps & { onSailPersonally: (shipClass: ShipClass) => void }
> = ({ strategy: rawStrategy, onUpdate, onClose, onToast, onSailPersonally }) => {
  const strategy = useMemo(() => ensureExtendedStrategyState(rawStrategy), [rawStrategy]);
  const fleets = strategy.fleets || [];
  const [selectedFleetId, setSelectedFleetId] = useState(fleets[0]?.id || '');
  const fleet = fleets.find((f) => f.id === selectedFleetId) || fleets[0];
  const ports = SUBCONTINENT_NODES.filter((n) => n.hasPort);
  const [targetPortId, setTargetPortId] = useState(ports.find((p) => p.id !== fleet?.locationNodeId)?.id || 'sc_goa');
  const [mission, setMission] = useState<NavalFleet['mission']>('port_spy');

  return (
    <div className={MODAL_SHELL}>
      <div className={MODAL_CARD}>
        <div className="flex items-center justify-between border-b border-sky-500/25 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Ship className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="font-serif text-lg font-bold text-amber-200">
                Swarajya Naval Command & Coastal Armada
              </h2>
              <p className="text-[11px] text-sky-200/75">
                Build boats & warships, scout enemy ports, and sail personally across the Arabian Sea.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onSailPersonally('maratha_gurab')}
              className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-500"
            >
              Sail Personally (3D)
            </button>
            <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/10">
              <X className="h-5 w-5 text-amber-200" />
            </button>
          </div>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Left: Fleet Roster & Missions */}
          <div className="space-y-3 lg:col-span-6">
            {fleet && (
              <div className="rounded-xl border border-sky-500/25 bg-sky-950/20 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-base font-bold text-sky-200">{fleet.name}</h3>
                    <p className="text-[11px] text-sky-100/75">
                      Anchored at {SUBCONTINENT_NODES.find((n) => n.id === fleet.locationNodeId)?.name.en} · Sailors: {fleet.sailors} · Ships: {fleet.ships.length}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      const res = recruitSailors(strategy, fleet.id, 25);
                      onToast(res.message);
                      if (res.ok) onUpdate(res.next);
                    }}
                    className={BTN_GHOST}
                  >
                    +25 Sailors (100)
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <select
                    value={fleet.admiralId || ''}
                    onChange={(e) => onUpdate(assignFleetAdmiral(strategy, fleet.id, e.target.value))}
                    className="rounded border border-sky-400/30 bg-black/60 px-2 py-1 text-[11px]"
                  >
                    {strategy.commanders
                      .filter((c) => c.kingdomId === strategy.playerKingdomId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          Admiral: {c.name}
                        </option>
                      ))}
                  </select>
                  <select
                    value={targetPortId}
                    onChange={(e) => setTargetPortId(e.target.value)}
                    className="rounded border border-sky-400/30 bg-black/60 px-2 py-1 text-[11px]"
                  >
                    {ports.map((p) => (
                      <option key={p.id} value={p.id}>
                        Port: {p.name.en}
                      </option>
                    ))}
                  </select>
                  <select
                    value={mission}
                    onChange={(e) => setMission(e.target.value as NavalFleet['mission'])}
                    className="rounded border border-sky-400/30 bg-black/60 px-2 py-1 text-[11px]"
                  >
                    <option value="port_spy">Naval Spy Recon</option>
                    <option value="patrol">Coastal Patrol</option>
                    <option value="transport">Troop Transport</option>
                    <option value="blockade">Port Blockade</option>
                  </select>
                  <button
                    onClick={() => {
                      const res = dispatchFleetMission(strategy, fleet.id, targetPortId, mission);
                      onToast(res.message);
                      if (res.ok) onUpdate(res.next);
                    }}
                    className="rounded-lg bg-sky-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-sky-500"
                  >
                    Launch Fleet
                  </button>
                </div>

                <div className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1">
                  {fleet.ships.map((sh) => (
                    <div
                      key={sh.id}
                      className="flex items-center justify-between rounded-lg border border-sky-500/15 bg-black/35 p-2"
                    >
                      <div>
                        <div className="font-semibold text-sky-100">{sh.name}</div>
                        <div className="text-[10px] text-sky-200/70">
                          {SHIP_CLASS_SPECS[sh.shipClass].name.en} · {sh.speedKnots} kn · {sh.guns} guns · {sh.status}
                        </div>
                      </div>
                      <button
                        onClick={() => onSailPersonally(sh.shipClass)}
                        className="rounded border border-sky-400/40 px-2 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/20"
                      >
                        Helm 3D
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Shipyard (All 7 Ship Classes) */}
          <div className="rounded-xl border border-amber-500/20 bg-black/40 p-4 lg:col-span-6">
            <h3 className="mb-3 font-serif text-base font-bold text-amber-200">
              Royal Shipyard — Construct Vessels
            </h3>
            <div className="grid max-h-96 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {(Object.keys(SHIP_CLASS_SPECS) as ShipClass[]).map((sc) => {
                const spec = SHIP_CLASS_SPECS[sc];
                return (
                  <div
                    key={sc}
                    className="flex flex-col justify-between rounded-xl border border-amber-500/15 bg-white/5 p-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-amber-100">{spec.name.en}</div>
                      <p className="mt-0.5 text-[10px] text-amber-200/70">{spec.role}</p>
                      <div className="mt-1.5 text-[10px] text-sky-200/80">
                        {spec.speedKnots} kn · {spec.hullHp} HP · {spec.guns} guns · {spec.crewRequired} crew
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-amber-300">
                        {spec.buildCost}g / {spec.ironCost}fe
                      </span>
                      <button
                        onClick={() => {
                          if (!fleet) return;
                          const res = buildShip(strategy, fleet.id, sc);
                          onToast(res.message);
                          if (res.ok) onUpdate(res.next);
                        }}
                        className={BTN_GOLD}
                      >
                        Build
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
