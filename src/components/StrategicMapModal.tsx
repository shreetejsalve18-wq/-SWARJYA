import React, { useMemo, useState } from 'react';
import {
  Anchor,
  Castle,
  Compass,
  Crown,
  Eye,
  Flag,
  Flame,
  Globe,
  Handshake,
  Home,
  Landmark,
  MapPin,
  Navigation,
  Play,
  Radio,
  RotateCcw,
  ScrollText,
  Search,
  Shield,
  ShieldAlert,
  Ship,
  Swords,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { soundEngine } from '../audio/SoundEngine';
import { SubhedarPortrait } from './SubhedarAndVisitModals';
import {
  getKingdomRuler,
  KINGDOM_BASE_DEFS,
  SUBCONTINENT_FEATURES,
  SUBCONTINENT_NODES,
} from '../data/subcontinent';
import { t } from '../data/translations';
import {
  ActiveModal,
  GamePlayMode,
  HistoricalEra,
  KingdomId,
  Language,
  RegionId,
  StrategyWorldState,
} from '../types/game';
import { getKingdomIntelColor, getKingdomIntelCoverage } from '../utils/intelligenceEngine';
import { getSubhedarForTerritory } from '../utils/territoryEngine';
import { computeArmyPower } from '../utils/strategyEngine';

interface StrategicMapModalProps {
  strategy: StrategyWorldState;
  language: Language;
  onClose: () => void;
  onOpenModal: (modal: ActiveModal) => void;
  onSwitchEra: (era: HistoricalEra) => void;
  onSwitchPlayMode: (mode: GamePlayMode) => void;
  onDispatchDivision: (divisionId: string, targetNodeId: string) => void;
  onDeclareWar: (targetNodeId: string, reason: string) => void;
  onAdvanceTurn: () => void;
  onEnterLinkedRegion: (regionId: RegionId) => void;
  onVisitTerritory?: (nodeId: string) => void;
  onManageSubhedar?: (nodeId: string) => void;
}

export const StrategicMapModal: React.FC<StrategicMapModalProps> = ({
  strategy,
  language,
  onClose,
  onOpenModal,
  onSwitchEra,
  onSwitchPlayMode,
  onDispatchDivision,
  onDeclareWar,
  onAdvanceTurn,
  onEnterLinkedRegion,
  onVisitTerritory,
  onManageSubhedar,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string>('sc_rajgad');
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [mapOverlay, setMapOverlay] = useState<'political' | 'intel'>('political');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [kindFilter, setKindFilter] = useState<'all' | 'city' | 'fort' | 'temple' | 'port' | 'village' | 'controlled' | 'uncontrolled'>('all');
  const [kingdomFilter, setKingdomFilter] = useState<'all' | KingdomId>('all');
  const [mapZoom, setMapZoom] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragOrigin, setDragOrigin] = useState<{ mx: number; my: number; px: number; py: number } | null>(null);
  const [selectedDivisionId, setSelectedDivisionId] = useState<string>(
    () => strategy.armies.find((a) => a.ownerKingdomId === strategy.playerKingdomId)?.id || strategy.armies[0]?.id || ''
  );

  const selectedNode = useMemo(
    () => SUBCONTINENT_NODES.find((n) => n.id === selectedNodeId) || SUBCONTINENT_NODES[0],
    [selectedNodeId]
  );

  const filteredNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SUBCONTINENT_NODES.filter((node) => {
      const ownerId = strategy.territories[node.id]?.ownerId || node.defaultOwnerByEra[strategy.era];
      if (kingdomFilter !== 'all' && ownerId !== kingdomFilter) return false;
      if (kindFilter === 'controlled' && ownerId !== strategy.playerKingdomId) return false;
      if (kindFilter === 'uncontrolled' && ownerId === strategy.playerKingdomId) return false;
      if (
        kindFilter !== 'all' &&
        kindFilter !== 'controlled' &&
        kindFilter !== 'uncontrolled' &&
        node.kind !== kindFilter
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        node.name.en,
        node.name.mr,
        node.name.hi,
        node.historicalAlias || '',
        node.modernRegion,
        node.deity || '',
        ...(node.landmarks || []),
        KINGDOM_BASE_DEFS[ownerId]?.name.en || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [searchQuery, kindFilter, kingdomFilter, strategy.territories, strategy.era, strategy.playerKingdomId]);

  const filteredNodeIds = useMemo(() => new Set(filteredNodes.map((n) => n.id)), [filteredNodes]);

  const focusMaharashtra = () => {
    setMapZoom(2.6);
    setPanOffset({ x: 34, y: -30 });
  };

  const resetMapView = () => {
    setMapZoom(1);
    setPanOffset({ x: 0, y: 0 });
  };

  const selectedTerr = strategy.territories[selectedNode.id];
  const ownerKingdom = KINGDOM_BASE_DEFS[selectedTerr?.ownerId || 'maratha'];
  const ownerRuler = getKingdomRuler(ownerKingdom.id, strategy.era);

  const playerArmies = useMemo(
    () => strategy.armies.filter((a) => a.ownerKingdomId === strategy.playerKingdomId || a.isAlliedSupport),
    [strategy.armies, strategy.playerKingdomId]
  );

  const activeDivision =
    playerArmies.find((a) => a.id === selectedDivisionId) || playerArmies[0] || null;

  const { roadLines, seaLines } = useMemo(() => {
    const nodeMap = new Map(SUBCONTINENT_NODES.map((n) => [n.id, n]));
    const seenRoad = new Set<string>();
    const seenSea = new Set<string>();
    const roads: { key: string; x1: number; y1: number; x2: number; y2: number }[] = [];
    const seas: { key: string; x1: number; y1: number; x2: number; y2: number }[] = [];

    for (const n of SUBCONTINENT_NODES) {
      for (const rId of n.roadNeighbors) {
        const k = [n.id, rId].sort().join('--');
        if (seenRoad.has(k)) continue;
        seenRoad.add(k);
        const nb = nodeMap.get(rId);
        if (nb) roads.push({ key: k, x1: n.mapX, y1: n.mapY, x2: nb.mapX, y2: nb.mapY });
      }
      for (const sId of n.seaNeighbors) {
        const k = [n.id, sId].sort().join('--');
        if (seenSea.has(k)) continue;
        seenSea.add(k);
        const nb = nodeMap.get(sId);
        if (nb) seas.push({ key: k, x1: n.mapX, y1: n.mapY, x2: nb.mapX, y2: nb.mapY });
      }
    }
    return { roadLines: roads, seaLines: seas };
  }, []);

  const swarajyaTerritoryCount = useMemo(
    () => Object.values(strategy.territories).filter((tr) => tr.ownerId === strategy.playerKingdomId).length,
    [strategy.territories, strategy.playerKingdomId]
  );

  const totalPlayerPower = useMemo(
    () =>
      strategy.armies
        .filter((a) => a.ownerKingdomId === strategy.playerKingdomId)
        .reduce((acc, a) => acc + computeArmyPower(a, strategy.commanders), 0),
    [strategy.armies, strategy.commanders, strategy.playerKingdomId]
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060A13]/90 p-3 md:p-5 overflow-y-auto">
      <div className="w-full max-w-6xl bg-[#0B111E] border border-[#D4A853]/40 rounded-2xl p-4 md:p-5 shadow-2xl space-y-3">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#D4A853]/20">
          <div className="flex items-center gap-2.5 min-w-0">
            <Globe className="w-5 h-5 text-[#D96B27] shrink-0" />
            <div>
              <h2 className="font-display text-base md:text-lg font-bold text-[#F5EFE6]">
                {t(language, 'subcontinentTitle')}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#D4A853]">
                <span>{strategy.mode === 'sandbox' ? t(language, 'sandboxLabel') : t(language, 'historicalCampaignLabel')}</span>
                <span>·</span>
                <span className="font-mono-tabular">Turn {strategy.turn}</span>
                <span>·</span>
                <span className="font-mono-tabular">{strategy.era} CE</span>
                <span>·</span>
                <span>Swarajya: {swarajyaTerritoryCount}/{SUBCONTINENT_NODES.length}</span>
                <span>·</span>
                <span>Showing: {filteredNodes.length}</span>
              </div>
            </div>
          </div>

          {/* Mode & Era Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-[#121C30] border border-[#D4A853]/25 p-0.5 text-[11px]">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onSwitchPlayMode('historical_campaign');
                }}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  strategy.mode === 'historical_campaign'
                    ? 'bg-[#D96B27] text-white'
                    : 'text-[#F5EFE6]/75 hover:text-white'
                }`}
              >
                {t(language, 'historicalModeBtn')}
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onSwitchPlayMode('sandbox');
                }}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  strategy.mode === 'sandbox'
                    ? 'bg-[#2C6E49] text-white'
                    : 'text-[#F5EFE6]/75 hover:text-white'
                }`}
              >
                {t(language, 'sandboxModeBtn')}
              </button>
            </div>

            <div className="flex rounded-lg bg-[#121C30] border border-[#D4A853]/25 p-0.5 text-[11px]">
              {([1646, 1659, 1674] as HistoricalEra[]).map((yr) => (
                <button
                  key={yr}
                  onClick={() => {
                    soundEngine.playClick();
                    onSwitchEra(yr);
                  }}
                  className={`px-2 py-1 rounded-md font-mono-tabular font-semibold cursor-pointer ${
                    strategy.era === yr
                      ? 'bg-[#D4A853] text-[#0B111E]'
                      : 'text-[#F5EFE6]/75 hover:text-white'
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>

            <button
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="p-1.5 rounded-lg bg-[#162038] hover:bg-[#223154] text-[#F5EFE6]/85 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Resource & Strategic Navigation Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#11192B] border border-[#D4A853]/20 rounded-xl px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-4 font-mono-tabular">
            <span className="text-amber-300">Treasury: <strong>{strategy.treasury}</strong></span>
            <span className="text-emerald-300">Food: <strong>{strategy.foodReserve}</strong></span>
            <span className="text-orange-300">Horses: <strong>{strategy.horsesReserve}</strong></span>
            <span className="text-slate-300">Iron: <strong>{strategy.ironReserve}</strong></span>
            <span className="text-[#F3B562]">Swarajya Power: <strong>{totalPlayerPower}</strong></span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => onOpenModal('army')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#182640] hover:bg-[#223558] border border-[#D4A853]/30 text-[11px] font-semibold text-[#F5EFE6] cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#E8925A]" />
              Army
            </button>
            <button
              onClick={() => onOpenModal('diplomacy')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#182640] hover:bg-[#223558] border border-[#D4A853]/30 text-[11px] font-semibold text-[#F5EFE6] cursor-pointer"
            >
              <Handshake className="w-3.5 h-3.5 text-emerald-300" />
              Diplomacy
            </button>
            <button
              onClick={() => onOpenModal('war_battle')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2B1717] hover:bg-[#3F2020] border border-red-400/40 text-[11px] font-semibold text-red-100 cursor-pointer"
            >
              <Swords className="w-3.5 h-3.5 text-red-300" />
              Wars ({strategy.wars.filter((w) => !w.battleResolved).length})
            </button>
            <button
              onClick={() => onOpenModal('kingdom_admin')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#182640] hover:bg-[#223558] border border-[#D4A853]/30 text-[11px] font-semibold text-[#F5EFE6] cursor-pointer"
            >
              <Landmark className="w-3.5 h-3.5 text-[#D4A853]" />
              Admin
            </button>
            <button
              onClick={() =>
                onManageSubhedar ? onManageSubhedar(selectedNodeId) : onOpenModal('subhedars')
              }
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2B1D0F] hover:bg-[#3D2915] border border-amber-400/45 text-[11px] font-semibold text-amber-100 cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5 text-amber-300" />
              Subhedars
            </button>
            <button
              onClick={() => onOpenModal('intel_hq')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B231D] hover:bg-[#11352C] border border-emerald-400/35 text-[11px] font-semibold text-emerald-100 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-emerald-300" />
              Intel HQ
            </button>
            <button
              onClick={() => onOpenModal('spy_network')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B231D] hover:bg-[#11352C] border border-emerald-400/35 text-[11px] font-semibold text-emerald-100 cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5 text-emerald-300" />
              Spies
            </button>
            <button
              onClick={() => onOpenModal('counter_intel')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2B1717] hover:bg-[#3F2020] border border-red-400/35 text-[11px] font-semibold text-red-100 cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-red-300" />
              Counter-Intel
            </button>
            <button
              onClick={() => onOpenModal('orders')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#182640] hover:bg-[#223558] border border-amber-400/35 text-[11px] font-semibold text-amber-100 cursor-pointer"
            >
              <ScrollText className="w-3.5 h-3.5 text-amber-300" />
              Orders
            </button>
            <button
              onClick={() => onOpenModal('naval')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0E2438] hover:bg-[#153654] border border-sky-400/35 text-[11px] font-semibold text-sky-100 cursor-pointer"
            >
              <Ship className="w-3.5 h-3.5 text-sky-300" />
              Navy
            </button>
            <button
              onClick={() => setMapOverlay((o) => (o === 'political' ? 'intel' : 'political'))}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                mapOverlay === 'intel'
                  ? 'bg-emerald-600 border-emerald-400 text-white'
                  : 'bg-[#121C30] border-[#D4A853]/30 text-amber-200'
              }`}
            >
              {mapOverlay === 'intel' ? 'Intel Overlay ON' : 'Intel Overlay'}
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                onAdvanceTurn();
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#D96B27] hover:bg-[#E57933] text-white text-[11px] font-bold cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              Next Season Turn
            </button>
          </div>
        </div>

        {/* Search, Filter & Zoom Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#101829] border border-[#D4A853]/20 rounded-xl px-3 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
            <div className="relative flex-1 min-w-[170px] max-w-[260px]">
              <Search className="w-3.5 h-3.5 text-[#D4A853]/80 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search city, fort, temple, alias..."
                className="w-full rounded-lg bg-[#080E1A] border border-[#D4A853]/30 pl-8 pr-6 py-1 text-[11px] text-white placeholder:text-[#F5EFE6]/40 focus:outline-none focus:border-[#D96B27]"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#F5EFE6]/60 hover:text-white cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <select
              value={kingdomFilter}
              onChange={(e) => setKingdomFilter(e.target.value as 'all' | KingdomId)}
              className="rounded-lg bg-[#080E1A] border border-[#D4A853]/30 px-2 py-1 text-[11px] text-white focus:outline-none"
            >
              <option value="all">All Kingdoms ({SUBCONTINENT_NODES.length})</option>
              {(Object.keys(KINGDOM_BASE_DEFS) as KingdomId[]).map((kid) => (
                <option key={kid} value={kid}>
                  {KINGDOM_BASE_DEFS[kid].name.en.split('(')[0].trim()}
                </option>
              ))}
            </select>

            {(
              [
                ['all', 'All'],
                ['city', 'Cities'],
                ['fort', 'Forts'],
                ['temple', 'Temples'],
                ['port', 'Ports'],
                ['village', 'Villages'],
                ['controlled', 'Owned'],
                ['uncontrolled', 'External'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                onClick={() => setKindFilter(val)}
                className={`px-2 py-1 rounded-md border font-semibold cursor-pointer ${
                  kindFilter === val
                    ? val === 'temple'
                      ? 'bg-amber-600 border-amber-300 text-white'
                      : 'bg-[#D96B27] border-[#F3B562] text-white'
                    : 'bg-[#080E1A] border-white/15 text-[#F5EFE6]/80 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={focusMaharashtra}
              className="px-2 py-1 rounded-md bg-[#1B2A48] hover:bg-[#243961] border border-[#D4A853]/30 text-[10px] font-semibold text-amber-200 cursor-pointer"
              title="Zoom to Maharashtra, Sahyadri & Konkan"
            >
              Maharashtra Zoom
            </button>
            <button
              onClick={() => setMapZoom((z) => Math.max(1, Number((z - 0.4).toFixed(2))))}
              className="p-1 rounded-md bg-[#162038] hover:bg-[#223154] text-white cursor-pointer"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono-tabular text-[10px] text-[#D4A853] w-8 text-center">
              {mapZoom.toFixed(1)}x
            </span>
            <button
              onClick={() => setMapZoom((z) => Math.min(3.4, Number((z + 0.4).toFixed(2))))}
              className="p-1 rounded-md bg-[#162038] hover:bg-[#223154] text-white cursor-pointer"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={resetMapView}
              className="p-1 rounded-md bg-[#162038] hover:bg-[#223154] text-white cursor-pointer"
              aria-label="Reset map view"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Main Split: Subcontinent Map + Territory / Army Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT: Complete Indian Subcontinent Geographic Map */}
          <div
            className="lg:col-span-8 relative h-[430px] md:h-[495px] rounded-xl border border-[#D4A853]/35 bg-[#0F2C44] overflow-hidden select-none cursor-grab active:cursor-grabbing"
            onMouseDown={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              setDragOrigin({ mx: e.clientX, my: e.clientY, px: panOffset.x, py: panOffset.y });
            }}
            onMouseMove={(e) => {
              if (!dragOrigin) return;
              const dx = ((e.clientX - dragOrigin.mx) / 600) * 100;
              const dy = ((e.clientY - dragOrigin.my) / 450) * 100;
              setPanOffset({
                x: Math.max(-75, Math.min(75, dragOrigin.px + dx)),
                y: Math.max(-75, Math.min(75, dragOrigin.py + dy)),
              });
            }}
            onMouseUp={() => setDragOrigin(null)}
            onMouseLeave={() => setDragOrigin(null)}
          >
            <div
              className="absolute inset-0 origin-center transition-transform duration-100"
              style={{
                transform: `translate(${panOffset.x}%, ${panOffset.y}%) scale(${mapZoom})`,
              }}
            >
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full"
            >
              {/* Surrounding Waters: Arabian Sea, Bay of Bengal, Indian Ocean */}
              <rect x="0" y="0" width="100" height="100" fill="#0F2D46" />
              <ellipse cx="14" cy="70" rx="22" ry="30" fill="#133856" opacity="0.55" />
              <ellipse cx="82" cy="72" rx="22" ry="28" fill="#133856" opacity="0.55" />

              {/* Indian Subcontinent Landmass Silhouette (Indus-Balochistan, Himalayas, Nepal, Bhutan, Bengal, Deccan Peninsula) */}
              <path
                d="M 28 5 L 40 7 L 48 14 L 58 17 L 70 21 L 78 21 L 87 21 L 94 25 L 92 36 L 86 42 L 84 48 L 78 46 L 71 49 L 68 57 L 60 64 L 53 72 L 50 83 L 45 92 L 40 89 L 36 78 L 31 64 L 28 53 L 23 50 L 18 48 L 22 44 L 16 42 L 15 34 L 19 23 L 23 12 Z"
                fill="#354632"
                stroke="#A88A52"
                strokeWidth="0.6"
              />

              {/* Thar Desert Shading */}
              <ellipse cx="26" cy="31" rx="7" ry="6" fill="#7C6843" opacity="0.45" />
              {/* Deccan Plateau Shading */}
              <polygon points="33,55 56,57 50,76 36,72" fill="#494D33" opacity="0.45" />
              {/* Western & Eastern Ghats + Himalayas */}
              <path d="M 30 56 L 34 72 L 39 85" stroke="#6B5A3C" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.65" />
              <path d="M 65 56 L 56 71 L 49 82" stroke="#6B5A3C" strokeWidth="1.3" strokeLinecap="round" fill="none" opacity="0.55" />
              <path d="M 38 8 Q 56 17 88 22" stroke="#9EAAB3" strokeWidth="1.4" strokeLinecap="round" fill="none" opacity="0.7" />

              {/* Major Subcontinent Rivers */}
              {SUBCONTINENT_FEATURES.filter((f) => f.kind === 'river' && f.svgPath).map((r) => (
                <path
                  key={r.id}
                  d={r.svgPath}
                  fill="none"
                  stroke="#3B93C4"
                  strokeWidth="0.65"
                  strokeOpacity="0.8"
                />
              ))}

              {/* Land Road Network */}
              {roadLines.map((l) => (
                <line
                  key={l.key}
                  x1={l.x1}
                  y1={l.y1}
                  x2={l.x2}
                  y2={l.y2}
                  stroke="#D9BC82"
                  strokeWidth="0.42"
                  strokeOpacity="0.65"
                />
              ))}

              {/* Maritime Sea Lanes */}
              {seaLines.map((l) => (
                <line
                  key={l.key}
                  x1={l.x1}
                  y1={l.y1}
                  x2={l.x2}
                  y2={l.y2}
                  stroke="#5DD4E8"
                  strokeWidth="0.42"
                  strokeDasharray="1.4 1.1"
                  strokeOpacity="0.7"
                />
              ))}

              {/* Active Marching Division Planned Routes */}
              {strategy.armies
                .filter((a) => a.routeNodeIds.length > 0)
                .map((a) => {
                  const currNode = SUBCONTINENT_NODES.find((n) => n.id === a.locationNodeId);
                  if (!currNode) return null;
                  const pts = [
                    `${currNode.mapX},${currNode.mapY}`,
                    ...a.routeNodeIds
                      .map((nid) => SUBCONTINENT_NODES.find((n) => n.id === nid))
                      .filter(Boolean)
                      .map((n) => `${n!.mapX},${n!.mapY}`),
                  ].join(' ');
                  return (
                    <polyline
                      key={`route_${a.id}`}
                      points={pts}
                      fill="none"
                      stroke={a.isNaval ? '#38BDF8' : '#FF9933'}
                      strokeWidth="0.75"
                      strokeDasharray="1.2 0.8"
                    />
                  );
                })}
            </svg>

            {/* Geographic Labels (Seas, Gulfs, Rivers, Mountains) */}
            {SUBCONTINENT_FEATURES.filter((f) => f.kind !== 'river').map((f) => (
              <div
                key={f.id}
                style={{ left: `${f.x}%`, top: `${f.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 text-[9px] italic tracking-wide text-sky-200/75 pointer-events-none whitespace-nowrap"
              >
                {f.label[language] || f.label.en}
              </div>
            ))}

            {/* All Historical India Interactive Territories, Forts, Ports & Temples */}
            {SUBCONTINENT_NODES.map((node) => {
              const inFilter = filteredNodeIds.has(node.id);
              const ownerId = strategy.territories[node.id]?.ownerId || node.defaultOwnerByEra[strategy.era];
              const kDef = KINGDOM_BASE_DEFS[ownerId];
              const nodeColor =
                mapOverlay === 'intel'
                  ? getKingdomIntelColor(getKingdomIntelCoverage(strategy, ownerId))
                  : node.kind === 'temple'
                  ? '#B45309'
                  : kDef.color;
              const isSwarajya = ownerId === strategy.playerKingdomId;
              const isSelected = node.id === selectedNode.id;
              const isHovered = node.id === hoveredNodeId;
              const hasArmyHere = strategy.armies.some((a) => a.locationNodeId === node.id);
              const hasWarHere = strategy.wars.some((w) => !w.battleResolved && w.contestedNodeId === node.id);
              const isVisited = (strategy.visitedNodes || []).includes(node.id);

              const priority = node.labelPriority ?? 2;
              const showLabel =
                isSelected ||
                isHovered ||
                (searchQuery.trim().length > 0 && inFilter) ||
                (kindFilter !== 'all' && inFilter && filteredNodes.length <= 28) ||
                (mapZoom >= 2.5 && inFilter) ||
                (mapZoom >= 1.65 && priority <= 2 && inFilter) ||
                (mapZoom < 1.65 && priority === 1 && inFilter);

              const inverseScale = Math.max(0.45, Math.min(1, 1 / Math.pow(mapZoom, 0.7)));
              const shortName = (node.name[language] || node.name.en).split('(')[0].split('&')[0].trim().split(' ').slice(0, 2).join(' ');

              return (
                <button
                  key={node.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedNodeId(node.id);
                  }}
                  onMouseEnter={() => setHoveredNodeId(node.id)}
                  onMouseLeave={() => setHoveredNodeId((h) => (h === node.id ? null : h))}
                  style={{
                    left: `${node.mapX}%`,
                    top: `${node.mapY}%`,
                    borderColor: isSelected ? '#FFFFFF' : node.kind === 'temple' ? '#FDE68A' : isSwarajya ? '#FDE047' : '#F5EFE6',
                    backgroundColor: mapOverlay === 'intel' ? nodeColor : isSwarajya && node.kind !== 'temple' ? '#E65100' : nodeColor,
                    opacity: inFilter ? 1 : 0.14,
                    transform: `translate(-50%, -50%) scale(${inverseScale})`,
                  }}
                  className={`absolute flex items-center gap-0.5 rounded-full border text-[8.5px] font-semibold text-white shadow cursor-pointer transition-opacity whitespace-nowrap ${
                    showLabel ? 'px-1.5 py-0.5 rounded-md' : 'p-1'
                  } ${
                    isSelected
                      ? 'ring-2 ring-[#FF9933] z-40'
                      : isHovered
                      ? 'ring-2 ring-white z-35'
                      : isSwarajya
                      ? 'ring-1 ring-amber-300/80 z-20'
                      : node.kind === 'temple'
                      ? 'z-20'
                      : 'z-10'
                  }`}
                  title={`${node.name[language] || node.name.en}${node.historicalAlias ? ` (${node.historicalAlias})` : ''} — ${kDef.name[language] || kDef.name.en}`}
                >
                  {node.kind === 'fort' ? (
                    <Castle className="w-2.5 h-2.5 shrink-0" />
                  ) : node.kind === 'port' ? (
                    <Anchor className="w-2.5 h-2.5 shrink-0" />
                  ) : node.kind === 'temple' ? (
                    <Flame className="w-2.5 h-2.5 text-yellow-200 shrink-0" />
                  ) : node.kind === 'village' ? (
                    <Home className="w-2.5 h-2.5 shrink-0" />
                  ) : (
                    <MapPin className="w-2.5 h-2.5 shrink-0" />
                  )}
                  {showLabel && (
                    <span
                      style={
                        node.labelDx || node.labelDy
                          ? { marginLeft: `${node.labelDx || 0}px`, marginTop: `${node.labelDy || 0}px` }
                          : undefined
                      }
                    >
                      {shortName}
                    </span>
                  )}
                  {hasArmyHere && <Flag className="w-2.5 h-2.5 text-yellow-200 shrink-0" />}
                  {hasWarHere && <Swords className="w-2.5 h-2.5 text-red-200 shrink-0" />}
                  {isVisited && !showLabel && <span className="w-1 h-1 rounded-full bg-emerald-300 absolute -top-0.5 -right-0.5" />}
                </button>
              );
            })}
            </div>

            {/* Search quick-match dropdown hint if zero visible */}
            {filteredNodes.length === 0 && (
              <div className="absolute inset-x-0 top-10 flex justify-center pointer-events-none">
                <div className="rounded-lg bg-[#080E1A]/90 border border-amber-400/40 px-3 py-1.5 text-xs text-amber-200">
                  No locations match “{searchQuery}”. Clear filters to see all {SUBCONTINENT_NODES.length} locations.
                </div>
              </div>
            )}

            {/* Kingdom & Location Legend Bottom Left */}
            <div className="absolute bottom-2 left-2 right-2 flex flex-wrap gap-x-2.5 gap-y-1 bg-[#080E1A]/90 border border-[#D4A853]/25 rounded-lg px-2.5 py-1.5 text-[9px] text-[#F5EFE6]/90 pointer-events-none">
              {(Object.keys(KINGDOM_BASE_DEFS) as KingdomId[]).map((kid) => (
                <span key={kid} className="flex items-center gap-1 whitespace-nowrap">
                  <span
                    className="w-2.5 h-2.5 rounded-sm inline-block border border-white/40"
                    style={{ backgroundColor: KINGDOM_BASE_DEFS[kid].color }}
                  />
                  {KINGDOM_BASE_DEFS[kid].name.en.split('(')[0].trim()}
                </span>
              ))}
              <span className="flex items-center gap-1 whitespace-nowrap text-amber-200">
                <Flame className="w-2.5 h-2.5 text-amber-300" />
                Temple
              </span>
              <span className="flex items-center gap-1 whitespace-nowrap text-sky-200">
                <Anchor className="w-2.5 h-2.5 text-sky-300" />
                Port
              </span>
              <span className="flex items-center gap-1 whitespace-nowrap text-slate-200">
                <Castle className="w-2.5 h-2.5 text-slate-300" />
                Fort
              </span>
            </div>
          </div>

          {/* RIGHT: Selected Territory Inspector, Army March & War Controls */}
          <div className="lg:col-span-4 flex flex-col gap-3 max-h-[470px] overflow-y-auto pr-1">
            <div className="bg-[#121C30] border border-[#D4A853]/40 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span
                  className="px-2 py-0.5 rounded text-[10px] font-bold text-white"
                  style={{ backgroundColor: ownerKingdom.color }}
                >
                  {ownerKingdom.name[language] || ownerKingdom.name.en}
                </span>
                <span className="text-[10px] uppercase text-[#D4A853] font-semibold">
                  {selectedNode.kind} · {selectedNode.terrain}
                </span>
              </div>

              <div>
                <h3 className="font-display text-base font-bold text-white">
                  {selectedNode.name[language] || selectedNode.name.en}
                </h3>
                {selectedNode.historicalAlias && (
                  <div className="text-[10px] text-amber-300/90 font-medium">
                    Historical / Alt Name: {selectedNode.historicalAlias}
                  </div>
                )}
                <div className="text-[11px] text-[#F5EFE6]/70">{selectedNode.modernRegion}</div>
                <div className="text-[11px] text-[#D4A853] mt-0.5">Ruler ({strategy.era} CE): {ownerRuler}</div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span
                    className={`rounded px-1.5 py-0.5 font-semibold ${
                      selectedTerr?.ownerId === strategy.playerKingdomId
                        ? 'bg-amber-600/30 text-amber-200 border border-amber-400/40'
                        : 'bg-slate-700/50 text-slate-200 border border-white/15'
                    }`}
                  >
                    {selectedTerr?.ownerId === strategy.playerKingdomId ? 'Swarajya Controlled' : 'External Kingdom Territory'}
                  </span>
                  {(strategy.visitedNodes || []).includes(selectedNode.id) && (
                    <span className="rounded bg-emerald-700/30 border border-emerald-400/35 px-1.5 py-0.5 font-semibold text-emerald-200">
                      Visited
                    </span>
                  )}
                </div>
              </div>

              {(selectedNode.historicalNote || selectedNode.deity) && (
                <div className="rounded-lg bg-[#0B111E]/90 border border-amber-400/20 p-2 text-[11px] text-[#F5EFE6]/85 space-y-1">
                  {selectedNode.deity && (
                    <div className="text-amber-300 font-semibold">
                      Deity: {selectedNode.deity}
                      {selectedNode.architecturalStyle ? ` · ${selectedNode.architecturalStyle}` : ''}
                    </div>
                  )}
                  {selectedNode.historicalNote && <p className="leading-snug">{selectedNode.historicalNote}</p>}
                  {selectedNode.landmarks && selectedNode.landmarks.length > 0 && (
                    <div className="text-[10px] text-sky-200/90 pt-0.5">
                      Key Sites: {selectedNode.landmarks.join(' · ')}
                    </div>
                  )}
                  <div className="text-[10px] text-[#D4A853]/85 pt-0.5">
                    Routes: {selectedNode.roadNeighbors.length} Land{selectedNode.seaNeighbors.length > 0 ? ` · ${selectedNode.seaNeighbors.length} Sea` : ''}
                  </div>
                </div>
              )}

              {selectedTerr && (
                <div className="grid grid-cols-2 gap-1.5 text-[11px] bg-[#0B111E] rounded-lg p-2.5 border border-white/10 font-mono-tabular">
                  <span>Pop: {selectedTerr.population.toLocaleString()}</span>
                  <span>Garrison: Tier {selectedTerr.garrisonLevel}</span>
                  <span>Food: {selectedTerr.foodSupply}%</span>
                  <span>Water: {selectedTerr.waterSupply}%</span>
                  <span>Order: {selectedTerr.publicOrder}%</span>
                  <span>Safety: {selectedTerr.safetyIndex}%</span>
                </div>
              )}

              {/* Universal Visit Button (Controlled AND Uncontrolled Locations — never changes ownership!) */}
              {onVisitTerritory && (
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onVisitTerritory(selectedNode.id);
                  }}
                  className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#D96B27] to-[#C88A2E] px-3 py-2 text-xs font-bold tracking-wide text-white shadow hover:brightness-110 cursor-pointer"
                >
                  <Compass className="w-4 h-4" />
                  {selectedNode.kind === 'temple'
                    ? 'VISIT TEMPLE'
                    : selectedNode.kind === 'fort'
                    ? 'VISIT FORT'
                    : 'VISIT CITY / TERRITORY'}
                </button>
              )}

              {/* Appointed Subhedar & Capture Record (for Swarajya territories) */}
              {selectedTerr?.ownerId === strategy.playerKingdomId && (() => {
                const sub = getSubhedarForTerritory(strategy, selectedNode.id);
                const capRec = (strategy.capturedHistory || []).find((c) => c.nodeId === selectedNode.id);
                return (
                  <div className="rounded-lg border border-amber-400/35 bg-amber-950/25 p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        {sub ? (
                          <SubhedarPortrait portrait={sub.portrait} size={36} />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed border-amber-400/40 bg-black/30">
                            <Crown className="h-4 w-4 text-amber-300/70" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold uppercase text-amber-300">
                            Appointed Subhedar
                          </div>
                          <div className="truncate text-xs font-semibold text-white">
                            {sub ? sub.name : 'Unassigned'}
                          </div>
                          {capRec && (
                            <div className="text-[9px] text-amber-200/75">
                              Captured Turn {capRec.capturedTurn} ({capRec.method})
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          onManageSubhedar
                            ? onManageSubhedar(selectedNode.id)
                            : onOpenModal('subhedars')
                        }
                        className="shrink-0 rounded border border-amber-400/40 bg-white/10 px-2 py-1 text-[10px] font-semibold text-amber-100 hover:bg-white/20 cursor-pointer"
                      >
                        {sub ? 'Change' : 'Appoint'}
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Army March Selector */}
              {activeDivision && (
                <div className="space-y-1.5 pt-1 border-t border-white/10">
                  <label className="block text-[10px] text-[#D4A853] uppercase tracking-wider font-semibold">
                    Select Army / Fleet to Dispatch
                  </label>
                  <select
                    value={activeDivision.id}
                    onChange={(e) => setSelectedDivisionId(e.target.value)}
                    className="w-full rounded-lg bg-[#0B111E] border border-[#D4A853]/35 px-2.5 py-1.5 text-xs text-white focus:outline-none"
                  >
                    {playerArmies.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.isNaval ? 'Naval' : 'Land'} · {a.locationNodeId.replace('sc_', '')})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {activeDivision && (
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onDispatchDivision(activeDivision.id, selectedNode.id);
                    }}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#1F4A6E] hover:bg-[#285E8B] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    March Army
                  </button>
                )}

                {selectedTerr?.ownerId !== strategy.playerKingdomId ? (
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onDeclareWar(selectedNode.id, `Swarajya campaign for ${selectedNode.name.en}`);
                    }}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#A82E22] hover:bg-[#C83B2B] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    Declare War / Siege
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onOpenModal('kingdom_admin');
                    }}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#1B3A2C] hover:bg-[#244E3B] text-emerald-100 text-xs font-semibold cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Administer Region
                  </button>
                )}

                {selectedNode.linkedHubId && (
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onEnterLinkedRegion(selectedNode.linkedHubId!);
                    }}
                    className="sm:col-span-2 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#D96B27] hover:bg-[#E57933] text-white text-xs font-bold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Explore 3D Open World ({selectedNode.name[language] || selectedNode.name.en})
                  </button>
                )}
                {selectedTerr?.ownerId !== strategy.playerKingdomId && (
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onOpenModal('spy_network');
                    }}
                    className="sm:col-span-2 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700/85 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    Enter Kingdom as Spy / Deploy Scout
                  </button>
                )}
              </div>
            </div>

            {/* Strategic Event Log */}
            <div className="bg-[#121C30] border border-[#D4A853]/25 rounded-xl p-3 space-y-1.5">
              <div className="text-[11px] font-bold text-[#D4A853] uppercase tracking-wider">
                Subcontinent Dispatches
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto text-[11px] text-[#F5EFE6]/80">
                {strategy.lastEventLog.map((entry, idx) => (
                  <div key={idx} className="border-b border-white/5 pb-1 last:border-b-0">
                    {entry}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
