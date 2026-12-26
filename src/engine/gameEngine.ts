import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEngine';
import { HISTORICAL_PERSONALITIES, HISTORICAL_SHIVAJI_DEFAULT } from '../data/characters';
import {
  analyzeNavigationRoute,
  computeWalkableRoute,
  LOCATIONS_DATABASE,
  OPEN_WORLD_HUBS,
  WORLD_MAX_X,
  WORLD_MAX_Z,
  WORLD_MIN_X,
  WORLD_MIN_Z,
  WorldLocationEntry,
} from '../data/locationsDb';
import { getVillageNpcsForRegion, SIDE_MISSIONS, SideMissionDef, VillageNpcDef } from '../data/villages';
import { REGIONS, RegionConfig } from '../data/worldLocations';
import {
  ActiveStrategicBattleSpec,
  CharacterCustomization,
  Difficulty,
  GraphicsQuality,
  HorseCustomization,
  HudState,
  IntelCategory,
  KingdomId,
  Language,
  MissionDef,
  NavInstructionType,
  PlayerRole,
  RegionId,
  SavedPositionState,
  ShipClass,
  SpyAlertStatus,
  SpyDisguise,
  WeaponType,
  WeatherType,
} from '../types/game';
import { SHIP_CLASS_SPECS, SPY_DISGUISES } from '../data/intelligence';
import { buildProceduralBoat, BuiltBoat } from './boatBuilder';
import { buildCharacterRig, CharacterAnimState, CharacterRig, poseCharacterRig } from './characterBuilder';
import { buildHorseRig, HorseRig, poseHorseRig } from './horseBuilder';
import { configureRendererAndEnv } from './materials';
import { buildWorldRegion, BuiltWorld, getGroundHeight, getOpenWorldGroundHeight } from './worldBuilder';

export type EngineMode = 'menu_backdrop' | 'open_world' | 'campaign' | 'horse_riding' | 'weapon_training';

export type EnemyCategory = 'basic' | 'armoured' | 'spearman' | 'archer' | 'elite' | 'commander';

interface EnemyEntity {
  id: string;
  name: string;
  category: EnemyCategory;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  homeX: number;
  homeZ: number;
  patrolAngle: number;
  state: 'patrol' | 'chase' | 'windup' | 'attack' | 'block' | 'retreat' | 'stagger' | 'defeated';
  stateTimer: number;
  attackCooldown: number;
  defeatedTimer: number;
  weapon: WeaponType;
  hitFlash: number;
  sideMissionId?: string;
}

interface HorseEntity {
  id: string;
  rig: HorseRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  vy: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  gait: 'stand' | 'walk' | 'trot' | 'gallop' | 'reverse';
  steer: number;
  hoofTimer: number;
}

interface ArrowProjectile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fromPlayer: boolean;
  damage: number;
  life: number;
}

interface NpcEntity {
  id: string;
  name: string;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  patrolRadius: number;
  activity: VillageNpcDef['activity'] | 'historical';
  phaseOffset: number;
  isVillageNpc: boolean;
}

interface FriendlyTroopEntity {
  id: string;
  name: string;
  isAlly: boolean;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  formationOffsetX: number;
  formationOffsetZ: number;
  weapon: WeaponType;
  attackCooldown: number;
  state: 'follow' | 'engage' | 'defeated';
}

interface BoatEntity {
  id: string;
  name: string;
  shipClass: ShipClass;
  built: BuiltBoat;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  anchored: boolean;
  phaseOffset: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudState) => void;
  onInteractNpc: (npcId: string) => void;
  onInspectBoard: (boardId: string) => void;
  onCollectItem: (itemId: string, title: string) => void;
  onEnemyDefeated: () => void;
  onDistanceRidden: (meters: number) => void;
  onMissionComplete: (mission: MissionDef) => void;
  onMissionFailed: (mission: MissionDef, reason: string) => void;
  onSideMissionComplete?: (mission: SideMissionDef) => void;
  onDiscoverLocation?: (loc: WorldLocationEntry) => void;
  onToastMessage?: (msg: string) => void;
  onPauseRequest: () => void;
  onContextLostChange?: (lost: boolean) => void;
  onSaveSnapshot?: (snap: SavedPositionState & { weapon: WeaponType }) => void;
  onStrategicBattleFinished?: (spec: ActiveStrategicBattleSpec, won: boolean) => void;
  onSpyObservation?: (obs: {
    kingdomId: KingdomId;
    nodeId?: string | null;
    category: IntelCategory;
    detail: string;
    disguise: SpyDisguise;
  }) => void;
  onSpyStatusChange?: (status: { suspicion: number; alert: SpyAlertStatus }) => void;
}

const WEAPON_STATS: Record<
  WeaponType,
  { damage: number; heavyMult: number; range: number; speed: number; staminaCost: number }
