export type Language = 'en' | 'mr' | 'hi';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type GraphicsQuality = 'high' | 'balanced' | 'performance';

export type TouchMode = 'auto' | 'on' | 'off';

export type WeaponType = 'sword_shield' | 'heavy_sword' | 'spear' | 'bow' | 'unarmed';

export type CharacterCategory = 'shivaji' | 'mavala';

export type OutfitStyle =
  | 'royal_angarkha'
  | 'warrior_bandi'
  | 'light_armour'
  | 'heavy_armour'
  | 'royal_coronation';

export type LowerGarmentStyle = 'dhoti' | 'churidar' | 'war_skirt';

export type TurbanStyle =
  | 'royal_pagdi'
  | 'mavala_pheta'
  | 'puneri_pagdi'
  | 'warrior_bandana'
  | 'none';

export type HairStyle =
  | 'short'
  | 'medium'
  | 'long'
  | 'tied_back'
  | 'warrior_topknot';

export type BeardStyle =
  | 'clean_shaven'
  | 'light_stubble'
  | 'short_beard'
  | 'medium_beard'
  | 'full_beard';

export type MoustacheStyle =
  | 'none'
  | 'thin'
  | 'thick'
  | 'curved'
  | 'royal_maratha';

export type FacialHairCombo =
  | 'clean'
  | 'beard_only'
  | 'moustache_only'
  | 'beard_and_moustache';

export type FacePreset = 'noble' | 'veteran' | 'youthful' | 'commanding';

export type TilakStyle = 'chandrakor' | 'tripundra' | 'tilak_dot' | 'none';

export type NeckAccessory = 'none' | 'pearl_mala' | 'rudraksha' | 'gold_kantha';

export type ArmAccessory = 'none' | 'brass_bajuband' | 'steel_vambrace' | 'cloth_wraps';

export type BeltStyle = 'royal_zari' | 'leather_war' | 'saffron_sash';

export type FootwearStyle = 'royal_mojari' | 'leather_boots' | 'sandals';

export type SwordAppearance = 'bhavani_talwar' | 'firangi_long' | 'khanda_broad' | 'curved_shamshir';

export type ShieldAppearance = 'royal_dhal' | 'iron_buckler' | 'saffron_emblem_dhal';

export interface CharacterCustomization {
  id: string;
  name: string;
  category: CharacterCategory;
  isHistoricalDefault: boolean;
  outfitStyle: OutfitStyle;
  lowerGarment: LowerGarmentStyle;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  turbanStyle: TurbanStyle;
  turbanColor: string;
  turbanDecoration: boolean;
  hairStyle: HairStyle;
  hairColor: string;
  beardStyle: BeardStyle;
  moustacheStyle: MoustacheStyle;
  facePreset: FacePreset;
  skinTone: string;
  eyeColor: string;
  tilakStyle: TilakStyle;
  neckAccessory: NeckAccessory;
  armAccessory: ArmAccessory;
  beltStyle: BeltStyle;
  footwearStyle: FootwearStyle;
  swordAppearance: SwordAppearance;
  shieldAppearance: ShieldAppearance;
}

export type HorseCoat = 'bhimthadi_bay' | 'kathiawari_chestnut' | 'royal_white' | 'midnight_black' | 'dappled_grey';
export type HorseSaddle = 'royal_velvet' | 'maratha_leather' | 'war_caparison';

export interface HorseCustomization {
  coat: HorseCoat;
  saddle: HorseSaddle;
  saddleColor: string;
  decorativePlume: boolean;
  chamfronArmour: boolean;
}

export type RegionId =
  | 'shivneri'
  | 'pune'
  | 'torna'
  | 'rajgad'
  | 'pratapgad'
  | 'panhala'
  | 'raigad'
  | 'sindhudurg';

export type WeatherType = 'clear' | 'golden' | 'mist' | 'monsoon' | 'night';

export type MissionType =
  | 'exploration'
  | 'combat'
  | 'stealth'
  | 'horse_riding'
  | 'fort_defence'
  | 'rescue'
  | 'escape'
  | 'strategy'
  | 'naval'
  | 'administration';

