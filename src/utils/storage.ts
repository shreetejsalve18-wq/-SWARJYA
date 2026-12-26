import {
  DEFAULT_HORSE_CUSTOMIZATION,
  HISTORICAL_SHIVAJI_DEFAULT,
  MAVALA_PRESETS,
} from '../data/characters';
import { createInitialStrategyState } from '../data/military';
import { ensureExtendedStrategyState } from './intelligenceEngine';
import {
  CharacterCustomization,
  GamePlayMode,
  HistoricalEra,
  HorseCustomization,
  RegionId,
  SaveData,
  SavedPositionState,
  StrategyWorldState,
  WeaponType,
} from '../types/game';

const ACCOUNT_CACHE_PREFIX = 'swarajya_legacy_save_v2_';
const STRATEGY_CACHE_PREFIX = 'swarajya_strategy_v1_';
const USERNAME_HINTS_KEY = 'swarajya_username_hints_v1';

const VALID_REGIONS: RegionId[] = [
  'shivneri',
  'pune',
  'torna',
  'rajgad',
  'pratapgad',
  'panhala',
  'raigad',
  'sindhudurg',
];

const VALID_WEAPONS: WeaponType[] = [
  'sword_shield',
  'heavy_sword',
  'spear',
  'bow',
  'unarmed',
];

const VALID_MODES: SavedPositionState['lastPlayedMode'][] = [
  'open_world',
  'campaign',
  'training',
  'horse_riding',
];

export function createInitialSaveData(): SaveData {
  return {
    xp: 0,
    level: 1,
    completedMissions: [],
    completedSideMissions: [],
    discoveredRegions: ['rajgad'],
    discoveredLocations: ['loc_rajgad_village'],
    collectiblesFound: [],
    unlockedAchievements: [],
    unlockedRewards: [],
    activeCharacterId: HISTORICAL_SHIVAJI_DEFAULT.id,
    selectedWeapon: 'sword_shield',
    savedCharacters: [
      { ...HISTORICAL_SHIVAJI_DEFAULT },
      ...MAVALA_PRESETS.map((p) => ({ ...p })),
    ],
    horseCustomization: { ...DEFAULT_HORSE_CUSTOMIZATION },
    settings: {
      language: 'en',
      difficulty: 'normal',
      graphicsQuality: 'high',
      musicVolume: 0.45,
      sfxVolume: 0.65,
      touchMode: 'auto',
      cameraSensitivity: 1.0,
    },
    lastPlayedRegion: 'rajgad',
    lastPlayedMode: 'open_world',
    savedPosition: {
      lastPlayedRegion: 'rajgad',
      lastPlayedMode: 'open_world',
      playerX: 4,
      playerY: 0.65,
      playerZ: 12,
      playerYaw: Math.PI,
      playerHp: 100,
      playerStamina: 100,
      isMounted: false,
      navDestId: null,
    },
    enemiesDefeated: 0,
    distanceRidden: 0,
  };
}

export function sanitizeHorseCustomization(
  raw?: Partial<HorseCustomization> | null
): HorseCustomization {
  const base = DEFAULT_HORSE_CUSTOMIZATION;
  const h = raw || {};
  return {
    coat: h.coat || base.coat,
    saddle: h.saddle || base.saddle,
    saddleColor: typeof h.saddleColor === 'string' && h.saddleColor ? h.saddleColor : base.saddleColor,
    decorativePlume:
      typeof h.decorativePlume === 'boolean' ? h.decorativePlume : base.decorativePlume,
    chamfronArmour:
      typeof h.chamfronArmour === 'boolean' ? h.chamfronArmour : base.chamfronArmour,
  };
}

