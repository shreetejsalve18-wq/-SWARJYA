import {
  createUserWithEmailAndPassword,
  deleteUser,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { createInitialStrategyState } from '../data/military';
import { ensureExtendedStrategyState } from '../utils/intelligenceEngine';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { PlayerAccountProfile, SaveData, StrategyWorldState } from '../types/game';
import {
  computeLevelFromXp,
  createInitialSaveData,
  loadStrategyState,
  lookupEmailByUsernameHint,
  persistSaveData,
  persistStrategyState,
  rememberUsernameHint,
  sanitizeHorseCustomization,
  sanitizeSaveData,
} from '../utils/storage';

export class AuthActionError extends Error {
  public readonly code: string;
  public readonly requiresConsoleEmailProvider: boolean;

  constructor(message: string, code = 'auth/error', requiresConsoleEmailProvider = false) {
    super(message);
    this.name = 'AuthActionError';
    this.code = code;
    this.requiresConsoleEmailProvider = requiresConsoleEmailProvider;
  }
}

export function normalizeUsernameInput(raw: string): string {
  return raw.trim();
}

export function validateUsernameFormat(username: string): string | null {
  if (username.length < 3 || username.length > 24) {
    return 'Username must be between 3 and 24 characters.';
  }
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return 'Username may contain only letters, numbers, and underscores (_).';
  }
  return null;
}

export function generatePlayerId(uid: string): string {
  return `MAR-${uid.slice(0, 8).toUpperCase()}`;
}

