import {
  AccountSettingsData,
  AuthProviderType,
  GameModeId,
  LobbyMapId,
  LuckRoyalePoolId,
  LuckRoyaleReward,
  MatchmakingState,
  MatchQueueType,
  PartyChatMessage,
  PartyRoomState,
  PlayerAccountState,
  PlayerLoadout,
  TeamSizeId,
} from '../shared/lobbyTypes';
import {
  auth,
  loadAccountFromFirestore,
  signInWithGooglePopup,
  signOutFirebase,
  syncAccountToFirestore,
  waitForInitialAuthUser,
} from './firebase';

const GUEST_ID_KEY = 'laststand_guest_uid_v2';
const AUTH_HINT_KEY = 'laststand_auth_provider_v2';
const SETTINGS_CACHE_KEY = 'laststand_settings_cache_v1';

export interface SessionBootstrapResult {
  account: PlayerAccountState;
  party: PartyRoomState;
  chatHistory: PartyChatMessage[];
  upgradedFromGuest?: boolean;
}

export interface LobbyWsHandlers {
  onPartySync: (party: PartyRoomState) => void;
  onChatMessage: (msg: PartyChatMessage) => void;
  onMatchmakingStatus: (status: MatchmakingState) => void;
  onPartyInvite?: (invite: { partyCode: string; fromNickname: string; mode: GameModeId }) => void;
  onKicked?: (party: PartyRoomState) => void;
  onVoiceSignal?: (fromPlayerId: string, signal: unknown) => void;
}

class LobbyApiClient {
  private bearerToken = '';
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private handlers: LobbyWsHandlers | null = null;
  private disposed = false;

  public getCachedSettings(): Partial<AccountSettingsData> | null {
    try {
      const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
      return raw ? (JSON.parse(raw) as Partial<AccountSettingsData>) : null;
    } catch {
      return null;
    }
  }

