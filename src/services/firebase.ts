import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { PlayerAccountState } from '../shared/lobbyTypes';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionChecked = false;
export async function testFirestoreConnection(): Promise<boolean> {
  if (connectionChecked) return true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    connectionChecked = true;
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (Firestore offline).');
      return false;
    }
    // Permission denied on /test/connection confirms the backend is reachable
    connectionChecked = true;
    return true;
  }
}

export function waitForInitialAuthUser(): Promise<User | null> {
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, (user) => {
      unsub();
      resolve(user);
    });
  });
}

export async function signInWithGooglePopup(): Promise<{ user: User; idToken: string }> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const idToken = await cred.user.getIdToken(true);
  return { user: cred.user, idToken };
}

export async function signOutFirebase(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // Ignore sign-out errors if already signed out
  }
}

function sanitizeCloudProfile(uid: string, account: PlayerAccountState) {
  return {
    uid: uid.slice(0, 128),
    playerId: account.playerId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
    nickname: (account.nickname || 'STRIKER').trim().slice(0, 20) || 'STRIKER',
    avatarId: (account.avatarId || 'ranger').slice(0, 32),
    authProvider: account.authProvider === 'facebook' ? 'facebook' : account.authProvider === 'guest' ? 'guest' : 'google',
    level: Math.max(1, Math.min(999, Math.round(account.level))),
    exp: Math.max(0, Math.min(10000000, Math.round(account.exp))),
    nextLevelExp: Math.max(100, Math.min(10000000, Math.round(account.nextLevelExp))),
    rankTier: (account.rankTier || 'Gold').slice(0, 32),
    rankPoints: Math.max(0, Math.min(100000, Math.round(account.rankPoints))),
    gold: Math.max(0, Math.min(99999999, Math.round(account.gold))),
    diamond: Math.max(0, Math.min(99999999, Math.round(account.diamond))),
    stats: {
      matchesPlayed: Math.max(0, Math.round(account.stats.matchesPlayed)),
      wins: Math.max(0, Math.round(account.stats.wins)),
      kills: Math.max(0, Math.round(account.stats.kills)),
      deaths: Math.max(0, Math.round(account.stats.deaths)),
      top10Count: Math.max(0, Math.round(account.stats.top10Count)),
      damageDealt: Math.max(0, Math.round(account.stats.damageDealt)),
    },
    loadout: {
      character: String(account.loadout.character).slice(0, 40),
      outfit: String(account.loadout.outfit).slice(0, 40),
      hair: String(account.loadout.hair).slice(0, 40),
      shoes: String(account.loadout.shoes).slice(0, 40),
      accessory: String(account.loadout.accessory).slice(0, 40),
      weaponSkin: String(account.loadout.weaponSkin).slice(0, 40),
      pet: String(account.loadout.pet).slice(0, 40),
      petSkin: String(account.loadout.petSkin).slice(0, 40),
      parachute: String(account.loadout.parachute).slice(0, 40),
      equippedEmote: String(account.loadout.equippedEmote).slice(0, 40),
    },
    ownedIds: account.ownedIds.slice(0, 200).map((id) => String(id).slice(0, 64)),
    dailyLoginDay: Math.max(1, Math.min(7, Math.round(account.dailyLoginDay))),
    lastDailyClaimDate: String(account.lastDailyClaimDate || '').slice(0, 16),
    battlePassLevel: Math.max(1, Math.min(500, Math.round(account.battlePassLevel))),
    battlePassExp: Math.max(0, Math.min(1000, Math.round(account.battlePassExp))),
    battlePassPremium: Boolean(account.battlePassPremium),
    claimedBattlePassTiers: account.claimedBattlePassTiers.slice(0, 100).map((t) => Math.round(t)),
    settings: {
      graphicsQuality: account.settings.graphicsQuality,
      targetFps: account.settings.targetFps,
      masterVolume: Math.max(0, Math.min(1, Number(account.settings.masterVolume))),
      musicVolume: Math.max(0, Math.min(1, Number(account.settings.musicVolume))),
      sfxVolume: Math.max(0, Math.min(1, Number(account.settings.sfxVolume))),
      cameraSensitivity: Math.max(0.1, Math.min(5, Number(account.settings.cameraSensitivity))),
      adsSensitivity: Math.max(0.1, Math.min(5, Number(account.settings.adsSensitivity))),
      controlLayout: account.settings.controlLayout,
      language: account.settings.language,
      downloadedPacks: account.settings.downloadedPacks.slice(0, 16).map((p) => String(p).slice(0, 40)),
      lodBias: Math.max(0.3, Math.min(2.5, Number(account.settings.lodBias))),
      dynamicResolution: Boolean(account.settings.dynamicResolution),
      shadowsEnabled: Boolean(account.settings.shadowsEnabled),
      occlusionCulling: Boolean(account.settings.occlusionCulling),
      textureCompression: Boolean(account.settings.textureCompression),
    },
  };
}

export async function loadAccountFromFirestore(uid: string): Promise<Partial<PlayerAccountState> | null> {
  if (!auth.currentUser || auth.currentUser.uid !== uid || !auth.currentUser.emailVerified) {
    return null;
  }
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      nickname: data.nickname,
      avatarId: data.avatarId,
      level: data.level,
      exp: data.exp,
      nextLevelExp: data.nextLevelExp,
      rankTier: data.rankTier,
      rankPoints: data.rankPoints,
      gold: data.gold,
      diamond: data.diamond,
      stats: data.stats,
      loadout: data.loadout,
      ownedIds: data.ownedIds,
      dailyLoginDay: data.dailyLoginDay,
      lastDailyClaimDate: data.lastDailyClaimDate,
      battlePassLevel: data.battlePassLevel,
      battlePassExp: data.battlePassExp,
      battlePassPremium: data.battlePassPremium,
      claimedBattlePassTiers: data.claimedBattlePassTiers,
      settings: data.settings,
    } as Partial<PlayerAccountState>;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncAccountToFirestore(uid: string, account: PlayerAccountState): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid || !auth.currentUser.emailVerified) {
    return;
  }
  const profilePath = `players/${uid}`;
  const privatePath = `players/${uid}/private/identity`;
  const payload = sanitizeCloudProfile(uid, account);

  try {
    const ref = doc(db, 'players', uid);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const { uid: _u, playerId: _p, ...updatable } = payload;
      await updateDoc(ref, {
        ...updatable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }

  try {
    const privRef = doc(db, 'players', uid, 'private', 'identity');
    const privSnap = await getDoc(privRef);
    const providers = (account.linkedProviders && account.linkedProviders.length > 0
      ? account.linkedProviders
      : [account.authProvider || 'google']
    ).slice(0, 5);
    const privPayload = {
      uid: uid.slice(0, 128),
      ...(auth.currentUser.email ? { email: auth.currentUser.email.slice(0, 160) } : {}),
      ...(auth.currentUser.photoURL ? { photoUrl: auth.currentUser.photoURL.slice(0, 512) } : {}),
      linkedProviders: providers,
    };
    if (privSnap.exists()) {
      const { uid: _u, ...updatablePriv } = privPayload;
      await updateDoc(privRef, {
        ...updatablePriv,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(privRef, {
        ...privPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}