export interface MissionObjectiveDef {
  id: string;
  description: Record<Language, string>;
  type: 'reach' | 'defeat' | 'interact' | 'collect' | 'mount_ride' | 'stealth_reach' | 'defend';
  targetCount: number;
}

export interface MissionDef {
  id: string;
  chapterId: number;
  orderInChapter: number;
  title: Record<Language, string>;
  type: MissionType;
  regionId: RegionId;
  weather: WeatherType;
  historicalIntro: Record<Language, string>;
  dramatizedBriefing: Record<Language, string>;
  objectives: MissionObjectiveDef[];
  enemyCount: number;
  hasBoss?: boolean;
  bossName?: string;
  allowHorse: boolean;
  isStealth?: boolean;
  timeLimitSec?: number;
  xpReward: number;
  unlockReward?: string;
  historicalAftermath: Record<Language, string>;
}

export interface ChapterDef {
  id: number;
  yearRange: string;
  title: Record<Language, string>;
  subtitle: Record<Language, string>;
  summary: Record<Language, string>;
  missions: MissionDef[];
}

export interface HistoricalPersonality {
  id: string;
  name: Record<Language, string>;
  role: Record<Language, string>;
  era: string;
  regionId: RegionId;
  summary: Record<Language, string>;
  dramatizedGreeting: Record<Language, string>;
  historicalFact: Record<Language, string>;
  accentColor: string;
}

export interface AchievementDef {
  id: string;
  title: Record<Language, string>;
  description: Record<Language, string>;
  xp: number;
  category: 'campaign' | 'combat' | 'exploration' | 'riding' | 'customization';
}

export interface GameSettings {
  language: Language;
  difficulty: Difficulty;
  graphicsQuality: GraphicsQuality;
  musicVolume: number;
  sfxVolume: number;
  touchMode: TouchMode;
  cameraSensitivity: number;
}

export interface SavedPositionState {
  lastPlayedRegion: RegionId;
  lastPlayedMode: 'open_world' | 'campaign' | 'training' | 'horse_riding';
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  playerHp: number;
  playerStamina: number;
  isMounted: boolean;
  navDestId: string | null;
}

export interface PlayerAccountProfile {
  uid: string;
  username: string;
  displayName: string;
  email: string;
  playerId: string;
}

export interface SaveData {
  xp: number;
  level: number;
  completedMissions: string[];
  completedSideMissions: string[];
  discoveredRegions: RegionId[];
  discoveredLocations: string[];
  collectiblesFound: string[];
  unlockedAchievements: string[];
  unlockedRewards: string[];
  activeCharacterId: string;
  selectedWeapon: WeaponType;
  savedCharacters: CharacterCustomization[];
  horseCustomization: HorseCustomization;
  settings: GameSettings;
  lastPlayedRegion: RegionId;
  lastPlayedMode: 'open_world' | 'campaign' | 'training' | 'horse_riding';
  savedPosition: SavedPositionState;
  enemiesDefeated: number;
  distanceRidden: number;
}

export type ActiveScreen =
  | 'menu'
  | 'playing'
  | 'character_creator';

export type ActiveModal =
  | null
  | 'campaign'
  | 'world_map'
  | 'strategic_map'
  | 'diplomacy'
  | 'army'
  | 'war_battle'
  | 'conquest'
  | 'kingdom_admin'
  | 'intel_hq'
  | 'spy_network'
  | 'counter_intel'
  | 'orders'
  | 'naval'
  | 'subhedars'
  | 'visit_territory'
  | 'library'
  | 'achievements'
  | 'settings'
  | 'controls'
  | 'profile'
  | 'pause'
  | 'dialogue'
  | 'mission_briefing'
  | 'mission_victory'
  | 'mission_defeat';

export type NavInstructionType =
  | 'straight'
  | 'left'
  | 'right'
  | 'mountain'
  | 'bridge'
  | 'enter_fort'
  | 'arrived';

