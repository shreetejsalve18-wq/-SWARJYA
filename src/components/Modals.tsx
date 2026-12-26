import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Award,
  BookOpen,
  Building2,
  Castle,
  CheckCircle2,
  Compass,
  HelpCircle,
  Home,
  Landmark,
  Lock,
  LogOut,
  Navigation,
  Play,
  RotateCcw,
  Search,
  Shield,
  ShoppingBag,
  Tent,
  User,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { soundEngine } from '../audio/SoundEngine';
import { ACHIEVEMENTS } from '../data/achievements';
import { CAMPAIGN_CHAPTERS, isMissionUnlocked } from '../data/campaign';
import { HISTORICAL_PERSONALITIES } from '../data/characters';
import { HISTORICAL_LIBRARY } from '../data/library';
import {
  LocationCategory,
  LOCATIONS_DATABASE,
  OPEN_WORLD_ROAD_NODES,
  WorldLocationEntry,
  worldToMapPercent,
} from '../data/locationsDb';
import { t } from '../data/translations';
import { findVillageNpcById, getDynamicVillageReaction, SIDE_MISSIONS } from '../data/villages';
import { REGIONS } from '../data/worldLocations';
import {
  ActiveModal,
  Difficulty,
  GameSettings,
  GraphicsQuality,
  Language,
  MissionDef,
  PlayerAccountProfile,
  RegionId,
  SaveData,
  TerritoryState,
  TouchMode,
} from '../types/game';

interface ModalsProps {
  modal: ActiveModal;
  saveData: SaveData;
  accountProfile?: PlayerAccountProfile | null;
  activeMission: MissionDef | null;
  dialogueNpcId: string | null;
  boardId: string | null;
  currentRegionId: RegionId;
  currentTerritory?: TerritoryState;
  currentKingdomName?: string;
  defeatReason: string;
  playerPos?: { x: number; z: number };
  isPlaying?: boolean;
  navActive?: boolean;
  navDestId?: string | null;
  navRoutePoints?: { x: number; z: number }[];
  onClose: () => void;
  onStartMission: (mission: MissionDef) => void;
  onTravelRegion: (regionId: RegionId) => void;
  onStartNavigation: (loc: WorldLocationEntry) => void;
  onCancelNavigation: () => void;
  onVillageDialogueAction?: (action: {
    startsSideMissionId?: string;
    completesSideMissionStep?: string;
  }) => void;
  onVillageServiceAction?: (action: 'trade_supplies' | 'recruit_mavala') => string;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResumeGame: () => void;
  onRestartMission: () => void;
  onBackToMenu: () => void;
  onNextMission: () => void;
  onSwitchAccount?: () => void;
  onLogout?: () => void;
}

