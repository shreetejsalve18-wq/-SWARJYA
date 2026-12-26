import { onAuthStateChanged } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/SoundEngine';
import { AuthScreen } from './components/AuthScreen';
import { CharacterCreator } from './components/CharacterCreator';
import { GameHUD } from './components/GameHUD';
import { MainMenu } from './components/MainMenu';
import { Modals } from './components/Modals';
import { StrategicMapModal } from './components/StrategicMapModal';
import {
  CounterIntelModal,
  GeneralOrdersModal,
  IntelHeadquartersModal,
  NavalFleetModal,
  SpyNetworkModal,
} from './components/IntelAndOrdersModals';
import {
  SubhedarManagerModal,
  VisitTerritoryModal,
} from './components/SubhedarAndVisitModals';
import {
  ArmyModal,
  ConquestModal,
  DiplomacyModal,
  KingdomAdminModal,
  WarBattleModal,
} from './components/StrategyModals';
import { ALL_MISSIONS, getNextUnlockedMission, isMissionUnlocked } from './data/campaign';
import { HISTORICAL_SHIVAJI_DEFAULT } from './data/characters';
import { LOCATIONS_DATABASE, WorldLocationEntry } from './data/locationsDb';
import { createInitialStrategyState } from './data/military';
import { KINGDOM_BASE_DEFS, SUBCONTINENT_NODES } from './data/subcontinent';
import { EngineMode, GameEngine } from './engine/gameEngine';
import { auth } from './firebase';
import {
  clearServerSession,
  hasActiveServerSession,
  loadPlayerAccount,
  loadStrategyStates,
  logoutAccount,
  ServerAuthSession,
  syncAllPlayerRecords,
  syncCustomizationRecord,
  syncInventoryRecord,
  syncProgressionRecord,
  syncSaveGameRecord,
  syncServerPlayerState,
  syncStrategyState,
} from './services/playerAccountService';
import {
  ActiveModal,
  ActiveScreen,
  ActiveStrategicBattleSpec,
  ArmyFormation,
  CharacterCustomization,
  GamePlayMode,
  GameSettings,
  HistoricalEra,
  HorseCustomization,
  HudState,
  KingdomId,
  Language,
  MissionDef,
  PlayerAccountProfile,
  RegionId,
  SaveData,
  SavedPositionState,
  StrategyWorldState,
  TreatyType,
  UnitType,
  VisitTerritoryLaunchPlan,
  WeaponType,
} from './types/game';
import {
  computeLevelFromXp,
  createInitialSaveData,
  hasSavedProgress,
  persistSaveData,
  persistStrategyState,
} from './utils/storage';
import {
  advanceStrategicTurn,
  applyBattleVictoryAndConquest,
  assignCommanderToDivision,
  createNewDivision,
  declareWarOnTerritory,
  dispatchDivisionAlongRoute,
  evaluateTreatyProposal,
  recruitUnitsToDivision,
  resolveCapturedCommanderAction,
  resolveCapturedSoldiersAction,
  resupplyDivision,
  setDivisionFormation,
  switchStrategyEra,
  trainDivisionTier,
  updateTerritoryAdministration,
} from './utils/strategyEngine';
import {
  ensureExtendedStrategyState,
  recordPersonalSpyObservation,
  updatePersonalSpyState,
} from './utils/intelligenceEngine';
import { recordTerritoryCapture } from './utils/territoryEngine';

type RecordBucket =
  | 'progression'
  | 'customization'
  | 'inventory'
  | 'savegame'
  | 'strategy_campaign'
  | 'strategy_sandbox';