export interface HudState {
  playerHp: number;
  playerMaxHp: number;
  playerStamina: number;
  playerMaxStamina: number;
  isMounted: boolean;
  horseHp: number;
  horseMaxHp: number;
  horseStamina: number;
  horseMaxStamina: number;
  horseSpeedMode: 'stand' | 'walk' | 'trot' | 'gallop' | 'reverse';
  weapon: WeaponType;
  regionId: RegionId;
  regionName: string;
  timeOfDayLabel: string;
  weather: WeatherType;
  stealthAlert: number; // 0..100
  lockedEnemyName: string | null;
  lockedEnemyHp: number;
  lockedEnemyMaxHp: number;
  interactionPrompt: string | null;
  missionTitle: string | null;
  objectives: { id: string; text: string; current: number; target: number; done: boolean }[];
  timerSec: number | null;
  comboCount: number;
  combatFeedback: string | null;
  minimapPlayer: { x: number; z: number; yaw: number };
  minimapMarkers: { x: number; z: number; type: 'enemy' | 'horse' | 'objective' | 'npc' | 'collectible' | 'village' | 'ally' }[];
  navActive: boolean;
  navDestId: string | null;
  navDestName: string | null;
  navDistance: number;
  navEtaSec: number;
  navTurnInstruction: NavInstructionType;
  navRerouted: boolean;
  navArrowAngleRad: number;
  navWrongWay: boolean;
  navArrived: boolean;
  navRoutePoints: { x: number; z: number }[];
  navNextWaypoint: { x: number; z: number } | null;
  activeSideMission: { id: string; code: string; title: string; current: number; target: number } | null;
  friendlyCount: number;
  alliedCount: number;
  strategicBattle: {
    title: string;
    enemyRemaining: number;
    friendlyRemaining: number;
    alliedRemaining: number;
    morale: number;
    supplyLevel: number;
    isSiege: boolean;
  } | null;
  activeRole: PlayerRole;
  spyDisguise: SpyDisguise;
  spySuspicion: number; // 0..100
  spyStatus: SpyAlertStatus;
  spyTargetKingdomId: KingdomId;
  intelHint: string | null;
  isSailing: boolean;
  shipName: string | null;
  shipClass: ShipClass | null;
  shipSpeedKnots: number;
  windAngleDeg: number;
  isAnchored: boolean;
  navMode: 'land' | 'sea';
  nearBoatPrompt: string | null;
}

// =========================================================================
// STRATEGY, SUBCONTINENT, DIPLOMACY, MILITARY & CONQUEST SYSTEM TYPES
// =========================================================================

export type GamePlayMode = 'historical_campaign' | 'sandbox';

export type HistoricalEra = 1646 | 1659 | 1674;

export type KingdomId =
  | 'maratha'
  | 'mughal'
  | 'bijapur'
  | 'golconda'
  | 'rajput'
  | 'ahom'
  | 'mysore'
  | 'travancore'
  | 'bengal'
  | 'portuguese';

export type StrategicRegionKind = 'fort' | 'city' | 'village' | 'port' | 'temple';

export interface SubcontinentNode {
  id: string;
  name: Record<Language, string>;
  kind: StrategicRegionKind;
  modernRegion: string; // e.g., Maharashtra, Punjab, Bengal, Nepal, Deccan
  mapX: number; // 0..100 SVG coordinate on subcontinent map
  mapY: number; // 0..100 SVG coordinate on subcontinent map
  linkedHubId?: RegionId; // links directly to 3D open-world hub when present
  defaultOwnerByEra: Record<HistoricalEra, KingdomId>;
  terrain: 'mountain' | 'plain' | 'coast' | 'desert' | 'river_delta';
  garrisonStrength: number;
  hasPort: boolean;
  baseIncome: number;
  baseFoodYield: number;
  baseHorses: number;
  basePopulation: number;
  roadNeighbors: string[];
  seaNeighbors: string[];
  // Additive historical & temple metadata
  historicalAlias?: string;
  historicalNote?: string;
  deity?: string;
  architecturalStyle?: string;
  landmarks?: string[];
  labelPriority?: 1 | 2 | 3; // 1 = always show at 1x, 2 = show at >=1.4x zoom, 3 = hover/select/>=2x
  labelDx?: number; // subtle label offset to prevent overlaps
  labelDy?: number;
}