function deriveSafeUsername(user: User): string {
  const baseSource =
    user.displayName || (user.email ? user.email.split('@')[0] : '') || `warrior_${user.uid.slice(0, 6)}`;
  let cleaned = baseSource.replace(/[^a-zA-Z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  if (cleaned.length < 3) {
    cleaned = `warrior_${user.uid.slice(0, 6)}`;
  }
  return cleaned.slice(0, 22);
}

export function buildProgressionPayload(uid: string, save: SaveData) {
  const safe = sanitizeSaveData(save);
  return {
    uid,
    xp: safe.xp,
    level: computeLevelFromXp(safe.xp),
    completedMissions: safe.completedMissions,
    completedSideMissions: safe.completedSideMissions,
    discoveredRegions: safe.discoveredRegions,
    discoveredLocations: safe.discoveredLocations,
    unlockedAchievements: safe.unlockedAchievements,
    enemiesDefeated: safe.enemiesDefeated,
    distanceRidden: Math.round(safe.distanceRidden),
  };
}

export function buildCustomizationPayload(uid: string, save: SaveData) {
  const safe = sanitizeSaveData(save);
  const horse = sanitizeHorseCustomization(safe.horseCustomization);
  return {
    uid,
    activeCharacterId: safe.activeCharacterId,
    selectedWeapon: safe.selectedWeapon,
    savedCharacters: safe.savedCharacters.map((c) => ({ ...c })),
    horseCustomization: {
      coat: horse.coat,
      saddle: horse.saddle,
      saddleColor: horse.saddleColor,
      decorativePlume: horse.decorativePlume,
      chamfronArmour: horse.chamfronArmour,
    },
    settings: {
      language: safe.settings.language,
      difficulty: safe.settings.difficulty,
      graphicsQuality: safe.settings.graphicsQuality,
      musicVolume: safe.settings.musicVolume,
      sfxVolume: safe.settings.sfxVolume,
      touchMode: safe.settings.touchMode,
      cameraSensitivity: safe.settings.cameraSensitivity,
    },
  };
}

export function buildInventoryPayload(uid: string, save: SaveData) {
  const safe = sanitizeSaveData(save);
  return {
    uid,
    collectiblesFound: safe.collectiblesFound,
    unlockedRewards: safe.unlockedRewards,
  };
}

export function buildSaveGamePayload(uid: string, save: SaveData) {
  const safe = sanitizeSaveData(save);
  return {
    uid,
    lastPlayedRegion: safe.savedPosition.lastPlayedRegion,
    lastPlayedMode: safe.savedPosition.lastPlayedMode,
    playerX: Number(safe.savedPosition.playerX.toFixed(2)),
    playerY: Number(safe.savedPosition.playerY.toFixed(2)),
    playerZ: Number(safe.savedPosition.playerZ.toFixed(2)),
    playerYaw: Number(safe.savedPosition.playerYaw.toFixed(3)),
    playerHp: Math.round(safe.savedPosition.playerHp),
    playerStamina: Math.round(safe.savedPosition.playerStamina),
    isMounted: safe.savedPosition.isMounted,
    navDestId: safe.savedPosition.navDestId ?? null,
  };
}

function mapFirebaseAuthError(err: unknown): AuthActionError {
  const code =
    typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : 'auth/unknown';
  switch (code) {
    case 'auth/operation-not-allowed':
      return new AuthActionError(
        'Email/Password sign-in is not yet enabled on this Firebase project. Enable Email/Password in Firebase Console or use Google Sign-In below.',
        code,
        true
      );
    case 'auth/email-already-in-use':
      return new AuthActionError('An account with this email address already exists.', code);
    case 'auth/invalid-email':
      return new AuthActionError('Please enter a valid email address.', code);
    case 'auth/weak-password':
      return new AuthActionError('Password must be at least 6 characters long.', code);
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return new AuthActionError('Invalid email/username or password.', code);
    case 'auth/too-many-requests':
      return new AuthActionError('Too many attempts. Please wait a moment and try again.', code);
    case 'auth/popup-closed-by-user':
      return new AuthActionError('Google sign-in window was closed before completing.', code);
    case 'auth/popup-blocked':
      return new AuthActionError('Sign-in popup was blocked by your browser. Please allow popups and retry.', code);
    default:
      return new AuthActionError(
        err instanceof Error ? err.message : 'Authentication failed. Please try again.',
        code
      );
  }
}

export async function initializeAccountRecords(
  user: User,
  preferredUsername?: string,
  initialSave?: SaveData
): Promise<{ profile: PlayerAccountProfile; saveData: SaveData }> {
  const uid = user.uid;
  const email = user.email || `${uid}@swarajya.local`;
  const baseUsername = preferredUsername
    ? preferredUsername.trim()
    : deriveSafeUsername(user);

  let chosenUsername = baseUsername;
  let usernameKey = chosenUsername.toLowerCase();

  // Ensure username claim does not collide with another user
  const claimPath = `usernames/${usernameKey}`;
  try {
    const existingClaim = await getDoc(doc(db, 'usernames', usernameKey));
    if (existingClaim.exists() && existingClaim.data()?.uid !== uid) {
      chosenUsername = `${chosenUsername.slice(0, 20)}_${uid.slice(0, 4)}`;
      usernameKey = chosenUsername.toLowerCase();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, claimPath);
  }

  const profile: PlayerAccountProfile = {
    uid,
    username: chosenUsername,
    displayName: (user.displayName || chosenUsername).slice(0, 64),
    email,
    playerId: generatePlayerId(uid),
  };

  const saveData = sanitizeSaveData(initialSave || createInitialSaveData());

  const batch = writeBatch(db);
  batch.set(doc(db, 'usernames', usernameKey), {
    uid,
    username: profile.username,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', uid), {
    uid: profile.uid,
    username: profile.username,
    displayName: profile.displayName,
    email: profile.email,
    playerId: profile.playerId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', uid, 'records', 'progression'), {
    ...buildProgressionPayload(uid, saveData),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', uid, 'records', 'customization'), {
    ...buildCustomizationPayload(uid, saveData),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', uid, 'records', 'inventory'), {
    ...buildInventoryPayload(uid, saveData),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', uid, 'records', 'savegame'), {
    ...buildSaveGamePayload(uid, saveData),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }

  rememberUsernameHint(profile.username, profile.email);
  persistSaveData(saveData, uid);
  return { profile, saveData };
}

let pendingRegistrationBarrier: Promise<{
  profile: PlayerAccountProfile;
  saveData: SaveData;
} | null> | null = null;

export async function registerWithEmailPassword(params: {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<{ profile: PlayerAccountProfile; saveData: SaveData }> {
  const username = normalizeUsernameInput(params.username);
  const email = params.email.trim();
  const password = params.password;

  const usernameErr = validateUsernameFormat(username);
  if (usernameErr) {
    throw new AuthActionError(usernameErr, 'auth/invalid-username');
  }
  if (!email.includes('@') || email.length < 5) {
    throw new AuthActionError('Please enter a valid email address.', 'auth/invalid-email');
  }
  if (password.length < 6) {
    throw new AuthActionError('Password must be at least 6 characters long.', 'auth/weak-password');
  }
  if (password !== params.confirmPassword) {
    throw new AuthActionError('Passwords do not match.', 'auth/password-mismatch');
  }

  let resolveBarrier!: (
    res: { profile: PlayerAccountProfile; saveData: SaveData } | null
  ) => void;
  const barrier = new Promise<{
    profile: PlayerAccountProfile;
    saveData: SaveData;
  } | null>((res) => {
    resolveBarrier = res;
  });
  pendingRegistrationBarrier = barrier;

  try {
    let userCred;
    try {
      userCred = await createUserWithEmailAndPassword(auth, email, password);
    } catch (err) {
      throw mapFirebaseAuthError(err);
    }

    const user = userCred.user;
    const usernameKey = username.toLowerCase();

    try {
      const existingClaim = await getDoc(doc(db, 'usernames', usernameKey));
      if (existingClaim.exists() && existingClaim.data()?.uid !== user.uid) {
        await deleteUser(user).catch(() => undefined);
        throw new AuthActionError(
          'That username is already taken. Please choose another username.',
          'auth/username-taken'
        );
      }
    } catch (err) {
      if (err instanceof AuthActionError) throw err;
      await deleteUser(user).catch(() => undefined);
      handleFirestoreError(err, OperationType.GET, `usernames/${usernameKey}`);
    }

    await updateProfile(user, { displayName: username }).catch(() => undefined);
    void sendEmailVerification(user).catch(() => undefined);

    const result = await initializeAccountRecords(user, username, createInitialSaveData());
    resolveBarrier(result);
    return result;
  } catch (err) {
    resolveBarrier(null);
    throw err;
  } finally {
    if (pendingRegistrationBarrier === barrier) {
      pendingRegistrationBarrier = null;
    }
  }
}

function resolveLoginEmail(identifier: string): string {
  const trimmed = identifier.trim();
  if (!trimmed) {
    throw new AuthActionError('Please enter your email address or username.', 'auth/missing-identifier');
  }
  if (trimmed.includes('@')) return trimmed;
  const cachedEmail = lookupEmailByUsernameHint(trimmed);
  if (!cachedEmail) {
    throw new AuthActionError(
      'Username lookup is cached per browser. On a new browser or device, please log in with your registered email address once.',
      'auth/username-not-cached'
    );
  }
  return cachedEmail;
}

export async function loginWithIdentifierAndPassword(
  identifier: string,
  password: string
): Promise<{ profile: PlayerAccountProfile; saveData: SaveData }> {
  const email = resolveLoginEmail(identifier);
  if (!password) {
    throw new AuthActionError('Please enter your password.', 'auth/missing-password');
  }

  let userCred;
  try {
    userCred = await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    throw mapFirebaseAuthError(err);
  }

  return loadPlayerAccount(userCred.user);
}

export async function loginWithGooglePopup(): Promise<{
  profile: PlayerAccountProfile;
  saveData: SaveData;
}> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  let userCred;
  try {
    userCred = await signInWithPopup(auth, provider);
  } catch (err) {
    throw mapFirebaseAuthError(err);
  }
  return loadPlayerAccount(userCred.user);
}

export async function resetPasswordForIdentifier(identifier: string): Promise<string> {
  const email = resolveLoginEmail(identifier);
  try {
    await sendPasswordResetEmail(auth, email);
    return email;
  } catch (err) {
    throw mapFirebaseAuthError(err);
  }
}

export async function logoutAccount(): Promise<void> {
  await signOut(auth);
}

export async function loadPlayerAccount(
  user: User
): Promise<{ profile: PlayerAccountProfile; saveData: SaveData }> {
  if (pendingRegistrationBarrier) {
    const registered = await pendingRegistrationBarrier;
    if (registered && registered.profile.uid === user.uid) {
      return registered;
    }
  }
  const uid = user.uid;
  const rootPath = `users/${uid}`;

  let rootSnap;
  let progSnap;
  let custSnap;
  let invSnap;
  let saveSnap;

  try {
    [rootSnap, progSnap, custSnap, invSnap, saveSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDoc(doc(db, 'users', uid, 'records', 'progression')),
      getDoc(doc(db, 'users', uid, 'records', 'customization')),
      getDoc(doc(db, 'users', uid, 'records', 'inventory')),
      getDoc(doc(db, 'users', uid, 'records', 'savegame')),
    ]);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, rootPath);
  }

  if (!rootSnap.exists()) {
    return initializeAccountRecords(user);
  }

  const rootData = rootSnap.data();
  const profile: PlayerAccountProfile = {
    uid,
    username: String(rootData.username || deriveSafeUsername(user)),
    displayName: String(rootData.displayName || rootData.username || 'Maratha Warrior'),
    email: String(rootData.email || user.email || ''),
    playerId: String(rootData.playerId || generatePlayerId(uid)),
  };

  const base = createInitialSaveData();
  const progData = progSnap.exists() ? progSnap.data() : {};
  const custData = custSnap.exists() ? custSnap.data() : {};
  const invData = invSnap.exists() ? invSnap.data() : {};
  const saveGameData = saveSnap.exists() ? saveSnap.data() : {};

  const merged = sanitizeSaveData({
    ...base,
    ...progData,
    ...custData,
    ...invData,
    lastPlayedRegion: saveGameData.lastPlayedRegion ?? base.lastPlayedRegion,
    lastPlayedMode: saveGameData.lastPlayedMode ?? base.lastPlayedMode,
    savedPosition: {
      lastPlayedRegion: saveGameData.lastPlayedRegion ?? base.savedPosition.lastPlayedRegion,
      lastPlayedMode: saveGameData.lastPlayedMode ?? base.savedPosition.lastPlayedMode,
      playerX: saveGameData.playerX ?? base.savedPosition.playerX,
      playerY: saveGameData.playerY ?? base.savedPosition.playerY,
      playerZ: saveGameData.playerZ ?? base.savedPosition.playerZ,
      playerYaw: saveGameData.playerYaw ?? base.savedPosition.playerYaw,
      playerHp: saveGameData.playerHp ?? base.savedPosition.playerHp,
      playerStamina: saveGameData.playerStamina ?? base.savedPosition.playerStamina,
      isMounted: saveGameData.isMounted ?? base.savedPosition.isMounted,
      navDestId: saveGameData.navDestId ?? null,
    },
  });

  // Backfill any missing subcollection docs safely
  const missingBatch = writeBatch(db);
  let hasMissing = false;
  if (!progSnap.exists()) {
    hasMissing = true;
    missingBatch.set(doc(db, 'users', uid, 'records', 'progression'), {
      ...buildProgressionPayload(uid, merged),
      updatedAt: serverTimestamp(),
    });
  }
  if (!custSnap.exists()) {
    hasMissing = true;
    missingBatch.set(doc(db, 'users', uid, 'records', 'customization'), {
      ...buildCustomizationPayload(uid, merged),
      updatedAt: serverTimestamp(),
    });
  }
  if (!invSnap.exists()) {
    hasMissing = true;
    missingBatch.set(doc(db, 'users', uid, 'records', 'inventory'), {
      ...buildInventoryPayload(uid, merged),
      updatedAt: serverTimestamp(),
    });
  }
  if (!saveSnap.exists()) {
    hasMissing = true;
    missingBatch.set(doc(db, 'users', uid, 'records', 'savegame'), {
      ...buildSaveGamePayload(uid, merged),
      updatedAt: serverTimestamp(),
    });
  }
  if (hasMissing) {
    try {
      await missingBatch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/records`);
    }
  }

  rememberUsernameHint(profile.username, profile.email);
  persistSaveData(merged, uid);
  return { profile, saveData: merged };
}

export async function syncProgressionRecord(uid: string, save: SaveData): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const path = `users/${uid}/records/progression`;
  try {
    await setDoc(doc(db, 'users', uid, 'records', 'progression'), {
      ...buildProgressionPayload(uid, save),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncCustomizationRecord(uid: string, save: SaveData): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const path = `users/${uid}/records/customization`;
  try {
    await setDoc(doc(db, 'users', uid, 'records', 'customization'), {
      ...buildCustomizationPayload(uid, save),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncInventoryRecord(uid: string, save: SaveData): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const path = `users/${uid}/records/inventory`;
  try {
    await setDoc(doc(db, 'users', uid, 'records', 'inventory'), {
      ...buildInventoryPayload(uid, save),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncSaveGameRecord(uid: string, save: SaveData): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const path = `users/${uid}/records/savegame`;
  try {
    await setDoc(doc(db, 'users', uid, 'records', 'savegame'), {
      ...buildSaveGamePayload(uid, save),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncAllPlayerRecords(uid: string, save: SaveData): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    if (serverBearerToken) {
      await syncServerPlayerState({ saveData: save });
    }
    return;
  }
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid, 'records', 'progression'), {
    ...buildProgressionPayload(uid, save),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', uid, 'records', 'customization'), {
    ...buildCustomizationPayload(uid, save),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', uid, 'records', 'inventory'), {
    ...buildInventoryPayload(uid, save),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', uid, 'records', 'savegame'), {
    ...buildSaveGamePayload(uid, save),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/records`);
  }
}

export function buildStrategyPayload(uid: string, state: StrategyWorldState) {
  const json = JSON.stringify(state).slice(0, 249900);
  return {
    uid,
    mode: state.mode,
    era: state.era,
    turn: Math.max(1, Math.round(state.turn)),
    playerKingdomId: 'maratha' as const,
    treasury: Math.max(0, Math.round(state.treasury)),
    foodReserve: Math.max(0, Math.round(state.foodReserve)),
    horsesReserve: Math.max(0, Math.round(state.horsesReserve)),
    ironReserve: Math.max(0, Math.round(state.ironReserve)),
    payloadJson: json,
  };
}

export async function loadStrategyStates(uid: string): Promise<{
  historical_campaign: StrategyWorldState;
  sandbox: StrategyWorldState;
}> {
  const cPath = `users/${uid}/records/campaign_strategy`;
  const sPath = `users/${uid}/records/sandbox_strategy`;
  let cSnap;
  let sSnap;
  try {
    [cSnap, sSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid, 'records', 'campaign_strategy')),
      getDoc(doc(db, 'users', uid, 'records', 'sandbox_strategy')),
    ]);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, cPath);
  }

  const parseOrInit = (snapData: Record<string, unknown> | undefined, mode: 'historical_campaign' | 'sandbox'): StrategyWorldState => {
    if (snapData && typeof snapData.payloadJson === 'string') {
      try {
        const parsed = JSON.parse(snapData.payloadJson) as StrategyWorldState;
        if (parsed && parsed.mode === mode && parsed.territories && parsed.kingdoms) {
          const hydrated = ensureExtendedStrategyState(parsed);
          persistStrategyState(uid, hydrated);
          return hydrated;
        }
      } catch {
        // fallback below
      }
    }
    const cached = loadStrategyState(uid, mode, 1659);
    return ensureExtendedStrategyState(cached || createInitialStrategyState(mode, 1659));
  };

  const historical_campaign = parseOrInit(cSnap?.exists() ? cSnap.data() : undefined, 'historical_campaign');
  const sandbox = parseOrInit(sSnap?.exists() ? sSnap.data() : undefined, 'sandbox');

  const initBatch = writeBatch(db);
  let needsWrite = false;
  if (!cSnap?.exists()) {
    needsWrite = true;
    initBatch.set(doc(db, 'users', uid, 'records', 'campaign_strategy'), {
      ...buildStrategyPayload(uid, historical_campaign),
      updatedAt: serverTimestamp(),
    });
  }
  if (!sSnap?.exists()) {
    needsWrite = true;
    initBatch.set(doc(db, 'users', uid, 'records', 'sandbox_strategy'), {
      ...buildStrategyPayload(uid, sandbox),
      updatedAt: serverTimestamp(),
    });
  }
  if (needsWrite) {
    try {
      await initBatch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, sPath);
    }
  }

  return { historical_campaign, sandbox };
}