  public cacheSettings(settings: AccountSettingsData): void {
    try {
      localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }

  public getSavedAuthHint(): { provider: AuthProviderType | null; guestId: string | null } {
    try {
      const provider = (localStorage.getItem(AUTH_HINT_KEY) as AuthProviderType | null) || null;
      const guestId = localStorage.getItem(GUEST_ID_KEY) || null;
      return { provider, guestId };
    } catch {
      return { provider: null, guestId: null };
    }
  }

  private saveAuthHint(provider: AuthProviderType, playerId: string): void {
    try {
      localStorage.setItem(AUTH_HINT_KEY, provider);
      if (provider === 'guest') {
        localStorage.setItem(GUEST_ID_KEY, playerId);
      }
    } catch {
      // Ignore storage errors
    }
  }

  private clearAuthHint(clearGuest = false): void {
    try {
      localStorage.removeItem(AUTH_HINT_KEY);
      if (clearGuest) localStorage.removeItem(GUEST_ID_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  private async request<T>(path: string, body?: unknown): Promise<T> {
    const res = await fetch(path, {
      method: body !== undefined ? 'POST' : 'GET',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(this.bearerToken ? { Authorization: `Bearer ${this.bearerToken}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error((data as { error?: string }).error || `Request failed (${res.status})`) as Error & {
        needsConfig?: boolean;
        callbackUrl?: string;
      };
      err.needsConfig = (data as { needsConfig?: boolean }).needsConfig;
      err.callbackUrl = (data as { callbackUrl?: string }).callbackUrl;
      throw err;
    }
    return data as T;
  }

  private async finalizeAuthSession(
    res: SessionBootstrapResult & { token: string },
    provider: AuthProviderType,
  ): Promise<SessionBootstrapResult> {
    this.bearerToken = res.token;
    this.saveAuthHint(provider, res.account.playerId);
    this.cacheSettings(res.account.settings);

    let finalAccount = res.account;
    let finalParty = res.party;

    // Cross-device Firestore sync for verified Google accounts
    if (provider === 'google' && auth.currentUser?.emailVerified) {
      try {
        const cloud = await loadAccountFromFirestore(auth.currentUser.uid);
        if (cloud) {
          const synced = await this.request<{ account: PlayerAccountState; party: PartyRoomState }>(
            '/api/account/sync-cloud',
            { cloud },
          );
          finalAccount = synced.account;
          finalParty = synced.party;
        }
        await syncAccountToFirestore(auth.currentUser.uid, finalAccount);
      } catch (err) {
        console.warn('Firestore cloud sync warning:', err);
      }
    }

    return {
      account: finalAccount,
      party: finalParty,
      chatHistory: res.chatHistory,
      upgradedFromGuest: res.upgradedFromGuest,
    };
  }

  private syncCloudIfEligible(account: PlayerAccountState): void {
    if (account.authProvider === 'google' && auth.currentUser?.emailVerified) {
      syncAccountToFirestore(auth.currentUser.uid, account).catch(() => {});
    }
  }

  public async tryAutoLogin(): Promise<SessionBootstrapResult | null> {
    const hint = this.getSavedAuthHint();

    // 1. Check Firebase Auth Google session first
    const fbUser = await waitForInitialAuthUser();
    if (fbUser && fbUser.emailVerified && (hint.provider === 'google' || hint.provider === null)) {
      try {
        const idToken = await fbUser.getIdToken();
        const res = await this.request<SessionBootstrapResult & { token: string }>('/api/auth/google', { idToken });
        return await this.finalizeAuthSession(res, 'google');
      } catch {
        // Fall through to server session check
      }
    }

    // 2. If user never logged in or explicitly logged out, require account selection
    if (!hint.provider) {
      return null;
    }

    // 3. Check server-side HttpOnly session cookie or saved Guest UID
    try {
      const res = await this.request<SessionBootstrapResult & { token: string }>('/api/auth/session', {
        guestId: hint.provider === 'guest' ? hint.guestId : undefined,
      });
      return await this.finalizeAuthSession(res, res.account.authProvider || hint.provider);
    } catch {
      return null;
    }
  }

  public async loginAsGuest(): Promise<SessionBootstrapResult> {
    const hint = this.getSavedAuthHint();
    const res = await this.request<SessionBootstrapResult & { token: string }>('/api/auth/guest', {
      guestId: hint.guestId || undefined,
    });
    return this.finalizeAuthSession(res, 'guest');
  }

  public async loginWithGoogle(upgradeCurrentGuest = false): Promise<SessionBootstrapResult> {
    if (!upgradeCurrentGuest) {
      this.bearerToken = '';
    }
    const { idToken } = await signInWithGooglePopup();
    const res = await this.request<SessionBootstrapResult & { token: string }>('/api/auth/google', { idToken });
    if (res.upgradedFromGuest) {
      try {
        localStorage.removeItem(GUEST_ID_KEY);
      } catch {
        // Ignore
      }
    }
    return this.finalizeAuthSession(res, 'google');
  }

  public async loginWithFacebook(): Promise<SessionBootstrapResult> {
    const urlRes = await this.request<{ url: string; callbackUrl: string }>('/api/auth/facebook/url');
    const popup = window.open(
      urlRes.url,
      'laststand_fb_oauth',
      'width=540,height=680,menubar=no,toolbar=no,status=no',
    );
    if (!popup) {
      throw new Error('Popup blocked by browser. Please allow popups for LAST STAND and try again.');
    }

    const authCode = await new Promise<string>((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        window.removeEventListener('message', onMessage);
        window.clearInterval(closedWatcher);
        window.clearTimeout(timeoutId);
      };

      const onMessage = (event: MessageEvent) => {
        if (event.origin !== window.location.origin) {
          return;
        }
        if (event.data?.type === 'LASTSTAND_FB_AUTH_SUCCESS' && typeof event.data.authCode === 'string') {
          settled = true;
          cleanup();
          resolve(event.data.authCode);
        } else if (event.data?.type === 'LASTSTAND_FB_AUTH_ERROR') {
          settled = true;
          cleanup();
          reject(new Error(String(event.data.error || 'Facebook authentication cancelled.')));
        }
      };

      const closedWatcher = window.setInterval(() => {
        if (!settled && popup.closed) {
          settled = true;
          cleanup();
          reject(new Error('Facebook login window was closed before completing sign-in.'));
        }
      }, 450);

      const timeoutId = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          cleanup();
          try {
            popup.close();
          } catch {
            // Ignore
          }
          reject(new Error('Facebook authentication timed out. Please try again.'));
        }
      }, 90000);

      window.addEventListener('message', onMessage);
    });

    const res = await this.request<SessionBootstrapResult & { token: string }>('/api/auth/facebook/complete', {
      authCode,
    });
    return this.finalizeAuthSession(res, 'facebook');
  }

  public async logout(): Promise<void> {
    this.disconnectWebSocket();
    try {
      await this.request('/api/auth/logout', {});
    } catch {
      // Ignore network errors on logout
    }
    await signOutFirebase();
    this.bearerToken = '';
    this.clearAuthHint(false);
  }

  public async bootstrapSession(): Promise<SessionBootstrapResult> {
    const auto = await this.tryAutoLogin();
    if (auto) return auto;
    return this.loginAsGuest();
  }

  public connectWebSocket(handlers: LobbyWsHandlers): void {
    this.handlers = handlers;
    this.disposed = false;
    this.openSocket();
  }

  private openSocket(): void {
    if (this.disposed || !this.bearerToken) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws?token=${encodeURIComponent(this.bearerToken)}`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as { type: string; payload: unknown };
        if (!this.handlers) return;
        if (msg.type === 'party:sync') this.handlers.onPartySync(msg.payload as PartyRoomState);
        else if (msg.type === 'chat:message') this.handlers.onChatMessage(msg.payload as PartyChatMessage);
        else if (msg.type === 'matchmaking:status') this.handlers.onMatchmakingStatus(msg.payload as MatchmakingState);
        else if (msg.type === 'party:invite') {
          this.handlers.onPartyInvite?.(msg.payload as { partyCode: string; fromNickname: string; mode: GameModeId });
        } else if (msg.type === 'party:kicked') {
          const p = (msg.payload as { party: PartyRoomState }).party;
          this.handlers.onKicked?.(p);
        } else if (msg.type === 'voice:signal') {
          const sig = msg.payload as { fromPlayerId: string; signal: unknown };
          this.handlers.onVoiceSignal?.(sig.fromPlayerId, sig.signal);
        }
      } catch {
        // Ignore malformed payloads
      }
    };

    ws.onclose = () => {
      if (this.disposed) return;
      if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = window.setTimeout(() => {
        this.openSocket();
      }, 1500);
    };
  }

  public disconnectWebSocket(): void {
    this.disposed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }

  public async pingServer(): Promise<number> {
    const start = performance.now();
    await this.request<{ ok: boolean; serverTime: number }>('/api/health');
    return Math.max(4, Math.round(performance.now() - start));
  }

  public sendChat(
    channel: 'party' | 'world' | 'guild' | 'private',
    text: string,
    recipientId?: string,
    recipientName?: string,
  ): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'chat:send',
          payload: { channel, text, recipientId, recipientName },
        }),
      );
    }
  }

  public sendVoiceSpeaking(speaking: boolean): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'voice:speaking', payload: { speaking } }));
    }
  }

  public updateProfile(nickname: string, avatarId: string) {
    return this.request<{ account: PlayerAccountState; party: PartyRoomState }>('/api/account/profile', {
      nickname,
      avatarId,
    }).then((r) => {
      this.syncCloudIfEligible(r.account);
      return r;
    });
  }

  public equipLoadout(loadout: Partial<PlayerLoadout>) {
    return this.request<{ account: PlayerAccountState; party: PartyRoomState }>('/api/account/loadout', {
      loadout,
    }).then((r) => {
      this.syncCloudIfEligible(r.account);
      return r;
    });
  }

  public saveSettings(settings: Partial<AccountSettingsData>) {
    return this.request<{ account: PlayerAccountState }>('/api/account/settings', { settings }).then((r) => {
      this.cacheSettings(r.account.settings);
      this.syncCloudIfEligible(r.account);
      return r;
    });
  }

  public purchaseItem(itemId: string, autoEquip = true) {
    return this.request<{ account: PlayerAccountState; party: PartyRoomState }>('/api/shop/purchase', {
      itemId,
      autoEquip,
    }).then((r) => {
      this.syncCloudIfEligible(r.account);
      return r;
    });
  }

  public spinLuckRoyale(poolId: LuckRoyalePoolId, count: 1 | 5) {
    return this.request<{ account: PlayerAccountState; rewards: LuckRoyaleReward[] }>('/api/luck-royale/spin', {
      poolId,
      count,
    }).then((r) => {
      this.syncCloudIfEligible(r.account);
      return r;
    });
  }

  public topUpCurrency(packId: string) {
    return this.request<{ account: PlayerAccountState }>('/api/account/topup', { packId }).then((r) => {
      this.syncCloudIfEligible(r.account);
      return r;
    });
  }

  public claimEvent(kind: 'daily_login' | 'mission' | 'battle_pass' | 'inbox', id?: string) {
    return this.request<{ account: PlayerAccountState }>('/api/events/claim', { kind, id }).then((r) => {
      this.syncCloudIfEligible(r.account);
      return r;
    });
  }

  public addFriend(nickname: string) {
    return this.request<{ account: PlayerAccountState }>('/api/friends/add', { nickname });
  }

  public acceptFriendRequest(requestId: string) {
    return this.request<{ account: PlayerAccountState }>('/api/friends/accept', { requestId });
  }

  public inviteFriendToParty(friendId: string) {
    return this.request<{ party: PartyRoomState; invitedLive: boolean }>('/api/friends/invite', { friendId });
  }

  public joinParty(partyCode: string) {
    return this.request<{ party: PartyRoomState }>('/api/party/join', { partyCode });
  }

  public leaveParty() {
    return this.request<{ party: PartyRoomState }>('/api/party/leave', {});
  }

  public kickPartyMember(targetPlayerId: string) {
    return this.request<{ party: PartyRoomState }>('/api/party/kick', { targetPlayerId });
  }

  public toggleReady(isReady: boolean) {
    return this.request<{ party: PartyRoomState }>('/api/party/ready', { isReady });
  }

  public updatePartyMode(patch: {
    mode?: GameModeId;
    teamSize?: TeamSizeId;
    queueType?: MatchQueueType;
    mapId?: LobbyMapId;
  }) {
    return this.request<{ party: PartyRoomState }>('/api/party/mode', patch);
  }

  public startMatchmaking(simulateFailure = false) {
    return this.request<{ ok: boolean; partyCode: string; playersRequired: number }>('/api/matchmaking/start', {
      simulateFailure,
    });
  }

  public cancelMatchmaking() {
    return this.request<{ ok: boolean }>('/api/matchmaking/cancel', {});
  }

  public recordMatchComplete(placement: number, kills: number, won: boolean) {
    return this.request<{ account: PlayerAccountState; rewardGold: number; rewardExp: number; rankDelta: number }>(
      '/api/match/complete',
      { placement, kills, won },
    ).then((r) => {
      this.syncCloudIfEligible(r.account);
      return r;
    });
  }
}

export const lobbyClient = new LobbyApiClient();