export function sanitizeSaveData(parsed?: Partial<SaveData> | null): SaveData {
  const base = createInitialSaveData();
  if (!parsed || typeof parsed !== 'object') return base;

  const region: RegionId = VALID_REGIONS.includes(parsed.lastPlayedRegion as RegionId)
    ? (parsed.lastPlayedRegion as RegionId)
    : base.lastPlayedRegion;
  const mode: SavedPositionState['lastPlayedMode'] = VALID_MODES.includes(
    parsed.lastPlayedMode as SavedPositionState['lastPlayedMode']
  )
    ? (parsed.lastPlayedMode as SavedPositionState['lastPlayedMode'])
    : base.lastPlayedMode;
  const selectedWeapon: WeaponType = VALID_WEAPONS.includes(parsed.selectedWeapon as WeaponType)
    ? (parsed.selectedWeapon as WeaponType)
    : base.selectedWeapon;

  const rawPos = parsed.savedPosition;
  const posRegion: RegionId =
    rawPos && VALID_REGIONS.includes(rawPos.lastPlayedRegion) ? rawPos.lastPlayedRegion : region;
  const posMode: SavedPositionState['lastPlayedMode'] =
    rawPos && VALID_MODES.includes(rawPos.lastPlayedMode) ? rawPos.lastPlayedMode : mode;

  const clampNum = (v: unknown, min: number, max: number, fallback: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;

  const savedPosition: SavedPositionState = {
    lastPlayedRegion: posRegion,
    lastPlayedMode: posMode,
    playerX: clampNum(rawPos?.playerX, -480, 480, base.savedPosition.playerX),
    playerY: clampNum(rawPos?.playerY, -40, 180, base.savedPosition.playerY),
    playerZ: clampNum(rawPos?.playerZ, -480, 480, base.savedPosition.playerZ),
    playerYaw: clampNum(rawPos?.playerYaw, -90, 90, base.savedPosition.playerYaw),
    playerHp: clampNum(rawPos?.playerHp, 0, 500, base.savedPosition.playerHp),
    playerStamina: clampNum(rawPos?.playerStamina, 0, 500, base.savedPosition.playerStamina),
    isMounted: typeof rawPos?.isMounted === 'boolean' ? rawPos.isMounted : false,
    navDestId:
      typeof rawPos?.navDestId === 'string' && rawPos.navDestId.length > 0 && rawPos.navDestId.length <= 64
        ? rawPos.navDestId
        : null,
  };

  const rawSettings = parsed.settings || ({} as Partial<SaveData['settings']>);
  const settings: SaveData['settings'] = {
    language:
      rawSettings.language === 'en' || rawSettings.language === 'mr' || rawSettings.language === 'hi'
        ? rawSettings.language
        : base.settings.language,
    difficulty:
      rawSettings.difficulty === 'easy' ||
      rawSettings.difficulty === 'normal' ||
      rawSettings.difficulty === 'hard'
        ? rawSettings.difficulty
        : base.settings.difficulty,
    graphicsQuality:
      rawSettings.graphicsQuality === 'high' ||
      rawSettings.graphicsQuality === 'balanced' ||
      rawSettings.graphicsQuality === 'performance'
        ? rawSettings.graphicsQuality
        : base.settings.graphicsQuality,
    musicVolume: clampNum(rawSettings.musicVolume, 0, 1, base.settings.musicVolume),
    sfxVolume: clampNum(rawSettings.sfxVolume, 0, 1, base.settings.sfxVolume),
    touchMode:
      rawSettings.touchMode === 'auto' ||
      rawSettings.touchMode === 'on' ||
      rawSettings.touchMode === 'off'
        ? rawSettings.touchMode
        : base.settings.touchMode,
    cameraSensitivity: clampNum(
      rawSettings.cameraSensitivity,
      0.2,
      3.0,
      base.settings.cameraSensitivity
    ),
  };

  const savedCharacters: CharacterCustomization[] =
    Array.isArray(parsed.savedCharacters) && parsed.savedCharacters.length > 0
      ? parsed.savedCharacters.slice(0, 20)
      : base.savedCharacters;

  const activeCharacterId =
    typeof parsed.activeCharacterId === 'string' &&
    savedCharacters.some((c) => c.id === parsed.activeCharacterId)
      ? parsed.activeCharacterId
      : savedCharacters[0].id;

  const xp = clampNum(parsed.xp, 0, 10000000, 0);

  return {
    xp,
    level: computeLevelFromXp(xp),
    completedMissions: Array.isArray(parsed.completedMissions)
      ? parsed.completedMissions.filter((x): x is string => typeof x === 'string').slice(0, 60)
      : [],
    completedSideMissions: Array.isArray(parsed.completedSideMissions)
      ? parsed.completedSideMissions.filter((x): x is string => typeof x === 'string').slice(0, 30)
      : [],
    discoveredRegions: Array.isArray(parsed.discoveredRegions) && parsed.discoveredRegions.length > 0
      ? (parsed.discoveredRegions.filter((r): r is RegionId =>
          VALID_REGIONS.includes(r as RegionId)
        ) as RegionId[]).slice(0, 12)
      : base.discoveredRegions,
    discoveredLocations: Array.isArray(parsed.discoveredLocations)
      ? parsed.discoveredLocations.filter((x): x is string => typeof x === 'string').slice(0, 80)
      : base.discoveredLocations,
    collectiblesFound: Array.isArray(parsed.collectiblesFound)
      ? parsed.collectiblesFound.filter((x): x is string => typeof x === 'string').slice(0, 40)
      : [],
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
      ? parsed.unlockedAchievements.filter((x): x is string => typeof x === 'string').slice(0, 40)
      : [],
    unlockedRewards: Array.isArray(parsed.unlockedRewards)
      ? parsed.unlockedRewards.filter((x): x is string => typeof x === 'string').slice(0, 40)
      : [],
    activeCharacterId,
    selectedWeapon,
    savedCharacters,
    horseCustomization: sanitizeHorseCustomization(parsed.horseCustomization),
    settings,
    lastPlayedRegion: region,
    lastPlayedMode: mode,
    savedPosition,
    enemiesDefeated: clampNum(parsed.enemiesDefeated, 0, 1000000, 0),
    distanceRidden: clampNum(parsed.distanceRidden, 0, 100000000, 0),
  };
}

export function loadSaveData(uid?: string): SaveData {
  if (!uid) return createInitialSaveData();
  try {
    const raw = localStorage.getItem(`${ACCOUNT_CACHE_PREFIX}${uid}`);
    if (!raw) return createInitialSaveData();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return sanitizeSaveData(parsed);
  } catch {
    return createInitialSaveData();
  }
}

export function persistSaveData(data: SaveData, uid?: string): void {
  if (!uid) return;
  try {
    localStorage.setItem(`${ACCOUNT_CACHE_PREFIX}${uid}`, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function hasSavedProgress(uid?: string): boolean {
  if (!uid) return false;
  try {
    return Boolean(localStorage.getItem(`${ACCOUNT_CACHE_PREFIX}${uid}`));
  } catch {
    return false;
  }
}

export function rememberUsernameHint(username: string, email: string): void {
  const key = username.trim().toLowerCase();
  const cleanEmail = email.trim();
  if (!key || !cleanEmail.includes('@')) return;
  try {
    const raw = localStorage.getItem(USERNAME_HINTS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[key] = cleanEmail;
    localStorage.setItem(USERNAME_HINTS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function lookupEmailByUsernameHint(username: string): string | null {
  const key = username.trim().toLowerCase();
  if (!key) return null;
  try {
    const raw = localStorage.getItem(USERNAME_HINTS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map[key] === 'string' && map[key].includes('@') ? map[key] : null;
  } catch {
    return null;
  }
}

export function computeLevelFromXp(xp: number): number {
  return Math.max(1, Math.floor(Math.sqrt(xp / 120)) + 1);
}

export function loadStrategyState(
  uid: string | undefined,
  mode: GamePlayMode,
  era: HistoricalEra = 1659
): StrategyWorldState {
  if (!uid) return ensureExtendedStrategyState(createInitialStrategyState(mode, era));
  try {
    const raw = localStorage.getItem(`${STRATEGY_CACHE_PREFIX}${uid}_${mode}`);
    if (!raw) return ensureExtendedStrategyState(createInitialStrategyState(mode, era));
    const parsed = JSON.parse(raw) as StrategyWorldState;
    if (!parsed || parsed.mode !== mode || !parsed.territories || !parsed.kingdoms) {
      return ensureExtendedStrategyState(createInitialStrategyState(mode, era));
    }
    return ensureExtendedStrategyState(parsed);
  } catch {
    return ensureExtendedStrategyState(createInitialStrategyState(mode, era));
  }
}

export function persistStrategyState(uid: string | undefined, state: StrategyWorldState): void {
  if (!uid) return;
  try {
    localStorage.setItem(`${STRATEGY_CACHE_PREFIX}${uid}_${state.mode}`, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