export const Modals: React.FC<ModalsProps> = ({
  modal,
  saveData,
  accountProfile,
  activeMission,
  dialogueNpcId,
  boardId,
  currentRegionId,
  currentTerritory,
  currentKingdomName = 'Maratha Swarajya',
  defeatReason,
  playerPos,
  isPlaying,
  navActive,
  navDestId,
  navRoutePoints = [],
  onClose,
  onStartMission,
  onTravelRegion,
  onStartNavigation,
  onCancelNavigation,
  onVillageDialogueAction,
  onVillageServiceAction,
  onUpdateSettings,
  onResumeGame,
  onRestartMission,
  onBackToMenu,
  onNextMission,
  onSwitchAccount,
  onLogout,
}) => {
  const lang = saveData.settings.language;
  const [selectedChapter, setSelectedChapter] = useState(1);
  const [libraryTab, setLibraryTab] = useState<'all' | 'people'>('all');

  // Interactive World Map state
  const [mapSearch, setMapSearch] = useState('');
  const [mapCategory, setMapCategory] = useState<LocationCategory | 'all'>('all');
  const [mapZoom, setMapZoom] = useState(1.0);
  const [mapPan, setMapPan] = useState({ x: 0, y: 0 });
  const [selectedLocId, setSelectedLocId] = useState<string>('loc_rajgad_fort');
  const panDragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  // Interactive Village NPC Dialogue state
  const [selectedReply, setSelectedReply] = useState<string | null>(null);

  useEffect(() => {
    setSelectedReply(null);
  }, [dialogueNpcId]);

  const filteredLocations = useMemo(() => {
    const q = mapSearch.trim().toLowerCase();
    return LOCATIONS_DATABASE.filter((loc) => {
      if (mapCategory !== 'all' && loc.category !== mapCategory) return false;
      if (!q) return true;
      return (
        loc.name.en.toLowerCase().includes(q) ||
        loc.name.mr.toLowerCase().includes(q) ||
        loc.name.hi.toLowerCase().includes(q) ||
        loc.description.en.toLowerCase().includes(q) ||
        loc.category.toLowerCase().includes(q)
      );
    });
  }, [mapSearch, mapCategory]);

  const selectedLocation = useMemo(
    () =>
      LOCATIONS_DATABASE.find((l) => l.id === selectedLocId) ||
      filteredLocations[0] ||
      LOCATIONS_DATABASE[0],
    [selectedLocId, filteredLocations]
  );

  const roadEdgesSvg = useMemo(() => {
    const nodeMap = new Map(OPEN_WORLD_ROAD_NODES.map((n) => [n.id, n]));
    const seen = new Set<string>();
    const lines: { key: string; x1: number; y1: number; x2: number; y2: number }[] = [];
    for (const n of OPEN_WORLD_ROAD_NODES) {
      for (const nbId of n.neighbors) {
        const k = [n.id, nbId].sort().join('--');
        if (seen.has(k)) continue;
        seen.add(k);
        const nb = nodeMap.get(nbId);
        if (!nb) continue;
        const p1 = worldToMapPercent(n.x, n.z);
        const p2 = worldToMapPercent(nb.x, nb.z);
        lines.push({ key: k, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
      }
    }
    return lines;
  }, []);

  if (!modal) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060A13]/85 p-4 overflow-y-auto">
      {/* STORY CAMPAIGN MODAL */}
      {modal === 'campaign' && (
        <ModalFrame title={t(lang, 'storyCampaign')} onClose={onClose} wide>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-h-[70vh]">
            <div className="overflow-y-auto space-y-1.5 pr-1 border-b md:border-b-0 md:border-r border-[#D4A853]/20 pb-3 md:pb-0">
              {CAMPAIGN_CHAPTERS.map((ch) => {
                const doneCount = ch.missions.filter((m) =>
                  saveData.completedMissions.includes(m.id)
                ).length;
                return (
                  <button
                    key={ch.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedChapter(ch.id);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                      selectedChapter === ch.id
                        ? 'bg-[#D96B27] border-[#D96B27] text-white'
                        : 'bg-[#121C30] border-[#D4A853]/15 text-[#F5EFE6]/85 hover:border-[#D4A853]/50'
                    }`}
                  >
                    <div className="text-[11px] opacity-80">{ch.yearRange} · {doneCount}/3</div>
                    <div className="text-xs font-semibold truncate">
                      {ch.title[lang] || ch.title.en}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="md:col-span-2 overflow-y-auto space-y-4">
              {(() => {
                const ch =
                  CAMPAIGN_CHAPTERS.find((c) => c.id === selectedChapter) || CAMPAIGN_CHAPTERS[0];
                return (
                  <>
                    <div>
                      <div className="text-xs text-[#D4A853]">{ch.yearRange}</div>
                      <h3 className="font-display text-xl font-bold text-[#F5EFE6]">
                        {ch.title[lang] || ch.title.en}
                      </h3>
                      <p className="text-sm text-[#F5EFE6]/80 mt-1">
                        {ch.summary[lang] || ch.summary.en}
                      </p>
                    </div>

                    <div className="space-y-3">
                      {ch.missions.map((m) => {
                        const isDone = saveData.completedMissions.includes(m.id);
                        const unlocked = isMissionUnlocked(m.id, saveData.completedMissions);
                        return (
                          <div
                            key={m.id}
                            className={`bg-[#121C30] border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                              unlocked
                                ? 'border-[#D4A853]/25'
                                : 'border-white/10 opacity-65'
                            }`}
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-[#D4A853]">
                                <span>Mission {m.orderInChapter}</span>
                                <span>·</span>
                                <span className="capitalize">{m.type.replace('_', ' ')}</span>
                                <span>·</span>
                                <span>{REGIONS[m.regionId].name[lang]}</span>
                                {isDone ? (
                                  <>
                                    <span>·</span>
                                    <span className="text-emerald-400 font-semibold">
                                      {t(lang, 'completed')}
                                    </span>
                                  </>
                                ) : !unlocked ? (
                                  <>
                                    <span>·</span>
                                    <span className="text-slate-400 font-semibold">
                                      {t(lang, 'locked')}
                                    </span>
                                  </>
                                ) : null}
                              </div>
                              <h4 className="font-semibold text-sm text-white">
                                {m.title[lang] || m.title.en}
                              </h4>
                              <p className="text-xs text-[#F5EFE6]/75">
                                {m.historicalIntro[lang] || m.historicalIntro.en}
                              </p>
                            </div>
                            {unlocked ? (
                              <button
                                onClick={() => {
                                  soundEngine.playClick();
                                  onStartMission(m);
                                }}
                                className="shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D96B27] hover:bg-[#E57933] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                              >
                                <Play className="w-3.5 h-3.5" />
                                {isDone ? t(lang, 'replayMission') : t(lang, 'startMission')}
                              </button>
                            ) : (
                              <button
                                disabled
                                className="shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B111E] border border-white/10 text-slate-400 text-xs font-semibold cursor-not-allowed whitespace-nowrap"
                                title="Complete the previous campaign mission to unlock"
                              >
                                <Lock className="w-3.5 h-3.5" />
                                {t(lang, 'locked')}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </ModalFrame>
      )}

      {/* INTERACTIVE MAHARASHTRA OPEN-WORLD MAP MODAL */}
      {modal === 'world_map' && (
        <ModalFrame title={t(lang, 'openWorld')} onClose={onClose} wide>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <p className="text-[11px] text-[#D4A853]">{t(lang, 'fictionalizedMapNote')}</p>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setMapZoom((z) => Math.max(1, +(z - 0.35).toFixed(2)))}
                className="p-1.5 rounded bg-[#121C30] border border-[#D4A853]/30 text-[#F5EFE6] hover:border-[#D96B27] cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono-tabular text-[#D4A853] w-10 text-center">
                {Math.round(mapZoom * 100)}%
              </span>
              <button
                onClick={() => setMapZoom((z) => Math.min(2.8, +(z + 0.35).toFixed(2)))}
                className="p-1.5 rounded bg-[#121C30] border border-[#D4A853]/30 text-[#F5EFE6] hover:border-[#D96B27] cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => {
                  setMapZoom(1);
                  setMapPan({ x: 0, y: 0 });
                }}
                className="px-2 py-1 rounded bg-[#121C30] border border-[#D4A853]/30 text-[11px] text-[#F5EFE6]/85 hover:border-[#D96B27] cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Search & Category Filter Bar */}
          <div className="flex flex-col md:flex-row gap-2 mb-3">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#D4A853] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={mapSearch}
                onChange={(e) => setMapSearch(e.target.value)}
                placeholder={t(lang, 'searchLocationPlaceholder')}
                className="w-full pl-8 pr-8 py-1.5 rounded-lg bg-[#121C30] border border-[#D4A853]/30 text-xs text-white placeholder-[#F5EFE6]/45 focus:outline-none focus:border-[#D96B27]"
              />
              {mapSearch && (
                <button
                  onClick={() => setMapSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#F5EFE6]/60 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {(['all', 'fort', 'city', 'village', 'port', 'market', 'temple', 'camp', 'stable'] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    soundEngine.playClick();
                    setMapCategory(cat);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium capitalize cursor-pointer ${
                    mapCategory === cat
                      ? 'bg-[#D96B27] text-white'
                      : 'bg-[#121C30] text-[#F5EFE6]/75 hover:bg-[#192844]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            {/* Interactive Pan/Zoom Maharashtra Topography Map */}
            <div
              className="lg:col-span-3 relative h-80 md:h-[420px] rounded-xl bg-gradient-to-br from-[#193026] via-[#273B2B] to-[#1A293B] border border-[#D4A853]/35 overflow-hidden cursor-grab active:cursor-grabbing select-none"
              onWheel={(e) => {
                e.preventDefault();
                setMapZoom((z) =>
                  Math.max(1, Math.min(2.8, +(z + (e.deltaY < 0 ? 0.2 : -0.2)).toFixed(2)))
                );
              }}
              onMouseDown={(e) => {
                panDragRef.current = { active: true, x: e.clientX, y: e.clientY };
              }}
              onMouseMove={(e) => {
                if (!panDragRef.current.active) return;
                const dx = e.clientX - panDragRef.current.x;
                const dy = e.clientY - panDragRef.current.y;
                panDragRef.current.x = e.clientX;
                panDragRef.current.y = e.clientY;
                setMapPan((p) => ({
                  x: Math.max(-240, Math.min(240, p.x + dx)),
                  y: Math.max(-200, Math.min(200, p.y + dy)),
                }));
              }}
              onMouseUp={() => {
                panDragRef.current.active = false;
              }}
              onMouseLeave={() => {
                panDragRef.current.active = false;
              }}
            >
              <div
                className="relative w-full h-full origin-center transition-transform duration-75"
                style={{ transform: `translate(${mapPan.x}px, ${mapPan.y}px) scale(${mapZoom})` }}
              >
                {/* Western Konkan Coastline & Arabian Sea */}
                <div className="absolute inset-y-0 left-0 w-[18%] bg-gradient-to-r from-[#123D5C] via-[#174A6E]/80 to-transparent" />

                {/* SVG Layer: Rivers, Connected Road Graph & Active Navigation Route */}
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
                  {/* Mutha & Krishna Rivers */}
                  <path
                    d="M 60 8 Q 72 28 84 42"
                    fill="none"
                    stroke="#2B729E"
                    strokeWidth="1.2"
                    strokeOpacity="0.65"
                  />
                  <path
                    d="M 46 68 Q 58 78 72 90"
                    fill="none"
                    stroke="#2B729E"
                    strokeWidth="1.2"
                    strokeOpacity="0.65"
                  />
                  {/* Connected Maharashtra Road Network */}
                  {roadEdgesSvg.map((e) => (
                    <line
                      key={e.key}
                      x1={e.x1}
                      y1={e.y1}
                      x2={e.x2}
                      y2={e.y2}
                      stroke="#C5A36A"
                      strokeWidth="0.48"
                      strokeOpacity="0.58"
                    />
                  ))}
                  {/* Active Navigation Route Polyline */}
                  {navActive && navRoutePoints.length > 0 && (
                    <polyline
                      points={[
                        ...(playerPos ? [worldToMapPercent(playerPos.x, playerPos.z)] : []),
                        ...navRoutePoints.map((pt) => worldToMapPercent(pt.x, pt.z)),
                      ]
                        .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
                        .join(' ')}
                      fill="none"
                      stroke="#FF9933"
                      strokeWidth="1.1"
                      strokeDasharray="1.8 1.2"
                    />
                  )}
                </svg>

                {/* Location Markers across Forts, Villages, Markets, Temples, Camps, Stables */}
                {filteredLocations.map((loc) => {
                  const isDiscovered =
                    saveData.discoveredLocations.includes(loc.id) ||
                    saveData.discoveredRegions.includes(loc.regionId);
                  const isSelected = selectedLocation?.id === loc.id;
                  const isNavTarget = navActive && navDestId === loc.id;
                  const showLabel = loc.category === 'fort' || isSelected || isNavTarget || mapZoom >= 1.45;
                  return (
                    <button
                      key={loc.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        soundEngine.playClick();
                        setSelectedLocId(loc.id);
                      }}
                      style={{ left: `${loc.mapX}%`, top: `${loc.mapY}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-md border transition-transform hover:scale-110 cursor-pointer whitespace-nowrap ${
                        loc.category === 'fort' ? 'px-1.5 py-0.5 text-[10px]' : 'px-1 py-0.5 text-[9px]'
                      } ${
                        isNavTarget
                          ? 'bg-emerald-700 border-emerald-300 text-white z-20'
                          : isSelected
                          ? 'bg-[#D96B27] border-white text-white z-20'
                          : isDiscovered
                          ? 'bg-[#0B111E]/90 border-[#D4A853]/80 text-[#F5EFE6] z-10'
                          : 'bg-[#0B111E]/75 border-slate-500 text-slate-300'
                      }`}
                      title={loc.name[lang] || loc.name.en}
                    >
                      {!isDiscovered ? (
                        <HelpCircle className="w-2.5 h-2.5 text-slate-300 shrink-0" />
                      ) : (
                        <CategoryIcon category={loc.category} />
                      )}
                      {showLabel && (
                        <span className="font-semibold">
                          {isDiscovered || isSelected ? loc.name[lang] || loc.name.en : '?'}
                        </span>
                      )}
                    </button>
                  );
                })}

                {/* Live Player Marker */}
                {isPlaying && playerPos && (() => {
                  const pm = worldToMapPercent(playerPos.x, playerPos.z);
                  return (
                    <div
                      style={{ left: `${pm.x}%`, top: `${pm.y}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 z-30 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#D96B27] shadow-md pointer-events-none"
                      title="Your Position"
                    />
                  );
                })()}
              </div>

              <div className="absolute bottom-2 left-2.5 text-[10px] text-sky-200/80 pointer-events-none">
                Arabian Sea · Konkan Coast
              </div>
              <div className="absolute top-2 right-2.5 text-[10px] text-[#D4A853]/85 pointer-events-none">
                Drag to Pan · Scroll to Zoom
              </div>
            </div>

            {/* Right Panel: Selected Location Card + Filtered Directory */}
            <div className="lg:col-span-2 flex flex-col gap-3 max-h-[420px]">
              {selectedLocation && (
                <div className="bg-[#121C30] border border-[#D4A853]/45 rounded-xl p-3.5 space-y-2 shrink-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] uppercase tracking-wider text-[#D4A853] font-semibold flex items-center gap-1.5">
                      <CategoryIcon category={selectedLocation.category} />
                      {selectedLocation.category}
                    </span>
                    {isPlaying && playerPos && (
                      <span className="text-[11px] font-mono-tabular text-[#F5EFE6]/80">
                        {Math.round(
                          Math.hypot(
                            selectedLocation.worldX - playerPos.x,
                            selectedLocation.worldZ - playerPos.z
                          )
                        )}
                        m
                      </span>
                    )}
                  </div>
                  <h4 className="font-display text-sm font-bold text-white">
                    {selectedLocation.name[lang] || selectedLocation.name.en}
                  </h4>
                  <p className="text-xs text-[#F5EFE6]/80 leading-relaxed">
                    {selectedLocation.description[lang] || selectedLocation.description.en}
                  </p>
                  {selectedLocation.missionHint && (
                    <div className="text-[11px] text-amber-300/90">
                      {selectedLocation.missionHint}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        onStartNavigation(selectedLocation);
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D96B27] hover:bg-[#E57933] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      {t(lang, 'navigate')}
                    </button>
                    {navActive && navDestId === selectedLocation.id && (
                      <button
                        onClick={() => {
                          soundEngine.playClick();
                          onCancelNavigation();
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#2A1C1F] border border-red-400/50 text-red-200 text-xs font-semibold cursor-pointer"
                      >
                        {t(lang, 'cancelNav')}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        onTravelRegion(selectedLocation.regionId);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#1A2844] hover:bg-[#23355A] border border-[#D4A853]/35 text-[#F5EFE6] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {t(lang, 'fastTravel')}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                {filteredLocations.map((loc) => {
                  const isDiscovered =
                    saveData.discoveredLocations.includes(loc.id) ||
                    saveData.discoveredRegions.includes(loc.regionId);
                  const isSel = selectedLocation?.id === loc.id;
                  return (
                    <button
                      key={loc.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedLocId(loc.id);
                      }}
                      className={`w-full text-left rounded-lg p-2.5 border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                        isSel
                          ? 'bg-[#1D2D4C] border-[#D96B27]'
                          : 'bg-[#121C30] border-[#D4A853]/15 hover:border-[#D4A853]/45'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                          <CategoryIcon category={loc.category} />
                          <span className="truncate">{loc.name[lang] || loc.name.en}</span>
                        </div>
                        <div className="text-[10px] text-[#D4A853] truncate">
                          {REGIONS[loc.regionId]?.name[lang]} ·{' '}
                          {isDiscovered ? t(lang, 'discovered') : t(lang, 'undiscovered')}
                        </div>
                      </div>
                      <span className="text-[10px] uppercase text-[#F5EFE6]/60 shrink-0">
                        {loc.category}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </ModalFrame>
      )}

      {/* HISTORICAL LIBRARY MODAL */}
      {modal === 'library' && (
        <ModalFrame title={t(lang, 'historicalLibrary')} onClose={onClose} wide>
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => setLibraryTab('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                libraryTab === 'all' ? 'bg-[#D96B27] text-white' : 'bg-[#121C30] text-[#F5EFE6]/80'
              }`}
            >
              History, Forts & Sources
            </button>
            <button
              onClick={() => setLibraryTab('people')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                libraryTab === 'people' ? 'bg-[#D96B27] text-white' : 'bg-[#121C30] text-[#F5EFE6]/80'
              }`}
            >
              Historical Personalities
            </button>
          </div>

          <div className="max-h-[62vh] overflow-y-auto space-y-3 pr-1">
            {libraryTab === 'all'
              ? HISTORICAL_LIBRARY.map((item) => (
                  <div
                    key={item.id}
                    className="bg-[#121C30] border border-[#D4A853]/20 rounded-xl p-4"
                  >
                    <div className="text-xs text-[#D4A853] mb-1">
                      <BookOpen className="w-3.5 h-3.5 inline mr-1.5" />
                      {item.period}
                    </div>
                    <h4 className="font-display text-base font-bold text-white mb-1.5">
                      {item.title[lang] || item.title.en}
                    </h4>
                    <p className="text-sm text-[#F5EFE6]/85 leading-relaxed">
                      {item.content[lang] || item.content.en}
                    </p>
                  </div>
                ))
              : HISTORICAL_PERSONALITIES.map((p) => (
                  <div
                    key={p.id}
                    className="bg-[#121C30] border border-[#D4A853]/20 rounded-xl p-4"
                  >
                    <div className="flex items-center justify-between text-xs text-[#D4A853] mb-1">
                      <span>{p.role[lang] || p.role.en}</span>
                      <span>{p.era}</span>
                    </div>
                    <h4 className="font-display text-base font-bold text-white mb-1">
                      {p.name[lang] || p.name.en}
                    </h4>
                    <p className="text-sm text-[#F5EFE6]/85 mb-2">
                      {p.summary[lang] || p.summary.en}
                    </p>
                    <p className="text-xs text-[#D4A853]/90">
                      {p.historicalFact[lang] || p.historicalFact.en}
                    </p>
                  </div>
                ))}
          </div>
        </ModalFrame>
      )}

      {/* ACHIEVEMENTS MODAL */}
      {modal === 'achievements' && (
        <ModalFrame title={t(lang, 'achievements')} onClose={onClose} wide>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 text-xs text-[#D4A853]">
            <span>Level {saveData.level} · {saveData.xp} XP</span>
            <span>Enemies Defeated: {saveData.enemiesDefeated} · Distance Ridden: {saveData.distanceRidden}m</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = saveData.unlockedAchievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`p-3.5 rounded-xl border ${
                    unlocked
                      ? 'bg-[#17253F] border-[#D4A853]/60'
                      : 'bg-[#10182B] border-[#D4A853]/15 opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-semibold text-white flex items-center gap-1.5">
                      {unlocked ? (
                        <Award className="w-4 h-4 text-[#D4A853]" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-slate-400" />
                      )}
                      {ach.title[lang] || ach.title.en}
                    </span>
                    <span className="font-mono-tabular text-xs text-[#D4A853]">+{ach.xp} XP</span>
                  </div>
                  <p className="text-xs text-[#F5EFE6]/80">
                    {ach.description[lang] || ach.description.en}
                  </p>
                </div>
              );
            })}
          </div>
        </ModalFrame>
      )}

      {/* SETTINGS & FULL CONTROLS GUIDE MODAL */}
      {(modal === 'settings' || modal === 'controls') && (
        <ModalFrame
          title={modal === 'controls' ? t(lang, 'controlsGuide') : t(lang, 'settings')}
          onClose={onClose}
          wide
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-h-[68vh] overflow-y-auto pr-1">
            {/* Settings Column */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#D4A853] mb-1.5">
                  {t(lang, 'language')}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['en', 'mr', 'hi'] as Language[]).map((l) => (
                    <button
                      key={l}
                      onClick={() => onUpdateSettings({ language: l })}
                      className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                        saveData.settings.language === l
                          ? 'bg-[#D96B27] text-white'
                          : 'bg-[#121C30] text-[#F5EFE6]/80'
                      }`}
                    >
                      {l === 'en' ? 'English' : l === 'mr' ? 'मराठी' : 'हिन्दी'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D4A853] mb-1.5">
                  {t(lang, 'difficulty')}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => onUpdateSettings({ difficulty: d })}
                      className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                        saveData.settings.difficulty === d
                          ? 'bg-[#D96B27] text-white'
                          : 'bg-[#121C30] text-[#F5EFE6]/80'
                      }`}
                    >
                      {t(lang, d)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D4A853] mb-1.5">
                  {t(lang, 'graphics')}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['high', 'balanced', 'performance'] as GraphicsQuality[]).map((g) => (
                    <button
                      key={g}
                      onClick={() => onUpdateSettings({ graphicsQuality: g })}
                      className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                        saveData.settings.graphicsQuality === g
                          ? 'bg-[#D96B27] text-white'
                          : 'bg-[#121C30] text-[#F5EFE6]/80'
                      }`}
                    >
                      {t(lang, g)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D4A853] mb-1.5">
                  {t(lang, 'touchControls')}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['auto', 'on', 'off'] as TouchMode[]).map((tm) => (
                    <button
                      key={tm}
                      onClick={() => onUpdateSettings({ touchMode: tm })}
                      className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                        saveData.settings.touchMode === tm
                          ? 'bg-[#D96B27] text-white'
                          : 'bg-[#121C30] text-[#F5EFE6]/80'
                      }`}
                    >
                      {tm === 'auto'
                        ? t(lang, 'auto')
                        : tm === 'on'
                        ? t(lang, 'alwaysOn')
                        : t(lang, 'off')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[#D4A853]">{t(lang, 'musicVolume')}</span>
                  <span className="font-mono-tabular">
                    {Math.round(saveData.settings.musicVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={saveData.settings.musicVolume}
                  onChange={(e) => onUpdateSettings({ musicVolume: parseFloat(e.target.value) })}
                  className="w-full accent-[#D96B27]"
                />
                <div className="flex justify-between text-xs">
                  <span className="text-[#D4A853]">{t(lang, 'sfxVolume')}</span>
                  <span className="font-mono-tabular">
                    {Math.round(saveData.settings.sfxVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={saveData.settings.sfxVolume}
                  onChange={(e) => onUpdateSettings({ sfxVolume: parseFloat(e.target.value) })}
                  className="w-full accent-[#D96B27]"
                />
              </div>
            </div>

            {/* Full Controls Guide Column */}
            <div className="bg-[#121C30] border border-[#D4A853]/20 rounded-xl p-4 space-y-3 text-xs">
              <h4 className="font-display text-sm font-bold text-[#D4A853]">
                Desktop Controls (On Foot)
              </h4>
              <div className="grid grid-cols-2 gap-1.5 text-[#F5EFE6]/85">
                <span>W / A / S / D</span><span>Move</span>
                <span>SHIFT</span><span>Sprint</span>
                <span>SPACE</span><span>Jump / Climb Ladder</span>
                <span>V / CTRL</span><span>Dodge Roll</span>
                <span>Left Click</span><span>Light Attack (Shift = Heavy)</span>
                <span>Right Click</span><span>Block / Parry</span>
                <span>R</span><span>Special Attack</span>
                <span>Q</span><span>Switch Weapon</span>
                <span>F</span><span>Target Lock Enemy</span>
                <span>E</span><span>Mount / Interact</span>
                <span>C / Wheel</span><span>Camera Zoom</span>
                <span>ESC</span><span>Pause</span>
              </div>

              <h4 className="font-display text-sm font-bold text-[#D4A853] pt-2 border-t border-white/10">
                Horse Riding Controls
              </h4>
              <div className="grid grid-cols-2 gap-1.5 text-[#F5EFE6]/85">
                <span>W / S</span><span>Walk-Trot / Slow-Reverse</span>
                <span>SHIFT</span><span>Gallop</span>
                <span>A / D</span><span>Turn Left / Right</span>
                <span>SPACE</span><span>Horse Jump</span>
                <span>E</span><span>Dismount Horse</span>
                <span>Drag Mouse</span><span>Orbit Riding Camera</span>
              </div>
            </div>
          </div>
        </ModalFrame>
      )}

      {/* DIALOGUE OR HISTORICAL BOARD MODAL */}
      {modal === 'dialogue' && (() => {
        const historicalNpc = dialogueNpcId
          ? HISTORICAL_PERSONALITIES.find((p) => p.id === dialogueNpcId)
          : undefined;
        const villageNpc = dialogueNpcId && !historicalNpc ? findVillageNpcById(dialogueNpcId) : undefined;
        const title = historicalNpc
          ? historicalNpc.name[lang] || historicalNpc.name.en
          : villageNpc
          ? villageNpc.name[lang] || villageNpc.name.en
          : REGIONS[currentRegionId].infoBoards.find((b) => b.id === boardId)?.title[lang] ||
            t(lang, 'historicalNote');

        const isMissionDone =
          villageNpc?.sideMissionId
            ? saveData.completedSideMissions.includes(villageNpc.sideMissionId)
            : false;
        const sideDef = villageNpc?.sideMissionId ? SIDE_MISSIONS[villageNpc.sideMissionId] : undefined;

        return (
          <ModalFrame title={title} onClose={onClose}>
            {historicalNpc ? (
              <div className="space-y-3">
                <div className="text-xs text-[#E8925A] font-medium">
                  {t(lang, 'dramatizedLabel')}
                </div>
                <p className="text-base text-white italic bg-[#121C30] p-4 rounded-xl border border-[#D4A853]/25">
                  {historicalNpc.dramatizedGreeting[lang] || historicalNpc.dramatizedGreeting.en}
                </p>
                <div className="text-xs text-[#D4A853]">
                  {historicalNpc.historicalFact[lang] || historicalNpc.historicalFact.en}
                </div>
              </div>
            ) : villageNpc ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-[#E8925A] font-medium">
                  <span>{t(lang, 'dramatizedLabel')}</span>
                  {sideDef && (
                    <span className="text-amber-300">
                      {sideDef.code} · {isMissionDone ? t(lang, 'completed') : t(lang, 'sideMissionBadge')}
                    </span>
                  )}
                </div>

                <p className="text-sm text-white bg-[#121C30] p-3.5 rounded-xl border border-[#D4A853]/25 leading-relaxed">
                  {isMissionDone
                    ? villageNpc.completedReply[lang] || villageNpc.completedReply.en
                    : villageNpc.greeting[lang] || villageNpc.greeting.en}
                </p>

                {selectedReply && (
                  <p className="text-sm text-amber-100 bg-[#1B2A46] p-3.5 rounded-xl border border-[#D96B27]/50 leading-relaxed">
                    {selectedReply}
                  </p>
                )}

                <div className="space-y-2 pt-1">
                  {villageNpc.choices.map((ch) => (
                    <button
                      key={ch.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedReply(ch.reply[lang] || ch.reply.en);
                        if (ch.startsSideMissionId || ch.completesSideMissionStep) {
                          onVillageDialogueAction?.({
                            startsSideMissionId: ch.startsSideMissionId,
                            completesSideMissionStep: ch.completesSideMissionStep,
                          });
                        }
                      }}
                      className="w-full text-left px-3.5 py-2.5 rounded-lg bg-[#162038] hover:bg-[#1E2E4E] border border-[#D4A853]/35 hover:border-[#D96B27] text-xs font-medium text-[#F5EFE6] cursor-pointer transition-colors"
                    >
                      {ch.label[lang] || ch.label.en}
                    </button>
                  ))}

                  <div className="text-[11px] text-[#D4A853]/90 bg-[#0F1729] border border-[#D4A853]/20 rounded-lg px-3 py-2">
                    {getDynamicVillageReaction(currentTerritory, currentKingdomName, lang)}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-1">
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        const target =
                          LOCATIONS_DATABASE.find(
                            (l) => l.regionId === currentRegionId && l.category === 'fort'
                          ) || LOCATIONS_DATABASE[0];
                        onStartNavigation(target);
                      }}
                      className="px-2.5 py-2 rounded-lg bg-[#1F4A6E] hover:bg-[#285E8B] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Ask Directions to Fort
                    </button>
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        if (onVillageServiceAction) {
                          setSelectedReply(onVillageServiceAction('trade_supplies'));
                        }
                      }}
                      className="px-2.5 py-2 rounded-lg bg-[#1B3A2C] hover:bg-[#244E3B] text-emerald-100 text-[11px] font-semibold cursor-pointer"
                    >
                      Trade & Buy Grain
                    </button>
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        if (onVillageServiceAction) {
                          setSelectedReply(onVillageServiceAction('recruit_mavala'));
                        }
                      }}
                      className="px-2.5 py-2 rounded-lg bg-[#D96B27] hover:bg-[#E57933] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Recruit +15 Mavalas
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-[#F5EFE6]/90 leading-relaxed">
                {REGIONS[currentRegionId].infoBoards.find((b) => b.id === boardId)?.body[lang] ||
                  REGIONS[currentRegionId].historicalSummary[lang]}
              </p>
            )}
          </ModalFrame>
        );
      })()}

      {/* PLAYER PROFILE & ACCOUNT MODAL */}
      {modal === 'profile' && accountProfile && (() => {
        const activeChar =
          saveData.savedCharacters.find((c) => c.id === saveData.activeCharacterId) ||
          saveData.savedCharacters[0];
        const savedReg = REGIONS[saveData.savedPosition.lastPlayedRegion]?.name[lang] || 'Rajgad';
        return (
          <ModalFrame title="Player Profile & Progress" onClose={onClose}>
            <div className="space-y-4">
              <div className="bg-[#121C30] border border-[#D4A853]/30 rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#D96B27]/20 border border-[#D96B27] flex items-center justify-center shrink-0">
                    <User className="w-5 h-5 text-[#D96B27]" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold text-white truncate">
                      {accountProfile.username}
                    </div>
                    <div className="text-xs text-[#D4A853] font-mono-tabular">
                      Player ID: {accountProfile.playerId}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-[#F5EFE6]/70 truncate pt-1 border-t border-white/10">
                  {accountProfile.email}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="bg-[#121C30] rounded-lg p-3 border border-[#D4A853]/15">
                  <div className="text-[#D4A853]">Rank & XP</div>
                  <div className="text-sm font-bold text-white mt-0.5">
                    Level {saveData.level} · {saveData.xp} XP
                  </div>
                </div>
                <div className="bg-[#121C30] rounded-lg p-3 border border-[#D4A853]/15">
                  <div className="text-[#D4A853]">Campaign</div>
                  <div className="text-sm font-bold text-white mt-0.5">
                    {saveData.completedMissions.length} / 36 Missions
                  </div>
                </div>
                <div className="bg-[#121C30] rounded-lg p-3 border border-[#D4A853]/15">
                  <div className="text-[#D4A853]">Active Warrior</div>
                  <div className="text-sm font-bold text-white mt-0.5 truncate">
                    {activeChar.name}
                  </div>
                </div>
                <div className="bg-[#121C30] rounded-lg p-3 border border-[#D4A853]/15">
                  <div className="text-[#D4A853]">Saved Region</div>
                  <div className="text-sm font-bold text-white mt-0.5 truncate">{savedReg}</div>
                </div>
                <div className="bg-[#121C30] rounded-lg p-3 border border-[#D4A853]/15">
                  <div className="text-[#D4A853]">Forts & Locations</div>
                  <div className="text-sm font-bold text-white mt-0.5">
                    {saveData.discoveredLocations.length} Discovered
                  </div>
                </div>
                <div className="bg-[#121C30] rounded-lg p-3 border border-[#D4A853]/15">
                  <div className="text-[#D4A853]">Achievements & Rewards</div>
                  <div className="text-sm font-bold text-white mt-0.5">
                    {saveData.unlockedAchievements.length} Badges · {saveData.unlockedRewards.length} Rewards
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {onSwitchAccount && (
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onSwitchAccount();
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#162038] hover:bg-[#1E2E4E] border border-[#D4A853]/35 text-xs font-semibold text-[#F5EFE6] cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 text-[#D4A853]" />
                    Switch Account
                  </button>
                )}
                {onLogout && (
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onLogout();
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#2A1418] hover:bg-[#3A1B21] border border-red-400/45 text-xs font-semibold text-red-100 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5 text-red-300" />
                    Logout
                  </button>
                )}
              </div>
            </div>
          </ModalFrame>
        );
      })()}

      {/* PAUSE MODAL */}
      {modal === 'pause' && (
        <ModalFrame title={t(lang, 'paused')} onClose={onResumeGame}>
          <div className="space-y-2.5">
            <button
              onClick={onResumeGame}
              className="w-full py-2.5 rounded-lg bg-[#D96B27] hover:bg-[#E57933] text-white text-sm font-semibold cursor-pointer"
            >
              {t(lang, 'resume')}
            </button>
            {activeMission && (
              <button
                onClick={onRestartMission}
                className="w-full py-2.5 rounded-lg bg-[#162038] hover:bg-[#1E2C4D] border border-[#D4A853]/30 text-sm font-semibold cursor-pointer"
              >
                {t(lang, 'restartMission')}
              </button>
            )}
            <button
              onClick={onBackToMenu}
              className="w-full py-2.5 rounded-lg bg-[#10182B] hover:bg-[#162038] border border-white/15 text-sm font-medium cursor-pointer"
            >
              {t(lang, 'backToMenu')}
            </button>
            {onSwitchAccount && (
              <button
                onClick={onSwitchAccount}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#162038] hover:bg-[#1E2E4E] border border-[#D4A853]/25 text-xs font-semibold text-[#D4A853] cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                Switch Account / Logout
              </button>
            )}
          </div>
        </ModalFrame>
      )}

      {/* MISSION VICTORY MODAL */}
      {modal === 'mission_victory' && activeMission && (
        <ModalFrame title={t(lang, 'victory')} onClose={onBackToMenu}>
          <div className="space-y-4">
            <div className="flex items-center gap-3 text-emerald-400">
              <CheckCircle2 className="w-8 h-8 shrink-0" />
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  {activeMission.title[lang] || activeMission.title.en}
                </h3>
                <div className="text-xs text-[#D4A853]">
                  +{activeMission.xpReward} XP
                  {activeMission.unlockReward ? ` · Unlocked: ${activeMission.unlockReward}` : ''}
                </div>
              </div>
            </div>
            <div className="bg-[#121C30] border border-[#D4A853]/25 rounded-xl p-3.5">
              <div className="text-xs font-semibold text-[#D4A853] mb-1">
                {t(lang, 'historicalNote')}
              </div>
              <p className="text-xs text-[#F5EFE6]/85 leading-relaxed">
                {activeMission.historicalAftermath[lang] || activeMission.historicalAftermath.en}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={onNextMission}
                className="flex-1 py-2.5 rounded-lg bg-[#D96B27] hover:bg-[#E57933] text-white text-xs font-semibold cursor-pointer"
              >
                {t(lang, 'nextMission')}
              </button>
              <button
                onClick={onBackToMenu}
                className="px-4 py-2.5 rounded-lg bg-[#162038] border border-[#D4A853]/25 text-xs font-semibold cursor-pointer"
              >
                {t(lang, 'backToMenu')}
              </button>
            </div>
          </div>
        </ModalFrame>
      )}

      {/* MISSION DEFEAT MODAL */}
      {modal === 'mission_defeat' && (
        <ModalFrame title={t(lang, 'defeat')} onClose={onBackToMenu}>
          <div className="space-y-4">
            <div className="flex items-center gap-3 text-red-400">
              <Shield className="w-8 h-8 shrink-0" />
              <p className="text-sm text-[#F5EFE6]/90">{defeatReason}</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={onRestartMission}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#D96B27] hover:bg-[#E57933] text-white text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> {t(lang, 'tryAgain')}
              </button>
              <button
                onClick={onBackToMenu}
                className="px-4 py-2.5 rounded-lg bg-[#162038] border border-[#D4A853]/25 text-xs font-semibold cursor-pointer"
              >
                {t(lang, 'backToMenu')}
              </button>
            </div>
          </div>
        </ModalFrame>
      )}
    </div>
  );
};

const CategoryIcon: React.FC<{ category: LocationCategory }> = ({ category }) => {
  switch (category) {
    case 'fort':
      return <Castle className="w-3 h-3 text-[#D4A853] shrink-0" />;
    case 'city':
      return <Building2 className="w-3 h-3 text-amber-200 shrink-0" />;
    case 'port':
      return <Anchor className="w-3 h-3 text-sky-300 shrink-0" />;
    case 'village':
      return <Home className="w-3 h-3 text-amber-300 shrink-0" />;
    case 'market':
      return <ShoppingBag className="w-3 h-3 text-orange-300 shrink-0" />;
    case 'temple':
      return <Landmark className="w-3 h-3 text-yellow-200 shrink-0" />;
    case 'camp':
      return <Tent className="w-3 h-3 text-rose-300 shrink-0" />;
    case 'stable':
      return <Compass className="w-3 h-3 text-sky-300 shrink-0" />;
  }
};

const ModalFrame: React.FC<{
  title: string;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}> = ({ title, onClose, wide, children }) => (
  <div
    className={`w-full ${
      wide ? 'max-w-4xl' : 'max-w-md'
    } bg-[#0B111E] border border-[#D4A853]/35 rounded-2xl p-5 md:p-6 shadow-2xl`}
  >
    <div className="flex items-center justify-between gap-4 pb-3 mb-4 border-b border-[#D4A853]/20">
      <h2 className="font-display text-lg md:text-xl font-bold text-[#F5EFE6] flex items-center gap-2">
        <Compass className="w-4 h-4 text-[#D4A853]" />
        {title}
      </h2>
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
);