> = {
  sword_shield: { damage: 26, heavyMult: 1.75, range: 2.8, speed: 0.42, staminaCost: 14 },
  heavy_sword: { damage: 36, heavyMult: 1.9, range: 3.1, speed: 0.58, staminaCost: 22 },
  spear: { damage: 28, heavyMult: 1.65, range: 3.8, speed: 0.48, staminaCost: 16 },
  bow: { damage: 30, heavyMult: 1.5, range: 28, speed: 0.52, staminaCost: 12 },
  unarmed: { damage: 18, heavyMult: 1.6, range: 2.2, speed: 0.3, staminaCost: 9 },
};

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camFwd = new THREE.Vector3();

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private maxAnisotropy = 4;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private paused = false;

  private mode: EngineMode = 'menu_backdrop';
  private language: Language = 'en';
  private difficulty: Difficulty = 'normal';
  private cameraSensitivity = 1.0;

  private currentRegion: RegionConfig = REGIONS.raigad;
  private activeMission: MissionDef | null = null;
  private builtWorld: BuiltWorld | null = null;

  // Player state
  private playerConfig: CharacterCustomization = HISTORICAL_SHIVAJI_DEFAULT;
  private horseConfig: HorseCustomization = {
    coat: 'royal_white',
    saddle: 'royal_velvet',
    saddleColor: '#B83D1B',
    decorativePlume: true,
    chamfronArmour: true,
  };
  private playerRig!: CharacterRig;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 22;
  private playerVy = 0;
  private playerYaw = Math.PI;
  private playerHp = 100;
  private playerMaxHp = 100;
  private playerStamina = 100;
  private playerMaxStamina = 100;
  private playerWeapon: WeaponType = 'sword_shield';
  private isGrounded = true;
  private isClimbing = false;
  private isBlocking = false;
  private blockStartTime = 0;
  private actionType: 'none' | 'attack_light' | 'attack_heavy' | 'roll' | 'special' = 'none';
  private actionTimer = 0;
  private actionDuration = 0.4;
  private actionHitDealt = false;
  private comboCount = 0;
  private comboResetTimer = 0;
  private invulnTimer = 0;
  private combatFeedback: string | null = null;
  private feedbackTimer = 0;

  // Camera state
  private camYaw = 0;
  private camPitch = 0.34;
  private camDistancePreset = 1; // 0=close, 1=normal, 2=wide
  private camCurrentDist = 6.2;
  private camLookTarget = new THREE.Vector3();
  private isDraggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private screenShake = 0;

  // Input state
  private keys: Record<string, boolean> = {};
  private joystickX = 0;
  private joystickY = 0;
  private virtualBlock = false;
  private virtualSprint = false;

  // World entities
  private horses: HorseEntity[] = [];
  private mountedHorse: HorseEntity | null = null;
  private enemies: EnemyEntity[] = [];
  private npcs: NpcEntity[] = [];
  private arrows: ArrowProjectile[] = [];
  private lockedEnemyId: string | null = null;
  private collectedIds: string[] = [];

  // Mission tracking
  private missionProgress: Record<string, number> = {};
  private missionTimer: number | null = null;
  private stealthAlert = 0;
  private missionFinished = false;
  private dayCycleOffset = 0;
  private currentWeather: WeatherType = 'golden';
  private hudEmitAccum = 0;
  private saveSnapshotAccum = 0;
  private riddenDistAccum = 0;

  // Smart Location Navigation & 3D Google Maps Road Arrows state
  private navDest: WorldLocationEntry | null = null;
  private navRoutePoints: { x: number; z: number }[] = [];
  private navWaypointIndex = 0;
  private navArrived = false;
  private navRecalcTimer = 0;
  private navReroutedTimer = 0;
  private navTurnInstruction: NavInstructionType = 'straight';
  private navRemainingDist = 0;
  private navEtaSec = 0;
  private lastPlayerMoveSpeed = 5.4;
  private navRoadArrows: THREE.Mesh[] = [];
  private navArrowGeo: THREE.BufferGeometry | null = null;
  private navArrowSaffronMat: THREE.MeshStandardMaterial | null = null;
  private navArrowGoldMat: THREE.MeshStandardMaterial | null = null;
  private navArrowSeaMat: THREE.MeshStandardMaterial | null = null;
  private floatingNavChevron: THREE.Mesh | null = null;
  private navMode: 'land' | 'sea' = 'land';

  // Friendly & Independent Allied 3D Squads + Strategic Battle state
  private friendlyTroops: FriendlyTroopEntity[] = [];
  private activeStrategicBattle: ActiveStrategicBattleSpec | null = null;
  private battleSupplyLevel = 90;
  private battleMorale = 88;
  private battleFinished = false;

  // Village Side Mission & Open-World Chunk Streaming state
  private activeSideMissionId: string | null = null;
  private activeSideProgress = 0;
  private completedSideMissions: string[] = [];
  private spawnedHubs = new Set<RegionId>();
  private discoveredLocations: string[] = [];
  private discoveryCheckTimer = 0;

  // Role Switcher, Personal Spy Mode & Naval Sailing state
  private activeRole: PlayerRole = 'warrior';
  private spyDisguise: SpyDisguise = 'traveller';
  private spySuspicion = 0;
  private spyStatus: SpyAlertStatus = 'hidden';
  private spyTargetKingdomId: KingdomId = 'bijapur';
  private spyStatusEmitTimer = 0;
  private spyObserveCooldown = 0;
  private boats: BoatEntity[] = [];
  private activeBoat: BoatEntity | null = null;
  private windAngleRad = Math.PI * 0.35;

  constructor(container: HTMLElement, callbacks: EngineCallbacks, quality: GraphicsQuality = 'high') {
    this.container = container;
    this.callbacks = callbacks;

    const setup = configureRendererAndEnv(container, quality);
    this.renderer = setup.renderer;
    this.scene = setup.scene;
    this.isSoftwareGl = setup.isSoftwareGl;
    this.maxAnisotropy = setup.maxAnisotropy;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(56, w / h, 0.15, 280);

    this.setupLights();
    this.setupNavigationVisuals();
    this.bindEvents();
    this.loadMenuBackdrop();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.startLoop();
  }

  private setupNavigationVisuals(): void {
    // Ground-hugging beveled directional chevron shape in XZ plane pointing +Z
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.85);
    shape.lineTo(0.62, -0.35);
    shape.lineTo(0.24, -0.35);
    shape.lineTo(0.24, -0.82);
    shape.lineTo(-0.24, -0.82);
    shape.lineTo(-0.24, -0.35);
    shape.lineTo(-0.62, -0.35);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelSize: 0.03,
      bevelThickness: 0.03,
      bevelSegments: 2,
    });
    geo.rotateX(Math.PI / 2);
    this.navArrowGeo = geo;

    this.navArrowSaffronMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xd96b27,
      emissiveIntensity: 0.65,
      roughness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.navArrowGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd4a853,
      emissiveIntensity: 0.85,
      roughness: 0.28,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.navArrowSeaMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.78,
      roughness: 0.25,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(geo, this.navArrowSaffronMat);
      m.visible = false;
      m.renderOrder = 4;
      this.scene.add(m);
      this.navRoadArrows.push(m);
    }

    // Floating 3D Turn Chevron smoothly hovering ahead of player
    const floatMesh = new THREE.Mesh(geo, this.navArrowGoldMat);
    floatMesh.scale.set(0.75, 0.75, 0.75);
    floatMesh.visible = false;
    floatMesh.renderOrder = 5;
    this.scene.add(floatMesh);
    this.floatingNavChevron = floatMesh;
  }

  private setupLights(): void {
    this.hemiLight = new THREE.HemisphereLight(0xaad2f5, 0x5c4732, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe7c2, 1.85);
    this.sunLight.position.set(35, 52, 28);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    const d = 42;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 135;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x88b4e8, 0.45);
    this.rimLight.position.set(-30, 24, -35);
    this.scene.add(this.rimLight);
  }

  private applyAtmosphere(weather: WeatherType): void {
    this.currentWeather = weather;
    if (weather === 'golden') {
      const sky = 0xd99252;
      this.scene.background = new THREE.Color(sky);
      this.scene.fog = new THREE.FogExp2(sky, 0.0075);
      this.sunLight.color.setHex(0xffc785);
      this.sunLight.intensity = 1.9;
      this.sunLight.position.set(45, 28, 32);
      this.hemiLight.intensity = 0.7;
    } else if (weather === 'mist') {
      const sky = 0x9fb0be;
      this.scene.background = new THREE.Color(sky);
      this.scene.fog = new THREE.FogExp2(sky, 0.013);
      this.sunLight.color.setHex(0xfff0dd);
      this.sunLight.intensity = 1.4;
      this.hemiLight.intensity = 0.85;
    } else if (weather === 'monsoon') {
      const sky = 0x526373;
      this.scene.background = new THREE.Color(sky);
      this.scene.fog = new THREE.FogExp2(sky, 0.015);
      this.sunLight.color.setHex(0xc8d8e8);
      this.sunLight.intensity = 1.05;
      this.hemiLight.intensity = 0.72;
    } else if (weather === 'night') {
      const sky = 0x101829;
      this.scene.background = new THREE.Color(sky);
      this.scene.fog = new THREE.FogExp2(sky, 0.012);
      this.sunLight.color.setHex(0x8daee0);
      this.sunLight.intensity = 0.85;
      this.hemiLight.intensity = 0.45;
    } else {
      const sky = 0x7db3db;
      this.scene.background = new THREE.Color(sky);
      this.scene.fog = new THREE.FogExp2(sky, 0.0065);
      this.sunLight.color.setHex(0xfff1d6);
      this.sunLight.intensity = 1.85;
      this.hemiLight.intensity = 0.78;
    }
  }

  public setSettings(
    language: Language,
    difficulty: Difficulty,
    cameraSensitivity: number,
    collectedIds: string[],
    completedSideMissions: string[] = [],
    discoveredLocations: string[] = []
  ): void {
    this.language = language;
    this.difficulty = difficulty;
    this.cameraSensitivity = cameraSensitivity;
    this.collectedIds = collectedIds;
    this.completedSideMissions = completedSideMissions;
    this.discoveredLocations = discoveredLocations;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public loadMenuBackdrop(): void {
    this.mode = 'menu_backdrop';
    this.paused = false;
    this.clearDynamicEntities();
    this.currentRegion = REGIONS.raigad;
    this.rebuildWorld(this.currentRegion, 'golden');
  }

  public getSaveSnapshot(): (SavedPositionState & { weapon: WeaponType }) | null {
    if (this.mode === 'menu_backdrop') return null;
    const mappedMode: SavedPositionState['lastPlayedMode'] =
      this.mode === 'campaign'
        ? 'campaign'
        : this.mode === 'weapon_training'
        ? 'training'
        : this.mode === 'horse_riding'
        ? 'horse_riding'
        : 'open_world';
    return {
      lastPlayedRegion: this.currentRegion.id,
      lastPlayedMode: mappedMode,
      playerX: this.playerX,
      playerY: this.playerY,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      playerHp: Math.max(10, Math.round(this.playerHp)),
      playerStamina: Math.max(10, Math.round(this.playerStamina)),
      isMounted: Boolean(this.mountedHorse),
      navDestId: this.navDest ? this.navDest.id : null,
      weapon: this.playerWeapon,
    };
  }

  public startSession(options: {
    mode: EngineMode;
    regionId: RegionId;
    playerConfig: CharacterCustomization;
    horseConfig: HorseCustomization;
    mission?: MissionDef | null;
    collectedIds: string[];
    spawnAtTrailhead?: boolean;
    selectedWeapon?: WeaponType;
    resumePosition?: SavedPositionState | null;
  }): void {
    this.mode = options.mode;
    this.paused = false;
    this.missionFinished = false;
    this.activeStrategicBattle = null;
    this.battleFinished = false;
    this.playerConfig = options.playerConfig;
    this.horseConfig = options.horseConfig;
    this.collectedIds = options.collectedIds;
    this.activeMission = options.mission || null;
    this.currentRegion = REGIONS[options.regionId] || REGIONS.rajgad;

    this.clearDynamicEntities();
    this.cancelNavigation();
    this.activeSideMissionId = null;
    this.activeSideProgress = 0;
    const weather = options.mission?.weather || this.currentRegion.defaultWeather;
    this.rebuildWorld(this.currentRegion, weather);

    const hub = OPEN_WORLD_HUBS[this.currentRegion.id] || OPEN_WORLD_HUBS.rajgad;

    // Build Player with saved or default weapon
    this.playerWeapon = options.selectedWeapon || 'sword_shield';
    this.playerRig = buildCharacterRig(this.playerConfig, this.playerWeapon, false);
    this.scene.add(this.playerRig.root);

    const rp = options.resumePosition;
    if (rp && !options.mission && options.mode === 'open_world') {
      this.playerX = rp.playerX;
      this.playerZ = rp.playerZ;
      this.playerYaw = rp.playerYaw;
      this.playerY = getOpenWorldGroundHeight(this.playerX, this.playerZ);
    } else if (options.mode === 'open_world') {
      this.playerX = hub.village.x;
      this.playerZ = hub.village.z;
      this.playerYaw = Math.PI;
      this.playerY = getOpenWorldGroundHeight(this.playerX, this.playerZ);
    } else if (options.mode === 'horse_riding') {
      this.playerX = hub.stable.x;
      this.playerZ = hub.stable.z;
      this.playerYaw = Math.PI;
      this.playerY = getOpenWorldGroundHeight(this.playerX, this.playerZ);
    } else if (this.currentRegion.id === 'sindhudurg') {
      this.playerX = hub.fort.x + hub.fort.radius + 9;
      this.playerZ = hub.fort.z;
      this.playerYaw = -Math.PI / 2;
      this.playerY = getOpenWorldGroundHeight(this.playerX, this.playerZ);
    } else {
      this.playerX = hub.fort.x;
      this.playerZ = hub.fort.z + hub.fort.radius + 9;
      this.playerYaw = Math.PI;
      this.playerY = getOpenWorldGroundHeight(this.playerX, this.playerZ);
    }
    this.playerVy = 0;
    this.playerHp = rp && !options.mission ? Math.max(25, Math.min(100, rp.playerHp)) : 100;
    this.playerMaxHp = 100;
    this.playerStamina = rp && !options.mission ? Math.max(25, Math.min(100, rp.playerStamina)) : 100;
    this.playerMaxStamina = 100;
    this.isGrounded = true;
    this.isClimbing = false;
    this.isBlocking = false;
    this.actionType = 'none';
    this.lockedEnemyId = null;
    this.stealthAlert = 0;
    this.comboCount = 0;
    this.camYaw = 0;
    this.camPitch = 0.32;
    this.saveSnapshotAccum = 0;

    // Stream continuous chunks around spawn and populate loaded hubs
    this.builtWorld?.updateChunks(this.playerX, this.playerZ, (rid) => this.onHubStreamedIn(rid));

    // Spawn Mountable Horses
    const allowHorse = options.mission ? options.mission.allowHorse : true;
    if (allowHorse || options.mode === 'horse_riding') {
      this.spawnHorse('primary_warhorse', hub.stable.x, hub.stable.z, this.horseConfig);
      this.spawnHorse(
        'patrol_horse',
        options.mode === 'open_world' ? hub.village.x + 5 : this.playerX + 4,
        options.mode === 'open_world' ? hub.village.z + 2 : this.playerZ - 2,
        {
          coat: 'bhimthadi_bay',
          saddle: 'maratha_leather',
          saddleColor: '#8B3318',
          decorativePlume: false,
          chamfronArmour: false,
        }
      );
    }

    // Spawn coastal boats & ships around Sindhudurg Sea Fort waters
    this.spawnCoastalBoats();

    // If Horse Riding mode or resumed mounted, mount cleanly
    if (options.mode === 'horse_riding' && this.horses.length > 0) {
      this.mountHorse(this.horses[0]);
    } else if (rp?.isMounted && !options.mission && this.horses.length > 0) {
      const h = this.horses[0];
      h.x = this.playerX;
      h.z = this.playerZ;
      h.y = this.playerY;
      h.yaw = this.playerYaw;
      this.mountHorse(h);
    }

    // Restore active navigation destination if saved on account
    if (rp?.navDestId && !options.mission) {
      const savedDest = LOCATIONS_DATABASE.find((l) => l.id === rp.navDestId);
      if (savedDest) {
        this.startNavigation(savedDest, false);
      }
    }

    // Mission initialization
    this.missionProgress = {};
    if (this.activeMission) {
      this.activeMission.objectives.forEach((o) => {
        this.missionProgress[o.id] = 0;
      });
      this.missionTimer = this.activeMission.timeLimitSec || null;
      this.spawnEnemies(
        this.activeMission.enemyCount,
        Boolean(this.activeMission.hasBoss),
        this.activeMission.bossName || 'Commander'
      );
    } else if (options.mode === 'weapon_training') {
      this.missionTimer = null;
      this.spawnEnemies(5, false, '');
    } else {
      this.missionTimer = null;
    }

    this.emitHud();
  }

  public deployEscortSquad(friendlyCount: number, alliedCount: number, alliedColor = '#1F7A8C'): void {
    this.friendlyTroops.forEach((f) => this.scene.remove(f.rig.root));
    this.friendlyTroops = [];

    const totalF = Math.min(8, Math.max(0, friendlyCount));
    const totalA = Math.min(6, Math.max(0, alliedCount));

    for (let i = 0; i < totalF; i++) {
      const side = (i % 2 === 0 ? -1 : 1) * (1.8 + Math.floor(i / 2) * 1.6);
      const back = -2.2 - Math.floor(i / 2) * 1.8;
      const weapon: WeaponType = i % 3 === 1 ? 'spear' : 'sword_shield';
      const cfg: CharacterCustomization = {
        ...HISTORICAL_SHIVAJI_DEFAULT,
        id: `friendly_${i}`,
        name: `Mavala Soldier ${i + 1}`,
        category: 'mavala',
        isHistoricalDefault: false,
        outfitStyle: 'light_armour',
        primaryColor: '#8B3A1E',
        secondaryColor: '#D96B27',
        turbanStyle: 'mavala_pheta',
        turbanColor: '#D96B27',
        turbanDecoration: false,
        neckAccessory: 'none',
      };
      const rig = buildCharacterRig(cfg, weapon, false);
      const fx = this.playerX + side;
      const fz = this.playerZ + back;
      const fy = getOpenWorldGroundHeight(fx, fz);
      rig.root.position.set(fx, fy, fz);
      this.scene.add(rig.root);
      this.friendlyTroops.push({
        id: `friendly_${i}`,
        name: 'Swarajya Mavala',
        isAlly: false,
        rig,
        x: fx,
        y: fy,
        z: fz,
        yaw: this.playerYaw,
        hp: 105,
        maxHp: 105,
        formationOffsetX: side,
        formationOffsetZ: back,
        weapon,
        attackCooldown: 0.4,
        state: 'follow',
      });
    }

    for (let i = 0; i < totalA; i++) {
      const side = (i % 2 === 0 ? -1 : 1) * (3.8 + Math.floor(i / 2) * 1.7);
      const back = -3.8 - Math.floor(i / 2) * 1.8;
      const cfg: CharacterCustomization = {
        ...HISTORICAL_SHIVAJI_DEFAULT,
        id: `ally_${i}`,
        name: `Allied Soldier ${i + 1}`,
        category: 'mavala',
        isHistoricalDefault: false,
        outfitStyle: 'heavy_armour',
        primaryColor: alliedColor,
        secondaryColor: '#D4A853',
        turbanStyle: 'puneri_pagdi',
        turbanColor: alliedColor,
        turbanDecoration: false,
        neckAccessory: 'none',
      };
      const rig = buildCharacterRig(cfg, 'sword_shield', false);
      const ax = this.playerX + side;
      const az = this.playerZ + back;
      const ay = getOpenWorldGroundHeight(ax, az);
      rig.root.position.set(ax, ay, az);
      this.scene.add(rig.root);
      this.friendlyTroops.push({
        id: `ally_${i}`,
        name: 'Allied Expeditionary',
        isAlly: true,
        rig,
        x: ax,
        y: ay,
        z: az,
        yaw: this.playerYaw,
        hp: 110,
        maxHp: 110,
        formationOffsetX: side,
        formationOffsetZ: back,
        weapon: 'sword_shield',
        attackCooldown: 0.4,
        state: 'follow',
      });
    }
    this.emitHud();
  }

  public startStrategicBattle(options: {
    spec: ActiveStrategicBattleSpec;
    playerConfig: CharacterCustomization;
    horseConfig: HorseCustomization;
    selectedWeapon: WeaponType;
    alliedColor?: string;
  }): void {
    const { spec } = options;
    this.startSession({
      mode: 'open_world',
      regionId: spec.linkedHubId,
      playerConfig: options.playerConfig,
      horseConfig: options.horseConfig,
      collectedIds: this.collectedIds,
      selectedWeapon: options.selectedWeapon,
      resumePosition: null,
    });

    const hub = OPEN_WORLD_HUBS[spec.linkedHubId] || OPEN_WORLD_HUBS.pratapgad;
    this.playerX = hub.fort.x;
    this.playerZ = hub.fort.z + hub.fort.radius + 14;
    this.playerYaw = Math.PI;
    this.playerY = getOpenWorldGroundHeight(this.playerX, this.playerZ);
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.builtWorld?.updateChunks(this.playerX, this.playerZ, (rid) => this.onHubStreamedIn(rid));

    this.applyAtmosphere(spec.weather);
    this.activeStrategicBattle = spec;
    this.battleSupplyLevel = 92;
    this.battleMorale = 88;
    this.battleFinished = false;

    const enemyCount = Math.max(5, Math.min(11, Math.round(spec.enemyPower / 95)));
    this.spawnEnemies(enemyCount, true, `${spec.defenderKingdomId.toUpperCase()} Commander`);
    const friendlyN = Math.max(3, Math.min(7, Math.round(spec.playerPower / 180)));
    const alliedN = spec.alliedPower > 0 ? Math.max(2, Math.min(5, Math.round(spec.alliedPower / 180))) : 0;
    this.deployEscortSquad(friendlyN, alliedN, options.alliedColor || '#1F7A8C');
    this.combatFeedback = spec.isSiege ? 'Fort Siege Commenced!' : 'Field Battle Commenced!';
    this.feedbackTimer = 2.4;
    this.emitHud();
  }

  private onHubStreamedIn(regionId: RegionId): void {
    if (this.spawnedHubs.has(regionId)) return;
    this.spawnedHubs.add(regionId);
    const region = REGIONS[regionId];
    if (!region) return;

    this.spawnNpcForRegion(region);
    this.spawnVillageNpcs(region);

    const hub = OPEN_WORLD_HUBS[regionId];
    if (this.mode === 'open_world' && hub && !this.activeStrategicBattle) {
      // Ensure each village stable has a mountable horse if none nearby
      if (!this.horses.some((h) => Math.hypot(h.x - hub.stable.x, h.z - hub.stable.z) < 6)) {
        this.spawnHorse(`horse_${regionId}`, hub.stable.x, hub.stable.z, {
          coat: 'kathiawari_chestnut',
          saddle: 'maratha_leather',
          saddleColor: '#8B3318',
          decorativePlume: false,
          chamfronArmour: false,
        });
      }
      // Spawn 2 fort-approach sentries outside the gate (clear of the peaceful village)
      this.spawnHubSentries(regionId, hub.fort.x, hub.fort.z, hub.fort.radius);
    }
  }

  private clearDynamicEntities(): void {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
    }
    this.spawnedHubs.clear();
    this.mountedHorse = null;
    this.horses.forEach((h) => this.scene.remove(h.rig.root));
    this.horses = [];
    this.enemies.forEach((e) => this.scene.remove(e.rig.root));
    this.enemies = [];
    this.friendlyTroops.forEach((f) => this.scene.remove(f.rig.root));
    this.friendlyTroops = [];
    this.npcs.forEach((n) => this.scene.remove(n.rig.root));
    this.npcs = [];
    this.arrows.forEach((a) => this.scene.remove(a.mesh));
    this.arrows = [];
    this.activeBoat = null;
    this.boats.forEach((b) => this.scene.remove(b.built.group));
    this.boats = [];
  }

  private getEffectivePlayerConfig(): CharacterCustomization {
    if (this.activeRole !== 'spy' || this.spyDisguise === 'none') {
      return this.playerConfig;
    }
    const preset = SPY_DISGUISES[this.spyDisguise];
    return {
      ...this.playerConfig,
      outfitStyle:
        this.spyDisguise === 'royal_envoy'
          ? 'royal_angarkha'
          : this.spyDisguise === 'civilian' || this.spyDisguise === 'traveller'
          ? 'warrior_bandi'
          : 'light_armour',
      primaryColor: preset.primaryColor,
      secondaryColor: preset.secondaryColor,
      turbanColor: preset.turbanColor,
      accentColor: preset.accentColor,
      turbanDecoration: this.spyDisguise === 'royal_envoy',
      neckAccessory: this.spyDisguise === 'royal_envoy' ? 'pearl_mala' : 'none',
    };
  }

  private rebuildPlayerRigVisual(): void {
    if (!this.playerRig || !this.scene) return;
    this.scene.remove(this.playerRig.root);
    const visualWeapon: WeaponType =
      this.activeRole === 'spy' && this.spyDisguise !== 'none' ? 'unarmed' : this.playerWeapon;
    this.playerRig = buildCharacterRig(this.getEffectivePlayerConfig(), visualWeapon, false);
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.root);
  }

  public setRole(role: PlayerRole): void {
    this.activeRole = role;
    if (role !== 'spy') {
      this.spySuspicion = Math.max(0, this.spySuspicion - 35);
      this.spyStatus = 'hidden';
    }
    this.rebuildPlayerRigVisual();
    this.combatFeedback =
      role === 'spy'
        ? `Personal Spy Mode (${SPY_DISGUISES[this.spyDisguise].name.en})`
        : role === 'naval_explorer'
        ? 'Naval Explorer Mode'
        : role === 'commander'
        ? 'Supreme Commander Mode'
        : 'Warrior Mode';
    this.feedbackTimer = 2.0;
    this.emitHud();
  }

  public setSpyDisguise(disguise: SpyDisguise, targetKingdomId?: KingdomId): void {
    this.spyDisguise = disguise;
    if (targetKingdomId) this.spyTargetKingdomId = targetKingdomId;
    if (this.activeRole === 'spy') {
      this.spySuspicion = Math.max(0, this.spySuspicion - 18);
      this.rebuildPlayerRigVisual();
      this.combatFeedback = `Disguise: ${SPY_DISGUISES[disguise].name.en}`;
      this.feedbackTimer = 1.8;
    }
    this.emitHud();
  }

  public observeSpyIntel(): void {
    if (this.spyObserveCooldown > 0) {
      this.callbacks.onToastMessage?.('Wait a moment before recording another observation.');
      return;
    }
    this.spyObserveCooldown = 2.5;
    let category: IntelCategory = 'military';
    let detail = '';
    const nearbyEnemies = this.enemies.filter(
      (e) => e.state !== 'defeated' && Math.hypot(e.x - this.playerX, e.z - this.playerZ) < 28
    );
    const nearbyBoats = this.boats.filter(
      (b) => Math.hypot(b.x - this.playerX, b.z - this.playerZ) < 42
    );
    const nearbyNpcs = this.npcs.filter(
      (n) => Math.hypot(n.x - this.playerX, n.z - this.playerZ) < 16
    );
    const hub = OPEN_WORLD_HUBS[this.currentRegion.id];
    const nearFort = hub && Math.hypot(this.playerX - hub.fort.x, this.playerZ - hub.fort.z) < hub.fort.radius + 24;

    if (this.activeBoat || nearbyBoats.length > 0) {
      category = 'naval';
      detail = `Observed ${Math.max(1, nearbyBoats.length)} coastal vessels, harbor approaches & sea fort watch near ${this.currentRegion.name.en}.`;
    } else if (nearbyEnemies.length > 0) {
      category = 'military';
      detail = `Personally counted ${nearbyEnemies.length} armed sentries & patrol routes around ${this.currentRegion.name.en}.`;
      this.spySuspicion = Math.min(100, this.spySuspicion + 10);
    } else if (nearFort) {
      category = 'fortification';
      detail = `Mapped outer bastions, gate approach & garrison watchtowers at ${this.currentRegion.name.en}.`;
      this.spySuspicion = Math.min(100, this.spySuspicion + 7);
    } else if (nearbyNpcs.length > 0) {
      category = 'economic';
      detail = `Overheard market traders & locals near ${this.currentRegion.name.en} discussing grain taxes and supply caravans.`;
    } else {
      category = 'political';
      detail = `Surveyed regional roads & courier traffic passing through ${this.currentRegion.name.en}.`;
    }

    soundEngine.playClick();
    this.combatFeedback = `Intel Recorded: ${category.toUpperCase()}`;
    this.feedbackTimer = 2.2;
    this.callbacks.onSpyObservation?.({
      kingdomId: this.spyTargetKingdomId,
      nodeId: `sc_${this.currentRegion.id}`,
      category,
      detail,
      disguise: this.spyDisguise,
    });
    this.emitHud();
  }

  private spawnCoastalBoats(): void {
    const sind = OPEN_WORLD_HUBS.sindhudurg;
    const specs: { id: string; name: string; shipClass: ShipClass; dx: number; dz: number }[] = [
      { id: 'boat_skiff', name: 'Malvan Wooden Boat', shipClass: 'wooden_boat', dx: 42, dz: -18 },
      { id: 'boat_machwa', name: 'Konkan Fishing Machwa', shipClass: 'fishing_boat', dx: 36, dz: 14 },
      { id: 'boat_phatemar', name: 'Sahyadri Phatemar', shipClass: 'sailing_vessel', dx: -44, dz: 12 },
      { id: 'boat_gurab', name: 'Bhavani Maratha Gurab', shipClass: 'maratha_gurab', dx: -52, dz: -24 },
    ];
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const built = buildProceduralBoat(s.shipClass);
      const bx = sind.fort.x + s.dx;
      const bz = sind.fort.z + s.dz;
      built.group.position.set(bx, -0.25, bz);
      this.scene.add(built.group);
      this.boats.push({
        id: s.id,
        name: s.name,
        shipClass: s.shipClass,
        built,
        x: bx,
        y: -0.25,
        z: bz,
        yaw: i % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.4,
        speed: 0,
        anchored: true,
        phaseOffset: i * 1.4,
      });
    }
  }

  public launchNavalSailing(shipClass: ShipClass = 'maratha_gurab'): void {
    if (this.mountedHorse) this.dismountHorse();
    this.activeRole = 'naval_explorer';
    this.currentRegion = REGIONS.sindhudurg;
    this.builtWorld?.updateChunks(OPEN_WORLD_HUBS.sindhudurg.fort.x - 42, OPEN_WORLD_HUBS.sindhudurg.fort.z + 10, (rid) =>
      this.onHubStreamedIn(rid)
    );
    let target = this.boats.find((b) => b.shipClass === shipClass);
    if (!target) {
      const built = buildProceduralBoat(shipClass);
      const sind = OPEN_WORLD_HUBS.sindhudurg;
      const bx = sind.fort.x - 56;
      const bz = sind.fort.z + 24;
      built.group.position.set(bx, -0.25, bz);
      this.scene.add(built.group);
      target = {
        id: `boat_launch_${Date.now()}`,
        name: SHIP_CLASS_SPECS[shipClass].name.en,
        shipClass,
        built,
        x: bx,
        y: -0.25,
        z: bz,
        yaw: -Math.PI * 0.5,
        speed: 0,
        anchored: false,
        phaseOffset: 0.7,
      };
      this.boats.push(target);
    }
    this.boardBoat(target);
    this.navMode = 'sea';
    this.combatFeedback = `Sailing ${target.name} · Arabian Sea`;
    this.feedbackTimer = 2.4;
    this.emitHud();
  }

  public boardBoat(boat: BoatEntity): void {
    if (this.mountedHorse) this.dismountHorse();
    this.activeBoat = boat;
    boat.anchored = false;
    this.playerX = boat.x;
    this.playerZ = boat.z;
    this.playerY = boat.y + 1.25;
    this.playerYaw = boat.yaw;
    this.navMode = 'sea';
    soundEngine.playClick();
    this.combatFeedback = `Boarded ${boat.name}`;
    this.feedbackTimer = 1.6;
  }

  public disembarkBoat(): void {
    if (!this.activeBoat) return;
    const b = this.activeBoat;
    b.speed = 0;
    b.anchored = true;
    const sind = OPEN_WORLD_HUBS.sindhudurg;
    // Place safely on nearest dry shore or pier around Sindhudurg village/fort
    const distFort = Math.hypot(b.x - sind.fort.x, b.z - sind.fort.z);
    if (distFort < 75) {
      this.playerX = sind.village.x - 6;
      this.playerZ = sind.village.z;
    } else {
      this.playerX = b.x + Math.cos(b.yaw) * 4;
      this.playerZ = b.z - Math.sin(b.yaw) * 4;
    }
    this.playerY = getOpenWorldGroundHeight(this.playerX, this.playerZ);
    this.activeBoat = null;
    this.navMode = 'land';
    this.combatFeedback = 'Docked & Disembarked';
    this.feedbackTimer = 1.4;
  }

  public toggleBoatAnchor(): void {
    if (!this.activeBoat) return;
    this.activeBoat.anchored = !this.activeBoat.anchored;
    if (this.activeBoat.anchored) this.activeBoat.speed = 0;
    this.combatFeedback = this.activeBoat.anchored ? 'Anchor Dropped' : 'Anchor Raised';
    this.feedbackTimer = 1.4;
    this.emitHud();
  }

  private rebuildWorld(region: RegionConfig, weather: WeatherType): void {
    if (this.builtWorld) {
      this.scene.remove(this.builtWorld.group);
      this.builtWorld.dispose();
      this.builtWorld = null;
    }
    this.builtWorld = buildWorldRegion(region, this.maxAnisotropy, this.collectedIds);
    this.scene.add(this.builtWorld.group);
    this.applyAtmosphere(weather);
  }

  private spawnNpcForRegion(region: RegionConfig): void {
    const person = HISTORICAL_PERSONALITIES.find((p) => p.id === region.npcId);
    if (!person) return;
    const hub = OPEN_WORLD_HUBS[region.id];

    const npcConfig: CharacterCustomization = {
      ...HISTORICAL_SHIVAJI_DEFAULT,
      id: person.id,
      name: person.name.en,
      outfitStyle: person.id === 'jijamata' ? 'royal_coronation' : person.id === 'tanaji' ? 'heavy_armour' : 'royal_angarkha',
      primaryColor: person.id === 'jijamata' ? '#F3ECE0' : person.id === 'moropant_pingle' ? '#E8DFCF' : '#4E392C',
      secondaryColor: person.accentColor,
      turbanStyle: person.id === 'jijamata' ? 'none' : 'royal_pagdi',
      turbanColor: person.accentColor,
      hairStyle: person.id === 'jijamata' ? 'tied_back' : 'medium',
      beardStyle: person.id === 'jijamata' ? 'clean_shaven' : 'medium_beard',
      moustacheStyle: person.id === 'jijamata' ? 'none' : 'royal_maratha',
      neckAccessory: person.id === 'jijamata' ? 'gold_kantha' : 'pearl_mala',
    };

    const rig = buildCharacterRig(npcConfig, person.id === 'jijamata' || person.id === 'moropant_pingle' ? 'unarmed' : 'sword_shield', false);
    const nx = hub.fort.x;
    const nz = hub.fort.z - 2;
    const ny = getOpenWorldGroundHeight(nx, nz);
    rig.root.position.set(nx, ny, nz);
    this.scene.add(rig.root);

    this.npcs.push({
      id: person.id,
      name: person.name[this.language] || person.name.en,
      rig,
      x: nx,
      y: ny,
      z: nz,
      yaw: 0,
      homeX: nx,
      homeZ: nz,
      patrolRadius: 0,
      activity: 'historical',
      phaseOffset: 0,
      isVillageNpc: false,
    });
  }

  private spawnVillageNpcs(region: RegionConfig): void {
    const defs = getVillageNpcsForRegion(region.id);
    defs.forEach((def, idx) => {
      const rolePrimary: Record<VillageNpcDef['role'], string> = {
        farmer: '#7D6A4E',
        woman: '#A8324B',
        child: '#C97B36',
        elder: '#EAE2D2',
        shopkeeper: '#C49A45',
        blacksmith: '#3C322C',
        village_leader: '#DFD2B8',
        maratha_soldier: '#5E2F1E',
        horse_rider: '#304363',
        messenger: '#D96B27',
      };
      const roleTurban: Record<VillageNpcDef['role'], CharacterCustomization['turbanStyle']> = {
        farmer: 'warrior_bandana',
        woman: 'none',
        child: 'none',
        elder: 'puneri_pagdi',
        shopkeeper: 'puneri_pagdi',
        blacksmith: 'warrior_bandana',
        village_leader: 'puneri_pagdi',
        maratha_soldier: 'mavala_pheta',
        horse_rider: 'mavala_pheta',
        messenger: 'mavala_pheta',
      };
      const cfg: CharacterCustomization = {
        ...HISTORICAL_SHIVAJI_DEFAULT,
        id: def.id,
        name: def.name.en,
        category: 'mavala',
        isHistoricalDefault: false,
        outfitStyle:
          def.role === 'maratha_soldier' || def.role === 'horse_rider'
            ? 'light_armour'
            : def.role === 'village_leader'
            ? 'royal_angarkha'
            : 'warrior_bandi',
        lowerGarment: def.role === 'woman' ? 'dhoti' : 'churidar',
        primaryColor: rolePrimary[def.role],
        secondaryColor: def.role === 'woman' ? '#D4A853' : '#9B3820',
        accentColor: '#D4A853',
        turbanStyle: roleTurban[def.role],
        turbanColor: def.role === 'elder' || def.role === 'village_leader' ? '#F2EAD9' : '#D96B27',
        turbanDecoration: def.role === 'village_leader',
        hairStyle: def.role === 'woman' ? 'tied_back' : 'short',
        beardStyle:
          def.role === 'woman' || def.role === 'child'
            ? 'clean_shaven'
            : def.role === 'elder'
            ? 'full_beard'
            : 'short_beard',
        moustacheStyle: def.role === 'woman' || def.role === 'child' ? 'none' : 'thin',
        tilakStyle: def.role === 'elder' || def.role === 'woman' ? 'tilak_dot' : 'none',
        neckAccessory: def.role === 'woman' ? 'gold_kantha' : 'none',
        armAccessory: 'none',
      };

      const weapon: WeaponType =
        def.role === 'maratha_soldier'
          ? 'spear'
          : def.role === 'horse_rider' || def.role === 'messenger'
          ? 'sword_shield'
          : 'unarmed';

      const rig = buildCharacterRig(cfg, weapon, false);
      if (def.role === 'child') {
        rig.root.scale.setScalar(0.74);
      }

      const ny = getGroundHeight(def.x, def.z, region);
      rig.root.position.set(def.x, ny, def.z);
      this.scene.add(rig.root);

      this.npcs.push({
        id: def.id,
        name: def.name[this.language] || def.name.en,
        rig,
        x: def.x,
        y: ny,
        z: def.z,
        yaw: idx * 0.8,
        homeX: def.x,
        homeZ: def.z,
        patrolRadius: def.patrolRadius,
        activity: def.activity,
        phaseOffset: idx * 1.37,
        isVillageNpc: true,
      });
    });
  }

  private spawnHorse(id: string, x: number, z: number, config: HorseCustomization): void {
    const rig = buildHorseRig(config);
    const y = getGroundHeight(x, z, this.currentRegion);
    rig.root.position.set(x, y, z);
    this.scene.add(rig.root);
    this.horses.push({
      id,
      rig,
      x,
      y,
      z,
      yaw: Math.PI * 0.85,
      speed: 0,
      vy: 0,
      hp: 140,
      maxHp: 140,
      stamina: 100,
      maxStamina: 100,
      gait: 'stand',
      steer: 0,
      hoofTimer: 0,
    });
  }

  private spawnEnemies(count: number, hasBoss: boolean, bossName: string): void {
    const categories: EnemyCategory[] = ['basic', 'armoured', 'spearman', 'archer', 'elite'];
    const diffHpMult = this.difficulty === 'hard' ? 1.35 : this.difficulty === 'easy' ? 0.75 : 1.0;

    for (let i = 0; i < count; i++) {
      const isBoss = hasBoss && i === count - 1;
      const cat: EnemyCategory = isBoss ? 'commander' : categories[i % categories.length];
      const weapon: WeaponType =
        cat === 'spearman'
          ? 'spear'
          : cat === 'archer'
          ? 'bow'
          : cat === 'commander'
          ? 'heavy_sword'
          : 'sword_shield';

      const baseHp =
        cat === 'commander'
          ? 165
          : cat === 'elite'
          ? 110
          : cat === 'armoured'
          ? 95
          : cat === 'spearman'
          ? 80
          : cat === 'archer'
          ? 65
          : 75;

      const enemyConfig: CharacterCustomization = {
        ...HISTORICAL_SHIVAJI_DEFAULT,
        id: `enemy_${i}`,
        name: isBoss ? bossName : `Hostile ${cat}`,
        category: 'mavala',
        isHistoricalDefault: false,
        outfitStyle: cat === 'commander' || cat === 'armoured' ? 'heavy_armour' : cat === 'elite' ? 'light_armour' : 'warrior_bandi',
        lowerGarment: 'war_skirt',
        primaryColor: cat === 'commander' ? '#5E1B1B' : cat === 'elite' ? '#2A3342' : '#4E443B',
        secondaryColor: '#7A271E',
        accentColor: cat === 'commander' ? '#D4A853' : '#969CA4',
        turbanStyle: cat === 'basic' ? 'warrior_bandana' : 'puneri_pagdi',
        turbanColor: cat === 'commander' ? '#8A1C1C' : '#3C444D',
        turbanDecoration: isBoss,
        beardStyle: i % 2 === 0 ? 'short_beard' : 'full_beard',
        moustacheStyle: 'thick',
        tilakStyle: 'none',
        neckAccessory: 'none',
        armAccessory: cat === 'armoured' || cat === 'commander' ? 'steel_vambrace' : 'none',
        swordAppearance: cat === 'commander' ? 'khanda_broad' : 'curved_shamshir',
        shieldAppearance: 'iron_buckler',
      };

      const rig = buildCharacterRig(enemyConfig, weapon, true);
      if (isBoss) rig.root.scale.setScalar(1.12);

      // Spread enemies across current hub's fort courtyard & gate approach
      const hub = OPEN_WORLD_HUBS[this.currentRegion.id] || OPEN_WORLD_HUBS.rajgad;
      const angle = (i / Math.max(1, count)) * Math.PI * 1.6 - Math.PI * 0.8;
      const dist = this.mode === 'weapon_training' ? 8 + i * 2.2 : 10 + (i % 3) * 5;
      const ex = hub.fort.x + Math.sin(angle) * dist;
      const ez =
        this.mode === 'weapon_training'
          ? hub.fort.z + hub.fort.radius + 14 + (i % 2) * 4
          : hub.fort.z - Math.cos(angle) * (dist * 0.65);
      const ey = getOpenWorldGroundHeight(ex, ez);
      rig.root.position.set(ex, ey, ez);
      this.scene.add(rig.root);

      const labelMap: Record<EnemyCategory, string> = {
        basic: 'Sentry Soldier',
        armoured: 'Armoured Guard',
        spearman: 'Pikeman',
        archer: 'Archer',
        elite: 'Elite Guard',
        commander: bossName || 'Commander',
      };

      this.enemies.push({
        id: `enemy_${i}`,
        name: labelMap[cat],
        category: cat,
        rig,
        x: ex,
        y: ey,
        z: ez,
        yaw: 0,
        hp: Math.round(baseHp * diffHpMult),
        maxHp: Math.round(baseHp * diffHpMult),
        homeX: ex,
        homeZ: ez,
        patrolAngle: i * 1.1,
        state: 'patrol',
        stateTimer: 0,
        attackCooldown: 0.8 + Math.random() * 0.8,
        defeatedTimer: 0,
        weapon,
        hitFlash: 0,
      });
    }
  }

  private spawnHubSentries(regionId: RegionId, fortX: number, fortZ: number, radius: number): void {
    const offsets: [number, number][] =
      regionId === 'sindhudurg'
        ? [
            [fortX + 6, fortZ - 6],
            [fortX - 6, fortZ + 5],
          ]
        : [
            [fortX - 7, fortZ + 6],
            [fortX + 7, fortZ - 5],
          ];
    offsets.forEach(([ex, ez], idx) => {
      const cfg: CharacterCustomization = {
        ...HISTORICAL_SHIVAJI_DEFAULT,
        id: `sentry_${regionId}_${idx}`,
        name: 'Fort Garrison Sentry',
        category: 'mavala',
        isHistoricalDefault: false,
        outfitStyle: 'light_armour',
        lowerGarment: 'war_skirt',
        primaryColor: '#4E443B',
        secondaryColor: '#7A271E',
        accentColor: '#969CA4',
        turbanStyle: 'puneri_pagdi',
        turbanColor: '#3C444D',
        turbanDecoration: false,
        beardStyle: 'short_beard',
        moustacheStyle: 'thick',
        tilakStyle: 'none',
        neckAccessory: 'none',
        armAccessory: 'none',
      };
      const rig = buildCharacterRig(cfg, idx === 0 ? 'sword_shield' : 'spear', true);
      const ey = getOpenWorldGroundHeight(ex, ez);
      rig.root.position.set(ex, ey, ez);
      this.scene.add(rig.root);
      this.enemies.push({
        id: `sentry_${regionId}_${idx}`,
        name: 'Fort Garrison Sentry',
        category: idx === 0 ? 'basic' : 'spearman',
        rig,
        x: ex,
        y: ey,
        z: ez,
        yaw: 0,
        hp: 75,
        maxHp: 75,
        homeX: ex,
        homeZ: ez,
        patrolAngle: idx * 1.5,
        state: 'patrol',
        stateTimer: 0,
        attackCooldown: 1.0,
        defeatedTimer: 0,
        weapon: idx === 0 ? 'sword_shield' : 'spear',
        hitFlash: 0,
      });
    });
  }

  public triggerAction(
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
  ): void {
    if (this.paused || this.mode === 'menu_backdrop' || this.missionFinished) return;
    soundEngine.unlock();

    switch (action) {
      case 'lightAttack':
        this.performAttack(false);
        break;
      case 'heavyAttack':
        this.performAttack(true);
        break;
      case 'blockStart':
        this.virtualBlock = true;
        this.blockStartTime = performance.now();
        break;
      case 'blockEnd':
        this.virtualBlock = false;
        break;
      case 'sprintStart':
        this.virtualSprint = true;
        break;
      case 'sprintEnd':
        this.virtualSprint = false;
        break;
      case 'jump':
        this.performJump();
        break;
      case 'dodge':
        this.performDodge();
        break;
      case 'interact':
        this.performInteract();
        break;
      case 'switchWeapon':
        this.cycleWeapon();
        break;
      case 'targetLock':
        this.toggleTargetLock();
        break;
      case 'specialAttack':
        this.performSpecialAttack();
        break;
      case 'toggleCamera':
        this.camDistancePreset = (this.camDistancePreset + 1) % 3;
        break;
    }
  }

  public setVirtualJoystick(dx: number, dy: number): void {
    this.joystickX = Math.max(-1, Math.min(1, dx));
    this.joystickY = Math.max(-1, Math.min(1, dy));
  }

  public orbitCamera(dx: number, dy: number): void {
    const sens = 0.005 * this.cameraSensitivity;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, 0.08, 1.15);
  }

  private cycleWeapon(): void {
    if (this.mountedHorse) return;
    const order: WeaponType[] = ['sword_shield', 'heavy_sword', 'spear', 'bow', 'unarmed'];
    const next = order[(order.indexOf(this.playerWeapon) + 1) % order.length];
    this.playerWeapon = next;
    // Rebuild player rig weapons cleanly
    this.scene.remove(this.playerRig.root);
    this.playerRig = buildCharacterRig(this.playerConfig, this.playerWeapon, false);
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.root);
    soundEngine.playClick();
    const snap = this.getSaveSnapshot();
    if (snap) this.callbacks.onSaveSnapshot?.(snap);
  }

  private toggleTargetLock(): void {
    if (this.lockedEnemyId) {
      this.lockedEnemyId = null;
      return;
    }
    let best: EnemyEntity | null = null;
    let bestDist = 24;
    for (const e of this.enemies) {
      if (e.state === 'defeated') continue;
      const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    if (best) {
      this.lockedEnemyId = best.id;
    }
  }

  private performJump(): void {
    if (this.mountedHorse) {
      if (this.mountedHorse.y <= getGroundHeight(this.mountedHorse.x, this.mountedHorse.z, this.currentRegion) + 0.15) {
        this.mountedHorse.vy = 8.4;
        soundEngine.playHoofbeat(true);
      }
      return;
    }
    if (this.isGrounded && this.actionType === 'none') {
      this.playerVy = 7.4;
      this.isGrounded = false;
    }
  }

  private performDodge(): void {
    if (this.mountedHorse || this.actionType !== 'none' || this.playerStamina < 18) return;
    this.playerStamina -= 18;
    this.actionType = 'roll';
    this.actionTimer = 0;
    this.actionDuration = 0.42;
    this.invulnTimer = 0.42;
    soundEngine.playSwordSwing(false);
  }

  private performAttack(heavy: boolean): void {
    if (this.mountedHorse || this.actionType !== 'none') return;
    const stats = WEAPON_STATS[this.playerWeapon];
    const cost = heavy ? stats.staminaCost * 1.45 : stats.staminaCost;
    if (this.playerStamina < cost) return;

    this.playerStamina -= cost;
    this.actionType = heavy ? 'attack_heavy' : 'attack_light';
    this.actionTimer = 0;
    this.actionDuration = heavy ? stats.speed * 1.35 : stats.speed;
    this.actionHitDealt = false;

    if (this.playerWeapon === 'bow') {
      soundEngine.playBowRelease();
      this.fireArrow(true, heavy ? stats.damage * 1.45 : stats.damage);
      this.actionHitDealt = true;
    } else {
      soundEngine.playSwordSwing(heavy);
    }
  }

  private performSpecialAttack(): void {
    if (this.mountedHorse || this.actionType !== 'none' || this.playerStamina < 35) return;
    this.playerStamina -= 35;
    this.actionType = 'special';
    this.actionTimer = 0;
    this.actionDuration = 0.62;
    this.actionHitDealt = false;
    this.combatFeedback = 'Swarajya Whirlwind!';
    this.feedbackTimer = 1.2;
    soundEngine.playSwordSwing(true);
  }

  private fireArrow(fromPlayer: boolean, damage: number, originX?: number, originY?: number, originZ?: number, yaw?: number): void {
    const startX = originX ?? this.playerX;
    const startY = (originY ?? this.playerY) + 1.45;
    const startZ = originZ ?? this.playerZ;
    let dirX = Math.sin(yaw ?? this.playerYaw);
    let dirZ = Math.cos(yaw ?? this.playerYaw);

    if (fromPlayer && this.lockedEnemyId) {
      const target = this.enemies.find((e) => e.id === this.lockedEnemyId && e.state !== 'defeated');
      if (target) {
        const dx = target.x - startX;
        const dz = target.z - startZ;
        const len = Math.hypot(dx, dz) || 1;
        dirX = dx / len;
        dirZ = dz / len;
        this.playerYaw = Math.atan2(dirX, dirZ);
      }
    }

    const speed = fromPlayer ? 32 : 20;
    const arrowMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.75, 6),
      new THREE.MeshStandardMaterial({ color: fromPlayer ? 0xd4a853 : 0xc83e2b })
    );
    arrowMesh.rotation.x = Math.PI / 2;
    arrowMesh.position.set(startX, startY, startZ);
    arrowMesh.lookAt(startX + dirX, startY, startZ + dirZ);
    arrowMesh.rotateX(Math.PI / 2);
    this.scene.add(arrowMesh);

    this.arrows.push({
      mesh: arrowMesh,
      x: startX,
      y: startY,
      z: startZ,
      vx: dirX * speed,
      vy: 1.5,
      vz: dirZ * speed,
      fromPlayer,
      damage,
      life: 2.2,
    });
  }

  private performInteract(): void {
    if (this.activeBoat) {
      this.disembarkBoat();
      return;
    }
    if (this.mountedHorse) {
      this.dismountHorse();
      return;
    }

    // 0. Check nearby coastal boat/ship
    for (const b of this.boats) {
      if (Math.hypot(b.x - this.playerX, b.z - this.playerZ) < 6.5) {
        this.boardBoat(b);
        return;
      }
    }

    // 1. Check nearby mountable horse
    for (const h of this.horses) {
      if (Math.hypot(h.x - this.playerX, h.z - this.playerZ) < 3.4) {
        this.mountHorse(h);
        return;
      }
    }

    // 2. Check nearby Collectible
    if (this.builtWorld) {
      for (const col of this.builtWorld.collectibles) {
        if (!col.collected && Math.hypot(col.x - this.playerX, col.z - this.playerZ) < 3.0) {
          col.collected = true;
          col.mesh.visible = false;
          soundEngine.playTutariFanfare(true);
          this.callbacks.onCollectItem(col.id, col.title);
          this.advanceMissionObjective('collect', 1);
          if (this.activeSideMissionId === 'side_information') {
            this.advanceSideMission(1);
          }
          return;
        }
      }

      // 3. Check Interactive Village Supply Crates (Mission D)
      for (const sp of this.builtWorld.supplyProps) {
        if (!sp.inspected && Math.hypot(sp.x - this.playerX, sp.z - this.playerZ) < 3.2) {
          sp.inspected = true;
          soundEngine.playClick();
          this.combatFeedback = 'Supply Crate Inspected';
          this.feedbackTimer = 1.4;
          if (!this.activeSideMissionId && !this.completedSideMissions.includes('side_development')) {
            this.activeSideMissionId = 'side_development';
            this.activeSideProgress = 0;
          }
          if (this.activeSideMissionId === 'side_development') {
            this.advanceSideMission(1);
          }
          this.emitHud();
          return;
        }
      }

      // 4. Check Historical Info Board
      for (const board of this.builtWorld.boards) {
        if (Math.hypot(board.x - this.playerX, board.z - this.playerZ) < 3.4) {
          soundEngine.playClick();
          this.callbacks.onInspectBoard(board.id);
          this.advanceMissionObjective('interact', 1);
          if (this.activeSideMissionId === 'side_development') {
            this.advanceSideMission(1);
          }
          return;
        }
      }
    }

    // 5. Check Nearby NPC (Historical or Village NPC)
    for (const npc of this.npcs) {
      if (Math.hypot(npc.x - this.playerX, npc.z - this.playerZ) < 3.6) {
        soundEngine.playClick();
        this.callbacks.onInteractNpc(npc.id);
        this.advanceMissionObjective('interact', 1);
        return;
      }
    }
  }

  private mountHorse(horse: HorseEntity): void {
    this.mountedHorse = horse;
    this.playerRig.root.removeFromParent();
    horse.rig.riderMount.add(this.playerRig.root);
    this.playerRig.root.position.set(0, -0.78, 0);
    this.playerRig.root.rotation.set(0, 0, 0);
    soundEngine.playHorseNeigh();
    this.advanceMissionObjective('mount_ride', 1);
  }

  private dismountHorse(): void {
    if (!this.mountedHorse) return;
    const h = this.mountedHorse;
    this.playerRig.root.removeFromParent();
    this.scene.add(this.playerRig.root);
    this.playerX = h.x + Math.cos(h.yaw) * 1.45;
    this.playerZ = h.z - Math.sin(h.yaw) * 1.45;
    this.playerY = getGroundHeight(this.playerX, this.playerZ, this.currentRegion);
    this.playerYaw = h.yaw;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);
    h.speed = 0;
    h.gait = 'stand';
    this.mountedHorse = null;
    soundEngine.playClick();
  }

  private advanceMissionObjective(type: 'defeat' | 'interact' | 'collect' | 'mount_ride', amount: number): void {
    if (!this.activeMission || this.missionFinished) return;
    for (const obj of this.activeMission.objectives) {
      if (obj.type === type) {
        const cur = this.missionProgress[obj.id] || 0;
        if (cur < obj.targetCount) {
          this.missionProgress[obj.id] = Math.min(obj.targetCount, cur + amount);
          break;
        }
      }
    }
    const allDone = this.activeMission.objectives.every(
      (o) => (this.missionProgress[o.id] || 0) >= o.targetCount
    );
    if (allDone) {
      this.missionFinished = true;
      soundEngine.playTutariFanfare(true);
      this.callbacks.onMissionComplete(this.activeMission);
    }
  }

  public startSideMission(missionId: string): void {
    const def = SIDE_MISSIONS[missionId];
    if (!def || this.completedSideMissions.includes(missionId)) return;

    this.activeSideMissionId = missionId;
    this.activeSideProgress = 0;

    const hub = OPEN_WORLD_HUBS[this.currentRegion.id] || OPEN_WORLD_HUBS.rajgad;
    let targetPt: { x: number; z: number } = hub.village;

    if (missionId === 'side_farmers') {
      targetPt = hub.farms;
      this.spawnSideEnemies(missionId, def.targetCount, hub.farms.x, hub.farms.z, 'Field Raider');
    } else if (missionId === 'side_protection') {
      targetPt = hub.market;
      this.spawnSideEnemies(missionId, def.targetCount, hub.market.x + 4, hub.market.z + 2, 'Bazaar Marauder');
    } else if (missionId === 'side_message') {
      targetPt = hub.village;
    } else if (missionId === 'side_development') {
      targetPt = hub.blacksmith;
    } else if (missionId === 'side_information') {
      targetPt = hub.fort;
    }

    // Set a helpful navigation beacon to the side-mission target coordinate if not navigating
    if (!this.navDest) {
      this.startNavigation({
        id: `side_${def.id}`,
        regionId: this.currentRegion.id,
        category: 'village',
        name: def.title,
        description: def.description,
        worldX: targetPt.x,
        worldZ: targetPt.z,
        mapX: this.currentRegion.mapCoords.x,
        mapY: this.currentRegion.mapCoords.y,
      });
    }
    this.callbacks.onToastMessage?.(`${def.code}: ${def.title[this.language] || def.title.en}`);
    this.emitHud();
  }

  public completeSideMissionStep(missionId: string): void {
    if (this.activeSideMissionId === missionId) {
      this.advanceSideMission(1);
    }
  }

  private advanceSideMission(amount: number): void {
    if (!this.activeSideMissionId) return;
    const def = SIDE_MISSIONS[this.activeSideMissionId];
    if (!def) return;
    this.activeSideProgress = Math.min(def.targetCount, this.activeSideProgress + amount);
    if (this.activeSideProgress >= def.targetCount) {
      if (!this.completedSideMissions.includes(def.id)) {
        this.completedSideMissions.push(def.id);
      }
      this.activeSideMissionId = null;
      this.activeSideProgress = 0;
      soundEngine.playTutariFanfare(true);
      this.callbacks.onSideMissionComplete?.(def);
    }
    this.emitHud();
  }

  private spawnSideEnemies(missionId: string, count: number, centerX: number, centerZ: number, label: string): void {
    // Avoid duplicates for same side mission
    if (this.enemies.some((e) => e.sideMissionId === missionId && e.state !== 'defeated')) return;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const ex = centerX + Math.cos(ang) * 4.5;
      const ez = centerZ + Math.sin(ang) * 4.5;
      const ey = getOpenWorldGroundHeight(ex, ez);
      const cfg: CharacterCustomization = {
        ...HISTORICAL_SHIVAJI_DEFAULT,
        id: `${missionId}_enemy_${i}`,
        name: label,
        category: 'mavala',
        isHistoricalDefault: false,
        outfitStyle: 'warrior_bandi',
        lowerGarment: 'war_skirt',
        primaryColor: '#5B2820',
        secondaryColor: '#3D261C',
        accentColor: '#969CA4',
        turbanStyle: 'warrior_bandana',
        turbanColor: '#4A2B24',
        turbanDecoration: false,
        beardStyle: 'short_beard',
        moustacheStyle: 'thick',
        tilakStyle: 'none',
        neckAccessory: 'none',
        armAccessory: 'none',
      };
      const rig = buildCharacterRig(cfg, 'sword_shield', true);
      rig.root.position.set(ex, ey, ez);
      this.scene.add(rig.root);
      this.enemies.push({
        id: `${missionId}_enemy_${i}_${Date.now()}`,
        name: label,
        category: 'basic',
        rig,
        x: ex,
        y: ey,
        z: ez,
        yaw: 0,
        hp: 65,
        maxHp: 65,
        homeX: ex,
        homeZ: ez,
        patrolAngle: i * 1.3,
        state: 'patrol',
        stateTimer: 0,
        attackCooldown: 1.0,
        defeatedTimer: 0,
        weapon: 'sword_shield',
        hitFlash: 0,
        sideMissionId: missionId,
      });
    }
  }

  public startNavigation(dest: WorldLocationEntry, spawnAtTrailhead = false): void {
    if (spawnAtTrailhead && this.mode !== 'menu_backdrop') {
      const hub = OPEN_WORLD_HUBS[this.currentRegion.id] || OPEN_WORLD_HUBS.rajgad;
      const sx = hub.village.x;
      const sz = hub.village.z;
      const sy = getOpenWorldGroundHeight(sx, sz);
      if (this.mountedHorse) {
        this.mountedHorse.x = sx;
        this.mountedHorse.z = sz;
        this.mountedHorse.y = sy;
        this.mountedHorse.yaw = Math.PI;
        this.playerX = sx;
        this.playerZ = sz;
        this.playerY = sy;
      } else {
        this.playerX = sx;
        this.playerZ = sz;
        this.playerY = sy;
      }
      this.builtWorld?.updateChunks(this.playerX, this.playerZ, (rid) => this.onHubStreamedIn(rid));
    }
    this.navDest = dest;
    this.navMode = dest.regionId === 'sindhudurg' && this.activeBoat ? 'sea' : 'land';
    this.navRoutePoints = computeWalkableRoute(this.playerX, this.playerZ, dest.worldX, dest.worldZ);
    this.navWaypointIndex = 0;
    this.navArrived = false;
    this.navRecalcTimer = 0;
    this.navReroutedTimer = 0;

    if (this.builtWorld) {
      const by = getOpenWorldGroundHeight(dest.worldX, dest.worldZ);
      this.builtWorld.waypointBeacon.position.set(dest.worldX, by, dest.worldZ);
      this.builtWorld.waypointBeacon.visible = true;
    }
    soundEngine.playClick();
    this.updateNavigation(0, 0);
    this.emitHud();
  }

  public cancelNavigation(): void {
    this.navDest = null;
    this.navRoutePoints = [];
    this.navWaypointIndex = 0;
    this.navArrived = false;
    this.navReroutedTimer = 0;
    this.navTurnInstruction = 'straight';
    this.navRemainingDist = 0;
    this.navEtaSec = 0;
    if (this.builtWorld) {
      this.builtWorld.waypointBeacon.visible = false;
    }
    for (const arrow of this.navRoadArrows) {
      arrow.visible = false;
    }
    if (this.floatingNavChevron) {
      this.floatingNavChevron.visible = false;
    }
    this.emitHud();
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.getElapsedTime();

      if (!this.paused) {
        this.update(dt, elapsed);
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number, elapsed: number): void {
    // Animate world flags, water, collectibles, and monsoon rain
    if (this.builtWorld) {
      for (const flag of this.builtWorld.animatedFlags) {
        const pos = flag.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          pos.setZ(i, Math.sin(elapsed * 5.2 + x * 2.1) * 0.14 * (x / 2.4));
        }
        pos.needsUpdate = true;
      }
      for (const col of this.builtWorld.collectibles) {
        if (!col.collected) {
          col.mesh.rotation.y += dt * 1.8;
          col.mesh.position.y = getOpenWorldGroundHeight(col.x, col.z) + 1.15 + Math.sin(elapsed * 2.5) * 0.14;
        }
      }
      for (const wm of this.builtWorld.waterMeshes) {
        wm.position.y = -0.3 + Math.sin(elapsed * 1.4) * 0.05;
      }
      if (this.builtWorld.rainPoints) {
        const pos = this.builtWorld.rainPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) - dt * 24;
          if (y < 0) y = 26;
          pos.setY(i, y);
        }
        pos.needsUpdate = true;
      }
    }

    // Menu backdrop scenic camera orbit over Rajgad Fort & Gunjavane Village
    if (this.mode === 'menu_backdrop') {
      const angle = elapsed * 0.11;
      const radius = 38;
      this.camera.position.set(24 + Math.cos(angle) * radius, 19 + Math.sin(elapsed * 0.25) * 2, 24 + Math.sin(angle) * radius);
      this.camera.lookAt(32, 6.5, 30);
      return;
    }

    // Stream Open-World 80x80m terrain chunks & hubs around player
    this.builtWorld?.updateChunks(this.playerX, this.playerZ, (rid) => this.onHubStreamedIn(rid));

    // Update current active region dynamically as player explores across Maharashtra
    if (this.mode === 'open_world' || this.mode === 'horse_riding') {
      let nearestId: RegionId = this.currentRegion.id;
      let nearestDist = Infinity;
      for (const hub of Object.values(OPEN_WORLD_HUBS)) {
        const df = Math.hypot(this.playerX - hub.fort.x, this.playerZ - hub.fort.z);
        const dv = Math.hypot(this.playerX - hub.village.x, this.playerZ - hub.village.z);
        const d = Math.min(df, dv);
        if (d < nearestDist) {
          nearestDist = d;
          nearestId = hub.regionId;
        }
      }
      if (nearestId !== this.currentRegion.id) {
        this.currentRegion = REGIONS[nearestId];
      }

      // Check location discovery
      this.discoveryCheckTimer += dt;
      if (this.discoveryCheckTimer >= 0.3) {
        this.discoveryCheckTimer = 0;
        this.checkLocationDiscovery();
      }
    }

    // Day/night subtle progression in open world
    if (this.mode === 'open_world') {
      this.dayCycleOffset += dt * 0.012;
      const sunAngle = 0.7 + this.dayCycleOffset;
      this.sunLight.position.set(
        this.playerX + Math.cos(sunAngle) * 48,
        28 + Math.sin(sunAngle) * 18,
        this.playerZ + 28
      );
    }

    // Mission countdown timer
    if (this.missionTimer !== null && !this.missionFinished) {
      this.missionTimer = Math.max(0, this.missionTimer - dt);
      if (this.missionTimer <= 0 && this.activeMission) {
        this.missionFinished = true;
        soundEngine.playTutariFanfare(false);
        this.callbacks.onMissionFailed(this.activeMission, 'Time expired before completing objectives.');
      }
    }

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboCount = 0;
    }
    if (this.feedbackTimer > 0) {
      this.feedbackTimer -= dt;
      if (this.feedbackTimer <= 0) this.combatFeedback = null;
    }
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 4);

    // Update Player, Boat Sailing, or Mounted Horse
    if (this.activeBoat) {
      this.updateBoatSailing(dt, elapsed);
    } else if (this.mountedHorse) {
      this.lastPlayerMoveSpeed = Math.max(4.6, Math.abs(this.mountedHorse.speed));
      this.updateMountedRiding(dt, elapsed);
    } else {
      const sprinting = Boolean(
        (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.virtualSprint) &&
          !this.isBlocking &&
          this.playerStamina > 5
      );
      this.lastPlayerMoveSpeed = sprinting ? 8.6 : 5.4;
      this.updatePlayerOnFoot(dt, elapsed);
    }

    // Animate moored boats bobbing on waves & wind-angled sails
    this.updateAmbientBoats(dt, elapsed);

    // Update Personal Spy Mode suspicion & detection loop
    this.updatePersonalSpySystem(dt);

    // Update other unmounted horses idle animation
    for (const h of this.horses) {
      if (h !== this.mountedHorse) {
        poseHorseRig(h.rig, 'stand', elapsed);
      }
    }

    // Animate Living Village NPCs
    this.updateNpcs(dt, elapsed);

    // Update Walkable-Path Navigation, 3D Road Arrows & 3D Beacon
    this.updateNavigation(dt, elapsed);

    // Update Friendly & Allied 3D Soldiers
    this.updateFriendlyTroops(dt, elapsed);

    // Update Enemies AI
    this.updateEnemies(dt, elapsed);

    // Update Projectiles
    this.updateArrows(dt);

    // Update Third-Person Camera
    this.updateCamera(dt);

    // Update Sun Shadow Target around player
    this.sunLight.target.position.set(this.playerX, this.playerY, this.playerZ);

    // Emit HUD at ~15Hz to keep React UI snappy with zero overhead
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    // Periodic auto-save snapshot every ~4.5 seconds during gameplay
    this.saveSnapshotAccum += dt;
    if (this.saveSnapshotAccum >= 4.5) {
      this.saveSnapshotAccum = 0;
      const snap = this.getSaveSnapshot();
      if (snap) this.callbacks.onSaveSnapshot?.(snap);
    }
  }

  private checkLocationDiscovery(): void {
    for (const loc of LOCATIONS_DATABASE) {
      if (this.discoveredLocations.includes(loc.id)) continue;
      const radius = loc.category === 'fort' ? 28 : 19;
      if (Math.hypot(this.playerX - loc.worldX, this.playerZ - loc.worldZ) <= radius) {
        this.discoveredLocations.push(loc.id);
        this.callbacks.onDiscoverLocation?.(loc);
      }
    }
  }

  private updatePlayerOnFoot(dt: number, elapsed: number): void {
    this.isBlocking = Boolean(this.keys['MouseRight'] || this.virtualBlock);

    // Stamina regen
    if (this.actionType === 'none' && !this.isBlocking) {
      this.playerStamina = Math.min(this.playerMaxStamina, this.playerStamina + dt * 18);
    }

    // Movement input vector
    let inputX = this.joystickX;
    let inputY = this.joystickY;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) inputY -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) inputY += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) inputX -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) inputX += 1;

    const inputLen = Math.hypot(inputX, inputY);
    const hasMove = inputLen > 0.1;
    if (inputLen > 1) {
      inputX /= inputLen;
      inputY /= inputLen;
    }

    const sprinting = Boolean((this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.virtualSprint) && hasMove && !this.isBlocking && this.playerStamina > 5);
    if (sprinting) {
      this.playerStamina = Math.max(0, this.playerStamina - dt * 12);
    }

    let animState: CharacterAnimState = 'idle';
    let actionProg = 0;

    // Handle active combat/roll action
    if (this.actionType !== 'none') {
      this.actionTimer += dt;
      actionProg = Math.min(1, this.actionTimer / this.actionDuration);

      if (this.actionType === 'roll') {
        animState = 'roll';
        const step = 10.5 * dt;
        this.tryMovePlayer(Math.sin(this.playerYaw) * step, Math.cos(this.playerYaw) * step, false);
      } else if (this.actionType === 'attack_light' || this.actionType === 'attack_heavy' || this.actionType === 'special') {
        animState =
          this.actionType === 'special'
            ? 'special'
            : this.actionType === 'attack_heavy'
            ? 'attack_heavy'
            : 'attack_light';

        // Deal melee hit at peak of swing (progress >= 0.42)
        if (!this.actionHitDealt && actionProg >= 0.42) {
          this.actionHitDealt = true;
          this.resolvePlayerMeleeHit(
            this.actionType === 'attack_heavy',
            this.actionType === 'special'
          );
        }
      }

      if (this.actionTimer >= this.actionDuration) {
        this.actionType = 'none';
      }
    } else if (hasMove) {
      // Camera-relative movement direction
      const sinC = Math.sin(this.camYaw);
      const cosC = Math.cos(this.camYaw);
      const moveWorldX = inputX * cosC + inputY * sinC;
      const moveWorldZ = -inputX * sinC + inputY * cosC;

      const targetYaw = Math.atan2(moveWorldX, moveWorldZ);
      this.playerYaw = lerpAngle(this.playerYaw, targetYaw, 1 - Math.exp(-12 * dt));

      const speed = this.isBlocking ? 2.6 : sprinting ? 8.6 : 5.4;
      this.tryMovePlayer(moveWorldX * speed * dt, moveWorldZ * speed * dt, false);

      animState = sprinting ? 'sprint' : this.isBlocking ? 'walk' : 'run';
    }

    // Target lock orientation
    if (this.lockedEnemyId && this.actionType === 'none') {
      const target = this.enemies.find((e) => e.id === this.lockedEnemyId && e.state !== 'defeated');
      if (target) {
        this.playerYaw = lerpAngle(
          this.playerYaw,
          Math.atan2(target.x - this.playerX, target.z - this.playerZ),
          1 - Math.exp(-10 * dt)
        );
      } else {
        this.lockedEnemyId = null;
      }
    }

    // Check Climbable Watchtower Ladders
    this.isClimbing = false;
    if (this.builtWorld) {
      for (const cl of this.builtWorld.climbables) {
        if (Math.hypot(this.playerX - cl.x, this.playerZ - cl.z) < cl.radius && (this.keys['Space'] || this.keys['KeyW'])) {
          if (this.playerY < cl.topY - 0.15) {
            this.isClimbing = true;
            this.playerY = Math.min(cl.topY, this.playerY + 4.2 * dt);
            this.playerVy = 0;
            this.isGrounded = false;
            animState = 'climb';
          }
        }
      }
    }

    // Gravity & Grounding
    if (!this.isClimbing) {
      const floorY = this.getEffectiveFloor(this.playerX, this.playerZ);
      this.playerVy -= 21 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= floorY) {
        this.playerY = floorY;
        this.playerVy = 0;
        this.isGrounded = true;
      } else if (this.playerY > floorY + 0.25 && this.actionType === 'none') {
        animState = 'jump';
      }
    }

    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    poseCharacterRig(this.playerRig, animState, elapsed, actionProg, this.isBlocking);
  }

  private updateMountedRiding(dt: number, elapsed: number): void {
    const horse = this.mountedHorse!;
    horse.stamina = Math.min(horse.maxStamina, horse.stamina + dt * 9);

    let throttle = -this.joystickY;
    let steerInput = this.joystickX;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) throttle += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) throttle -= 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) steerInput -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) steerInput += 1;

    const wantGallop = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.virtualSprint) && horse.stamina > 6;
    let targetSpeed = 0;
    if (throttle > 0.15) {
      if (wantGallop) {
        targetSpeed = 14.5;
        horse.stamina = Math.max(0, horse.stamina - dt * 14);
        horse.gait = 'gallop';
      } else if (throttle > 0.65) {
        targetSpeed = 9.2;
        horse.gait = 'trot';
      } else {
        targetSpeed = 4.6;
        horse.gait = 'walk';
      }
    } else if (throttle < -0.2) {
      targetSpeed = -3.2;
      horse.gait = 'reverse';
    } else {
      horse.gait = 'stand';
    }

    horse.speed = THREE.MathUtils.damp(horse.speed, targetSpeed, 6, dt);
    const turnRate = (horse.gait === 'stand' ? 1.5 : 2.3) * -steerInput;
    horse.yaw += turnRate * dt;
    horse.steer = THREE.MathUtils.damp(horse.steer, steerInput, 8, dt);

    const dx = Math.sin(horse.yaw) * horse.speed * dt;
    const dz = Math.cos(horse.yaw) * horse.speed * dt;
    const prevX = horse.x;
    const prevZ = horse.z;

    const canJumpOver = horse.y > getOpenWorldGroundHeight(horse.x, horse.z) + 0.25;
    if (!this.checkWorldCollision(horse.x + dx, horse.z + dz, canJumpOver)) {
      horse.x = THREE.MathUtils.clamp(horse.x + dx, WORLD_MIN_X + 10, WORLD_MAX_X - 10);
      horse.z = THREE.MathUtils.clamp(horse.z + dz, WORLD_MIN_Z + 10, WORLD_MAX_Z - 10);
    } else {
      horse.speed *= 0.2;
    }

    const moved = Math.hypot(horse.x - prevX, horse.z - prevZ);
    this.riddenDistAccum += moved;
    if (this.riddenDistAccum >= 25) {
      this.callbacks.onDistanceRidden(Math.round(this.riddenDistAccum));
      this.riddenDistAccum = 0;
    }

    const groundY = getGroundHeight(horse.x, horse.z, this.currentRegion);
    horse.vy -= 22 * dt;
    horse.y += horse.vy * dt;
    if (horse.y <= groundY) {
      horse.y = groundY;
      horse.vy = 0;
    }

    const jumpOffset = Math.max(0, horse.y - groundY);
    horse.rig.root.position.set(horse.x, groundY, horse.z);
    horse.rig.root.rotation.y = horse.yaw;
    poseHorseRig(horse.rig, horse.gait, elapsed, horse.steer, jumpOffset);
    poseCharacterRig(this.playerRig, 'ride', elapsed, 0, false);

    // Sync player coords for camera & enemies
    this.playerX = horse.x;
    this.playerY = horse.y;
    this.playerZ = horse.z;
    this.playerYaw = horse.yaw;

    // Hoofbeat cadence audio
    if (Math.abs(horse.speed) > 1.5 && jumpOffset < 0.1) {
      horse.hoofTimer -= dt;
      if (horse.hoofTimer <= 0) {
        soundEngine.playHoofbeat(horse.gait === 'gallop');
        horse.hoofTimer = horse.gait === 'gallop' ? 0.22 : horse.gait === 'trot' ? 0.34 : 0.48;
      }
    }
  }

  private resolvePlayerMeleeHit(heavy: boolean, special: boolean): void {
    const stats = WEAPON_STATS[this.playerWeapon];
    const reach = special ? stats.range + 1.4 : stats.range;
    let dmg = stats.damage * (heavy ? stats.heavyMult : 1);
    if (special) dmg *= 1.8;
    // Counterattack bonus shortly after raising block
    if (performance.now() - this.blockStartTime < 900 && this.isBlocking) {
      dmg *= 1.35;
    }

    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);

    for (const enemy of this.enemies) {
      if (enemy.state === 'defeated') continue;
      const dx = enemy.x - this.playerX;
      const dz = enemy.z - this.playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist > reach) continue;

      const dot = (dx * fwdX + dz * fwdZ) / (dist || 1);
      if (!special && dot < 0.2 && dist > 1.0) continue;

      this.damageEnemy(enemy, Math.round(dmg), heavy || special);
      if (!special) break; // single target unless whirlwind
    }
  }

  private damageEnemy(enemy: EnemyEntity, dmg: number, breakBlock: boolean): void {
    if (enemy.state === 'block' && !breakBlock) {
      soundEngine.playMetalHit(true);
      this.combatFeedback = 'Enemy Blocked! Use Heavy Attack';
      this.feedbackTimer = 1.0;
      enemy.hp = Math.max(0, enemy.hp - Math.round(dmg * 0.25));
    } else {
      soundEngine.playMetalHit(false);
      enemy.hp = Math.max(0, enemy.hp - dmg);
      enemy.state = 'stagger';
      enemy.stateTimer = 0.35;
      enemy.hitFlash = 0.2;
      this.comboCount++;
      this.comboResetTimer = 3.0;
      this.screenShake = breakBlock ? 0.18 : 0.08;
      this.combatFeedback = `${dmg} Hit${this.comboCount > 1 ? ` · ${this.comboCount}x Combo` : ''}`;
      this.feedbackTimer = 1.0;
    }

    if (enemy.hp <= 0) {
      enemy.state = 'defeated';
      enemy.defeatedTimer = 0;
      if (this.lockedEnemyId === enemy.id) this.lockedEnemyId = null;
      this.callbacks.onEnemyDefeated();
      this.advanceMissionObjective('defeat', 1);
      if (enemy.sideMissionId && this.activeSideMissionId === enemy.sideMissionId) {
        this.advanceSideMission(1);
      }
    }
  }

  private updateEnemies(dt: number, elapsed: number): void {
    const diffDmgMult = this.difficulty === 'hard' ? 1.3 : this.difficulty === 'easy' ? 0.7 : 1.0;
    let alertRaised = false;

    for (const enemy of this.enemies) {
      if (enemy.state === 'defeated') {
        enemy.defeatedTimer += dt;
        enemy.rig.root.rotation.x = THREE.MathUtils.damp(enemy.rig.root.rotation.x, -Math.PI / 2, 8, dt);
        enemy.rig.root.position.y = getGroundHeight(enemy.x, enemy.z, this.currentRegion) + 0.15;
        if (enemy.defeatedTimer > 3.5) {
          enemy.rig.root.visible = false;
        }
        continue;
      }

      const dx = this.playerX - enemy.x;
      const dz = this.playerZ - enemy.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 115) {
        enemy.rig.root.visible = false;
        continue;
      }
      enemy.rig.root.visible = true;
      const detectRadius = this.activeMission?.isStealth ? 13 : 18;
      const preferredRange = enemy.weapon === 'bow' ? 12 : enemy.weapon === 'spear' ? 2.9 : 2.1;

      if (enemy.attackCooldown > 0) enemy.attackCooldown -= dt;

      let anim: CharacterAnimState = 'idle';
      let prog = 0;

      if (enemy.state === 'stagger') {
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) enemy.state = 'chase';
      } else if (enemy.state === 'patrol') {
        enemy.patrolAngle += dt * 0.65;
        const tx = enemy.homeX + Math.cos(enemy.patrolAngle) * 3.5;
        const tz = enemy.homeZ + Math.sin(enemy.patrolAngle) * 3.5;
        const pdx = tx - enemy.x;
        const pdz = tz - enemy.z;
        const plen = Math.hypot(pdx, pdz);
        if (plen > 0.2) {
          enemy.yaw = lerpAngle(enemy.yaw, Math.atan2(pdx, pdz), 5 * dt);
          enemy.x += (pdx / plen) * 1.8 * dt;
          enemy.z += (pdz / plen) * 1.8 * dt;
          anim = 'walk';
        }
        if (dist < detectRadius) {
          if (this.activeMission?.isStealth) {
            // Check vision cone in stealth
            const dirToPlayerX = dx / (dist || 1);
            const dirToPlayerZ = dz / (dist || 1);
            const eFwdX = Math.sin(enemy.yaw);
            const eFwdZ = Math.cos(enemy.yaw);
            if (dirToPlayerX * eFwdX + dirToPlayerZ * eFwdZ > 0.25 || dist < 4.5) {
              alertRaised = true;
              if (this.stealthAlert >= 98) enemy.state = 'chase';
            }
          } else {
            enemy.state = 'chase';
          }
        }
      } else if (enemy.state === 'chase') {
        enemy.yaw = lerpAngle(enemy.yaw, Math.atan2(dx, dz), 8 * dt);

        if (dist > preferredRange) {
          const spd = enemy.category === 'elite' ? 4.4 : 3.5;
          const nx = enemy.x + (dx / (dist || 1)) * spd * dt;
          const nz = enemy.z + (dz / (dist || 1)) * spd * dt;
          if (!this.checkWorldCollision(nx, nz, false)) {
            enemy.x = nx;
            enemy.z = nz;
          }
          anim = 'run';
        } else if (enemy.attackCooldown <= 0) {
          // Decide between attack, block, or retreat if low HP
          if (enemy.hp < enemy.maxHp * 0.25 && Math.random() < 0.35) {
            enemy.state = 'retreat';
            enemy.stateTimer = 1.1;
          } else if ((enemy.category === 'armoured' || enemy.category === 'elite') && Math.random() < 0.28) {
            enemy.state = 'block';
            enemy.stateTimer = 1.2;
          } else {
            enemy.state = 'windup';
            enemy.stateTimer = enemy.category === 'elite' ? 0.32 : 0.48;
          }
        }
      } else if (enemy.state === 'block') {
        enemy.yaw = lerpAngle(enemy.yaw, Math.atan2(dx, dz), 6 * dt);
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) enemy.state = 'chase';
      } else if (enemy.state === 'retreat') {
        enemy.yaw = lerpAngle(enemy.yaw, Math.atan2(dx, dz), 6 * dt);
        const nx = enemy.x - (dx / (dist || 1)) * 3.0 * dt;
        const nz = enemy.z - (dz / (dist || 1)) * 3.0 * dt;
        if (!this.checkWorldCollision(nx, nz, false)) {
          enemy.x = nx;
          enemy.z = nz;
        }
        anim = 'walk';
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) enemy.state = 'chase';
      } else if (enemy.state === 'windup') {
        enemy.yaw = lerpAngle(enemy.yaw, Math.atan2(dx, dz), 8 * dt);
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.state = 'attack';
          enemy.stateTimer = 0.38;
          if (enemy.weapon === 'bow') {
            this.fireArrow(false, 12 * diffDmgMult, enemy.x, enemy.y, enemy.z, enemy.yaw);
            soundEngine.playBowRelease();
          } else if (dist <= preferredRange + 0.9) {
            this.damagePlayer(Math.round((enemy.category === 'commander' ? 18 : 11) * diffDmgMult));
          }
        }
      } else if (enemy.state === 'attack') {
        anim = 'attack_light';
        prog = 1 - enemy.stateTimer / 0.38;
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.state = 'chase';
          enemy.attackCooldown = this.difficulty === 'hard' ? 0.9 : 1.45;
        }
      }

      enemy.y = getGroundHeight(enemy.x, enemy.z, this.currentRegion);
      enemy.rig.root.position.set(enemy.x, enemy.y, enemy.z);
      enemy.rig.root.rotation.y = enemy.yaw;
      poseCharacterRig(enemy.rig, anim, elapsed + enemy.patrolAngle, prog, enemy.state === 'block');
    }

    if (this.activeMission?.isStealth) {
      this.stealthAlert = alertRaised
        ? Math.min(100, this.stealthAlert + dt * 42)
        : Math.max(0, this.stealthAlert - dt * 18);
    }
  }

  private damagePlayer(dmg: number): void {
    if (this.invulnTimer > 0 || this.missionFinished) return;

    if (this.isBlocking && this.playerStamina >= 10) {
      this.playerStamina -= 10;
      const chip = Math.round(dmg * 0.2);
      this.playerHp = Math.max(0, this.playerHp - chip);
      soundEngine.playMetalHit(true);
      this.combatFeedback = 'Parried!';
      this.feedbackTimer = 0.8;
      return;
    }

    if (this.mountedHorse) {
      this.mountedHorse.hp = Math.max(0, this.mountedHorse.hp - dmg);
      if (this.mountedHorse.hp <= 0) {
        this.dismountHorse();
      }
    } else {
      this.playerHp = Math.max(0, this.playerHp - dmg);
    }

    this.screenShake = 0.2;
    soundEngine.playMetalHit(false);
    this.combatFeedback = `-${dmg} HP`;
    this.feedbackTimer = 0.8;

    if (this.playerHp <= 0) {
      this.missionFinished = true;
      if (this.activeStrategicBattle && !this.battleFinished) {
        this.battleFinished = true;
        const spec = this.activeStrategicBattle;
        this.activeStrategicBattle = null;
        soundEngine.playTutariFanfare(false);
        this.callbacks.onStrategicBattleFinished?.(spec, false);
        return;
      }
      if (this.activeMission) {
        soundEngine.playTutariFanfare(false);
        this.callbacks.onMissionFailed(this.activeMission, 'You fell in battle. Regroup and try again.');
      } else {
        // Open World / Training auto-revive at nearest village square
        const hub = OPEN_WORLD_HUBS[this.currentRegion.id] || OPEN_WORLD_HUBS.rajgad;
        this.playerHp = this.playerMaxHp;
        this.playerX = hub.village.x;
        this.playerZ = hub.village.z;
        this.playerY = getOpenWorldGroundHeight(this.playerX, this.playerZ);
        this.missionFinished = false;
        this.combatFeedback = 'Recovered at Village Outpost';
        this.feedbackTimer = 1.5;
      }
    }
  }

  private updateFriendlyTroops(dt: number, elapsed: number): void {
    const activeEnemies = this.enemies.filter((e) => e.state !== 'defeated');

    if (this.activeStrategicBattle && !this.battleFinished) {
      this.battleSupplyLevel = Math.max(10, this.battleSupplyLevel - dt * 0.45);
      if (activeEnemies.length === 0) {
        this.battleFinished = true;
        const spec = this.activeStrategicBattle;
        this.activeStrategicBattle = null;
        soundEngine.playTutariFanfare(true);
        this.combatFeedback = 'Battle Won!';
        this.feedbackTimer = 2.4;
        this.callbacks.onStrategicBattleFinished?.(spec, true);
        return;
      }
    }

    for (const f of this.friendlyTroops) {
      if (f.state === 'defeated') continue;
      if (f.attackCooldown > 0) f.attackCooldown -= dt;

      // Nearest hostile target
      let nearestEnemy: EnemyEntity | null = null;
      let nearestDist = 28;
      for (const e of activeEnemies) {
        const d = Math.hypot(e.x - f.x, e.z - f.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestEnemy = e;
        }
      }

      let anim: CharacterAnimState = 'idle';
      let prog = 0;

      if (nearestEnemy) {
        const dx = nearestEnemy.x - f.x;
        const dz = nearestEnemy.z - f.z;
        const d = Math.hypot(dx, dz) || 1;
        f.yaw = lerpAngle(f.yaw, Math.atan2(dx, dz), 8 * dt);
        if (d > 2.2) {
          const nx = f.x + (dx / d) * 4.1 * dt;
          const nz = f.z + (dz / d) * 4.1 * dt;
          if (!this.checkWorldCollision(nx, nz, false)) {
            f.x = nx;
            f.z = nz;
          }
          anim = 'run';
        } else if (f.attackCooldown <= 0) {
          f.attackCooldown = 1.15;
          anim = 'attack_light';
          prog = 0.55;
          this.damageEnemy(nearestEnemy, f.isAlly ? 16 : 15, false);
        }
      } else {
        // Hold formation behind player
        const sinY = Math.sin(this.playerYaw);
        const cosY = Math.cos(this.playerYaw);
        const tx = this.playerX + f.formationOffsetX * cosY + f.formationOffsetZ * sinY;
        const tz = this.playerZ - f.formationOffsetX * sinY + f.formationOffsetZ * cosY;
        const dx = tx - f.x;
        const dz = tz - f.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.2) {
          f.yaw = lerpAngle(f.yaw, Math.atan2(dx, dz), 7 * dt);
          f.x += (dx / d) * Math.min(d, 5.2) * dt;
          f.z += (dz / d) * Math.min(d, 5.2) * dt;
          anim = d > 3.5 ? 'run' : 'walk';
        } else {
          f.yaw = lerpAngle(f.yaw, this.playerYaw, 5 * dt);
        }
      }

      f.y = getOpenWorldGroundHeight(f.x, f.z);
      f.rig.root.position.set(f.x, f.y, f.z);
      f.rig.root.rotation.y = f.yaw;
      poseCharacterRig(f.rig, anim, elapsed, prog, false);
    }
  }

  private updateArrows(dt: number): void {
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      a.life -= dt;
      a.vy -= 9.8 * dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.z += a.vz * dt;
      a.mesh.position.set(a.x, a.y, a.z);

      let hit = false;
      if (a.fromPlayer) {
        for (const e of this.enemies) {
          if (e.state === 'defeated') continue;
          if (Math.hypot(e.x - a.x, e.z - a.z) < 0.85 && Math.abs(e.y + 1.1 - a.y) < 1.2) {
            this.damageEnemy(e, a.damage, false);
            hit = true;
            break;
          }
        }
      } else {
        if (Math.hypot(this.playerX - a.x, this.playerZ - a.z) < 0.85 && Math.abs(this.playerY + 1.1 - a.y) < 1.2) {
          this.damagePlayer(a.damage);
          hit = true;
        }
      }

      if (hit || a.life <= 0 || a.y < getGroundHeight(a.x, a.z, this.currentRegion)) {
        this.scene.remove(a.mesh);
        this.arrows.splice(i, 1);
      }
    }
  }

  private tryMovePlayer(dx: number, dz: number, allowJumpable: boolean): void {
    const nextX = THREE.MathUtils.clamp(this.playerX + dx, WORLD_MIN_X + 10, WORLD_MAX_X - 10);
    const nextZ = THREE.MathUtils.clamp(this.playerZ + dz, WORLD_MIN_Z + 10, WORLD_MAX_Z - 10);

    if (!this.checkWorldCollision(nextX, nextZ, allowJumpable)) {
      this.playerX = nextX;
      this.playerZ = nextZ;
    } else if (!this.checkWorldCollision(nextX, this.playerZ, allowJumpable)) {
      this.playerX = nextX;
    } else if (!this.checkWorldCollision(this.playerX, nextZ, allowJumpable)) {
      this.playerZ = nextZ;
    }
  }

  private getEffectiveFloor(x: number, z: number): number {
    let floorY = getOpenWorldGroundHeight(x, z);
    if (this.builtWorld) {
      const localColliders = this.builtWorld.getNearbyColliders(x, z);
      for (const c of localColliders) {
        if (Math.abs(x - c.x) <= c.halfW + 0.35 && Math.abs(z - c.z) <= c.halfD + 0.35) {
          if (this.playerY >= c.topY - 0.55) {
            floorY = Math.max(floorY, c.topY);
          }
        }
      }
    }
    return floorY;
  }

  private checkWorldCollision(x: number, z: number, canJumpOver: boolean): boolean {
    if (!this.builtWorld) return false;
    const localColliders = this.builtWorld.getNearbyColliders(x, z);
    for (const c of localColliders) {
      if (c.isJumpable && canJumpOver) continue;
      if (Math.abs(x - c.x) < c.halfW + 0.42 && Math.abs(z - c.z) < c.halfD + 0.42) {
        if (this.playerY < c.topY - 0.55) {
          return true;
        }
      }
    }
    return false;
  }

  private updateCamera(dt: number): void {
    const presetDistances = this.mountedHorse ? [5.4, 7.8, 11.0] : [4.0, 6.0, 9.2];
    const desiredDist = presetDistances[this.camDistancePreset] || 6.0;
    this.camCurrentDist = THREE.MathUtils.damp(this.camCurrentDist, desiredDist, 8, dt);

    const targetY = this.playerY + (this.mountedHorse ? 2.15 : 1.55);
    _v1.set(this.playerX, targetY, this.playerZ);
    this.camLookTarget.lerp(_v1, 1 - Math.exp(-12 * dt));

    const horiz = Math.cos(this.camPitch) * this.camCurrentDist;
    const vert = Math.sin(this.camPitch) * this.camCurrentDist;

    let camX = this.camLookTarget.x - Math.sin(this.camYaw) * horiz;
    let camZ = this.camLookTarget.z - Math.cos(this.camYaw) * horiz;
    let camY = this.camLookTarget.y + vert;

    const groundUnderCam = getGroundHeight(camX, camZ, this.currentRegion) + 0.65;
    if (camY < groundUnderCam) camY = groundUnderCam;

    if (this.screenShake > 0) {
      camX += (Math.random() - 0.5) * this.screenShake;
      camY += (Math.random() - 0.5) * this.screenShake;
    }

    _v2.set(camX, camY, camZ);
    this.camera.position.lerp(_v2, 1 - Math.exp(-14 * dt));
    this.camera.lookAt(this.camLookTarget);
  }

  private updateNpcs(dt: number, elapsed: number): void {
    for (const npc of this.npcs) {
      const distToPlayer = Math.hypot(this.playerX - npc.x, this.playerZ - npc.z);
      if (distToPlayer > 115) {
        npc.rig.root.visible = false;
        continue;
      }
      npc.rig.root.visible = true;
      let anim: CharacterAnimState = 'idle';
      let prog = 0;

      if (npc.activity === 'patrol' || npc.activity === 'walk' || npc.activity === 'ride') {
        if (distToPlayer < 3.6) {
          npc.yaw = lerpAngle(npc.yaw, Math.atan2(this.playerX - npc.x, this.playerZ - npc.z), 6 * dt);
        } else {
          const ang = elapsed * 0.48 + npc.phaseOffset;
          const tx = npc.homeX + Math.cos(ang) * npc.patrolRadius;
          const tz = npc.homeZ + Math.sin(ang) * npc.patrolRadius;
          const dx = tx - npc.x;
          const dz = tz - npc.z;
          const len = Math.hypot(dx, dz);
          if (len > 0.15) {
            npc.yaw = lerpAngle(npc.yaw, Math.atan2(dx, dz), 5 * dt);
            npc.x += (dx / len) * 1.45 * dt;
            npc.z += (dz / len) * 1.45 * dt;
            anim = 'walk';
          }
        }
      } else if (npc.activity === 'hammer') {
        if (distToPlayer < 3.6) {
          npc.yaw = lerpAngle(npc.yaw, Math.atan2(this.playerX - npc.x, this.playerZ - npc.z), 6 * dt);
        } else {
          npc.yaw = lerpAngle(npc.yaw, 0.3, 4 * dt);
          anim = 'attack_light';
          prog = (elapsed * 1.35 + npc.phaseOffset) % 1;
        }
      } else if (npc.activity === 'farm' || npc.activity === 'well') {
        if (distToPlayer < 3.8) {
          npc.yaw = lerpAngle(npc.yaw, Math.atan2(this.playerX - npc.x, this.playerZ - npc.z), 6 * dt);
        } else {
          anim = 'walk';
        }
      } else if (distToPlayer < 4.5) {
        npc.yaw = lerpAngle(npc.yaw, Math.atan2(this.playerX - npc.x, this.playerZ - npc.z), 6 * dt);
      }

      npc.y = getOpenWorldGroundHeight(npc.x, npc.z);
      npc.rig.root.position.set(npc.x, npc.y, npc.z);
      npc.rig.root.rotation.y = npc.yaw;
      poseCharacterRig(npc.rig, anim, elapsed + npc.phaseOffset, prog, false);
    }
  }

  private updateNavigation(dt: number, elapsed: number): void {
    if (this.builtWorld && this.builtWorld.waypointBeacon.visible) {
      const crown = this.builtWorld.waypointBeacon.children[2];
      if (crown) {
        crown.rotation.y = elapsed * 2.2;
        crown.position.y = 3.2 + Math.sin(elapsed * 3) * 0.25;
      }
    }

    if (this.navReroutedTimer > 0) {
      this.navReroutedTimer = Math.max(0, this.navReroutedTimer - dt);
    }

    if (!this.navDest) {
      for (const a of this.navRoadArrows) a.visible = false;
      if (this.floatingNavChevron) this.floatingNavChevron.visible = false;
      return;
    }

    // Advance waypoints along walkable route
    while (this.navWaypointIndex < this.navRoutePoints.length - 1) {
      const wp = this.navRoutePoints[this.navWaypointIndex];
      if (Math.hypot(wp.x - this.playerX, wp.z - this.playerZ) < 5.0) {
        this.navWaypointIndex++;
      } else {
        break;
      }
    }

    const analysis = analyzeNavigationRoute(
      this.playerX,
      this.playerZ,
      this.navRoutePoints,
      this.navWaypointIndex,
      this.lastPlayerMoveSpeed,
      this.navDest.category
    );

    this.navRemainingDist = analysis.remainingDistance;
    this.navEtaSec = analysis.etaSeconds;
    this.navTurnInstruction = analysis.turnInstruction;

    if (analysis.remainingDistance <= 6.2) {
      if (!this.navArrived) {
        this.navArrived = true;
        soundEngine.playTutariFanfare(true);
        this.combatFeedback = 'DESTINATION REACHED';
        this.feedbackTimer = 2.6;
      }
      for (const a of this.navRoadArrows) a.visible = false;
      if (this.floatingNavChevron) this.floatingNavChevron.visible = false;
      return;
    }

    // Automatic Google Maps-style recalculation when player leaves road route (> 14m)
    this.navRecalcTimer += dt;
    if (this.navRecalcTimer >= 1.1) {
      this.navRecalcTimer = 0;
      if (analysis.offRouteDistance > 14) {
        this.navRoutePoints = computeWalkableRoute(
          this.playerX,
          this.playerZ,
          this.navDest.worldX,
          this.navDest.worldZ
        );
        this.navWaypointIndex = 0;
        this.navReroutedTimer = 2.8;
        this.callbacks.onToastMessage?.('ROUTE RECALCULATED');
      }
    }

    // Position 3D Ground Road Arrows along remaining route ahead of player
    const pts = [
      { x: this.playerX, z: this.playerZ },
      ...this.navRoutePoints.slice(this.navWaypointIndex),
    ];

    const arrowStep = 5.4;
    let arrowIdx = 0;
    let carry = 2.6; // start 2.6m ahead of player so arrow never clips player boots/horse

    for (let s = 0; s < pts.length - 1 && arrowIdx < this.navRoadArrows.length; s++) {
      const a = pts[s];
      const b = pts[s + 1];
      const segDx = b.x - a.x;
      const segDz = b.z - a.z;
      const segLen = Math.hypot(segDx, segDz);
      if (segLen < 0.5) continue;

      const yaw = Math.atan2(segDx, segDz);
      let d = carry;
      while (d <= segLen && arrowIdx < this.navRoadArrows.length) {
        const t = d / segLen;
        const ax = a.x + segDx * t;
        const az = a.z + segDz * t;
        const ay0 = getOpenWorldGroundHeight(ax - (segDx / segLen) * 0.6, az - (segDz / segLen) * 0.6);
        const ay1 = getOpenWorldGroundHeight(ax + (segDx / segLen) * 0.6, az + (segDz / segLen) * 0.6);
        const ay = getOpenWorldGroundHeight(ax, az);
        const pitch = -Math.atan2(ay1 - ay0, 1.2);

        const mesh = this.navRoadArrows[arrowIdx];
        const nearTurn = s < pts.length - 2 && segLen - d < 4.5;
        mesh.material =
          this.navMode === 'sea' && this.navArrowSeaMat
            ? this.navArrowSeaMat
            : nearTurn && this.navArrowGoldMat
            ? this.navArrowGoldMat
            : this.navArrowSaffronMat!;
        const pulse = 1 + 0.08 * Math.sin(elapsed * 4.5 - arrowIdx * 0.55);
        const baseScale = nearTurn ? 1.24 : 0.96;
        mesh.scale.set(baseScale * pulse, 1, baseScale * pulse);
        mesh.position.set(ax, (this.navMode === 'sea' ? 0.35 : ay + 0.14), az);
        mesh.rotation.order = 'YXZ';
        mesh.rotation.y = yaw;
        mesh.rotation.x = this.navMode === 'sea' ? 0 : pitch;
        mesh.visible = true;

        arrowIdx++;
        d += arrowStep;
      }
      carry = d - segLen;
    }

    for (let i = arrowIdx; i < this.navRoadArrows.length; i++) {
      this.navRoadArrows[i].visible = false;
    }

    // Floating 3D directional turn indicator smoothly hovering ahead of player
    if (this.floatingNavChevron && pts.length >= 2) {
      const nextPt = pts[1];
      const fdx = nextPt.x - this.playerX;
      const fdz = nextPt.z - this.playerZ;
      const flen = Math.hypot(fdx, fdz) || 1;
      const hoverDist = Math.min(3.6, flen * 0.65);
      const hx = this.playerX + (fdx / flen) * hoverDist;
      const hz = this.playerZ + (fdz / flen) * hoverDist;
      const hy = getOpenWorldGroundHeight(hx, hz) + (this.mountedHorse ? 2.5 : 2.15) + Math.sin(elapsed * 3.4) * 0.12;
      this.floatingNavChevron.position.set(hx, hy, hz);
      this.floatingNavChevron.rotation.order = 'YXZ';
      this.floatingNavChevron.rotation.y = lerpAngle(
        this.floatingNavChevron.rotation.y,
        Math.atan2(fdx, fdz),
        Math.min(1, 10 * dt)
      );
      this.floatingNavChevron.rotation.x = 0.22;
      this.floatingNavChevron.visible = true;
    }
  }

  private emitHud(): void {
    let interactionPrompt: string | null = null;
    if (this.mountedHorse) {
      interactionPrompt = 'dismount';
    } else {
      for (const h of this.horses) {
        if (Math.hypot(h.x - this.playerX, h.z - this.playerZ) < 3.4) {
          interactionPrompt = 'mount';
          break;
        }
      }
      if (!interactionPrompt && this.builtWorld) {
        for (const col of this.builtWorld.collectibles) {
          if (!col.collected && Math.hypot(col.x - this.playerX, col.z - this.playerZ) < 3.0) {
            interactionPrompt = 'collect';
            break;
          }
        }
      }
      if (!interactionPrompt && this.builtWorld) {
        for (const sp of this.builtWorld.supplyProps) {
          if (!sp.inspected && Math.hypot(sp.x - this.playerX, sp.z - this.playerZ) < 3.2) {
            interactionPrompt = 'inspectCrate';
            break;
          }
        }
      }
      if (!interactionPrompt && this.builtWorld) {
        for (const b of this.builtWorld.boards) {
          if (Math.hypot(b.x - this.playerX, b.z - this.playerZ) < 3.4) {
            interactionPrompt = 'inspect';
            break;
          }
        }
      }
      if (!interactionPrompt) {
        for (const npc of this.npcs) {
          if (Math.hypot(npc.x - this.playerX, npc.z - this.playerZ) < 3.6) {
            interactionPrompt = 'talk';
            break;
          }
        }
      }
      if (!interactionPrompt && this.builtWorld) {
        for (const cl of this.builtWorld.climbables) {
          if (Math.hypot(cl.x - this.playerX, cl.z - this.playerZ) < cl.radius + 0.6) {
            interactionPrompt = 'climb';
            break;
          }
        }
      }
    }

    const locked = this.lockedEnemyId
      ? this.enemies.find((e) => e.id === this.lockedEnemyId && e.state !== 'defeated') || null
      : null;

    const markers: HudState['minimapMarkers'] = [];
    const maxMapDist = 90;
    this.enemies.forEach((e) => {
      if (e.state !== 'defeated' && Math.hypot(e.x - this.playerX, e.z - this.playerZ) < maxMapDist) {
        markers.push({ x: e.x, z: e.z, type: 'enemy' });
      }
    });
    this.friendlyTroops.forEach((f) => {
      if (f.state !== 'defeated' && Math.hypot(f.x - this.playerX, f.z - this.playerZ) < maxMapDist) {
        markers.push({ x: f.x, z: f.z, type: 'ally' });
      }
    });
    this.horses.forEach((h) => {
      if (h !== this.mountedHorse && Math.hypot(h.x - this.playerX, h.z - this.playerZ) < maxMapDist) {
        markers.push({ x: h.x, z: h.z, type: 'horse' });
      }
    });
    this.npcs.forEach((n) => {
      if (Math.hypot(n.x - this.playerX, n.z - this.playerZ) < maxMapDist) {
        markers.push({ x: n.x, z: n.z, type: n.isVillageNpc ? 'village' : 'npc' });
      }
    });
    if (this.builtWorld) {
      this.builtWorld.collectibles.forEach((c) => {
        if (!c.collected && Math.hypot(c.x - this.playerX, c.z - this.playerZ) < maxMapDist) {
          markers.push({ x: c.x, z: c.z, type: 'collectible' });
        }
      });
    }

    // Real-time directional arrow calculation relative to camera view forward
    let navArrowAngleRad = 0;
    let navWrongWay = false;
    let navDistance = 0;
    let navNextWaypoint: { x: number; z: number } | null = null;
    if (this.navDest) {
      navDistance = this.navRemainingDist || Math.round(Math.hypot(this.navDest.worldX - this.playerX, this.navDest.worldZ - this.playerZ));
      const wp = this.navRoutePoints[this.navWaypointIndex] || {
        x: this.navDest.worldX,
        z: this.navDest.worldZ,
      };
      navNextWaypoint = wp;
      this.camera.getWorldDirection(_camFwd);
      const fwdLen = Math.hypot(_camFwd.x, _camFwd.z) || 1;
      const fx = _camFwd.x / fwdLen;
      const fz = _camFwd.z / fwdLen;
      const rx = -fz;
      const rz = fx;
      const tx = wp.x - this.playerX;
      const tz = wp.z - this.playerZ;
      const tLen = Math.hypot(tx, tz) || 1;
      const dotFwd = tx * fx + tz * fz;
      const dotRight = tx * rx + tz * rz;
      navArrowAngleRad = Math.atan2(dotRight, dotFwd);
      navWrongWay = !this.navArrived && distSafeWrongWay(dotFwd, tLen);
    }

    const activeSideDef = this.activeSideMissionId ? SIDE_MISSIONS[this.activeSideMissionId] : null;
    const friendlyAlive = this.friendlyTroops.filter((f) => !f.isAlly && f.state !== 'defeated').length;
    const alliedAlive = this.friendlyTroops.filter((f) => f.isAlly && f.state !== 'defeated').length;
    const enemyAlive = this.enemies.filter((e) => e.state !== 'defeated').length;

    const hud: HudState = {
      playerHp: Math.round(this.playerHp),
      playerMaxHp: this.playerMaxHp,
      playerStamina: Math.round(this.playerStamina),
      playerMaxStamina: this.playerMaxStamina,
      isMounted: Boolean(this.mountedHorse),
      horseHp: this.mountedHorse ? Math.round(this.mountedHorse.hp) : 0,
      horseMaxHp: this.mountedHorse ? this.mountedHorse.maxHp : 140,
      horseStamina: this.mountedHorse ? Math.round(this.mountedHorse.stamina) : 0,
      horseMaxStamina: this.mountedHorse ? this.mountedHorse.maxStamina : 100,
      horseSpeedMode: this.mountedHorse ? this.mountedHorse.gait : 'stand',
      weapon: this.playerWeapon,
      regionId: this.currentRegion.id,
      regionName: this.currentRegion.name[this.language] || this.currentRegion.name.en,
      timeOfDayLabel: this.currentWeather,
      weather: this.currentWeather,
      stealthAlert: Math.round(this.stealthAlert),
      lockedEnemyName: locked ? locked.name : null,
      lockedEnemyHp: locked ? locked.hp : 0,
      lockedEnemyMaxHp: locked ? locked.maxHp : 100,
      interactionPrompt,
      missionTitle: this.activeMission
        ? this.activeMission.title[this.language] || this.activeMission.title.en
        : this.activeStrategicBattle
        ? `${this.activeStrategicBattle.isSiege ? 'Fort Siege' : 'Battle'}: ${this.currentRegion.name[this.language] || this.currentRegion.name.en}`
        : null,
      objectives: this.activeMission
        ? this.activeMission.objectives.map((o) => {
            const cur = this.missionProgress[o.id] || 0;
            return {
              id: o.id,
              text: o.description[this.language] || o.description.en,
              current: cur,
              target: o.targetCount,
              done: cur >= o.targetCount,
            };
          })
        : [],
      timerSec: this.missionTimer !== null ? Math.ceil(this.missionTimer) : null,
      comboCount: this.comboCount,
      combatFeedback: this.combatFeedback,
      minimapPlayer: { x: this.playerX, z: this.playerZ, yaw: this.playerYaw },
      minimapMarkers: markers,
      navActive: Boolean(this.navDest),
      navDestId: this.navDest ? this.navDest.id : null,
      navDestName: this.navDest ? this.navDest.name[this.language] || this.navDest.name.en : null,
      navDistance,
      navEtaSec: this.navEtaSec,
      navTurnInstruction: this.navArrived ? 'arrived' : this.navTurnInstruction,
      navRerouted: this.navReroutedTimer > 0,
      navArrowAngleRad,
      navWrongWay,
      navArrived: this.navArrived,
      navRoutePoints: this.navDest ? this.navRoutePoints : [],
      navNextWaypoint,
      activeSideMission: activeSideDef
        ? {
            id: activeSideDef.id,
            code: activeSideDef.code,
            title: activeSideDef.title[this.language] || activeSideDef.title.en,
            current: this.activeSideProgress,
            target: activeSideDef.targetCount,
          }
        : null,
      friendlyCount: friendlyAlive,
      alliedCount: alliedAlive,
      strategicBattle: this.activeStrategicBattle
        ? {
            title: `${this.activeStrategicBattle.isSiege ? 'Fort Siege' : 'Field Battle'} · ${this.currentRegion.name.en}`,
            enemyRemaining: enemyAlive,
            friendlyRemaining: friendlyAlive,
            alliedRemaining: alliedAlive,
            morale: this.battleMorale,
            supplyLevel: Math.round(this.battleSupplyLevel),
            isSiege: this.activeStrategicBattle.isSiege,
          }
        : null,
      activeRole: this.activeRole,
      spyDisguise: this.spyDisguise,
      spySuspicion: Math.round(this.spySuspicion),
      spyStatus: this.spyStatus,
      spyTargetKingdomId: this.spyTargetKingdomId,
      intelHint:
        this.activeRole === 'spy'
          ? 'Press [O] near guards, forts, ships, or traders to record intelligence.'
          : this.activeBoat
          ? 'WASD sail · Space anchor · E dock/disembark'
          : null,
      isSailing: Boolean(this.activeBoat),
      shipName: this.activeBoat ? this.activeBoat.name : null,
      shipClass: this.activeBoat ? this.activeBoat.shipClass : null,
      shipSpeedKnots: this.activeBoat ? Math.round(Math.abs(this.activeBoat.speed) * 1.45) : 0,
      windAngleDeg: Math.round(((this.windAngleRad * 180) / Math.PI + 360) % 360),
      isAnchored: this.activeBoat ? this.activeBoat.anchored : false,
      navMode: this.navMode,
      nearBoatPrompt: !this.activeBoat
        ? this.boats.find((b) => Math.hypot(b.x - this.playerX, b.z - this.playerZ) < 6.5)?.name || null
        : null,
    };

    this.callbacks.onHudUpdate(hud);
  }

  private updateBoatSailing(dt: number, elapsed: number): void {
    const b = this.activeBoat;
    if (!b) return;
    const spec = SHIP_CLASS_SPECS[b.shipClass];
    const maxSpeed = Math.max(6.5, spec.speedKnots * 0.72);

    const fwd =
      (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
      (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0) -
      this.joystickY;
    const turn =
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0) -
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
      this.joystickX;

    if (!b.anchored) {
      b.yaw += turn * (1.2 + (Math.abs(b.speed) > 1 ? 0.45 : 0)) * dt;
      const windAlign = Math.cos(b.yaw - this.windAngleRad);
      const windBoost = 0.85 + Math.max(0, windAlign) * 0.35;
      const targetSpd = fwd * maxSpeed * windBoost;
      b.speed = THREE.MathUtils.damp(b.speed, targetSpd, 2.2, dt);
      b.x = THREE.MathUtils.clamp(b.x + Math.sin(b.yaw) * b.speed * dt, WORLD_MIN_X + 18, WORLD_MAX_X - 18);
      b.z = THREE.MathUtils.clamp(b.z + Math.cos(b.yaw) * b.speed * dt, WORLD_MIN_Z + 18, WORLD_MAX_Z - 18);
      this.lastPlayerMoveSpeed = Math.max(6, Math.abs(b.speed));
    } else {
      b.speed = THREE.MathUtils.damp(b.speed, 0, 5, dt);
    }

    b.y = -0.22 + Math.sin(elapsed * 1.65 + b.phaseOffset) * 0.14;
    b.built.group.position.set(b.x, b.y, b.z);
    b.built.group.rotation.set(
      Math.sin(elapsed * 1.2 + b.phaseOffset) * 0.03,
      b.yaw,
      Math.cos(elapsed * 1.45 + b.phaseOffset) * 0.045
    );
    if (b.built.sailPivot) {
      const sailTarget = THREE.MathUtils.clamp((this.windAngleRad - b.yaw) * 0.3, -0.55, 0.55);
      b.built.sailPivot.rotation.y = THREE.MathUtils.damp(b.built.sailPivot.rotation.y, sailTarget, 3, dt);
    }

    // Place player on deck cleanly
    this.playerX = b.x;
    this.playerZ = b.z;
    this.playerY = b.y + 1.25;
    this.playerYaw = b.yaw;
    this.playerRig.root.position.set(b.x, this.playerY, b.z);
    this.playerRig.root.rotation.y = b.yaw;
    poseCharacterRig(this.playerRig, 'idle', elapsed, 0, false);
  }

  private updateAmbientBoats(dt: number, elapsed: number): void {
    this.windAngleRad += dt * 0.015;
    for (const b of this.boats) {
      if (b === this.activeBoat) continue;
      b.y = -0.25 + Math.sin(elapsed * 1.4 + b.phaseOffset) * 0.11;
      b.built.group.position.set(b.x, b.y, b.z);
      b.built.group.rotation.set(
        Math.sin(elapsed * 1.1 + b.phaseOffset) * 0.025,
        b.yaw,
        Math.cos(elapsed * 1.3 + b.phaseOffset) * 0.035
      );
      if (b.built.pennant) {
        b.built.pennant.rotation.y = Math.sin(elapsed * 3.8 + b.phaseOffset) * 0.22;
      }
    }
  }

  private updatePersonalSpySystem(dt: number): void {
    if (this.spyObserveCooldown > 0) this.spyObserveCooldown = Math.max(0, this.spyObserveCooldown - dt);
    if (this.activeRole !== 'spy') {
      this.spySuspicion = Math.max(0, this.spySuspicion - dt * 6);
      this.spyStatus = 'hidden';
      return;
    }

    const mult = SPY_DISGUISES[this.spyDisguise].suspicionMult;
    let nearestEnemyDist = Infinity;
    for (const e of this.enemies) {
      if (e.state === 'defeated') continue;
      const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
      if (d < nearestEnemyDist) nearestEnemyDist = d;
    }

    const armedPenalty = this.playerWeapon !== 'unarmed' && this.spyDisguise === 'none' ? 1.5 : 1.0;
    if (nearestEnemyDist < 12) {
      const gain = ((12 - nearestEnemyDist) * 1.25 + 3.2) * mult * armedPenalty;
      this.spySuspicion = Math.min(100, this.spySuspicion + gain * dt);
    } else if (nearestEnemyDist < 22) {
      this.spySuspicion = Math.min(100, this.spySuspicion + 1.1 * mult * dt);
    } else {
      this.spySuspicion = Math.max(0, this.spySuspicion - 5.5 * dt);
    }

    const prevStatus = this.spyStatus;
    if (this.spySuspicion >= 92) this.spyStatus = 'discovered';
    else if (this.spySuspicion >= 72) this.spyStatus = 'pursued';
    else if (this.spySuspicion >= 48) this.spyStatus = 'questioned';
    else if (this.spySuspicion >= 22) this.spyStatus = 'observed';
    else this.spyStatus = 'hidden';

    if (this.spyStatus === 'discovered' || this.spyStatus === 'pursued') {
      this.stealthAlert = Math.max(this.stealthAlert, this.spySuspicion);
    }
    this.spyStatusEmitTimer += dt;
    if (this.spyStatus !== prevStatus || this.spyStatusEmitTimer >= 1.5) {
      this.spyStatusEmitTimer = 0;
      this.callbacks.onSpyStatusChange?.({
        suspicion: Math.round(this.spySuspicion),
        alert: this.spyStatus,
      });
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.mode === 'menu_backdrop') return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (e.code === 'Escape') {
        (e.target as HTMLElement).blur();
      }
      return;
    }
    if (e.code === 'Escape') {
      this.callbacks.onPauseRequest();
      return;
    }
    this.keys[e.code] = true;
    if (e.repeat) return;

    if (e.code === 'Space') {
      e.preventDefault();
      if (this.activeBoat) {
        this.toggleBoatAnchor();
      } else {
        this.triggerAction('jump');
      }
    } else if (e.code === 'KeyE') {
      this.triggerAction('interact');
    } else if (e.code === 'KeyO') {
      this.observeSpyIntel();
    } else if (e.code === 'KeyQ') {
      this.triggerAction('switchWeapon');
    } else if (e.code === 'KeyF') {
      this.triggerAction('targetLock');
    } else if (e.code === 'KeyR') {
      this.triggerAction('specialAttack');
    } else if (e.code === 'KeyC') {
      this.triggerAction('toggleCamera');
    } else if (e.code === 'KeyV' || e.code === 'ControlLeft') {
      this.triggerAction('dodge');
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.mode === 'menu_backdrop' || this.paused) return;
    const canvas = this.renderer.domElement;
    if (e.target !== canvas) return;
    soundEngine.unlock();

    if (e.button === 0) {
      this.isDraggingCam = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      // Left click triggers attack if not dragging far (handled on mouseup or immediate tap)
      this.performAttack(Boolean(this.keys['ShiftLeft']));
    } else if (e.button === 2) {
      this.keys['MouseRight'] = true;
      this.blockStartTime = performance.now();
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.mode === 'menu_backdrop' || this.paused) return;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.orbitCamera(e.movementX, e.movementY);
    } else if (this.isDraggingCam) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.orbitCamera(dx, dy);
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.isDraggingCam = false;
    if (e.button === 2) this.keys['MouseRight'] = false;
  };

  private onContextMenu = (e: MouseEvent) => {
    if (e.target === this.renderer.domElement) e.preventDefault();
  };

  private onWheel = (e: WheelEvent) => {
    if (this.mode === 'menu_backdrop' || this.paused) return;
    this.camDistancePreset = e.deltaY > 0 ? Math.min(2, this.camDistancePreset + 1) : Math.max(0, this.camDistancePreset - 1);
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLostChange?.(true);
  };

  private onContextRestored = () => {
    this.callbacks.onContextLostChange?.(false);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('resize', this.onResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('resize', this.onResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.clearDynamicEntities();
    this.navRoadArrows.forEach((a) => this.scene.remove(a));
    if (this.floatingNavChevron) this.scene.remove(this.floatingNavChevron);
    this.navArrowGeo?.dispose();
    this.navArrowSaffronMat?.dispose();
    this.navArrowGoldMat?.dispose();
    this.navArrowSeaMat?.dispose();
    this.builtWorld?.dispose();
    this.renderer.dispose();
  }
}

function distSafeWrongWay(dotFwd: number, tLen: number): boolean {
  return tLen > 5 && dotFwd / tLen < -0.35;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
