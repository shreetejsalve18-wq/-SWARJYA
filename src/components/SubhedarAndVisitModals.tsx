import React, { useMemo, useState } from 'react';
import {
  Anchor,
  Castle,
  Compass,
  Crown,
  Footprints,
  Home,
  Landmark,
  MapPin,
  Navigation,
  Repeat,
  Shield,
  Ship,
  Users,
  X,
} from 'lucide-react';
import { getKingdomRuler, KINGDOM_BASE_DEFS, SUBCONTINENT_NODES } from '../data/subcontinent';
import {
  Language,
  ShipClass,
  StrategyWorldState,
  SubhedarDef,
  SubhedarPortraitSpec,
  TerritoryLandmarkFocus,
  TerritoryTravelMethod,
  VisitTerritoryLaunchPlan,
} from '../types/game';
import {
  appointSubhedar,
  ensureSubhedarAndCaptureState,
  getAvailableTravelOptions,
  getSubhedarForTerritory,
  getTerritoryAssignedToSubhedar,
  recruitNewSubhedar,
  runSubhedarDevelopment,
  transferSubhedar,
} from '../utils/territoryEngine';

export const SubhedarPortrait: React.FC<{
  portrait: SubhedarPortraitSpec;
  size?: number;
  className?: string;
}> = ({ portrait, size = 44, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    className={`shrink-0 rounded-full border border-amber-400/60 bg-[#1a130e] shadow ${className}`}
    aria-hidden="true"
  >
    <rect x="0" y="0" width="64" height="64" rx="32" fill="#1b1410" />
    {/* Robe / Shoulders */}
    <path
      d="M10,64 C12,48 22,42 32,42 C42,42 52,48 54,64 Z"
      fill={portrait.robeColor}
      stroke={portrait.accentColor}
      strokeWidth="1.2"
    />
    {/* Pearl / Gold Mala */}
    <path
      d="M23,44 Q32,53 41,44"
      fill="none"
      stroke={portrait.accentColor}
      strokeWidth="1.8"
      strokeDasharray="2 1.8"
    />
    {/* Neck */}
    <rect x="27" y="34" width="10" height="10" rx="4" fill={portrait.skinTone} />
    {/* Face */}
    <ellipse cx="32" cy="29" rx="11" ry="12.5" fill={portrait.skinTone} />
    {/* Maratha Pagdi / Turban */}
    <path
      d="M17,24 C17,11 47,11 47,24 C45,21 38,18 32,18 C26,18 19,21 17,24 Z"
      fill={portrait.turbanColor}
      stroke={portrait.accentColor}
      strokeWidth="1.2"
    />
    <path
      d="M16,24 Q32,15 48,24 Q32,20 16,24 Z"
      fill={portrait.turbanColor}
    />
    {/* Pagdi Jewel / Jiretop Accent */}
    <circle cx="32" cy="14" r="2.6" fill={portrait.accentColor} />
    {/* Eyes */}
    <circle cx="27.5" cy="28" r="1.3" fill="#1c1410" />
    <circle cx="36.5" cy="28" r="1.3" fill="#1c1410" />
    {/* Chandrakor Tilak */}
    {portrait.hasTilak && (
      <path d="M30,22.5 Q32,24.8 34,22.5" fill="none" stroke="#c8281c" strokeWidth="1.5" />
    )}
    {/* Royal Maratha Moustache */}
    <path
      d="M25,33.5 Q29,31.5 32,33.5 Q35,31.5 39,33.5"
      fill="none"
      stroke="#1e1714"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    {/* Full Beard */}
    {portrait.hasFullBeard && (
      <path
        d="M22,31 C22,40 27,43 32,43 C37,43 42,40 42,31 C40,36 37,38 32,38 C27,38 24,36 22,31 Z"
        fill="#1e1714"
        opacity="0.92"
      />
    )}
  </svg>
);

interface SubhedarModalProps {
  strategy: StrategyWorldState;
  language: Language;
  initialNodeId?: string;
  onUpdate: (next: StrategyWorldState) => void;
  onVisitTerritory: (nodeId: string) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const SubhedarManagerModal: React.FC<SubhedarModalProps> = ({
  strategy: rawStrategy,
  language,
  initialNodeId,
  onUpdate,
  onVisitTerritory,
  onClose,
  onToast,
}) => {
  const strategy = useMemo(() => ensureSubhedarAndCaptureState(rawStrategy), [rawStrategy]);
  const ownedTerritories = useMemo(
    () =>
      Object.values(strategy.territories).filter(
        (t) => t.ownerId === strategy.playerKingdomId
      ),
    [strategy]
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    initialNodeId && ownedTerritories.some((t) => t.nodeId === initialNodeId)
      ? initialNodeId
      : ownedTerritories[0]?.nodeId || 'sc_rajgad'
  );
  const [transferTargetId, setTransferTargetId] = useState<string>(
    ownedTerritories.find((t) => t.nodeId !== selectedNodeId)?.nodeId || ''
  );
  const [activeTab, setActiveTab] = useState<'assign' | 'roster' | 'ledger'>('assign');

  const selectedTerr = strategy.territories[selectedNodeId];
  const selectedNode = SUBCONTINENT_NODES.find((n) => n.id === selectedNodeId);
  const currentSub: SubhedarDef | null = getSubhedarForTerritory(strategy, selectedNodeId);
  const subhedars = strategy.subhedars || [];
  const captureHistory = strategy.capturedHistory || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-[#120d0a]/96 text-amber-50 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/25 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Crown className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-serif text-lg font-bold text-amber-200">
                Subhedar Management & Captured Territories
              </h2>
              <p className="text-[11px] text-amber-200/70">
                Appoint, replace, or transfer Subhedars across all {ownedTerritories.length} Swarajya-controlled territories.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const res = recruitNewSubhedar(strategy);
                onToast(res.message);
                if (res.ok) onUpdate(res.next);
              }}
              className="rounded-lg border border-amber-400/50 bg-amber-600/85 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 cursor-pointer"
            >
              Recruit Subhedar (250g)
            </button>
            <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/10 cursor-pointer">
              <X className="h-5 w-5 text-amber-200" />
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-2 border-b border-white/10 bg-black/25 px-5 py-2 text-xs">
          {(
            [
              ['assign', 'Appoint & Govern'],
              ['roster', `Subhedar Roster (${subhedars.length})`],
              ['ledger', `Captured Ledger (${captureHistory.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                activeTab === id
                  ? 'bg-[#D96B27] text-white'
                  : 'bg-white/5 text-amber-200/80 hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        {activeTab === 'assign' && (
          <div className="grid flex-1 gap-4 overflow-y-auto p-5 lg:grid-cols-12">
            {/* Left: All Swarajya-controlled territories */}
            <div className="space-y-2 lg:col-span-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Swarajya Territories ({ownedTerritories.length})
              </h3>
              <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
                {ownedTerritories.map((t) => {
                  const n = SUBCONTINENT_NODES.find((x) => x.id === t.nodeId);
                  const sub = getSubhedarForTerritory(strategy, t.nodeId);
                  const active = t.nodeId === selectedNodeId;
                  return (
                    <button
                      key={t.nodeId}
                      onClick={() => {
                        setSelectedNodeId(t.nodeId);
                        setTransferTargetId(
                          ownedTerritories.find((x) => x.nodeId !== t.nodeId)?.nodeId || ''
                        );
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-amber-500/15 bg-black/35 hover:bg-white/5'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {sub ? (
                          <SubhedarPortrait portrait={sub.portrait} size={34} />
                        ) : (
                          <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border border-dashed border-amber-400/40 text-[9px] text-amber-300/70">
                            None
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-amber-50">
                            {n?.name[language] || n?.name.en || t.nodeId}
                          </div>
                          <div className="truncate text-[10px] text-amber-200/75">
                            {sub ? `Subhedar: ${sub.name}` : 'No Subhedar Appointed'}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded bg-orange-600/35 px-1.5 py-0.5 text-[9px] font-bold uppercase text-orange-200">
                        {n?.kind || 'fort'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Inspector, Appointment, Transfer & Development */}
            <div className="space-y-4 lg:col-span-7">
              {selectedTerr && selectedNode && (
                <>
                  <div className="rounded-xl border border-amber-500/30 bg-black/40 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#FF9933]">
                          Swarajya Territory · {selectedNode.kind} · {selectedNode.terrain}
                        </div>
                        <h3 className="font-serif text-lg font-bold text-white">
                          {selectedNode.name[language] || selectedNode.name.en}
                        </h3>
                        <p className="text-xs text-amber-200/75">
                          Ruler: {getKingdomRuler(strategy.playerKingdomId, strategy.era)} · Region: {selectedNode.modernRegion}
                        </p>
                      </div>
                      <button
                        onClick={() => onVisitTerritory(selectedNodeId)}
                        className="flex items-center gap-1.5 rounded-lg bg-[#D96B27] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#EA7A33] cursor-pointer"
                      >
                        <Compass className="h-4 w-4" />
                        VISIT TERRITORY
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 text-[11px] font-mono-tabular sm:grid-cols-6">
                      <div className="rounded-lg bg-white/5 p-2 text-center">
                        <div className="text-[9px] text-amber-200/60">Food</div>
                        <div className="font-bold">{selectedTerr.foodSupply}%</div>
                      </div>
                      <div className="rounded-lg bg-white/5 p-2 text-center">
                        <div className="text-[9px] text-amber-200/60">Water</div>
                        <div className="font-bold">{selectedTerr.waterSupply}%</div>
                      </div>
                      <div className="rounded-lg bg-white/5 p-2 text-center">
                        <div className="text-[9px] text-amber-200/60">Roads</div>
                        <div className="font-bold">{selectedTerr.roadQuality}%</div>
                      </div>
                      <div className="rounded-lg bg-white/5 p-2 text-center">
                        <div className="text-[9px] text-amber-200/60">Order</div>
                        <div className="font-bold">{selectedTerr.publicOrder}%</div>
                      </div>
                      <div className="rounded-lg bg-white/5 p-2 text-center">
                        <div className="text-[9px] text-amber-200/60">Safety</div>
                        <div className="font-bold">{selectedTerr.safetyIndex}%</div>
                      </div>
                      <div className="rounded-lg bg-white/5 p-2 text-center">
                        <div className="text-[9px] text-amber-200/60">Garrison</div>
                        <div className="font-bold">T{selectedTerr.garrisonLevel}</div>
                      </div>
                    </div>
                  </div>

                  {/* Current Appointed Subhedar */}
                  <div className="rounded-xl border border-amber-500/25 bg-black/40 p-4 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                      Appointed Subhedar
                    </h4>
                    {currentSub ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/25 bg-amber-500/10 p-3">
                        <div className="flex items-center gap-3">
                          <SubhedarPortrait portrait={currentSub.portrait} size={56} />
                          <div>
                            <div className="font-serif text-base font-bold text-amber-100">
                              {currentSub.name}
                            </div>
                            <div className="text-[11px] text-amber-300">{currentSub.title}</div>
                            <div className="mt-1 flex flex-wrap gap-2 text-[10px] text-amber-100/80">
                              <span>Admin {currentSub.adminSkill}/10</span>
                              <span>Defense {currentSub.defenseSkill}/10</span>
                              <span>Dev {currentSub.developmentSkill}/10</span>
                              <span>Loyalty {currentSub.loyalty}%</span>
                            </div>
                          </div>
                        </div>

                        {ownedTerritories.length > 1 && (
                          <div className="flex items-center gap-1.5 text-xs">
                            <select
                              value={transferTargetId}
                              onChange={(e) => setTransferTargetId(e.target.value)}
                              className="rounded-lg border border-amber-500/30 bg-black/60 px-2 py-1.5 text-[11px]"
                            >
                              {ownedTerritories
                                .filter((x) => x.nodeId !== selectedNodeId)
                                .map((x) => (
                                  <option key={x.nodeId} value={x.nodeId}>
                                    {SUBCONTINENT_NODES.find((n) => n.id === x.nodeId)?.name.en || x.nodeId}
                                  </option>
                                ))}
                            </select>
                            <button
                              onClick={() => {
                                const res = transferSubhedar(
                                  strategy,
                                  currentSub.id,
                                  selectedNodeId,
                                  transferTargetId
                                );
                                onToast(res.message);
                                if (res.ok) onUpdate(res.next);
                              }}
                              className="flex items-center gap-1 rounded-lg border border-amber-400/40 bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-white/20 cursor-pointer"
                            >
                              <Repeat className="h-3 w-3" />
                              Transfer
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-amber-400/30 p-3 text-xs text-amber-200/75">
                        No Subhedar currently governing this territory. Choose one below to appoint.
                      </div>
                    )}

                    {/* Appoint / Replace selector */}
                    <div>
                      <div className="mb-1.5 text-[11px] text-amber-200/80">
                        Appoint or Replace Subhedar:
                      </div>
                      <div className="grid max-h-36 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                        {subhedars.map((s) => {
                          const assignedAt = getTerritoryAssignedToSubhedar(strategy, s.id);
                          const isHere = assignedAt === selectedNodeId;
                          return (
                            <button
                              key={s.id}
                              onClick={() => {
                                if (isHere) return;
                                const res = appointSubhedar(strategy, selectedNodeId, s.id);
                                onToast(res.message);
                                if (res.ok) onUpdate(res.next);
                              }}
                              className={`flex items-center gap-2 rounded-lg border p-2 text-left text-[11px] transition cursor-pointer ${
                                isHere
                                  ? 'border-emerald-400 bg-emerald-500/15'
                                  : 'border-white/10 bg-white/5 hover:bg-white/10'
                              }`}
                            >
                              <SubhedarPortrait portrait={s.portrait} size={30} />
                              <div className="min-w-0 flex-1">
                                <div className="truncate font-semibold text-amber-100">{s.name}</div>
                                <div className="truncate text-[9px] text-amber-200/65">
                                  {isHere
                                    ? 'Assigned Here'
                                    : assignedAt
                                    ? `At ${SUBCONTINENT_NODES.find((n) => n.id === assignedAt)?.name.en.split(' ')[0]}`
                                    : 'Available'}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Local Administration & Development Actions */}
                    <div className="border-t border-white/10 pt-3">
                      <div className="mb-2 text-[11px] font-bold uppercase text-amber-300">
                        Subhedar Local Development Projects
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ['water', 'Wells & Water (180g)'],
                            ['roads', 'Roads & Market (180g)'],
                            ['farms', 'Farms & Grain (180g)'],
                            ['safety', 'Patrols & Order (180g)'],
                            ['garrison', 'Fort Garrison (280g)'],
                          ] as const
                        ).map(([focus, label]) => (
                          <button
                            key={focus}
                            disabled={!currentSub}
                            onClick={() => {
                              const res = runSubhedarDevelopment(strategy, selectedNodeId, focus);
                              onToast(res.message);
                              if (res.ok) onUpdate(res.next);
                            }}
                            className="rounded-lg border border-amber-400/35 bg-[#1b2b3a] px-2.5 py-1.5 text-[11px] font-semibold text-amber-100 hover:bg-[#24394d] disabled:opacity-40 cursor-pointer"
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === 'roster' && (
          <div className="grid flex-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-3">
            {subhedars.map((s) => {
              const assignedAt = getTerritoryAssignedToSubhedar(strategy, s.id);
              const assignedNode = assignedAt
                ? SUBCONTINENT_NODES.find((n) => n.id === assignedAt)
                : null;
              return (
                <div
                  key={s.id}
                  className="flex flex-col gap-2 rounded-xl border border-amber-500/20 bg-black/40 p-3.5 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <SubhedarPortrait portrait={s.portrait} size={52} />
                    <div>
                      <div className="font-serif text-sm font-bold text-amber-100">{s.name}</div>
                      <div className="text-[11px] text-amber-300">{s.title}</div>
                      <div className="text-[10px] text-emerald-300">
                        {assignedNode ? `Assigned: ${assignedNode.name.en}` : 'Unassigned — Ready'}
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-amber-100/75">{s.bio}</p>
                  <div className="mt-auto flex flex-wrap gap-2 border-t border-white/10 pt-2 text-[10px] text-amber-200/80">
                    <span>Admin {s.adminSkill}/10</span>
                    <span>Def {s.defenseSkill}/10</span>
                    <span>Dev {s.developmentSkill}/10</span>
                    <span>Loyalty {s.loyalty}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'ledger' && (
          <div className="flex-1 overflow-y-auto p-5">
            <h3 className="mb-3 font-serif text-base font-bold text-amber-200">
              Complete Record of Captured Territories ({captureHistory.length})
            </h3>
            <div className="space-y-2">
              {captureHistory.map((rec, idx) => {
                const node = SUBCONTINENT_NODES.find((n) => n.id === rec.nodeId);
                const sub = getSubhedarForTerritory(strategy, rec.nodeId);
                const prevK = KINGDOM_BASE_DEFS[rec.previousOwnerId];
                return (
                  <div
                    key={`${rec.nodeId}_${idx}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-white/5 p-3 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      {sub && <SubhedarPortrait portrait={sub.portrait} size={36} />}
                      <div>
                        <div className="font-bold text-amber-100">
                          {node?.name[language] || node?.name.en || rec.nodeId}
                        </div>
                        <div className="text-[11px] text-amber-200/75">
                          Captured Turn {rec.capturedTurn} via <b>{rec.method.toUpperCase()}</b> by {rec.capturedBy}
                          {rec.previousOwnerId !== strategy.playerKingdomId && prevK
                            ? ` (from ${prevK.name.en})`
                            : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-amber-300">
                        {sub ? `Subhedar: ${sub.name}` : 'Unassigned'}
                      </span>
                      <button
                        onClick={() => onVisitTerritory(rec.nodeId)}
                        className="rounded-lg bg-[#D96B27] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#EA7A33] cursor-pointer"
                      >
                        VISIT
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface VisitTerritoryModalProps {
  strategy: StrategyWorldState;
  targetNodeId: string;
  language: Language;
  onClose: () => void;
  onOpenSubhedars: (nodeId: string) => void;
  onBeginJourney: (plan: VisitTerritoryLaunchPlan) => void;
}

const SHIP_TRAVEL_OPTIONS: { method: TerritoryTravelMethod; shipClass: ShipClass; label: string; desc: string }[] = [
  { method: 'ship_gurab', shipClass: 'maratha_gurab', label: 'Maratha Gurab Warship', desc: 'Iconic agile Swarajya broadside vessel' },
  { method: 'ship_phatemar', shipClass: 'sailing_vessel', label: 'Sailing Vessel (Phatemar)', desc: 'Fast Konkan coastal runner' },
  { method: 'ship_merchant', shipClass: 'merchant_ship', label: 'Merchant Ship (Galbat)', desc: 'Steady trade ship for harbor entry' },
  { method: 'ship_machwa', shipClass: 'fishing_boat', label: 'Fishing Boat (Machwa)', desc: 'Light traditional coastal boat' },
  { method: 'ship_wooden', shipClass: 'wooden_boat', label: 'Wooden Skiff', desc: 'Simple shoreline & creek crossing boat' },
];

export const VisitTerritoryModal: React.FC<VisitTerritoryModalProps> = ({
  strategy: rawStrategy,
  targetNodeId,
  language,
  onClose,
  onOpenSubhedars,
  onBeginJourney,
}) => {
  const strategy = useMemo(() => ensureSubhedarAndCaptureState(rawStrategy), [rawStrategy]);
  const node = SUBCONTINENT_NODES.find((n) => n.id === targetNodeId);
  const terr = strategy.territories[targetNodeId];
  const sub = getSubhedarForTerritory(strategy, targetNodeId);
  const travel = useMemo(
    () => getAvailableTravelOptions(strategy, targetNodeId),
    [strategy, targetNodeId]
  );

  const [selectedMode, setSelectedMode] = useState<'land' | 'sea'>('land');
  const [selectedLandMethod, setSelectedLandMethod] = useState<TerritoryTravelMethod>('horse');
  const [selectedSeaMethod, setSelectedSeaMethod] = useState<TerritoryTravelMethod>('ship_gurab');
  const [landmarkFocus, setLandmarkFocus] = useState<TerritoryLandmarkFocus>(
    node?.kind === 'port' ? 'port' : node?.kind === 'village' ? 'village' : 'fort'
  );

  if (!node || !terr) return null;

  const ownerDef = KINGDOM_BASE_DEFS[terr.ownerId];
  const ruler = getKingdomRuler(terr.ownerId, strategy.era);

  const launch = () => {
    const seaChoice = SHIP_TRAVEL_OPTIONS.find((s) => s.method === selectedSeaMethod);
    const plan: VisitTerritoryLaunchPlan = {
      targetNodeId,
      targetName: node.name[language] || node.name.en,
      hubRegionId: travel.hubRegionId,
      mode: selectedMode,
      method: selectedMode === 'sea' ? selectedSeaMethod : selectedLandMethod,
      landmarkFocus,
      routeNames: selectedMode === 'sea' ? travel.seaRouteNames : travel.landRouteNames,
      subhedarName: sub?.name || null,
      shipClass: selectedMode === 'sea' ? seaChoice?.shipClass || 'maratha_gurab' : undefined,
    };
    onBeginJourney(plan);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-400/45 bg-[#120d0a]/96 text-amber-50 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-amber-500/25 px-5 py-4">
          <div className="flex items-center gap-3">
            {sub ? (
              <SubhedarPortrait portrait={sub.portrait} size={50} />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-amber-400/40 bg-amber-900/30">
                <Crown className="h-6 w-6 text-amber-300" />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                <span className="rounded px-2 py-0.5 text-white" style={{ backgroundColor: ownerDef.color }}>
                  {ownerDef.name.en.split('(')[0].trim()}
                </span>
                <span className="text-amber-300">
                  {node.kind === 'temple' ? 'VISIT TEMPLE' : node.kind === 'fort' ? 'VISIT FORT' : 'VISIT TERRITORY'} · {node.kind}
                </span>
                {terr.ownerId !== strategy.playerKingdomId && (
                  <span className="rounded bg-sky-900/50 border border-sky-400/35 px-1.5 py-0.5 text-sky-200">
                    External Visit (Ownership Unchanged)
                  </span>
                )}
              </div>
              <h2 className="font-serif text-xl font-bold text-white">
                {node.name[language] || node.name.en}
              </h2>
              <p className="text-xs text-amber-200/75">
                Ruler ({strategy.era} CE): {ruler}
                {terr.ownerId === strategy.playerKingdomId && (
                  <>
                    {' · Subhedar: '}
                    <button
                      onClick={() => onOpenSubhedars(targetNodeId)}
                      className="font-semibold text-amber-300 underline hover:text-amber-200 cursor-pointer"
                    >
                      {sub ? sub.name : 'Appoint Subhedar'}
                    </button>
                  </>
                )}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/10 cursor-pointer">
            <X className="h-5 w-5 text-amber-200" />
          </button>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-5 md:grid-cols-2">
          {/* LAND TRAVEL */}
          <div
            onClick={() => setSelectedMode('land')}
            className={`cursor-pointer rounded-xl border p-4 transition ${
              selectedMode === 'land'
                ? 'border-amber-400 bg-amber-500/12'
                : 'border-white/10 bg-black/35 hover:bg-white/5'
            }`}
          >
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-serif text-base font-bold text-amber-200">
                <Navigation className="h-4 w-4 text-[#FF9933]" />
                LAND TRAVEL
              </h3>
              <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                AVAILABLE
              </span>
            </div>
            <div className="mb-3 rounded-lg bg-black/40 p-2 text-[11px] text-amber-100/80">
              Route: {travel.landRouteNames.join(' → ')}
            </div>
            <div className="space-y-1.5 text-xs">
              {(
                [
                  ['horse', 'Horse Riding', 'Mount your warhorse for fast road travel across forts & villages', Shield],
                  ['walk', 'Walking', 'Travel on foot through passes, villages, and markets', Footprints],
                  ['royal_army', 'With Royal Army Escort', 'March with loyal Maratha Mavala soldiers accompanying you in 3D', Users],
                ] as const
              ).map(([m, label, desc, Icon]) => {
                const active = selectedMode === 'land' && selectedLandMethod === m;
                return (
                  <button
                    key={m}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedMode('land');
                      setSelectedLandMethod(m);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg border p-2.5 text-left transition cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-600/30 text-white'
                        : 'border-white/10 bg-white/5 text-amber-100/80 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-amber-300" />
                    <div>
                      <div className="font-semibold">{label}</div>
                      <div className="text-[10px] opacity-75">{desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SEA TRAVEL */}
          <div
            onClick={() => travel.seaAvailable && setSelectedMode('sea')}
            className={`rounded-xl border p-4 transition ${
              !travel.seaAvailable
                ? 'border-white/10 bg-black/25 opacity-60'
                : selectedMode === 'sea'
                ? 'cursor-pointer border-sky-400 bg-sky-500/12'
                : 'cursor-pointer border-white/10 bg-black/35 hover:bg-white/5'
            }`}
          >
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-serif text-base font-bold text-sky-200">
                <Ship className="h-4 w-4 text-sky-400" />
                SEA TRAVEL
              </h3>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                  travel.seaAvailable
                    ? 'bg-sky-500/25 text-sky-200'
                    : 'bg-slate-600/30 text-slate-300'
                }`}
              >
                {travel.seaAvailable ? 'PORT / SEA ROUTE' : 'INLAND ONLY'}
              </span>
            </div>

            {travel.seaAvailable ? (
              <>
                <div className="mb-3 rounded-lg bg-black/40 p-2 text-[11px] text-sky-100/80">
                  Sea Route: {travel.seaRouteNames.join(' → ')}
                </div>
                <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1 text-xs">
                  {SHIP_TRAVEL_OPTIONS.map((opt) => {
                    const active = selectedMode === 'sea' && selectedSeaMethod === opt.method;
                    return (
                      <button
                        key={opt.method}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedMode('sea');
                          setSelectedSeaMethod(opt.method);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-lg border p-2 text-left transition cursor-pointer ${
                          active
                            ? 'border-sky-400 bg-sky-600/30 text-white'
                            : 'border-white/10 bg-white/5 text-sky-100/85 hover:bg-white/10'
                        }`}
                      >
                        <Anchor className="h-4 w-4 shrink-0 text-sky-300" />
                        <div>
                          <div className="font-semibold">{opt.label}</div>
                          <div className="text-[10px] opacity-75">{opt.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="py-10 text-center text-xs text-amber-100/65">
                {node.name.en} is an inland territory without a sea port. Use Land Travel (Walking, Horse Riding, or Royal Army Escort).
              </p>
            )}
          </div>
        </div>

        {/* Footer: Landmark focus & Begin Journey */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-amber-500/20 bg-black/40 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="mr-1 text-amber-200/75">Explore on arrival:</span>
            {(
              [
                ['fort', 'Fort', Castle],
                ['village', 'Village', Home],
                ['port', 'Port / Coast', Anchor],
                ['admin', 'Admin / Subhedar', Landmark],
              ] as const
            ).map(([focus, label, Icon]) => (
              <button
                key={focus}
                disabled={focus === 'port' && !travel.hasPortOrCoast}
                onClick={() => setLandmarkFocus(focus)}
                className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-35 ${
                  landmarkFocus === focus
                    ? 'border-amber-400 bg-amber-500/25 text-white'
                    : 'border-white/15 bg-white/5 text-amber-100/80 hover:bg-white/10'
                }`}
              >
                <Icon className="h-3 w-3" />
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {!travel.isDirectHub && (
              <span className="text-[10px] text-amber-200/70">
                Staging 3D view via {travel.hubRegionId.toUpperCase()}
              </span>
            )}
            <button
              onClick={launch}
              className="flex items-center gap-1.5 rounded-lg bg-[#D96B27] px-4 py-2 text-xs font-bold text-white shadow hover:bg-[#EA7A33] cursor-pointer"
            >
              <MapPin className="h-4 w-4" />
              Begin Journey ({selectedMode === 'sea' ? 'By Sea' : 'By Land'})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
