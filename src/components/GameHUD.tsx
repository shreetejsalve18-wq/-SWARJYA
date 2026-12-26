import React, { useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Camera,
  CheckCircle2,
  Compass,
  Crosshair,
  Eye,
  Globe,
  Handshake,
  HelpCircle,
  Landmark,
  Map as MapIcon,
  Navigation,
  Pause,
  Radio,
  Repeat,
  ScrollText,
  Search,
  Shield,
  Ship,
  Sparkles,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { SPY_DISGUISES } from '../data/intelligence';
import { LOCATIONS_DATABASE, WorldLocationEntry } from '../data/locationsDb';
import { t } from '../data/translations';
import { REGIONS } from '../data/worldLocations';
import { ActiveModal, HudState, Language, NavInstructionType, PlayerRole, RegionId, TouchMode } from '../types/game';

interface GameHUDProps {
  hud: HudState;
  language: Language;
  characterName: string;
  touchMode: TouchMode;
  discoveredRegions: RegionId[];
  onAction: (
    action:
      | 'lightAttack'
      | 'heavyAttack'
      | 'blockStart'
      | 'blockEnd'
      | 'jump'
      | 'dodge'
      | 'interact'
      | 'switchWeapon'
      | 'targetLock'
      | 'specialAttack'
      | 'toggleCamera'
      | 'sprintStart'
      | 'sprintEnd'
  ) => void;
  onJoystick: (dx: number, dy: number) => void;
  onCameraOrbit: (dx: number, dy: number) => void;
  onOpenPause: () => void;
  onOpenMap: () => void;
  onOpenControls: () => void;
  onOpenStrategicModal: (modal: ActiveModal) => void;
  onStartNavigation: (loc: WorldLocationEntry) => void;
  onCancelNavigation: () => void;
  onSetRole?: (role: PlayerRole) => void;
  onObserveIntel?: () => void;
  onToggleAnchor?: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  language,
  characterName,
  touchMode,
  discoveredRegions,
  onAction,
  onJoystick,
  onCameraOrbit,
  onOpenPause,
  onOpenMap,
  onOpenControls,
  onOpenStrategicModal,
  onStartNavigation,
  onCancelNavigation,
  onSetRole,
  onObserveIntel,
  onToggleAnchor,
}) => {
  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 900);
  const showTouch = touchMode === 'on' || (touchMode === 'auto' && isTouchDevice);

  const [stickPos, setStickPos] = useState({ x: 0, y: 0 });
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const camDragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = LOCATIONS_DATABASE.filter((loc) => {
      if (!q) return loc.regionId === hud.regionId;
      const nEn = loc.name.en.toLowerCase();
      const nMr = loc.name.mr.toLowerCase();
      const nHi = loc.name.hi.toLowerCase();
      const dEn = loc.description.en.toLowerCase();
      const cat = loc.category.toLowerCase();
      return nEn.includes(q) || nMr.includes(q) || nHi.includes(q) || dEn.includes(q) || cat.includes(q);
    });
    return list
      .sort((a, b) => {
        if (a.regionId === hud.regionId && b.regionId !== hud.regionId) return -1;
        if (b.regionId === hud.regionId && a.regionId !== hud.regionId) return 1;
        return 0;
      })
      .slice(0, 6);
  }, [searchQuery, hud.regionId]);

  const handleStickMove = (clientX: number, clientY: number) => {
    const el = stickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 12;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setStickPos({ x: dx, y: dy });
    onJoystick(dx / maxR, dy / maxR);
  };

  const resetStick = () => {
    setStickPos({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  const promptText =
    hud.interactionPrompt === 'mount'
      ? t(language, 'mountPrompt')
      : hud.interactionPrompt === 'dismount'
      ? t(language, 'dismountPrompt')
      : hud.interactionPrompt === 'talk'
      ? t(language, 'talkPrompt')
      : hud.interactionPrompt === 'inspect'
      ? t(language, 'inspectPrompt')
      : hud.interactionPrompt === 'inspectCrate'
      ? t(language, 'inspectCratePrompt')
      : hud.interactionPrompt === 'collect'
      ? t(language, 'collectPrompt')
      : hud.interactionPrompt === 'climb'
      ? t(language, 'climbPrompt')
      : null;

  const weatherLabel =
    hud.weather === 'golden'
      ? t(language, 'weatherGolden')
      : hud.weather === 'mist'
      ? t(language, 'weatherMist')
      : hud.weather === 'monsoon'
      ? t(language, 'weatherMonsoon')
      : hud.weather === 'night'
      ? t(language, 'weatherNight')
      : t(language, 'weatherClear');

  const compassDeg = (((-hud.minimapPlayer.yaw * 180) / Math.PI) % 360 + 360) % 360;
  const compassCardinals = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const compassHeading = compassCardinals[Math.round(compassDeg / 45) % 8];

  const routeSvgPoints = useMemo(() => {
    if (!hud.navActive || hud.navRoutePoints.length === 0) return '';
    const pts = [
      `0,0`,
      ...hud.navRoutePoints.map((pt) => {
        const dx = Math.max(-44, Math.min(44, (pt.x - hud.minimapPlayer.x) * 1.1));
        const dz = Math.max(-44, Math.min(44, (pt.z - hud.minimapPlayer.z) * 1.1));
        return `${dx.toFixed(1)},${dz.toFixed(1)}`;
      }),
    ];
    return pts.join(' ');
  }, [hud.navActive, hud.navRoutePoints, hud.minimapPlayer.x, hud.minimapPlayer.z]);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Touch Camera Drag Zone */}
      {showTouch && (
        <div
          className="absolute inset-x-0 top-16 bottom-44 pointer-events-auto touch-none"
          onTouchStart={(e) => {
            if (e.touches.length === 1) {
              camDragRef.current = { active: true, x: e.touches[0].clientX, y: e.touches[0].clientY };
            }
          }}
          onTouchMove={(e) => {
            if (!camDragRef.current.active || e.touches.length === 0) return;
            const touch = e.touches[0];
            onCameraOrbit(touch.clientX - camDragRef.current.x, touch.clientY - camDragRef.current.y);
            camDragRef.current.x = touch.clientX;
            camDragRef.current.y = touch.clientY;
          }}
          onTouchEnd={() => {
            camDragRef.current.active = false;
          }}
        />
      )}

      {/* TOP LEFT: Player & Horse Vitals + Mission Objectives + Active Side Mission */}
      <div className="absolute top-3 left-3 md:top-4 md:left-4 w-56 md:w-64 space-y-2 pointer-events-auto">
        <div className="bg-[#0B111E]/90 border border-[#D4A853]/30 rounded-lg p-2.5">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-semibold text-[#F5EFE6] truncate max-w-[140px]">{characterName}</span>
            <span className="font-mono-tabular text-[#D4A853]">
              {hud.playerHp}/{hud.playerMaxHp}
            </span>
          </div>
          <div className="w-full h-2 bg-[#1A253D] rounded overflow-hidden mb-1.5">
            <div
              className="h-full bg-[#C83B2B] transition-all duration-150"
              style={{ width: `${Math.max(0, (hud.playerHp / hud.playerMaxHp) * 100)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#F5EFE6]/70 mb-0.5">
            <span>{t(language, 'stamina')}</span>
            <span className="font-mono-tabular">{hud.playerStamina}%</span>
          </div>
          <div className="w-full h-1.5 bg-[#1A253D] rounded overflow-hidden">
            <div
              className="h-full bg-[#D4A853] transition-all duration-100"
              style={{ width: `${Math.max(0, (hud.playerStamina / hud.playerMaxStamina) * 100)}%` }}
            />
          </div>

          <div className="mt-2 pt-1.5 border-t border-white/10 flex items-center justify-between text-[11px]">
            <span className="text-[#D4A853] font-medium truncate">
              {t(language, `weapon_${hud.weapon}`)}
            </span>
            <button
              onClick={() => onAction('switchWeapon')}
              className="text-[#F5EFE6]/70 hover:text-white cursor-pointer whitespace-nowrap"
            >
              [Q]
            </button>
          </div>
        </div>

        {/* Mounted Horse Vitals */}
        {hud.isMounted && (
          <div className="bg-[#0B111E]/90 border border-[#D96B27]/50 rounded-lg p-2.5">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-[#E8925A]">
                {t(language, 'horseHealth')} · {hud.horseSpeedMode.toUpperCase()}
              </span>
              <span className="font-mono-tabular text-[#F5EFE6]">
                {hud.horseHp}/{hud.horseMaxHp}
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#1A253D] rounded overflow-hidden mb-1.5">
              <div
                className="h-full bg-[#D96B27]"
                style={{ width: `${Math.max(0, (hud.horseHp / hud.horseMaxHp) * 100)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-[#F5EFE6]/70 mb-0.5">
              <span>{t(language, 'horseStamina')}</span>
              <span className="font-mono-tabular">{hud.horseStamina}%</span>
            </div>
            <div className="w-full h-1.5 bg-[#1A253D] rounded overflow-hidden">
              <div
                className="h-full bg-emerald-400"
                style={{ width: `${Math.max(0, hud.horseStamina)}%` }}
              />
            </div>
          </div>
        )}

        {/* Role Switcher Bar */}
        {onSetRole && (
          <div className="pointer-events-auto flex items-center gap-1 rounded-lg border border-[#D4A853]/30 bg-[#0B111E]/92 p-1 text-[10px]">
            {(
              [
                ['commander', 'Cmdr'],
                ['warrior', 'Warrior'],
                ['spy', 'Spy'],
                ['naval_explorer', 'Naval'],
              ] as [PlayerRole, string][]
            ).map(([r, label]) => (
              <button
                key={r}
                onClick={() => onSetRole(r)}
                className={`flex-1 rounded px-1.5 py-1 font-semibold transition cursor-pointer ${
                  hud.activeRole === r
                    ? r === 'spy'
                      ? 'bg-emerald-600 text-white'
                      : r === 'naval_explorer'
                      ? 'bg-sky-600 text-white'
                      : 'bg-[#D96B27] text-white'
                    : 'text-[#F5EFE6]/70 hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {/* Personal Spy Mode HUD */}
        {hud.activeRole === 'spy' && (
          <div className="pointer-events-auto rounded-lg border border-emerald-500/45 bg-[#071813]/92 p-2.5 text-[11px] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-300">
                SPY · {hud.spyStatus.toUpperCase()}
              </span>
              <span className="font-mono-tabular text-emerald-200">{hud.spySuspicion}%</span>
            </div>
            <div className="text-[10px] text-emerald-100/80 truncate">
              Disguise: {SPY_DISGUISES[hud.spyDisguise]?.name.en || hud.spyDisguise}
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded bg-black/50">
              <div
                className="h-full transition-all"
                style={{
                  width: `${hud.spySuspicion}%`,
                  backgroundColor:
                    hud.spySuspicion >= 72 ? '#ef4444' : hud.spySuspicion >= 40 ? '#eab308' : '#22c55e',
                }}
              />
            </div>
            <div className="flex gap-1.5 pt-0.5">
              {onObserveIntel && (
                <button
                  onClick={onObserveIntel}
                  className="flex-1 rounded bg-emerald-600/90 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  Observe [O]
                </button>
              )}
              <button
                onClick={() => onOpenStrategicModal('spy_network')}
                className="rounded border border-emerald-400/40 px-2 py-1 text-[10px] text-emerald-200 hover:bg-emerald-500/20 cursor-pointer"
              >
                Disguise
              </button>
            </div>
          </div>
        )}

        {/* Naval Sailing Telemetry HUD */}
        {hud.isSailing && (
          <div className="pointer-events-auto rounded-lg border border-sky-400/50 bg-[#071826]/92 p-2.5 text-[11px] space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sky-300 truncate">{hud.shipName}</span>
              <span className="font-mono-tabular text-sky-100">{hud.shipSpeedKnots} kn</span>
            </div>
            <div className="flex items-center justify-between text-[10px] text-sky-100/75">
              <span>Wind: {hud.windAngleDeg}°</span>
              <span>{hud.isAnchored ? 'ANCHORED' : hud.navMode === 'sea' ? 'SEA ROUTE' : 'UNDER SAIL'}</span>
            </div>
            <div className="flex gap-1.5 pt-0.5">
              {onToggleAnchor && (
                <button
                  onClick={onToggleAnchor}
                  className="flex-1 rounded bg-sky-700/90 px-2 py-1 text-[10px] font-semibold text-white hover:bg-sky-600 cursor-pointer flex items-center justify-center gap-1"
                >
                  <Anchor className="w-3 h-3" />
                  {hud.isAnchored ? 'Raise Anchor' : 'Anchor'}
                </button>
              )}
              <button
                onClick={() => onAction('interact')}
                className="rounded border border-sky-400/40 px-2 py-1 text-[10px] text-sky-100 hover:bg-sky-500/20 cursor-pointer"
              >
                Dock [E]
              </button>
            </div>
          </div>
        )}

        {!hud.isSailing && hud.nearBoatPrompt && (
          <div className="pointer-events-auto rounded-lg border border-sky-400/45 bg-[#071826]/90 px-2.5 py-1.5 text-[10px] font-semibold text-sky-200">
            Press [E] to board {hud.nearBoatPrompt}
          </div>
        )}

        {/* Campaign Mission Objectives Tracker */}
        {hud.missionTitle && (
          <div className="bg-[#0B111E]/90 border border-[#D4A853]/25 rounded-lg p-2.5">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-semibold text-[#D4A853] truncate">{hud.missionTitle}</span>
              {hud.timerSec !== null && (
                <span className="font-mono-tabular text-xs text-[#E8925A]">{hud.timerSec}s</span>
              )}
            </div>
            <div className="space-y-1">
              {hud.objectives.map((o) => (
                <div
                  key={o.id}
                  className={`flex items-center justify-between gap-2 text-[11px] ${
                    o.done ? 'text-emerald-400 line-through opacity-75' : 'text-[#F5EFE6]/90'
                  }`}
                >
                  <span className="truncate">{o.text}</span>
                  <span className="font-mono-tabular shrink-0">
                    {o.current}/{o.target}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Active Village Side Mission Tracker */}
        {hud.activeSideMission && (
          <div className="bg-[#0B111E]/92 border border-amber-500/45 rounded-lg p-2.5">
            <div className="text-[10px] text-amber-300 font-medium mb-0.5">
              {t(language, 'sideMissionBadge')} · {hud.activeSideMission.code}
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-white font-semibold">
              <span className="truncate">{hud.activeSideMission.title}</span>
              <span className="font-mono-tabular text-[#D4A853] shrink-0">
                {hud.activeSideMission.current}/{hud.activeSideMission.target}
              </span>
            </div>
          </div>
        )}

        {/* Friendly & Allied Squad Status */}
        {(hud.friendlyCount > 0 || hud.alliedCount > 0) && (
          <div className="bg-[#0B111E]/92 border border-emerald-500/35 rounded-lg p-2 text-[11px] flex items-center justify-between gap-2">
            <span className="text-[#D4A853] font-medium">
              Mavalas: <strong className="font-mono-tabular text-white">{hud.friendlyCount}</strong>
            </span>
            {hud.alliedCount > 0 && (
              <span className="text-cyan-300 font-medium">
                Allies: <strong className="font-mono-tabular text-white">{hud.alliedCount}</strong>
              </span>
            )}
          </div>
        )}

        {/* Active Strategic Battle / Siege Telemetry */}
        {hud.strategicBattle && (
          <div className="bg-[#180E12]/95 border border-[#D96B27]/70 rounded-lg p-2.5 space-y-1">
            <div className="text-[11px] font-bold text-[#F3B562] truncate">
              {hud.strategicBattle.title}
            </div>
            <div className="grid grid-cols-2 gap-1 text-[10px] text-[#F5EFE6]/85 font-mono-tabular">
              <span>Enemy: {hud.strategicBattle.enemyRemaining}</span>
              <span>Allies: {hud.strategicBattle.friendlyRemaining + hud.strategicBattle.alliedRemaining}</span>
              <span>Morale: {hud.strategicBattle.morale}%</span>
              <span>Supply: {hud.strategicBattle.supplyLevel}%</span>
            </div>
          </div>
        )}
      </div>

      {/* TOP CENTER: Region Banner, Real-Time Navigation Arrow Widget, Stealth, Locked Enemy */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none">
        <div className="bg-[#0B111E]/90 border border-[#D4A853]/25 rounded-lg px-4 py-1.5 text-center">
          <div className="font-display text-xs md:text-sm font-bold text-[#F5EFE6] whitespace-nowrap">
            {hud.regionName}
          </div>
          <div className="text-[11px] text-[#D4A853] whitespace-nowrap">
            {weatherLabel} · <Compass className="w-3 h-3 inline mb-0.5" /> {compassHeading}
          </div>
        </div>

        {/* GOOGLE MAPS-STYLE REAL-TIME TURN-BY-TURN NAVIGATION CARD */}
        {hud.navActive && hud.navDestName && (() => {
          const etaMin = Math.floor(hud.navEtaSec / 60);
          const etaRemSec = hud.navEtaSec % 60;
          const etaLabel = etaMin > 0 ? `~${etaMin}m ${etaRemSec}s` : `~${etaRemSec}s`;
          const turnLabel = getTurnInstructionLabel(language, hud.navTurnInstruction);
          return (
            <div
              className={`pointer-events-auto flex items-center gap-3 px-3.5 py-2 rounded-xl border shadow-lg ${
                hud.navArrived
                  ? 'bg-emerald-950/95 border-emerald-400/70'
                  : hud.navWrongWay
                  ? 'bg-[#361614]/95 border-amber-500/80'
                  : 'bg-[#0B111E]/95 border-[#D96B27]/80'
              }`}
            >
              {/* Crisp Turn Maneuver SVG + Relative Compass Needle */}
              <div className="relative w-12 h-12 rounded-xl bg-[#121D33] border-2 border-[#D4A853]/70 flex items-center justify-center shrink-0">
                {hud.navArrived ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                ) : (
                  <TurnManeuverSvg instruction={hud.navTurnInstruction} wrongWay={hud.navWrongWay} />
                )}
                {!hud.navArrived && (
                  <svg
                    viewBox="0 0 24 24"
                    className="w-3.5 h-3.5 absolute -bottom-1 -right-1 bg-[#0B111E] rounded-full p-0.5 border border-[#D4A853]/70"
                    style={{ transform: `rotate(${hud.navArrowAngleRad}rad)` }}
                  >
                    <path d="M12 2L19 20L12 16L5 20L12 2Z" fill="#D96B27" />
                  </svg>
                )}
              </div>

              <div className="min-w-[165px] max-w-[250px]">
                <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase text-[#F3B562]">
                  <Navigation className="w-3 h-3 shrink-0" />
                  <span className="truncate">{hud.navWrongWay ? t(language, 'wrongDirection') : turnLabel}</span>
                </div>
                <div className="text-xs md:text-sm font-bold text-white truncate">
                  {hud.navDestName}
                </div>
                <div className="flex items-center gap-2 text-[11px] font-mono-tabular text-[#F5EFE6]/85">
                  {hud.navArrived ? (
                    <span className="text-emerald-300 font-semibold">{t(language, 'arrivedBanner')}</span>
                  ) : (
                    <>
                      <span>{hud.navDistance}m</span>
                      <span className="text-[#F5EFE6]/45">·</span>
                      <span className="text-[#D4A853]">ETA {etaLabel}</span>
                    </>
                  )}
                </div>
                {hud.navRerouted && !hud.navArrived && (
                  <div className="text-[10px] font-bold text-amber-300 uppercase tracking-wide mt-0.5">
                    ROUTE RECALCULATED
                  </div>
                )}
              </div>

              <button
                onClick={onCancelNavigation}
                className="p-1.5 rounded-lg bg-[#1A253D] hover:bg-[#C83B2B] text-[#F5EFE6]/85 hover:text-white cursor-pointer"
                title={t(language, 'cancelNav')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })()}

        {hud.stealthAlert > 0 && (
          <div className="w-48 bg-[#0B111E]/90 border border-amber-500/40 rounded px-2.5 py-1">
            <div className="flex justify-between text-[11px] text-amber-300 mb-0.5">
              <span>Guard Alert</span>
              <span className="font-mono-tabular">{hud.stealthAlert}%</span>
            </div>
            <div className="w-full h-1.5 bg-[#1A253D] rounded overflow-hidden">
              <div
                className="h-full bg-amber-500"
                style={{ width: `${hud.stealthAlert}%` }}
              />
            </div>
          </div>
        )}

        {hud.lockedEnemyName && (
          <div className="w-56 bg-[#0B111E]/92 border border-red-500/40 rounded-lg px-3 py-1.5">
            <div className="flex justify-between text-xs text-[#F5EFE6] mb-1">
              <span className="font-medium truncate">{hud.lockedEnemyName}</span>
              <span className="font-mono-tabular text-red-300">
                {hud.lockedEnemyHp}/{hud.lockedEnemyMaxHp}
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#1A253D] rounded overflow-hidden">
              <div
                className="h-full bg-red-500"
                style={{ width: `${Math.max(0, (hud.lockedEnemyHp / hud.lockedEnemyMaxHp) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {hud.combatFeedback && (
          <div className="px-3 py-1 rounded bg-[#D96B27]/95 text-white text-xs font-semibold">
            {hud.combatFeedback}
          </div>
        )}
      </div>

      {/* TOP RIGHT: Utility Buttons, Smart Location Search Bar, & Route Mini-Map */}
      <div className="absolute top-3 right-3 md:top-4 md:right-4 flex flex-col items-end gap-2 pointer-events-auto">
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <button
            onClick={() => onOpenStrategicModal('strategic_map')}
            className="p-2 rounded-lg bg-[#0B111E]/90 border border-[#D4A853]/35 text-[#F3B562] hover:border-[#D96B27] cursor-pointer"
            title="Indian Subcontinent Strategy Map"
          >
            <Globe className="w-4 h-4" />
          </button>
          <button
            onClick={() => onOpenStrategicModal('army')}
            className="p-2 rounded-lg bg-[#0B111E]/90 border border-[#D4A853]/35 text-[#E8925A] hover:border-[#D96B27] cursor-pointer"
            title="Swarajya Army & Units"
          >
            <Users className="w-4 h-4" />
          </button>
          <button
            onClick={() => onOpenStrategicModal('diplomacy')}
            className="p-2 rounded-lg bg-[#0B111E]/90 border border-[#D4A853]/35 text-emerald-300 hover:border-[#D96B27] cursor-pointer"
            title="Kingdom Diplomacy & Alliances"
          >
            <Handshake className="w-4 h-4" />
          </button>
          <button
            onClick={() => onOpenStrategicModal('kingdom_admin')}
            className="p-2 rounded-lg bg-[#0B111E]/90 border border-[#D4A853]/35 text-amber-200 hover:border-[#D96B27] cursor-pointer"
            title="Kingdom & Village Administration"
          >
            <Landmark className="w-4 h-4" />
          </button>
          <button
            onClick={() => onOpenStrategicModal('intel_hq')}
            className="p-2 rounded-lg bg-[#0B111E]/90 border border-emerald-400/35 text-emerald-300 hover:border-emerald-300 cursor-pointer"
            title="Intelligence Headquarters"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => onOpenStrategicModal('spy_network')}
            className="p-2 rounded-lg bg-[#0B111E]/90 border border-emerald-400/35 text-emerald-200 hover:border-emerald-300 cursor-pointer"
            title="Personal Spy & Spy Network"
          >
            <Radio className="w-4 h-4" />
          </button>
          <button
            onClick={() => onOpenStrategicModal('orders')}
            className="p-2 rounded-lg bg-[#0B111E]/90 border border-[#D4A853]/35 text-amber-300 hover:border-[#D96B27] cursor-pointer"
            title="Supreme Commander Orders"
          >
            <ScrollText className="w-4 h-4" />
          </button>
          <button
            onClick={() => onOpenStrategicModal('naval')}
            className="p-2 rounded-lg bg-[#0B111E]/90 border border-sky-400/35 text-sky-300 hover:border-sky-300 cursor-pointer"
            title="Naval Fleet & Coastal Armada"
          >
            <Ship className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenControls}
            className="p-2 rounded-lg bg-[#0B111E]/90 border border-[#D4A853]/30 text-[#F5EFE6] hover:border-[#D96B27] cursor-pointer"
            title={t(language, 'controlsGuide')}
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenMap}
            className="p-2 rounded-lg bg-[#0B111E]/90 border border-[#D4A853]/30 text-[#D4A853] hover:border-[#D96B27] cursor-pointer"
            title="Maharashtra Open-World Map"
          >
            <MapIcon className="w-4 h-4" />
          </button>
          <button
            onClick={() => onAction('toggleCamera')}
            className="p-2 rounded-lg bg-[#0B111E]/90 border border-[#D4A853]/30 text-[#F5EFE6] hover:border-[#D96B27] cursor-pointer"
            title="Camera Distance [C]"
          >
            <Camera className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenPause}
            className="p-2 rounded-lg bg-[#0B111E]/90 border border-[#D4A853]/30 text-[#F5EFE6] hover:border-[#D96B27] cursor-pointer"
            title="Pause [ESC]"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        {/* HUD Smart Location Search Bar */}
        <div className="relative w-52 md:w-64">
          <div className="flex items-center gap-1.5 bg-[#0B111E]/92 border border-[#D4A853]/40 rounded-lg px-2.5 py-1.5">
            <Search className="w-3.5 h-3.5 text-[#D4A853] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder={t(language, 'searchLocationPlaceholder')}
              className="w-full bg-transparent text-xs text-[#F5EFE6] placeholder-[#F5EFE6]/45 focus:outline-none"
            />
            {(searchQuery || searchFocused) && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSearchFocused(false);
                }}
                className="text-[#F5EFE6]/60 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {searchFocused && (
            <div className="mt-1 max-h-60 overflow-y-auto rounded-lg bg-[#0B111E] border border-[#D4A853]/45 shadow-xl divide-y divide-white/10">
              {searchResults.length === 0 ? (
                <div className="p-2.5 text-[11px] text-[#F5EFE6]/60 text-center">
                  No matching locations
                </div>
              ) : (
                searchResults.map((loc) => {
                  const regName = REGIONS[loc.regionId]?.name[language] || loc.regionId;
                  const isDiscovered = discoveredRegions.includes(loc.regionId);
                  return (
                    <div
                      key={loc.id}
                      className="p-2 hover:bg-[#142038] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {loc.name[language] || loc.name.en}
                        </div>
                        <div className="text-[10px] text-[#D4A853] truncate">
                          {loc.category.toUpperCase()} · {regName} {!isDiscovered ? `(${t(language, 'undiscovered')})` : ''}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setSearchFocused(false);
                          setSearchQuery('');
                          onStartNavigation(loc);
                        }}
                        className="shrink-0 px-2 py-1 rounded bg-[#D96B27] hover:bg-[#E57933] text-white text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {t(language, 'navigate')}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Mini-map Radar with Walkable Route Polyline & Waypoints */}
        <div className="relative w-24 h-24 md:w-28 md:h-28 rounded-full bg-[#0B111E]/90 border-2 border-[#D4A853]/45 overflow-hidden">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-full h-px bg-[#D4A853]/15" />
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-full w-px bg-[#D4A853]/15" />
          </div>

          {/* Walkable Navigation Route Overlay */}
          {hud.navActive && routeSvgPoints && (
            <svg viewBox="-50 -50 100 100" className="absolute inset-0 w-full h-full">
              <polyline
                points={routeSvgPoints}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2.4"
                strokeDasharray="3 2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {hud.navNextWaypoint && (
                <circle
                  cx={Math.max(-44, Math.min(44, (hud.navNextWaypoint.x - hud.minimapPlayer.x) * 1.1))}
                  cy={Math.max(-44, Math.min(44, (hud.navNextWaypoint.z - hud.minimapPlayer.z) * 1.1))}
                  r="3.2"
                  fill="#D96B27"
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                />
              )}
            </svg>
          )}

          {hud.minimapMarkers.map((m, idx) => {
            const dx = (m.x - hud.minimapPlayer.x) * 1.1;
            const dz = (m.z - hud.minimapPlayer.z) * 1.1;
            const clampedX = Math.max(-44, Math.min(44, dx));
            const clampedZ = Math.max(-44, Math.min(44, dz));
            const color =
              m.type === 'enemy'
                ? '#EF4444'
                : m.type === 'horse'
                ? '#F59E0B'
                : m.type === 'village'
                ? '#FBBF24'
                : m.type === 'ally'
                ? '#2DD4BF'
                : m.type === 'npc'
                ? '#38BDF8'
                : '#34D399';
            return (
              <div
                key={idx}
                className="absolute w-2 h-2 rounded-full -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `calc(50% + ${clampedX}px)`,
                  top: `calc(50% + ${clampedZ}px)`,
                  backgroundColor: color,
                }}
              />
            );
          })}
          {/* Player Center Arrow */}
          <div
            className="absolute left-1/2 top-1/2 w-2.5 h-2.5 bg-white rounded-sm -translate-x-1/2 -translate-y-1/2 border border-[#D96B27]"
            style={{ transform: `translate(-50%, -50%) rotate(${-hud.minimapPlayer.yaw}rad)` }}
          />
          <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] text-[#D4A853] font-bold">
            N
          </span>
        </div>
      </div>

      {/* CENTER-BOTTOM: Contextual Interaction Prompt */}
      {promptText && (
        <div className="absolute bottom-24 md:bottom-14 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            onClick={() => onAction('interact')}
            className="px-4 py-2 rounded-lg bg-[#D96B27] hover:bg-[#E57933] text-white text-xs md:text-sm font-semibold border border-[#F5EFE6]/30 cursor-pointer whitespace-nowrap"
          >
            {promptText}
          </button>
        </div>
      )}

      {/* DESKTOP BOTTOM HINT BAR */}
      {!showTouch && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#0B111E]/85 border border-[#D4A853]/20 rounded-lg px-4 py-1.5 text-[11px] text-[#F5EFE6]/80 whitespace-nowrap">
          {hud.isMounted
            ? 'W/S: Walk-Trot-Reverse · SHIFT: Gallop · A/D: Steer · SPACE: Jump · E: Dismount · Drag Mouse: Camera'
            : 'WASD: Move · SHIFT: Sprint · SPACE: Jump/Climb · Left Click: Attack · Right Click: Block · R: Special · Q: Weapon · F: Lock · E: Interact'}
        </div>
      )}

      {/* MOBILE TOUCH CONTROLS (Auto-switches between On-Foot and On-Horse) */}
      {showTouch && (
        <>
          {/* Virtual Joystick (Bottom Left) */}
          <div
            ref={stickBaseRef}
            className="absolute bottom-6 left-5 w-28 h-28 rounded-full bg-[#0B111E]/75 border-2 border-[#D4A853]/45 pointer-events-auto touch-none flex items-center justify-center"
            onTouchStart={(e) => {
              if (e.touches[0]) handleStickMove(e.touches[0].clientX, e.touches[0].clientY);
            }}
            onTouchMove={(e) => {
              if (e.touches[0]) handleStickMove(e.touches[0].clientX, e.touches[0].clientY);
            }}
            onTouchEnd={resetStick}
            onMouseDown={(e) => handleStickMove(e.clientX, e.clientY)}
            onMouseMove={(e) => {
              if (e.buttons === 1) handleStickMove(e.clientX, e.clientY);
            }}
            onMouseUp={resetStick}
          >
            <div
              className="w-11 h-11 rounded-full bg-[#D96B27] border-2 border-[#F5EFE6]"
              style={{ transform: `translate(${stickPos.x}px, ${stickPos.y}px)` }}
            />
          </div>

          {/* Action Buttons Cluster (Bottom Right) */}
          {hud.isMounted ? (
            <div className="absolute bottom-6 right-5 grid grid-cols-2 gap-2.5 pointer-events-auto">
              <TouchBtn
                label="Gallop"
                activeColor="bg-[#D96B27]"
                onTouchStart={() => onAction('sprintStart')}
                onTouchEnd={() => onAction('sprintEnd')}
              />
              <TouchBtn label="Jump" onClick={() => onAction('jump')} />
              <TouchBtn
                label="Stop"
                onClick={() => onJoystick(0, 0)}
              />
              <TouchBtn
                label="Dismount"
                activeColor="bg-[#1B2B4B]"
                onClick={() => onAction('interact')}
              />
            </div>
          ) : (
            <div className="absolute bottom-5 right-4 grid grid-cols-3 gap-2 pointer-events-auto">
              <TouchBtn
                icon={<Crosshair className="w-4 h-4" />}
                label="Lock"
                onClick={() => onAction('targetLock')}
              />
              <TouchBtn
                icon={<Repeat className="w-4 h-4" />}
                label="Weapon"
                onClick={() => onAction('switchWeapon')}
              />
              <TouchBtn
                icon={<Sparkles className="w-4 h-4" />}
                label="Special"
                activeColor="bg-[#C98A2C]"
                onClick={() => onAction('specialAttack')}
              />
              <TouchBtn
                icon={<Shield className="w-4 h-4" />}
                label="Block"
                onTouchStart={() => onAction('blockStart')}
                onTouchEnd={() => onAction('blockEnd')}
              />
              <TouchBtn label="Dodge" onClick={() => onAction('dodge')} />
              <TouchBtn label="Jump" onClick={() => onAction('jump')} />
              <TouchBtn
                icon={<Swords className="w-4 h-4" />}
                label="Attack"
                activeColor="bg-[#D96B27]"
                onClick={() => onAction('lightAttack')}
              />
              <TouchBtn
                label="Heavy"
                activeColor="bg-[#A8381B]"
                onClick={() => onAction('heavyAttack')}
              />
              <TouchBtn
                label="Use"
                activeColor="bg-[#1E3B5A]"
                onClick={() => onAction('interact')}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
};

const TouchBtn: React.FC<{
  label: string;
  icon?: React.ReactNode;
  activeColor?: string;
  onClick?: () => void;
  onTouchStart?: () => void;
  onTouchEnd?: () => void;
}> = ({ label, icon, activeColor = 'bg-[#121D33]', onClick, onTouchStart, onTouchEnd }) => (
  <button
    onClick={onClick}
    onTouchStart={onTouchStart}
    onTouchEnd={onTouchEnd}
    onMouseDown={onTouchStart}
    onMouseUp={onTouchEnd}
    className={`w-14 h-12 rounded-xl ${activeColor}/90 border border-[#D4A853]/45 text-white text-[10px] font-semibold flex flex-col items-center justify-center gap-0.5 active:scale-95 cursor-pointer`}
  >
    {icon}
    <span>{label}</span>
  </button>
);

function getTurnInstructionLabel(lang: Language, inst: NavInstructionType): string {
  const map: Record<NavInstructionType, Record<Language, string>> = {
    straight: { en: 'CONTINUE STRAIGHT', mr: 'सरळ पुढे चला', hi: 'सीधे आगे चलें' },
    left: { en: 'TURN LEFT', mr: 'डावीकडे वळा', hi: 'बाएँ मुड़ें' },
    right: { en: 'TURN RIGHT', mr: 'उजवीकडे वळा', hi: 'दाएँ मुड़ें' },
    mountain: { en: 'FOLLOW MOUNTAIN ROAD', mr: 'डोंगरवाटेने चला', hi: 'पहाड़ी मार्ग पर चलें' },
    bridge: { en: 'CROSS THE BRIDGE', mr: 'पूल ओलांडा', hi: 'पुल पार करें' },
    enter_fort: { en: 'ENTER THE FORT', mr: 'किल्ल्यात प्रवेश करा', hi: 'दुर्ग में प्रवेश करें' },
    arrived: { en: 'DESTINATION REACHED', mr: 'गंतव्यस्थानी पोहोचलात', hi: 'गंतव्य पर पहुँच गए' },
  };
  return map[inst]?.[lang] || map[inst].en;
}

const TurnManeuverSvg: React.FC<{ instruction: NavInstructionType; wrongWay: boolean }> = ({
  instruction,
  wrongWay,
}) => {
  const stroke = wrongWay ? '#F59E0B' : '#FF9933';
  if (wrongWay) {
    return (
      <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 14L4 9l5-5" />
        <path d="M4 9h10a5 5 0 0 1 5 5v6" />
      </svg>
    );
  }
  if (instruction === 'left') {
    return (
      <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 12L4 7l5-5" />
        <path d="M4 7h10a4 4 0 0 1 4 4v11" />
      </svg>
    );
  }
  if (instruction === 'right') {
    return (
      <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 12l5-5-5-5" />
        <path d="M20 7H10a4 4 0 0 0-4 4v11" />
      </svg>
    );
  }
  if (instruction === 'bridge') {
    return (
      <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 16c3-4 15-4 18 0" />
        <path d="M4 11h16M12 3v6M9 6l3-3 3 3" />
      </svg>
    );
  }
  if (instruction === 'mountain') {
    return (
      <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 20l6-11 4 6 3-4 5 9H3z" />
      </svg>
    );
  }
  if (instruction === 'enter_fort') {
    return (
      <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 21V9h16v12M8 9V5h2v4M14 9V5h2v4M10 21v-6a2 2 0 0 1 4 0v6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20V4M7 9l5-5 5 5" />
    </svg>
  );
};