const INITIAL_HUD: HudState = {
  playerHp: 100,
  playerMaxHp: 100,
  playerStamina: 100,
  playerMaxStamina: 100,
  isMounted: false,
  horseHp: 0,
  horseMaxHp: 140,
  horseStamina: 0,
  horseMaxStamina: 100,
  horseSpeedMode: 'stand',
  weapon: 'sword_shield',
  regionId: 'rajgad',
  regionName: 'Rajgad Fort',
  timeOfDayLabel: 'golden',
  weather: 'golden',
  stealthAlert: 0,
  lockedEnemyName: null,
  lockedEnemyHp: 0,
  lockedEnemyMaxHp: 100,
  interactionPrompt: null,
  missionTitle: null,
  objectives: [],
  timerSec: null,
  comboCount: 0,
  combatFeedback: null,
  minimapPlayer: { x: 4, z: 12, yaw: 0 },
  minimapMarkers: [],
  navActive: false,
  navDestId: null,
  navDestName: null,
  navDistance: 0,
  navEtaSec: 0,
  navTurnInstruction: 'straight',
  navRerouted: false,
  navArrowAngleRad: 0,
  navWrongWay: false,
  navArrived: false,
  navRoutePoints: [],
  navNextWaypoint: null,
  activeSideMission: null,
  friendlyCount: 0,
  alliedCount: 0,
  strategicBattle: null,
  activeRole: 'warrior',
  spyDisguise: 'traveller',
  spySuspicion: 0,
  spyStatus: 'hidden',
  spyTargetKingdomId: 'bijapur',
  intelHint: null,
  isSailing: false,
  shipName: null,
  shipClass: null,
  shipSpeedKnots: 0,
  windAngleDeg: 65,
  isAnchored: false,
  navMode: 'land',
  nearBoatPrompt: null,
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountProfile, setAccountProfile] = useState<PlayerAccountProfile | null>(null);
  const [authLanguage, setAuthLanguage] = useState<Language>('en');
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [saveData, setSaveData] = useState<SaveData>(() => createInitialSaveData());
  const [playMode, setPlayMode] = useState<GamePlayMode>('historical_campaign');
  const [campaignStrategy, setCampaignStrategy] = useState<StrategyWorldState>(() =>
    ensureExtendedStrategyState(createInitialStrategyState('historical_campaign', 1659))
  );
  const [sandboxStrategy, setSandboxStrategy] = useState<StrategyWorldState>(() =>
    ensureExtendedStrategyState(createInitialStrategyState('sandbox', 1659))
  );
  const [screen, setScreen] = useState<ActiveScreen>('menu');
  const [modal, setModal] = useState<ActiveModal>(null);
  const [subhedarNodeId, setSubhedarNodeId] = useState<string>('sc_rajgad');
  const [visitTargetNodeId, setVisitTargetNodeId] = useState<string>('sc_rajgad');
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [activeMission, setActiveMission] = useState<MissionDef | null>(null);
  const [dialogueNpcId, setDialogueNpcId] = useState<string | null>(null);
  const [boardId, setBoardId] = useState<string | null>(null);
  const [defeatReason, setDefeatReason] = useState<string>('');
  const [toast, setToast] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const saveRef = useRef<SaveData>(saveData);
  const playModeRef = useRef<GamePlayMode>(playMode);
  const campaignStratRef = useRef<StrategyWorldState>(campaignStrategy);
  const sandboxStratRef = useRef<StrategyWorldState>(sandboxStrategy);
  const profileRef = useRef<PlayerAccountProfile | null>(accountProfile);
  const authSourceRef = useRef<'firebase' | 'server' | null>(null);
  const screenRef = useRef<ActiveScreen>(screen);
  const modalRef = useRef<ActiveModal>(modal);
  const authNonceRef = useRef(0);

  const dirtyBucketsRef = useRef<Record<RecordBucket, boolean>>({
    progression: false,
    customization: false,
    inventory: false,
    savegame: false,
    strategy_campaign: false,
    strategy_sandbox: false,
  });
  const syncTimerRef = useRef<number | null>(null);

  saveRef.current = saveData;
  playModeRef.current = playMode;
  campaignStratRef.current = campaignStrategy;
  sandboxStratRef.current = sandboxStrategy;
  profileRef.current = accountProfile;
  screenRef.current = screen;
  modalRef.current = modal;

  const activeStrategy = playMode === 'sandbox' ? sandboxStrategy : campaignStrategy;

  if (fatalError) {
    throw fatalError;
  }

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const flushCloudSyncNow = useCallback(
    async (explicitUid?: string, explicitSave?: SaveData) => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      const uid = explicitUid || profileRef.current?.uid;
      if (!uid) return;
      const snapSave = explicitSave || saveRef.current;
      const dirty = { ...dirtyBucketsRef.current };
      dirtyBucketsRef.current = {
        progression: false,
        customization: false,
        inventory: false,
        savegame: false,
        strategy_campaign: false,
        strategy_sandbox: false,
      };

      if (authSourceRef.current === 'server' || !auth.currentUser || auth.currentUser.uid !== uid) {
        if (hasActiveServerSession()) {
          const hasAnySave =
            dirty.progression || dirty.customization || dirty.inventory || dirty.savegame;
          if (hasAnySave || dirty.strategy_campaign || dirty.strategy_sandbox) {
            try {
              await syncServerPlayerState({
                saveData: hasAnySave ? snapSave : undefined,
                campaignStrategy: dirty.strategy_campaign ? campaignStratRef.current : undefined,
                sandboxStrategy: dirty.strategy_sandbox ? sandboxStratRef.current : undefined,
              });
            } catch (err) {
              setFatalError(err instanceof Error ? err : new Error(String(err)));
            }
          }
        }
        return;
      }

      const tasks: Promise<void>[] = [];
      if (dirty.progression) tasks.push(syncProgressionRecord(uid, snapSave));
      if (dirty.customization) tasks.push(syncCustomizationRecord(uid, snapSave));
      if (dirty.inventory) tasks.push(syncInventoryRecord(uid, snapSave));
      if (dirty.savegame) tasks.push(syncSaveGameRecord(uid, snapSave));
      if (dirty.strategy_campaign) tasks.push(syncStrategyState(uid, campaignStratRef.current));
      if (dirty.strategy_sandbox) tasks.push(syncStrategyState(uid, sandboxStratRef.current));

      if (tasks.length > 0) {
        try {
          await Promise.all(tasks);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    },
    []
  );

  const scheduleCloudSync = useCallback(
    (buckets: RecordBucket[]) => {
      const uid = profileRef.current?.uid;
      if (!uid) return;
      for (const b of buckets) {
        dirtyBucketsRef.current[b] = true;
      }
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = window.setTimeout(() => {
        syncTimerRef.current = null;
        void flushCloudSyncNow();
      }, 1250);
    },
    [flushCloudSyncNow]
  );

  const updateStrategy = useCallback(
    (updater: (prev: StrategyWorldState) => StrategyWorldState, explicitMode?: GamePlayMode) => {
      const targetMode = explicitMode || playModeRef.current;
      const uid = profileRef.current?.uid;
      if (targetMode === 'sandbox') {
        const next = updater(sandboxStratRef.current);
        sandboxStratRef.current = next;
        setSandboxStrategy(next);
        if (uid) persistStrategyState(uid, next);
        scheduleCloudSync(['strategy_sandbox']);
      } else {
        const next = updater(campaignStratRef.current);
        campaignStratRef.current = next;
        setCampaignStrategy(next);
        if (uid) persistStrategyState(uid, next);
        scheduleCloudSync(['strategy_campaign']);
      }
    },
    [scheduleCloudSync]
  );

  const updateSave = useCallback(
    (
      updater: (prev: SaveData) => SaveData,
      buckets: RecordBucket[] = ['progression', 'customization', 'inventory', 'savegame']
    ) => {
      const next = updater(saveRef.current);
      next.level = computeLevelFromXp(next.xp);
      saveRef.current = next;
      const uid = profileRef.current?.uid;
      if (uid) {
        persistSaveData(next, uid);
      }
      setSaveData(next);
      scheduleCloudSync(buckets);
    },
    [scheduleCloudSync]
  );

  const captureLivePositionToSave = useCallback(
    (snapOverride?: SavedPositionState & { weapon: WeaponType }) => {
      const snap = snapOverride || engineRef.current?.getSaveSnapshot();
      if (!snap) return;
      const weaponChanged = snap.weapon !== saveRef.current.selectedWeapon;
      const nextPos: SavedPositionState = {
        lastPlayedRegion: snap.lastPlayedRegion,
        lastPlayedMode: snap.lastPlayedMode,
        playerX: snap.playerX,
        playerY: snap.playerY,
        playerZ: snap.playerZ,
        playerYaw: snap.playerYaw,
        playerHp: snap.playerHp,
        playerStamina: snap.playerStamina,
        isMounted: snap.isMounted,
        navDestId: snap.navDestId ?? null,
      };
      updateSave(
        (prev) => ({
          ...prev,
          selectedWeapon: snap.weapon,
          lastPlayedRegion: snap.lastPlayedRegion,
          lastPlayedMode: snap.lastPlayedMode,
          savedPosition: nextPos,
        }),
        weaponChanged ? ['savegame', 'customization'] : ['savegame']
      );
    },
    [updateSave]
  );

  const grantAchievement = useCallback(
    (achId: string, xp: number, label: string) => {
      updateSave(
        (prev) => {
          if (prev.unlockedAchievements.includes(achId)) return prev;
          showToast(`Achievement Unlocked: ${label} (+${xp} XP)`);
          return {
            ...prev,
            xp: prev.xp + xp,
            unlockedAchievements: [...prev.unlockedAchievements, achId],
          };
        },
        ['progression']
      );
    },
    [updateSave, showToast]
  );

  // Firebase Auth subscription: enforce strict per-user account isolation
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const nonce = ++authNonceRef.current;

      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      dirtyBucketsRef.current = {
        progression: false,
        customization: false,
        inventory: false,
        savegame: false,
        strategy_campaign: false,
        strategy_sandbox: false,
      };

      if (!user) {
        if (authSourceRef.current === 'server' && profileRef.current) {
          setAccountLoading(false);
          setAuthReady(true);
          return;
        }
        authSourceRef.current = null;
        const fresh = createInitialSaveData();
        const freshCamp = createInitialStrategyState('historical_campaign', 1659);
        const freshSand = createInitialStrategyState('sandbox', 1659);
        profileRef.current = null;
        saveRef.current = fresh;
        campaignStratRef.current = freshCamp;
        sandboxStratRef.current = freshSand;
        setAccountProfile(null);
        setSaveData(fresh);
        setCampaignStrategy(freshCamp);
        setSandboxStrategy(freshSand);
        setHud(INITIAL_HUD);
        setActiveMission(null);
        setDialogueNpcId(null);
        setBoardId(null);
        setModal(null);
        setScreen('menu');
        engineRef.current?.loadMenuBackdrop();
        setAccountLoading(false);
        setAuthReady(true);
        return;
      }

      clearServerSession();
      authSourceRef.current = 'firebase';
      setAccountLoading(true);
      void Promise.all([loadPlayerAccount(user), loadStrategyStates(user.uid)])
        .then(([{ profile, saveData: loadedSave }, stratStates]) => {
          if (authNonceRef.current !== nonce) return;
          profileRef.current = profile;
          saveRef.current = loadedSave;
          campaignStratRef.current = stratStates.historical_campaign;
          sandboxStratRef.current = stratStates.sandbox;
          setAccountProfile(profile);
          setSaveData(loadedSave);
          setCampaignStrategy(stratStates.historical_campaign);
          setSandboxStrategy(stratStates.sandbox);
          setAuthLanguage(loadedSave.settings.language);
          setHud(INITIAL_HUD);
          setActiveMission(null);
          setDialogueNpcId(null);
          setBoardId(null);
          setModal(null);
          setScreen('menu');
          engineRef.current?.loadMenuBackdrop();
          setAccountLoading(false);
          setAuthReady(true);
        })
        .catch((err) => {
          if (authNonceRef.current !== nonce) return;
          setAccountLoading(false);
          setAuthReady(true);
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        });
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Flush cloud save when tab becomes hidden or unloads
  useEffect(() => {
    const handleFlush = () => {
      if (screenRef.current === 'playing') {
        captureLivePositionToSave();
      }
      void flushCloudSyncNow();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        handleFlush();
      }
    };
    window.addEventListener('beforeunload', handleFlush);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('beforeunload', handleFlush);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [captureLivePositionToSave, flushCloudSyncNow]);

  // Sync audio volumes & engine settings
  useEffect(() => {
    soundEngine.setVolumes(saveData.settings.musicVolume, saveData.settings.sfxVolume);
    engineRef.current?.setSettings(
      saveData.settings.language,
      saveData.settings.difficulty,
      saveData.settings.cameraSensitivity,
      saveData.collectiblesFound,
      saveData.completedSideMissions,
      saveData.discoveredLocations
    );
  }, [
    saveData.settings,
    saveData.collectiblesFound,
    saveData.completedSideMissions,
    saveData.discoveredLocations,
  ]);

  // Mount Three.js GameEngine once in stable ref container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new GameEngine(
      container,
      {
        onHudUpdate: (nextHud) => setHud(nextHud),
        onSaveSnapshot: (snap) => captureLivePositionToSave(snap),
        onInteractNpc: (npcId) => {
          setDialogueNpcId(npcId);
          setBoardId(null);
          setModal('dialogue');
          engineRef.current?.setPaused(true);
        },
        onInspectBoard: (bId) => {
          setDialogueNpcId(null);
          setBoardId(bId);
          setModal('dialogue');
          engineRef.current?.setPaused(true);
        },
        onCollectItem: (itemId, title) => {
          updateSave(
            (prev) => {
              if (prev.collectiblesFound.includes(itemId)) return prev;
              showToast(`Collected: ${title} (+60 XP)`);
              return {
                ...prev,
                xp: prev.xp + 60,
                collectiblesFound: [...prev.collectiblesFound, itemId],
              };
            },
            ['progression', 'inventory']
          );
        },
        onEnemyDefeated: () => {
          updateSave(
            (prev) => {
              const count = prev.enemiesDefeated + 1;
              const unlocked = [...prev.unlockedAchievements];
              let xp = prev.xp + 25;
              if (count >= 10 && !unlocked.includes('first_blood')) {
                unlocked.push('first_blood');
                xp += 150;
                showToast('Achievement Unlocked: Mavala Blade (+150 XP)');
              }
              return { ...prev, xp, enemiesDefeated: count, unlockedAchievements: unlocked };
            },
            ['progression']
          );
        },
        onDistanceRidden: (meters) => {
          updateSave(
            (prev) => {
              const dist = prev.distanceRidden + meters;
              const unlocked = [...prev.unlockedAchievements];
              let xp = prev.xp;
              if (dist >= 500 && !unlocked.includes('bhimthadi_rider')) {
                unlocked.push('bhimthadi_rider');
                xp += 200;
                showToast('Achievement Unlocked: Bhimthadi Rider (+200 XP)');
              }
              return { ...prev, xp, distanceRidden: dist, unlockedAchievements: unlocked };
            },
            ['progression']
          );
        },
        onMissionComplete: (mission) => {
          updateSave(
            (prev) => {
              const completed = prev.completedMissions.includes(mission.id)
                ? prev.completedMissions
                : [...prev.completedMissions, mission.id];
              const rewards =
                mission.unlockReward && !prev.unlockedRewards.includes(mission.unlockReward)
                  ? [...prev.unlockedRewards, mission.unlockReward]
                  : prev.unlockedRewards;
              const unlocked = [...prev.unlockedAchievements];
              let bonusXp = 0;
              if (mission.id === 'ch3_m3' && !unlocked.includes('torna_conqueror')) {
                unlocked.push('torna_conqueror');
                bonusXp += 300;
              }
              if (mission.id === 'ch6_m3' && !unlocked.includes('pawan_khind_stand')) {
                unlocked.push('pawan_khind_stand');
                bonusXp += 450;
              }
              if (mission.id === 'ch9_m3' && !unlocked.includes('naval_guardian')) {
                unlocked.push('naval_guardian');
                bonusXp += 350;
              }
              if (mission.id === 'ch11_m3' && !unlocked.includes('coronation_1674')) {
                unlocked.push('coronation_1674');
                bonusXp += 750;
              }
              return {
                ...prev,
                xp: prev.xp + mission.xpReward + bonusXp,
                completedMissions: completed,
                unlockedRewards: rewards,
                unlockedAchievements: unlocked,
              };
            },
            ['progression', 'inventory']
          );
          const linkedNodeId = `sc_${mission.regionId}`;
          if (SUBCONTINENT_NODES.some((n) => n.id === linkedNodeId)) {
            updateStrategy((prev) =>
              recordTerritoryCapture(prev, linkedNodeId, 'mission', mission.title.en)
            );
          }
          setActiveMission(mission);
          setModal('mission_victory');
          engineRef.current?.setPaused(true);
        },
        onMissionFailed: (mission, reason) => {
          setActiveMission(mission);
          setDefeatReason(reason);
          setModal('mission_defeat');
          engineRef.current?.setPaused(true);
        },
        onSideMissionComplete: (sideMission) => {
          const lang = saveRef.current.settings.language;
          showToast(
            `${sideMission.code} Complete: ${sideMission.title[lang] || sideMission.title.en} (+${sideMission.xpReward} XP)`
          );
          updateSave(
            (prev) => {
              if (prev.completedSideMissions.includes(sideMission.id)) return prev;
              return {
                ...prev,
                xp: prev.xp + sideMission.xpReward,
                completedSideMissions: [...prev.completedSideMissions, sideMission.id],
              };
            },
            ['progression']
          );
        },
        onDiscoverLocation: (loc) => {
          const lang = saveRef.current.settings.language;
          updateSave(
            (prev) => {
              if (prev.discoveredLocations.includes(loc.id)) return prev;
              const nextRegions = prev.discoveredRegions.includes(loc.regionId)
                ? prev.discoveredRegions
                : [...prev.discoveredRegions, loc.regionId];
              const unlocked = [...prev.unlockedAchievements];
              let bonusXp = 75;
              if (nextRegions.length >= 4 && !unlocked.includes('sahyadri_explorer')) {
                unlocked.push('sahyadri_explorer');
                bonusXp += 400;
              }
              showToast(`Discovered: ${loc.name[lang] || loc.name.en} (+${bonusXp} XP)`);
              return {
                ...prev,
                xp: prev.xp + bonusXp,
                discoveredLocations: [...prev.discoveredLocations, loc.id],
                discoveredRegions: nextRegions,
                unlockedAchievements: unlocked,
              };
            },
            ['progression']
          );
        },
        onToastMessage: (msg) => showToast(msg),
        onStrategicBattleFinished: (spec, won) => {
          updateStrategy((prev) => applyBattleVictoryAndConquest(prev, spec, won));
          if (won) {
            showToast('Battle Won! Territory Captured — Resolve Garrison & Commander');
            setModal('conquest');
            engineRef.current?.setPaused(true);
          } else {
            showToast('Force Repulsed! Regroup, replenish supplies, or reinforce.');
          }
        },
        onSpyObservation: (obs) => {
          updateStrategy((prev) => {
            const res = recordPersonalSpyObservation(prev, {
              kingdomId: obs.kingdomId,
              nodeId: obs.nodeId,
              category: obs.category,
              detail: obs.detail,
              source: 'personal_spy',
              disguise: obs.disguise,
            });
            return res.next;
          });
          showToast(`Intelligence logged: ${obs.category.toUpperCase()}`);
        },
        onSpyStatusChange: (status) => {
          updateStrategy((prev) =>
            updatePersonalSpyState(prev, {
              suspicion: status.suspicion,
              status: status.alert,
            })
          );
        },
        onPauseRequest: () => {
          if (screenRef.current !== 'playing') return;
          if (modalRef.current) {
            setModal(null);
            engineRef.current?.setPaused(false);
          } else {
            captureLivePositionToSave();
            setModal('pause');
            engineRef.current?.setPaused(true);
          }
        },
        onContextLostChange: (lost) => setContextLost(lost),
      },
      saveRef.current.settings.graphicsQuality
    );

    engine.setSettings(
      saveRef.current.settings.language,
      saveRef.current.settings.difficulty,
      saveRef.current.settings.cameraSensitivity,
      saveRef.current.collectiblesFound,
      saveRef.current.completedSideMissions,
      saveRef.current.discoveredLocations
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [captureLivePositionToSave, showToast, updateSave, updateStrategy]);

  const activeCharacter =
    saveData.savedCharacters.find((c) => c.id === saveData.activeCharacterId) ||
    HISTORICAL_SHIVAJI_DEFAULT;

  const launchPlaySession = useCallback(
    (
      mode: EngineMode,
      regionId: RegionId,
      mission: MissionDef | null = null,
      resumeFromSave = false
    ) => {
      if (mission && !isMissionUnlocked(mission.id, saveRef.current.completedMissions)) {
        showToast('Complete the previous campaign mission first to unlock this level.');
        return;
      }

      setModal(null);
      setScreen('playing');
      setActiveMission(mission);

      const mappedMode: SavedPositionState['lastPlayedMode'] = mission
        ? 'campaign'
        : mode === 'weapon_training'
        ? 'training'
        : mode === 'horse_riding'
        ? 'horse_riding'
        : 'open_world';

      updateSave(
        (prev) => {
          const discovered = prev.discoveredRegions.includes(regionId)
            ? prev.discoveredRegions
            : [...prev.discoveredRegions, regionId];
          const unlocked = [...prev.unlockedAchievements];
          let xp = prev.xp;
          if (discovered.length >= 4 && !unlocked.includes('sahyadri_explorer')) {
            unlocked.push('sahyadri_explorer');
            xp += 400;
            showToast('Achievement Unlocked: Master of Sahyadri (+400 XP)');
          }
          return {
            ...prev,
            xp,
            discoveredRegions: discovered,
            unlockedAchievements: unlocked,
            lastPlayedRegion: regionId,
            lastPlayedMode: mappedMode,
            savedPosition: resumeFromSave
              ? prev.savedPosition
              : {
                  ...prev.savedPosition,
                  lastPlayedRegion: regionId,
                  lastPlayedMode: mappedMode,
                },
          };
        },
        ['progression', 'savegame']
      );

      engineRef.current?.startSession({
        mode,
        regionId,
        playerConfig: activeCharacter,
        horseConfig: saveRef.current.horseCustomization,
        mission,
        collectedIds: saveRef.current.collectiblesFound,
        selectedWeapon: saveRef.current.selectedWeapon,
        resumePosition: resumeFromSave ? saveRef.current.savedPosition : null,
      });
    },
    [activeCharacter, showToast, updateSave]
  );

  const handleNewGame = () => {
    const fresh = createInitialSaveData();
    fresh.settings = saveData.settings;
    setSaveData(fresh);
    const uid = accountProfile?.uid;
    if (uid) {
      persistSaveData(fresh, uid);
      if (authSourceRef.current === 'server' || !auth.currentUser || auth.currentUser.uid !== uid) {
        if (hasActiveServerSession()) {
          void syncServerPlayerState({ saveData: fresh }).catch((err) => {
            setFatalError(err instanceof Error ? err : new Error(String(err)));
          });
        }
      } else {
        void syncAllPlayerRecords(uid, fresh).catch((err) => {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        });
      }
    }
    const firstMission = ALL_MISSIONS[0];
    launchPlaySession('campaign', firstMission.regionId, firstMission, false);
  };

  const handleContinueGame = () => {
    const pos = saveData.savedPosition;
    if (pos.lastPlayedMode === 'open_world') {
      launchPlaySession('open_world', pos.lastPlayedRegion, null, true);
    } else if (pos.lastPlayedMode === 'horse_riding') {
      launchPlaySession('horse_riding', pos.lastPlayedRegion, null, false);
    } else if (pos.lastPlayedMode === 'training') {
      launchPlaySession('weapon_training', pos.lastPlayedRegion, null, false);
    } else {
      const nextUnfinished = getNextUnlockedMission(saveData.completedMissions);
      launchPlaySession('campaign', nextUnfinished.regionId, nextUnfinished, false);
    }
  };

  const handleSaveCharacter = (char: CharacterCustomization, makeActive: boolean) => {
    updateSave(
      (prev) => {
        const exists = prev.savedCharacters.some((c) => c.id === char.id);
        const list = exists
          ? prev.savedCharacters.map((c) => (c.id === char.id ? char : c))
          : [...prev.savedCharacters, char];
        return {
          ...prev,
          savedCharacters: list,
          activeCharacterId: makeActive ? char.id : prev.activeCharacterId,
        };
      },
      ['customization']
    );
    grantAchievement('royal_artisan', 150, 'Royal Tailor & Armourer');
  };

  const handleUpdateHorse = (horse: HorseCustomization) => {
    updateSave((prev) => ({ ...prev, horseCustomization: horse }), ['customization']);
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    updateSave(
      (prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }),
      ['customization']
    );
  };

  const handleBackToMenu = () => {
    captureLivePositionToSave();
    void flushCloudSyncNow();
    setModal(null);
    setActiveMission(null);
    setScreen('menu');
    engineRef.current?.loadMenuBackdrop();
  };

  const handleNextMission = () => {
    if (!activeMission) {
      handleBackToMenu();
      return;
    }
    const idx = ALL_MISSIONS.findIndex((m) => m.id === activeMission.id);
    const next = idx >= 0 && idx + 1 < ALL_MISSIONS.length ? ALL_MISSIONS[idx + 1] : null;
    if (next) {
      launchPlaySession('campaign', next.regionId, next, false);
    } else {
      handleBackToMenu();
    }
  };

  const handleServerAuthSuccess = useCallback((session: ServerAuthSession) => {
    authSourceRef.current = 'server';
    profileRef.current = session.profile;
    saveRef.current = session.saveData;
    campaignStratRef.current = session.campaignStrategy;
    sandboxStratRef.current = session.sandboxStrategy;
    setAccountProfile(session.profile);
    setSaveData(session.saveData);
    setCampaignStrategy(session.campaignStrategy);
    setSandboxStrategy(session.sandboxStrategy);
    setAuthLanguage(session.saveData.settings.language);
    setHud(INITIAL_HUD);
    setActiveMission(null);
    setDialogueNpcId(null);
    setBoardId(null);
    setModal(null);
    setScreen('menu');
    engineRef.current?.loadMenuBackdrop();
    setAccountLoading(false);
    setAuthReady(true);
  }, []);

  const handleLogoutOrSwitchAccount = async () => {
    if (screenRef.current === 'playing') {
      captureLivePositionToSave();
    }
    await flushCloudSyncNow();
    const wasServer = authSourceRef.current === 'server';
    authSourceRef.current = null;
    clearServerSession();
    setModal(null);
    setActiveMission(null);
    setScreen('menu');
    if (wasServer || !auth.currentUser) {
      const fresh = createInitialSaveData();
      const freshCamp = createInitialStrategyState('historical_campaign', 1659);
      const freshSand = createInitialStrategyState('sandbox', 1659);
      profileRef.current = null;
      saveRef.current = fresh;
      campaignStratRef.current = freshCamp;
      sandboxStratRef.current = freshSand;
      setAccountProfile(null);
      setSaveData(fresh);
      setCampaignStrategy(freshCamp);
      setSandboxStrategy(freshSand);
      engineRef.current?.loadMenuBackdrop();
    }
    if (auth.currentUser) {
      await logoutAccount();
    }
  };

  const handleStartNavigation = useCallback(
    (loc: WorldLocationEntry) => {
      const lang = saveData.settings.language;
      setModal(null);
      if (screen !== 'playing') {
        launchPlaySession('open_world', 'rajgad', null, false);
        engineRef.current?.startNavigation(loc, false);
      } else {
        engineRef.current?.setPaused(false);
        engineRef.current?.startNavigation(loc, false);
      }
      showToast(`${tNavPrefix(lang)}: ${loc.name[lang] || loc.name.en}`);
    },
    [launchPlaySession, saveData.settings.language, screen, showToast]
  );

  const handleCancelNavigation = useCallback(() => {
    engineRef.current?.cancelNavigation();
  }, []);

  const handleVillageDialogueAction = useCallback(
    (action: { startsSideMissionId?: string; completesSideMissionStep?: string }) => {
      if (action.startsSideMissionId) {
        engineRef.current?.startSideMission(action.startsSideMissionId);
      }
      if (action.completesSideMissionStep) {
        engineRef.current?.completeSideMissionStep(action.completesSideMissionStep);
      }
    },
    []
  );

  const handleVillageServiceAction = useCallback(
    (action: 'trade_supplies' | 'recruit_mavala'): string => {
      const strat = playModeRef.current === 'sandbox' ? sandboxStratRef.current : campaignStratRef.current;
      if (action === 'trade_supplies') {
        if (strat.treasury < 120) {
          return 'Insufficient Swarajya Treasury (requires 120) to purchase village grain stores.';
        }
        updateStrategy((prev) => ({
          ...prev,
          treasury: prev.treasury - 120,
          foodReserve: prev.foodReserve + 180,
        }));
        showToast('Purchased Village Provisions (+180 Food Reserve)');
        return 'Traded 120 Treasury for +180 Food Reserve. Our village marketplace thanks Swarajya!';
      }

      const targetArmy = strat.armies.find(
        (a) => a.ownerKingdomId === strat.playerKingdomId && !a.isNaval
      );
      if (!targetArmy) return 'No active field division found.';
      const res = recruitUnitsToDivision(strat, targetArmy.id, 'mavla_infantry', 15);
      if (res.ok) {
        updateStrategy(() => res.next);
        showToast('+15 Mavala Infantry recruited');
      }
      return res.message;
    },
    [showToast, updateStrategy]
  );

  const handleLaunchStrategicBattle = useCallback(
    (spec: ActiveStrategicBattleSpec, alliedColor: string) => {
      setModal(null);
      setScreen('playing');
      engineRef.current?.startStrategicBattle({
        spec,
        playerConfig: activeCharacter,
        horseConfig: saveRef.current.horseCustomization,
        selectedWeapon: saveRef.current.selectedWeapon,
        alliedColor,
      });
      showToast(`${spec.isSiege ? 'Fort Siege' : 'Battle'} Launched in 3D World`);
    },
    [activeCharacter, showToast]
  );

  const currentTerrNode =
    SUBCONTINENT_NODES.find((n) => n.linkedHubId === hud.regionId) || SUBCONTINENT_NODES[0];
  const currentTerritory = activeStrategy.territories[currentTerrNode.id];
  const currentKingdomName =
    KINGDOM_BASE_DEFS[currentTerritory?.ownerId || 'maratha'].name[saveData.settings.language] ||
    'Maratha Swarajya';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0B111E]">
      {/* Isolated Stable WebGL Viewport */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {/* Graceful WebGL Context Loss Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B111E] text-center p-6">
          <div className="max-w-md border border-[#D4A853]/30 rounded-xl p-6 bg-[#10182B]">
            <h2 className="font-display text-xl text-[#D4A853] mb-2">
              Graphics Context Interrupted
            </h2>
            <p className="text-sm text-[#F5EFE6]/80">
              Your browser paused WebGL rendering. Reload or wait a moment for hardware acceleration to resume.
            </p>
          </div>
        </div>
      )}

      {/* Achievement / Collectible Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#D96B27] text-white text-xs font-semibold border border-[#F5EFE6]/30 shadow-lg">
          {toast}
        </div>
      )}

      {/* Auth Gate: Loading or Login / Registration Screen */}
      {(!authReady || accountLoading) && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#080D18]/90 text-center p-6">
          <div className="rounded-2xl border border-[#D4A853]/35 bg-[#0F1729] px-7 py-5 shadow-2xl space-y-2">
            <div className="w-6 h-6 border-2 border-[#D96B27] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="font-display text-sm text-[#D4A853] tracking-wide">
              Loading Warrior Profile & Swarajya Records...
            </p>
          </div>
        </div>
      )}

      {authReady && !accountLoading && !accountProfile && (
        <AuthScreen
          language={authLanguage}
          onChangeLanguage={setAuthLanguage}
          onServerAuthSuccess={handleServerAuthSuccess}
        />
      )}

      {/* Screen 1: Main Menu (authenticated player only) */}
      {authReady && !accountLoading && accountProfile && screen === 'menu' && (
        <MainMenu
          saveData={saveData}
          accountProfile={accountProfile}
          hasContinue={
            hasSavedProgress(accountProfile.uid) ||
            saveData.completedMissions.length > 0 ||
            saveData.xp > 0 ||
            saveData.discoveredLocations.length > 1
          }
          playMode={playMode}
          era={activeStrategy.era}
          onChangePlayMode={(nextMode) => setPlayMode(nextMode)}
          onChangeEra={(yr: HistoricalEra) => updateStrategy((prev) => switchStrategyEra(prev, yr))}
          onOpenStrategicMap={() => setModal('strategic_map')}
          onOpenArmy={() => setModal('army')}
          onOpenDiplomacy={() => setModal('diplomacy')}
          onOpenAdmin={() => setModal('kingdom_admin')}
          onNewGame={handleNewGame}
          onContinueGame={handleContinueGame}
          onOpenCreator={() => {
            engineRef.current?.setPaused(true);
            setScreen('character_creator');
          }}
          onOpenCampaign={() => setModal('campaign')}
          onOpenWorld={() => setModal('world_map')}
          onStartHorseRiding={() => launchPlaySession('horse_riding', 'rajgad', null, false)}
          onStartWeaponTraining={() => launchPlaySession('weapon_training', 'torna', null, false)}
          onOpenLibrary={() => setModal('library')}
          onOpenAchievements={() => setModal('achievements')}
          onOpenSettings={() => setModal('settings')}
          onOpenProfile={() => setModal('profile')}
          onSwitchAccount={() => void handleLogoutOrSwitchAccount()}
          onLogout={() => void handleLogoutOrSwitchAccount()}
          onSelectActiveCharacter={(id) =>
            updateSave((prev) => ({ ...prev, activeCharacterId: id }), ['customization'])
          }
          onChangeLanguage={(language: Language) => handleUpdateSettings({ language })}
        />
      )}

      {/* Screen 2: Live 3D Character Customization Studio */}
      {authReady && accountProfile && screen === 'character_creator' && (
        <CharacterCreator
          language={saveData.settings.language}
          quality={saveData.settings.graphicsQuality}
          savedCharacters={saveData.savedCharacters}
          activeCharacterId={saveData.activeCharacterId}
          horseCustomization={saveData.horseCustomization}
          onSaveCharacter={handleSaveCharacter}
          onUpdateHorse={handleUpdateHorse}
          onClose={() => {
            setScreen('menu');
            engineRef.current?.setPaused(false);
          }}
        />
      )}

      {/* Screen 3: Playable Game HUD */}
      {authReady && accountProfile && screen === 'playing' && (
        <GameHUD
          hud={hud}
          language={saveData.settings.language}
          characterName={activeCharacter.name}
          touchMode={saveData.settings.touchMode}
          discoveredRegions={saveData.discoveredRegions}
          onAction={(act) => engineRef.current?.triggerAction(act)}
          onJoystick={(dx, dy) => engineRef.current?.setVirtualJoystick(dx, dy)}
          onCameraOrbit={(dx, dy) => engineRef.current?.orbitCamera(dx, dy)}
          onOpenPause={() => {
            captureLivePositionToSave();
            setModal('pause');
            engineRef.current?.setPaused(true);
          }}
          onOpenMap={() => {
            setModal('world_map');
            engineRef.current?.setPaused(true);
          }}
          onOpenControls={() => {
            setModal('controls');
            engineRef.current?.setPaused(true);
          }}
          onOpenStrategicModal={(m) => {
            setModal(m);
            engineRef.current?.setPaused(true);
          }}
          onStartNavigation={handleStartNavigation}
          onCancelNavigation={handleCancelNavigation}
          onSetRole={(role) => {
            engineRef.current?.setRole(role);
            updateStrategy((prev) => updatePersonalSpyState(prev, { active: role === 'spy' }));
          }}
          onObserveIntel={() => engineRef.current?.observeSpyIntel()}
          onToggleAnchor={() => engineRef.current?.toggleBoatAnchor()}
        />
      )}

      {/* Modals Layer */}
      {authReady && accountProfile && (
        <>
          <Modals
            modal={modal}
            saveData={saveData}
            accountProfile={accountProfile}
            activeMission={activeMission}
            dialogueNpcId={dialogueNpcId}
            boardId={boardId}
            currentRegionId={hud.regionId}
            currentTerritory={currentTerritory}
            currentKingdomName={currentKingdomName}
            defeatReason={defeatReason}
            playerPos={hud.minimapPlayer}
            isPlaying={screen === 'playing'}
            navActive={hud.navActive}
            navDestId={hud.navDestId}
            navRoutePoints={hud.navRoutePoints}
            onClose={() => {
              setModal(null);
              if (screen === 'playing') engineRef.current?.setPaused(false);
            }}
            onStartMission={(m) => launchPlaySession('campaign', m.regionId, m, false)}
            onTravelRegion={(regId) => launchPlaySession('open_world', regId, null, false)}
            onStartNavigation={handleStartNavigation}
            onCancelNavigation={handleCancelNavigation}
            onVillageDialogueAction={handleVillageDialogueAction}
            onVillageServiceAction={handleVillageServiceAction}
            onUpdateSettings={handleUpdateSettings}
            onResumeGame={() => {
              setModal(null);
              engineRef.current?.setPaused(false);
            }}
            onRestartMission={() => {
              if (activeMission) {
                launchPlaySession('campaign', activeMission.regionId, activeMission, false);
              }
            }}
            onBackToMenu={handleBackToMenu}
            onNextMission={handleNextMission}
            onSwitchAccount={() => void handleLogoutOrSwitchAccount()}
            onLogout={() => void handleLogoutOrSwitchAccount()}
          />

          {modal === 'strategic_map' && (
            <StrategicMapModal
              strategy={activeStrategy}
              language={saveData.settings.language}
              onClose={() => {
                setModal(null);
                if (screen === 'playing') engineRef.current?.setPaused(false);
              }}
              onOpenModal={(nextModal) => setModal(nextModal)}
              onSwitchEra={(yr) => updateStrategy((prev) => switchStrategyEra(prev, yr))}
              onSwitchPlayMode={(nextMode) => setPlayMode(nextMode)}
              onDispatchDivision={(divisionId, targetNodeId) => {
                const res = dispatchDivisionAlongRoute(activeStrategy, divisionId, targetNodeId);
                if (res.ok) updateStrategy(() => res.next);
                showToast(res.message);
              }}
              onDeclareWar={(targetNodeId, reason) => {
                const res = declareWarOnTerritory(activeStrategy, targetNodeId, reason);
                if (res.warId) {
                  updateStrategy(() => res.next);
                  setModal('war_battle');
                } else if (res.error) {
                  showToast(res.error);
                }
              }}
              onAdvanceTurn={() => {
                updateStrategy((prev) => advanceStrategicTurn(prev));
                showToast(`Season Turn ${activeStrategy.turn + 1} completed`);
              }}
              onEnterLinkedRegion={(regionId) => launchPlaySession('open_world', regionId, null, false)}
              onVisitTerritory={(nodeId) => {
                setVisitTargetNodeId(nodeId);
                setModal('visit_territory');
              }}
              onManageSubhedar={(nodeId) => {
                setSubhedarNodeId(nodeId);
                setModal('subhedars');
              }}
            />
          )}

          {modal === 'army' && (
            <ArmyModal
              strategy={activeStrategy}
              language={saveData.settings.language}
              onClose={() => {
                setModal(null);
                if (screen === 'playing') engineRef.current?.setPaused(false);
              }}
              onRecruitUnits={(divisionId: string, unitType: UnitType, count: number) => {
                const res = recruitUnitsToDivision(activeStrategy, divisionId, unitType, count);
                if (res.ok) updateStrategy(() => res.next);
                showToast(res.message);
              }}
              onTrainTier={(divisionId: string, unitType: UnitType) => {
                const res = trainDivisionTier(activeStrategy, divisionId, unitType);
                if (res.ok) updateStrategy(() => res.next);
                showToast(res.message);
              }}
              onAssignCommander={(divisionId: string, commanderId: string) => {
                updateStrategy((prev) => assignCommanderToDivision(prev, divisionId, commanderId));
                showToast('Commander assigned');
              }}
              onCreateDivision={(name: string, locationNodeId: string, isNaval: boolean) => {
                const res = createNewDivision(activeStrategy, name, locationNodeId, isNaval);
                if (res.ok) updateStrategy(() => res.next);
                showToast(res.message);
              }}
              onSetFormation={(divisionId: string, formation: ArmyFormation) => {
                updateStrategy((prev) => setDivisionFormation(prev, divisionId, formation));
                showToast('Tactical formation updated');
              }}
              onResupply={(divisionId: string) => {
                const res = resupplyDivision(activeStrategy, divisionId);
                if (res.ok) updateStrategy(() => res.next);
                showToast(res.message);
              }}
              onDispatchDivision={(divisionId: string, targetNodeId: string) => {
                const res = dispatchDivisionAlongRoute(activeStrategy, divisionId, targetNodeId);
                if (res.ok) updateStrategy(() => res.next);
                showToast(res.message);
              }}
              onDeploySquadTo3D={(friendlyCount: number, alliedCount: number, alliedColor: string) => {
                setModal(null);
                if (screen !== 'playing') {
                  launchPlaySession('open_world', 'rajgad', null, false);
                } else {
                  engineRef.current?.setPaused(false);
                }
                engineRef.current?.deployEscortSquad(friendlyCount, alliedCount, alliedColor);
                showToast(`Deployed ${friendlyCount} Mavalas${alliedCount > 0 ? ` + ${alliedCount} Allies` : ''} in 3D`);
              }}
            />
          )}

          {modal === 'diplomacy' && (
            <DiplomacyModal
              strategy={activeStrategy}
              language={saveData.settings.language}
              onClose={() => {
                setModal(null);
                if (screen === 'playing') engineRef.current?.setPaused(false);
              }}
              onProposeTreaty={(kingdomId: KingdomId, treaty: TreatyType) => {
                const res = evaluateTreatyProposal(activeStrategy, kingdomId, treaty);
                if (res.accepted || res.next !== activeStrategy) {
                  updateStrategy(() => res.next);
                }
                showToast(res.reason);
              }}
            />
          )}

          {modal === 'war_battle' && (
            <WarBattleModal
              strategy={activeStrategy}
              language={saveData.settings.language}
              onClose={() => {
                setModal(null);
                if (screen === 'playing') engineRef.current?.setPaused(false);
              }}
              onDeclareWar={(targetNodeId: string, reason: string) => {
                const res = declareWarOnTerritory(activeStrategy, targetNodeId, reason);
                if (res.warId) {
                  updateStrategy(() => res.next);
                  showToast('War declared — prepare troops below');
                } else if (res.error) {
                  showToast(res.error);
                }
              }}
              onLaunch3DBattle={handleLaunchStrategicBattle}
            />
          )}

          {modal === 'conquest' && (
            <ConquestModal
              strategy={activeStrategy}
              onClose={() => {
                setModal(null);
                if (screen === 'playing') engineRef.current?.setPaused(false);
              }}
              onSoldierAction={(act) => {
                const res = resolveCapturedSoldiersAction(activeStrategy, act);
                if (res.ok) updateStrategy(() => res.next);
                showToast(res.message);
              }}
              onCommanderAction={(act) => {
                const res = resolveCapturedCommanderAction(activeStrategy, act);
                updateStrategy(() => res.next);
                showToast(res.message);
              }}
            />
          )}

          {modal === 'kingdom_admin' && (
            <KingdomAdminModal
              strategy={activeStrategy}
              language={saveData.settings.language}
              onClose={() => {
                setModal(null);
                if (screen === 'playing') engineRef.current?.setPaused(false);
              }}
              onAdminAction={(nodeId, action) => {
                const res = updateTerritoryAdministration(activeStrategy, nodeId, action);
                if (res.ok) updateStrategy(() => res.next);
                showToast(res.message);
              }}
            />
          )}

          {modal === 'intel_hq' && (
            <IntelHeadquartersModal
              strategy={activeStrategy}
              language={saveData.settings.language}
              onUpdate={(next) => updateStrategy(() => next)}
              onClose={() => {
                setModal(null);
                if (screen === 'playing') engineRef.current?.setPaused(false);
              }}
              onToast={showToast}
              onOpenSpyNetwork={() => setModal('spy_network')}
              onOpenCounterIntel={() => setModal('counter_intel')}
            />
          )}

          {modal === 'spy_network' && (
            <SpyNetworkModal
              strategy={activeStrategy}
              language={saveData.settings.language}
              onUpdate={(next) => updateStrategy(() => next)}
              onClose={() => {
                setModal(null);
                if (screen === 'playing') engineRef.current?.setPaused(false);
              }}
              onToast={showToast}
              activeRole={hud.activeRole}
              spyDisguise={hud.spyDisguise}
              spySuspicion={hud.spySuspicion}
              spyStatus={hud.spyStatus}
              onChangeDisguise={(disguise, targetKingdomId) => {
                engineRef.current?.setSpyDisguise(disguise, targetKingdomId);
                updateStrategy((prev) =>
                  updatePersonalSpyState(prev, { disguise, targetKingdomId })
                );
              }}
              onEnterPersonalSpy={(disguise, targetKingdomId) => {
                updateStrategy((prev) =>
                  updatePersonalSpyState(prev, { active: true, disguise, targetKingdomId })
                );
                setModal(null);
                if (screen !== 'playing') {
                  launchPlaySession('open_world', 'pratapgad', null, false);
                } else {
                  engineRef.current?.setPaused(false);
                }
                engineRef.current?.setSpyDisguise(disguise, targetKingdomId);
                engineRef.current?.setRole('spy');
                showToast(`Entered 3D world in ${disguise.replace('_', ' ')} disguise! Press [O] to observe intel.`);
              }}
              onObserveNow={() => {
                setModal(null);
                if (screen === 'playing') engineRef.current?.setPaused(false);
                engineRef.current?.observeSpyIntel();
              }}
            />
          )}

          {modal === 'counter_intel' && (
            <CounterIntelModal
              strategy={activeStrategy}
              language={saveData.settings.language}
              onUpdate={(next) => updateStrategy(() => next)}
              onClose={() => {
                setModal(null);
                if (screen === 'playing') engineRef.current?.setPaused(false);
              }}
              onToast={showToast}
            />
          )}

          {modal === 'orders' && (
            <GeneralOrdersModal
              strategy={activeStrategy}
              language={saveData.settings.language}
              onUpdate={(next) => updateStrategy(() => next)}
              onClose={() => {
                setModal(null);
                if (screen === 'playing') engineRef.current?.setPaused(false);
              }}
              onToast={showToast}
              onAdvanceTurn={() => {
                updateStrategy((prev) => advanceStrategicTurn(prev));
                showToast(`Season Turn ${activeStrategy.turn + 1} executed — Orders, Spies & Fleets updated`);
              }}
            />
          )}

          {modal === 'naval' && (
            <NavalFleetModal
              strategy={activeStrategy}
              language={saveData.settings.language}
              onUpdate={(next) => updateStrategy(() => next)}
              onClose={() => {
                setModal(null);
                if (screen === 'playing') engineRef.current?.setPaused(false);
              }}
              onToast={showToast}
              onSailPersonally={(shipClass) => {
                setModal(null);
                if (screen !== 'playing') {
                  launchPlaySession('open_world', 'sindhudurg', null, false);
                  window.setTimeout(() => engineRef.current?.launchNavalSailing(shipClass), 400);
                } else {
                  engineRef.current?.setPaused(false);
                  engineRef.current?.launchNavalSailing(shipClass);
                }
                showToast(`Sailing ${shipClass.replace('_', ' ')} near Sindhudurg Sea Fort`);
              }}
            />
          )}

          {modal === 'subhedars' && (
            <SubhedarManagerModal
              strategy={activeStrategy}
              language={saveData.settings.language}
              initialNodeId={subhedarNodeId}
              onUpdate={(next) => updateStrategy(() => next)}
              onVisitTerritory={(nodeId) => {
                setVisitTargetNodeId(nodeId);
                setModal('visit_territory');
              }}
              onClose={() => {
                setModal(null);
                if (screen === 'playing') engineRef.current?.setPaused(false);
              }}
              onToast={showToast}
            />
          )}

          {modal === 'visit_territory' && (
            <VisitTerritoryModal
              strategy={activeStrategy}
              targetNodeId={visitTargetNodeId}
              language={saveData.settings.language}
              onClose={() => {
                setModal(null);
                if (screen === 'playing') engineRef.current?.setPaused(false);
              }}
              onOpenSubhedars={(nodeId) => {
                setSubhedarNodeId(nodeId);
                setModal('subhedars');
              }}
              onBeginJourney={(plan: VisitTerritoryLaunchPlan) => {
                updateStrategy((prev) => {
                  const prevVisited = Array.isArray(prev.visitedNodes) ? prev.visitedNodes : [];
                  return {
                    ...prev,
                    currentVisitedNodeId: plan.targetNodeId,
                    visitedNodes: prevVisited.includes(plan.targetNodeId)
                      ? prevVisited
                      : [...prevVisited, plan.targetNodeId],
                  };
                });
                setModal(null);
                const launchMode: EngineMode =
                  plan.mode === 'land' && plan.method === 'horse' ? 'horse_riding' : 'open_world';
                launchPlaySession(launchMode, plan.hubRegionId, null, false);

                window.setTimeout(() => {
                  if (plan.mode === 'sea' && plan.shipClass) {
                    engineRef.current?.launchNavalSailing(plan.shipClass);
                  } else if (plan.method === 'royal_army') {
                    engineRef.current?.deployEscortSquad(5, 0, '#D96B27');
                  }

                  // Guide player cleanly to requested landmark inside destination region
                  const focusCat =
                    plan.landmarkFocus === 'admin'
                      ? 'village'
                      : plan.landmarkFocus;
                  const targetLoc =
                    LOCATIONS_DATABASE.find(
                      (l) => l.regionId === plan.hubRegionId && l.category === focusCat
                    ) ||
                    LOCATIONS_DATABASE.find((l) => l.regionId === plan.hubRegionId);
                  if (targetLoc) {
                    engineRef.current?.startNavigation(targetLoc, false);
                  }
                }, 420);

                showToast(
                  `Arrived at ${plan.targetName} (${plan.mode === 'sea' ? 'By Sea' : plan.method.replace('_', ' ')})${
                    plan.subhedarName ? ` · Subhedar: ${plan.subhedarName}` : ''
                  }`
                );
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function tNavPrefix(lang: Language): string {
  if (lang === 'mr') return 'मार्गदर्शन सुरू';
  if (lang === 'hi') return 'नेविगेशन प्रारंभ';
  return 'Navigating to';
}