export async function syncStrategyState(uid: string, state: StrategyWorldState): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const docId = state.mode === 'sandbox' ? 'sandbox_strategy' : 'campaign_strategy';
  const path = `users/${uid}/records/${docId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'records', docId), {
      ...buildStrategyPayload(uid, state),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// =========================================================================
// Server-Backed Permanent Warrior Accounts (scrypt + in-memory Bearer token)
// =========================================================================

export interface PermanentAccountStatus {
  username: string;
  claimed: boolean;
  envConfigured: boolean;
}

export interface ServerAuthSession {
  profile: PlayerAccountProfile;
  saveData: SaveData;
  campaignStrategy: StrategyWorldState;
  sandboxStrategy: StrategyWorldState;
}

// Strictly held in JS memory (never written to localStorage or sessionStorage)
let serverBearerToken: string | null = null;

export function clearServerSession(): void {
  serverBearerToken = null;
}

export function hasActiveServerSession(): boolean {
  return Boolean(serverBearerToken);
}

function hydrateServerAuthResponse(raw: {
  token?: unknown;
  profile?: Partial<PlayerAccountProfile>;
  saveData?: Partial<SaveData> | null;
  campaignStrategy?: StrategyWorldState | null;
  sandboxStrategy?: StrategyWorldState | null;
}): ServerAuthSession {
  if (typeof raw.token === 'string' && raw.token.length > 0) {
    serverBearerToken = raw.token;
  }
  const p = raw.profile || {};
  const uid = String(p.uid || 'perm_shreetej');
  const profile: PlayerAccountProfile = {
    uid,
    username: String(p.username || 'shreetej'),
    displayName: String(p.displayName || p.username || 'Shreetej'),
    email: String(p.email || ''),
    playerId: String(p.playerId || generatePlayerId(uid)),
  };

  const saveData = sanitizeSaveData(raw.saveData || createInitialSaveData());
  const campaignStrategy =
    raw.campaignStrategy &&
    raw.campaignStrategy.mode === 'historical_campaign' &&
    raw.campaignStrategy.territories &&
    raw.campaignStrategy.kingdoms
      ? raw.campaignStrategy
      : createInitialStrategyState('historical_campaign', 1659);
  const sandboxStrategy =
    raw.sandboxStrategy &&
    raw.sandboxStrategy.mode === 'sandbox' &&
    raw.sandboxStrategy.territories &&
    raw.sandboxStrategy.kingdoms
      ? raw.sandboxStrategy
      : createInitialStrategyState('sandbox', 1659);

  rememberUsernameHint(profile.username, profile.email);
  persistSaveData(saveData, uid);
  persistStrategyState(uid, campaignStrategy);
  persistStrategyState(uid, sandboxStrategy);

  return { profile, saveData, campaignStrategy, sandboxStrategy };
}

export async function getPermanentAccountStatus(): Promise<PermanentAccountStatus> {
  const res = await fetch('/api/auth/permanent-status', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    return { username: 'shreetej', claimed: false, envConfigured: false };
  }
  const data = (await res.json()) as Partial<PermanentAccountStatus>;
  return {
    username: typeof data.username === 'string' ? data.username : 'shreetej',
    claimed: Boolean(data.claimed),
    envConfigured: Boolean(data.envConfigured),
  };
}

export async function claimPermanentAccount(
  password: string,
  confirmPassword: string
): Promise<ServerAuthSession> {
  if (password.length < 6) {
    throw new AuthActionError('Password must be at least 6 characters long.', 'auth/weak-password');
  }
  if (password !== confirmPassword) {
    throw new AuthActionError('Passwords do not match.', 'auth/password-mismatch');
  }

  const res = await fetch('/api/auth/claim-permanent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password, confirmPassword }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new AuthActionError(
      typeof data.error === 'string' ? data.error : 'Could not activate permanent warrior login.',
      typeof data.code === 'string' ? data.code : 'auth/claim-failed'
    );
  }
  return hydrateServerAuthResponse(data);
}

export async function loginServerAccount(
  identifier: string,
  password: string
): Promise<ServerAuthSession> {
  const cleanId = identifier.trim();
  if (!cleanId) {
    throw new AuthActionError('Please enter your username or email.', 'auth/missing-identifier');
  }
  if (!password) {
    throw new AuthActionError('Please enter your password.', 'auth/missing-password');
  }

  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: cleanId, password }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new AuthActionError(
      typeof data.error === 'string' ? data.error : 'Invalid username or password.',
      typeof data.code === 'string' ? data.code : 'auth/invalid-credential'
    );
  }
  return hydrateServerAuthResponse(data);
}

export async function registerServerAccount(params: {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<ServerAuthSession> {
  const username = normalizeUsernameInput(params.username);
  const email = params.email.trim();
  const password = params.password;
  const confirmPassword = params.confirmPassword;

  const usernameErr = validateUsernameFormat(username);
  if (usernameErr) {
    throw new AuthActionError(usernameErr, 'auth/invalid-username');
  }
  if (!email.includes('@') || email.length < 5) {
    throw new AuthActionError('Please enter a valid email address.', 'auth/invalid-email');
  }
  if (password.length < 6) {
    throw new AuthActionError('Password must be at least 6 characters long.', 'auth/weak-password');
  }
  if (password !== confirmPassword) {
    throw new AuthActionError('Passwords do not match.', 'auth/password-mismatch');
  }

  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, email, password, confirmPassword }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new AuthActionError(
      typeof data.error === 'string' ? data.error : 'Registration failed.',
      typeof data.code === 'string' ? data.code : 'auth/register-failed'
    );
  }
  return hydrateServerAuthResponse(data);
}

export async function syncServerPlayerState(patch: {
  saveData?: SaveData;
  campaignStrategy?: StrategyWorldState;
  sandboxStrategy?: StrategyWorldState;
}): Promise<void> {
  if (!serverBearerToken) return;
  const res = await fetch('/api/player/state', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${serverBearerToken}`,
    },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    throw new Error(typeof data.error === 'string' ? data.error : 'Could not save player progress to server.');
  }
}