export interface TerritoryState {
  nodeId: string;
  ownerId: KingdomId;
  population: number;
  foodSupply: number; // 0..100
  waterSupply: number; // 0..100
  roadQuality: number; // 0..100
  marketActivity: number; // 0..100
  safetyIndex: number; // 0..100
  taxRate: number; // 5..35 (%)
  satisfaction: number; // 0..100
  publicOrder: number; // 0..100
  garrisonLevel: number; // 1..5
  fortified: boolean;
  tradeIncome: number;
}

export type UnitType =
  | 'mavla_infantry'
  | 'sword_fighter'
  | 'spearman'
  | 'archer'
  | 'cavalry'
  | 'scout'
  | 'fort_defender'
  | 'artillery'
  | 'naval_unit';

export interface UnitClassDef {
  type: UnitType;
  name: Record<Language, string>;
  role: string;
  recruitCost: number;
  upkeep: number;
  attack: number;
  defense: number;
  speed: number;
  moraleBase: number;
  isNaval: boolean;
  terrainBonus: string;
}

export interface ArmyUnitStack {
  type: UnitType;
  count: number;
  level: number; // 1..3 training/equipment tier
}

export interface CommanderDef {
  id: string;
  name: string;
  kingdomId: KingdomId;
  title: string;
  commandSkill: number; // 1..10
  siegeSkill: number; // 1..10
  cavalrySkill: number; // 1..10
  loyalty: number; // 0..100
  status: 'active' | 'captured' | 'released';
}

export type ArmyFormation = 'wedge' | 'shield_wall' | 'skirmish' | 'crescent' | 'fort_garrison';

export interface ArmyDivision {
  id: string;
  name: string;
  ownerKingdomId: KingdomId;
  commanderId: string | null;
  units: ArmyUnitStack[];
  formation: ArmyFormation;
  locationNodeId: string;
  routeNodeIds: string[];
  targetNodeId: string | null;
  etaTurns: number;
  supplies: number; // 0..100
  morale: number; // 0..100
  isNaval: boolean;
  isAlliedSupport: boolean;
  sourceAllyKingdomId?: KingdomId;
  returnHomeTurnsLeft?: number;
}

export type TreatyType =
  | 'military_alliance'
  | 'mutual_defence'
  | 'trade_agreement'
  | 'non_aggression'
  | 'shared_enemy'
  | 'peace_treaty'
  | 'military_assistance'
  | 'temporary_passage'
  | 'tribute';

export interface DiplomaticRelation {
  kingdomId: KingdomId;
  opinion: number; // -100..100
  activeTreaties: TreatyType[];
  atWar: boolean;
  tradeVolume: number;
  tributePerTurn: number;
  alliedExpeditionActive: boolean;
}

export interface KingdomState {
  id: KingdomId;
  name: Record<Language, string>;
  rulerByEra: Record<HistoricalEra, string>;
  capitalNodeId: string;
  color: string;
  treasury: number;
  foodReserve: number;
  horsesReserve: number;
  ironReserve: number;
  stability: number; // 0..100
  armyPower: number;
  isVassal?: boolean;
}

export interface WarConflict {
  id: string;
  attackerId: KingdomId;
  defenderId: KingdomId;
  contestedNodeId: string;
  reason: string;
  startedTurn: number;
  battleResolved: boolean;
}

export interface CapturedPrisonerPool {
  warId: string;
  nodeId: string;
  fromKingdomId: KingdomId;
  soldiersCount: number;
  soldierLoyalty: number; // 0..100
  soldierMorale: number; // 0..100
  evaluated: boolean;
  capturedCommander: CommanderDef | null;
  resolved: boolean;
}

export interface ActiveStrategicBattleSpec {
  warId: string;
  targetNodeId: string;
  defenderKingdomId: KingdomId;
  playerDivisionId: string;
  alliedDivisionId: string | null;
  formation: ArmyFormation;
  approach: 'frontal_assault' | 'flanking' | 'siege_bombard' | 'ambush';
  weather: WeatherType;
  isSiege: boolean;
  enemyPower: number;
  playerPower: number;
  alliedPower: number;
  linkedHubId: RegionId;
}

export type PlayerRole = 'commander' | 'warrior' | 'spy' | 'naval_explorer';

export type SpyDisguise =
  | 'none'
  | 'merchant'
  | 'traveller'
  | 'sailor'
  | 'messenger'
  | 'civilian'
  | 'royal_envoy';

export type SpyAlertStatus = 'hidden' | 'observed' | 'questioned' | 'pursued' | 'discovered';

export type IntelCategory = 'military' | 'political' | 'economic' | 'fortification' | 'naval';

export type IntelCoverage = 'strong' | 'limited' | 'compromised' | 'unknown';

export type SpyMissionType =
  | 'observe_troops'
  | 'scout_fort'
  | 'monitor_port'
  | 'political_court'
  | 'economic_trade'
  | 'sabotage_morale';

export interface SpyAgent {
  id: string;
  name: string;
  coverIdentity: SpyDisguise;
  skill: number; // 1..10
  loyalty: number; // 0..100
  xp: number;
  suspicion: number; // 0..100
  status: 'idle' | 'active' | 'returning' | 'compromised' | 'captured';
  targetKingdomId: KingdomId | null;
  targetNodeId: string | null;
  missionType: SpyMissionType | null;
  intelCategory: IntelCategory | null;
  turnsRemaining: number;
  missionsCompleted: number;
  lastReportTurn: number;
  history: string[];
}

export interface IntelReport {
  id: string;
  source: 'personal_spy' | 'ai_spy' | 'naval_spy' | 'npc_rumour' | 'counter_intel';
  sourceName: string;
  kingdomId: KingdomId;
  nodeId: string | null;
  category: IntelCategory;
  summary: string;
  knownArmyPower: number | null;
  knownTreasury: number | null;
  knownFleetCount: number | null;
  knownGarrison: number | null;
  knownAllies: KingdomId[];
  knownEnemies: KingdomId[];
  reliability: number; // 0..100
  createdTurn: number;
  staleAfterTurn: number;
  snapshotArmyPower: number;
  snapshotTerritoryCount: number;
}

export interface EnemySpyEvent {
  id: string;
  spyName: string;
  fromKingdomId: KingdomId;
  targetNodeId: string;
  coverDisguise: SpyDisguise;
  objective: 'steal_plans' | 'scout_fort' | 'incite_unrest' | 'port_recon';
  suspicionFound: number; // 0..100
  status: 'suspected' | 'detected' | 'questioned' | 'captured' | 'escaped';
  enteredTurn: number;
  lastSeenNote: string;
}

export interface CounterIntelOfficer {
  id: string;
  name: string;
  rank: string;
  skill: number; // 1..10
  assignedNodeId: string;
  loyalty: number;
  capturesCount: number;
  status: 'active' | 'investigating';
}

export type GeneralOrderType =
  | 'attack_kingdom'
  | 'attack_fort'
  | 'attack_city'
  | 'capture_location'
  | 'defend_territory'
  | 'occupy_region'
  | 'patrol_border'
  | 'surround_fort'
  | 'establish_siege_camp'
  | 'request_reinforcements'
  | 'protect_supply'
  | 'withdraw'
  | 'return_capital';

export type GeneralOrderStatus =
  | 'accepted'
  | 'preparing'
  | 'moving'
  | 'approaching'
  | 'engaged'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface OrderBriefing {
  targetOwner: KingdomId;
  intelConfidence: IntelCoverage;
  estimatedEnemyPower: string;
  terrain: string;
  distanceSteps: number;
  routeNames: string[];
  alliedSupportAvailable: boolean;
  supplyStatus: string;
}

export interface GeneralOrder {
  id: string;
  commanderId: string;
  armyId: string;
  orderType: GeneralOrderType;
  targetNodeId: string;
  targetKingdomId: KingdomId;
  status: GeneralOrderStatus;
  issuedTurn: number;
  progressTurns: number;
  totalTurnsNeeded: number;
  notes: string;
  briefing: OrderBriefing;
}

export type ShipClass =
  | 'wooden_boat'
  | 'fishing_boat'
  | 'sailing_vessel'
  | 'merchant_ship'
  | 'transport_ship'
  | 'warship'
  | 'maratha_gurab';

export interface ShipClassSpec {
  shipClass: ShipClass;
  name: Record<Language, string>;
  role: string;
  speedKnots: number;
  hullHp: number;
  guns: number;
  crewRequired: number;
  cargoCapacity: number;
  buildCost: number;
  ironCost: number;
  canSpyPort: boolean;
}

export interface NavalShip {
  id: string;
  name: string;
  shipClass: ShipClass;
  hp: number;
  maxHp: number;
  crew: number;
  guns: number;
  speedKnots: number;
  status: 'docked' | 'patrolling' | 'spy_mission' | 'escorting' | 'engaged';
}

export interface NavalFleet {
  id: string;
  name: string;
  ownerKingdomId: KingdomId;
  admiralId: string | null;
  locationNodeId: string;
  targetNodeId: string | null;
  routeNodeIds: string[];
  ships: NavalShip[];
  sailors: number;
  supplies: number;
  morale: number;
  mission: 'patrol' | 'transport' | 'port_spy' | 'blockade' | 'idle';
  etaTurns: number;
}

export interface PersonalSpyState {
  active: boolean;
  disguise: SpyDisguise;
  targetKingdomId: KingdomId;
  targetNodeId: string | null;
  suspicion: number; // 0..100
  status: SpyAlertStatus;
  observationsLogged: number;
  restrictedZoneWarnings: number;
}

export interface StrategyWorldState {
  mode: GamePlayMode;
  era: HistoricalEra;
  turn: number;
  playerKingdomId: KingdomId;
  treasury: number;
  foodReserve: number;
  horsesReserve: number;
  ironReserve: number;
  kingdoms: Record<KingdomId, KingdomState>;
  territories: Record<string, TerritoryState>;
  relations: Record<KingdomId, DiplomaticRelation>;
  armies: ArmyDivision[];
  commanders: CommanderDef[];
  wars: WarConflict[];
  pendingConquest: CapturedPrisonerPool | null;
  lastEventLog: string[];
  // Extended Ultimate Master Prompt systems (hydrated automatically via ensureExtendedStrategyState)
  spies?: SpyAgent[];
  intelReports?: IntelReport[];
  enemySpies?: EnemySpyEvent[];
  counterIntelOfficers?: CounterIntelOfficer[];
  hqSecurityLevel?: number; // 0..100
  generalOrders?: GeneralOrder[];
  fleets?: NavalFleet[];
  personalSpy?: PersonalSpyState;
  navalIntel?: Record<string, { lastScoutedTurn: number; shipsSeen: number; portDefenses: string; ownerId: KingdomId }>;
  // Additive Territory Capture, Subhedar Management & Personal Visit persistence
  subhedars?: SubhedarDef[];
  subhedarAssignments?: Record<string, string>; // nodeId -> subhedarId
  capturedHistory?: CapturedTerritoryRecord[];
  currentVisitedNodeId?: string | null;
  visitedNodes?: string[];
}

export interface SubhedarPortraitSpec {
  skinTone: string;
  turbanColor: string;
  robeColor: string;
  accentColor: string;
  hasFullBeard: boolean;
  hasTilak: boolean;
}

export interface SubhedarDef {
  id: string;
  name: string;
  title: string;
  adminSkill: number; // 1..10
  defenseSkill: number; // 1..10
  developmentSkill: number; // 1..10
  loyalty: number; // 0..100
  portrait: SubhedarPortraitSpec;
  bio: string;
}

export interface CapturedTerritoryRecord {
  nodeId: string;
  previousOwnerId: KingdomId;
  capturedTurn: number;
  method: 'initial' | 'battle' | 'order' | 'mission';
  capturedBy: string;
}

export type TerritoryTravelMethod =
  | 'walk'
  | 'horse'
  | 'royal_army'
  | 'ship_gurab'
  | 'ship_phatemar'
  | 'ship_merchant'
  | 'ship_machwa'
  | 'ship_wooden';

export type TerritoryLandmarkFocus = 'fort' | 'village' | 'port' | 'admin';

export interface VisitTerritoryLaunchPlan {
  targetNodeId: string;
  targetName: string;
  hubRegionId: RegionId;
  mode: 'land' | 'sea';
  method: TerritoryTravelMethod;
  landmarkFocus: TerritoryLandmarkFocus;
  routeNames: string[];
  subhedarName: string | null;
  shipClass?: ShipClass;
}
