import { ReactNode, useState } from 'react';
import {
  Archive,
  Bell,
  CalendarDays,
  ChevronDown,
  ChevronsRight,
  Coins,
  Compass,
  Crosshair,
  Crown,
  FolderGit2,
  Gem,
  Gift,
  Home,
  Layers,
  Mail,
  MessageSquare,
  Mic,
  MicOff,
  PawPrint,
  Plus,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  EmoteId,
  GAME_MODES,
  LOBBY_MAPS,
  PartyChatMessage,
  PartyRoomState,
  PlayerAccountState,
  TeamSizeId,
} from '../shared/lobbyTypes';
import { LobbyPoseMode } from './Lobby3DCanvas';

export type LeftMenuId =
  | 'shop'
  | 'luck_royale'
  | 'character'
  | 'vault'
  | 'pet'
  | 'collection'
  | 'weapon'
  | 'event';

export type BottomNavId = 'home' | 'messages' | 'guild' | 'profile' | 'settings';

interface LobbyHudOverlayProps {
  account: PlayerAccountState;
  party: PartyRoomState;
  latestChatMessage: PartyChatMessage | null;
  poseMode: LobbyPoseMode;
  muted: boolean;
  voiceActive: boolean;
  serverPingMs: number | null;
  activeLeftMenu: LeftMenuId | null;
  activeBottomNav: BottomNavId;
  inviteBanner: { partyCode: string; fromNickname: string } | null;
  onSelectHome: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onOpenInbox: () => void;
  onOpenEvents: (initialTab?: 'events' | 'battlepass' | 'achievements' | 'inbox') => void;
  onOpenTopUp: () => void;
  onOpenLuckRoyale: () => void;
  onOpenFriends: () => void;
  onOpenChat: (initialChannel?: 'world' | 'party' | 'guild' | 'private') => void;
  onOpenGuild: () => void;
  onOpenWardrobe: (mode: 'shop' | 'character' | 'vault' | 'pet' | 'collection' | 'weapon') => void;
  onOpenModeSelect: () => void;
  onQuickTeamSize: (teamSize: TeamSizeId) => void;
  onOpenCSharp: () => void;
  onExploreIsland: () => void;
  onStartMatch: () => void;
  onToggleReady: () => void;
  onToggleMute: () => void;
  onToggleVoice: () => void;
  onZoomChange: (delta: number) => void;
  onSetPoseMode: (pose: LobbyPoseMode, emoteId?: EmoteId) => void;
  onAcceptInvite: (partyCode: string) => void;
  onDismissInvite: () => void;
}

export function LobbyHudOverlay({
  account,
  party,
  latestChatMessage,
  poseMode,
  muted,
  voiceActive,
  serverPingMs,
  activeLeftMenu,
  activeBottomNav,
  inviteBanner,
  onSelectHome,
  onOpenProfile,
  onOpenSettings,
  onOpenInbox,
  onOpenEvents,
  onOpenTopUp,
  onOpenLuckRoyale,
  onOpenFriends,
  onOpenChat,
  onOpenGuild,
  onOpenWardrobe,
  onOpenModeSelect,
  onQuickTeamSize,
  onOpenCSharp,
  onExploreIsland,
  onStartMatch,
  onToggleReady,
  onToggleMute,
  onToggleVoice,
  onZoomChange,
  onSetPoseMode,
  onAcceptInvite,
  onDismissInvite,
}: LobbyHudOverlayProps) {
  const [notifOpen, setNotifOpen] = useState(false);

  const expPct = Math.min(100, Math.round((account.exp / Math.max(1, account.nextLevelExp)) * 100));
  const modeMeta = GAME_MODES.find((m) => m.id === party.mode) ?? GAME_MODES[0];
  const mapMeta = LOBBY_MAPS.find((m) => m.id === party.mapId) ?? LOBBY_MAPS[0];
  const unclaimedInbox = account.inbox.filter((m) => !m.claimed).length;
  const dailyAvailable = account.lastDailyClaimDate !== new Date().toISOString().slice(0, 10);
  const readyMissions = account.missions.filter((m) => m.progress >= m.target && !m.claimed).length;
  const unclaimedEvents = readyMissions + (dailyAvailable ? 1 : 0);
  const totalNotifCount = unclaimedInbox + unclaimedEvents + account.friendRequests.length;

  const isLeader = party.leaderId === account.playerId;
  const selfMember = party.members.find((m) => m.playerId === account.playerId);

  const leftMenus: Array<{
    id: LeftMenuId;
    label: string;
    badge?: string;
    icon: ReactNode;
    onClick: () => void;
  }> = [
    { id: 'shop', label: 'SHOP', icon: <ShoppingBag className="w-3.5 h-3.5 shrink-0" />, onClick: () => onOpenWardrobe('shop') },
    { id: 'luck_royale', label: 'LUCK ROYALE', badge: 'NEW', icon: <Sparkles className="w-3.5 h-3.5 shrink-0" />, onClick: onOpenLuckRoyale },
    { id: 'character', label: 'CHARACTER', icon: <User className="w-3.5 h-3.5 shrink-0" />, onClick: () => onOpenWardrobe('character') },
    { id: 'vault', label: 'VAULT', icon: <Archive className="w-3.5 h-3.5 shrink-0" />, onClick: () => onOpenWardrobe('vault') },
    { id: 'pet', label: 'PET', icon: <PawPrint className="w-3.5 h-3.5 shrink-0" />, onClick: () => onOpenWardrobe('pet') },
    { id: 'collection', label: 'COLLECTION', icon: <Layers className="w-3.5 h-3.5 shrink-0" />, onClick: () => onOpenWardrobe('collection') },
    { id: 'weapon', label: 'WEAPON', icon: <Crosshair className="w-3.5 h-3.5 shrink-0" />, onClick: () => onOpenWardrobe('weapon') },
    { id: 'event', label: 'EVENT', badge: unclaimedEvents > 0 ? String(unclaimedEvents) : undefined, icon: <CalendarDays className="w-3.5 h-3.5 shrink-0" />, onClick: () => onOpenEvents('events') },
  ];

  const bottomNavItems: Array<{
    id: BottomNavId;
    label: string;
    badge?: number;
    icon: ReactNode;
    onClick: () => void;
  }> = [
    { id: 'home', label: 'BERANDA', icon: <Home className="w-3.5 h-3.5" />, onClick: onSelectHome },
    { id: 'messages', label: 'PESAN', badge: unclaimedInbox, icon: <Mail className="w-3.5 h-3.5" />, onClick: onOpenInbox },
    { id: 'guild', label: 'GUILD', icon: <Shield className="w-3.5 h-3.5" />, onClick: onOpenGuild },
    { id: 'profile', label: 'PROFIL', icon: <User className="w-3.5 h-3.5" />, onClick: onOpenProfile },
    { id: 'settings', label: 'PENGATURAN', icon: <Settings className="w-3.5 h-3.5" />, onClick: onOpenSettings },
  ];

  const chatChannelTag =
    latestChatMessage?.channel === 'party'
      ? 'Team'
      : latestChatMessage?.channel === 'private'
        ? 'Private'
        : latestChatMessage?.channel === 'guild'
          ? 'Guild'
          : 'Global';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none flex flex-col justify-between p-2 sm:p-4">
      {/* Live Party Invite Notification */}
      {inviteBanner && (
        <div className="ls-panel-enter fixed top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex items-center gap-3 px-4 py-2 rounded-xl bg-[#070D16] border border-[#F5B700] shadow-2xl">
          <span className="text-xs font-semibold text-slate-100">
            <strong className="text-[#F5B700]">{inviteBanner.fromNickname}</strong> invited you to squad {inviteBanner.partyCode}
          </span>
          <button
            type="button"
            onClick={() => onAcceptInvite(inviteBanner.partyCode)}
            className="ls-btn-press px-3 py-1 rounded bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Join
          </button>
          <button
            type="button"
            onClick={onDismissInvite}
            className="px-2 py-1 rounded bg-slate-800 text-slate-300 text-xs cursor-pointer"
          >
            Ignore
          </button>
        </div>
      )}

      {/* TOP NAVIGATION BAR */}
      <header className="flex items-start justify-between gap-2">
        {/* TOP-LEFT: Avatar, Nickname, Rank/Guild, Level, EXP Bar + Currencies */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenProfile}
            className="ls-btn-press flex items-center gap-2.5 bg-[#070D16]/94 border border-slate-700/85 hover:border-[#F5B700] rounded-lg px-2.5 py-1.5 shadow-xl text-left cursor-pointer"
          >
            <div className="w-9 h-9 rounded-md bg-gradient-to-br from-[#F5B700] to-sky-500 flex items-center justify-center text-slate-950 font-display font-extrabold text-sm shrink-0 border border-white/25">
              {account.nickname.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-[118px] sm:min-w-[155px]">
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-display text-xs sm:text-sm font-extrabold text-white truncate max-w-[100px] sm:max-w-[125px]">
                  {account.nickname}
                </span>
                <span className="text-[10px] font-mono-tabular font-bold text-[#F5B700]">
                  Lv.{account.level}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono text-slate-300">
                <span className="text-amber-300 truncate max-w-[90px]">★ {account.guild.name}</span>
                <span className="text-sky-300">{account.rankTier}</span>
              </div>
              <div className="h-1 w-full rounded bg-slate-800 overflow-hidden mt-1">
                <div className="h-full bg-[#F5B700]" style={{ width: `${expPct}%` }} />
              </div>
            </div>
          </button>

          {/* Gold, Diamond & + Add Currency */}
          <div className="flex items-center gap-1.5 bg-[#070D16]/92 border border-slate-700/80 rounded-lg px-2 py-1 shadow-lg">
            <div className="inline-flex items-center gap-1 px-1.5 py-0.5 text-xs font-mono-tabular font-extrabold text-[#F5B700]">
              <Coins className="w-3.5 h-3.5 shrink-0" />
              {account.gold.toLocaleString()}
            </div>
            <span className="w-px h-3.5 bg-slate-700" />
            <div className="inline-flex items-center gap-1 px-1.5 py-0.5 text-xs font-mono-tabular font-extrabold text-sky-300">
              <Gem className="w-3.5 h-3.5 shrink-0" />
              {account.diamond.toLocaleString()}
            </div>
            <button
              type="button"
              onClick={onOpenTopUp}
              aria-label="Add Currency or Top-Up"
              title="Top-Up Bonus & Currency Supply"
              className="ls-btn-press ml-0.5 w-6 h-6 rounded bg-[#F5B700] hover:bg-amber-400 text-slate-950 flex items-center justify-center font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.8]" />
            </button>
          </div>
        </div>

        {/* TOP-RIGHT: Utility Icons, Server Connection & LAST STAND Emblem */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 relative">
          <div className="flex items-center gap-1 bg-[#070D16]/92 border border-slate-700/80 rounded-lg p-1 shadow-lg">
            <button
              type="button"
              onClick={() => onOpenEvents('events')}
              aria-label="Events"
              title="Events & Battle Pass"
              className="ls-btn-press relative p-1.5 rounded hover:bg-slate-800 text-[#F5B700] cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              {unclaimedEvents > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center">
                  {unclaimedEvents}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenFriends}
              aria-label="Friends and Party"
              title={`Friends & Squad (${party.members.length}/4)`}
              className="ls-btn-press relative p-1.5 rounded hover:bg-slate-800 text-slate-100 cursor-pointer"
            >
              <Users className="w-4 h-4" />
              {account.friendRequests.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-sky-500 text-slate-950 text-[9px] font-extrabold flex items-center justify-center">
                  {account.friendRequests.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenInbox}
              aria-label="Messages and Inbox"
              title="Messages & Mail"
              className="ls-btn-press relative p-1.5 rounded hover:bg-slate-800 text-slate-100 cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              {unclaimedInbox > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center">
                  {unclaimedInbox}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Notifications"
              title="Notifications"
              className="ls-btn-press relative p-1.5 rounded hover:bg-slate-800 text-slate-100 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {totalNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#F5B700] text-slate-950 text-[9px] font-extrabold flex items-center justify-center">
                  {totalNotifCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Settings"
              title="System Settings"
              className="ls-btn-press p-1.5 rounded hover:bg-slate-800 text-slate-100 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
              title="Toggle Lobby Audio"
              className="ls-btn-press p-1.5 rounded hover:bg-slate-800 text-slate-200 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-sky-300" />}
            </button>

            <div
              title="Server Connection Latency"
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 border border-slate-700/80 text-[10px] font-mono-tabular font-bold text-emerald-400"
            >
              <Wifi className="w-3.5 h-3.5" />
              {serverPingMs !== null ? `${serverPingMs}ms` : 'ONLINE'}
            </div>
          </div>

          {/* LAST STAND Brand Emblem */}
          <div className="hidden md:flex flex-col items-end bg-[#070D16]/90 border border-slate-700/80 rounded-lg px-3 py-1 shadow-lg">
            <div className="font-display text-base font-black italic tracking-wider text-white leading-none">
              LAST <span className="text-[#F5B700]">STAND</span>
            </div>
            <div className="text-[9px] font-mono tracking-widest text-sky-300 mt-0.5">BATTLE ROYALE</div>
          </div>

          {/* Notifications Dropdown Popover */}
          {notifOpen && (
            <div className="ls-panel-enter absolute top-11 right-0 z-40 w-72 rounded-xl bg-[#0B121D] border border-slate-700 shadow-2xl p-3 space-y-2">
              <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                <span className="font-display text-xs font-extrabold text-white uppercase">Notifications</span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="space-y-1.5 text-xs">
                {dailyAvailable && (
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      onOpenEvents('events');
                    }}
                    className="w-full text-left p-2 rounded-lg bg-[#121D2D] hover:border-[#F5B700] border border-slate-800 cursor-pointer"
                  >
                    <div className="font-bold text-[#F5B700]">Daily Login Bonus Ready</div>
                    <div className="text-[11px] text-slate-400">Claim Day {account.dailyLoginDay} tactical supply</div>
                  </button>
                )}
                {readyMissions > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      onOpenEvents('events');
                    }}
                    className="w-full text-left p-2 rounded-lg bg-[#121D2D] hover:border-sky-400 border border-slate-800 cursor-pointer"
                  >
                    <div className="font-bold text-emerald-400">{readyMissions} Mission Rewards Ready</div>
                    <div className="text-[11px] text-slate-400">Tap to collect Gold &amp; Diamonds</div>
                  </button>
                )}
                {account.friendRequests.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      onOpenFriends();
                    }}
                    className="w-full text-left p-2 rounded-lg bg-[#121D2D] hover:border-sky-400 border border-slate-800 cursor-pointer"
                  >
                    <div className="font-bold text-sky-300">
                      {account.friendRequests.length} Pending Friend Request
                    </div>
                    <div className="text-[11px] text-slate-400">Review in Friends &amp; Party</div>
                  </button>
                )}
                {unclaimedInbox > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      onOpenInbox();
                    }}
                    className="w-full text-left p-2 rounded-lg bg-[#121D2D] hover:border-sky-400 border border-slate-800 cursor-pointer"
                  >
                    <div className="font-bold text-white">{unclaimedInbox} Unclaimed Inbox Gift</div>
                    <div className="text-[11px] text-slate-400">Open Messages to collect</div>
                  </button>
                )}
                {totalNotifCount === 0 && (
                  <div className="text-center py-3 text-slate-400 text-[11px]">All supplies &amp; notices claimed!</div>
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* MIDDLE ROW: Left Promo + Vertical Sidebar | Open 3D Center | Right Event Strip + Camera Tools */}
      <div className="flex-1 flex items-center justify-between gap-2 my-1.5 min-h-0">
        {/* LEFT COLUMN: Promo + Bonus Login + 8-Item Vertical Sidebar */}
        <aside className="pointer-events-auto flex flex-col gap-1.5 max-h-full justify-center">
          {/* Compact Top-Up Promo & Daily Login Cards */}
          <div className="hidden sm:flex items-stretch gap-1.5">
            <button
              type="button"
              onClick={onOpenTopUp}
              className="ls-btn-press flex flex-col justify-center px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-[#1d1247] via-[#2c1669] to-[#172554] border border-[#F5B700]/75 text-left shadow-lg cursor-pointer max-w-[145px]"
            >
              <span className="font-display text-[11px] font-black italic text-[#F5B700] leading-tight">
                TOP UP BONUS
              </span>
              <span className="text-[9px] font-semibold text-slate-100 leading-tight mt-0.5">
                +180 Diamonds &amp; Gold
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenEvents('events')}
              className="ls-btn-press relative flex flex-col items-center justify-center px-2 py-1.5 rounded-lg bg-[#070D16]/92 border border-slate-700 hover:border-[#F5B700] text-center shadow-lg cursor-pointer"
            >
              <Gift className="w-4 h-4 text-[#F5B700]" />
              <span className="text-[9px] font-display font-extrabold text-white mt-0.5 leading-none">
                BONUS LOGIN
              </span>
              {dailyAvailable && (
                <span className="absolute -top-1 -right-1 px-1 rounded bg-[#F5B700] text-slate-950 text-[8px] font-black">
                  !
                </span>
              )}
            </button>
          </div>

          {/* Left Vertical Sidebar Menu */}
          <nav
            aria-label="Lobby Features Menu"
            className="flex flex-col gap-0.5 lg:gap-1 w-[132px] sm:w-[152px] overflow-y-auto pr-0.5"
          >
            {leftMenus.map((item) => {
              const isActive = activeLeftMenu === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className={`ls-btn-press flex items-center justify-between gap-2 px-2.5 py-1 lg:py-1.5 rounded-md border text-left cursor-pointer shadow-md ${
                    isActive
                      ? 'bg-[#F5B700] border-amber-300 text-slate-950 translate-x-1'
                      : 'bg-[#070D16]/88 border-slate-700/80 text-slate-100 hover:border-[#F5B700]/75 hover:bg-[#0E1828] hover:translate-x-0.5'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className={isActive ? 'text-slate-950' : 'text-[#F5B700]'}>{item.icon}</span>
                    <span className="font-display text-[11px] font-extrabold tracking-wide truncate">
                      {item.label}
                    </span>
                  </span>
                  {item.badge && (
                    <span
                      className={`px-1 py-0.2 rounded text-[8px] font-mono font-black shrink-0 ${
                        item.badge === 'NEW'
                          ? 'bg-red-600 text-white'
                          : isActive
                            ? 'bg-slate-950 text-[#F5B700]'
                            : 'bg-[#F5B700] text-slate-950'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact Squad Roster Pills under Sidebar */}
          {party.members.length > 1 && (
            <div className="hidden md:flex flex-wrap gap-1 max-w-[175px]">
              {party.members.map((m) => (
                <span
                  key={m.playerId}
                  className="px-1.5 py-0.5 rounded bg-[#070D16]/90 border border-slate-700 text-[9px] font-mono text-slate-200 flex items-center gap-1"
                >
                  <span className={m.isReady ? 'text-emerald-400' : 'text-[#F5B700]'}>●</span>
                  {m.nickname}
                </span>
              ))}
            </div>
          )}
        </aside>

        {/* CENTER: Intentionally 100% Open 3D Character + Pet Stage */}
        <div className="flex-1" />

        {/* RIGHT COLUMN: Compact Event Strip + Unobtrusive 3D Orbit Controls */}
        <aside className="pointer-events-auto flex flex-col items-end gap-2 max-h-full justify-center">
          {/* Compact 3-Card Right Event Strip */}
          <div className="flex flex-col sm:flex-row items-end gap-1.5">
            <button
              type="button"
              onClick={() => onOpenEvents('events')}
              className="ls-btn-press flex items-center sm:flex-col gap-1.5 sm:gap-0.5 px-2.5 py-1.5 rounded-lg bg-[#070D16]/90 border border-slate-700 hover:border-[#F5B700] text-center shadow-lg cursor-pointer"
            >
              <Gift className="w-4 h-4 text-rose-400" />
              <span className="font-display text-[10px] font-extrabold text-white leading-tight">EVENT</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenEvents('battlepass')}
              className="ls-btn-press flex items-center sm:flex-col gap-1.5 sm:gap-0.5 px-2.5 py-1.5 rounded-lg bg-[#070D16]/90 border border-slate-700 hover:border-[#F5B700] text-center shadow-lg cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-violet-400" />
              <span className="font-display text-[10px] font-extrabold text-white leading-tight">BATTLE PASS</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenEvents('achievements')}
              className="ls-btn-press relative flex items-center sm:flex-col gap-1.5 sm:gap-0.5 px-2.5 py-1.5 rounded-lg bg-[#070D16]/90 border border-slate-700 hover:border-[#F5B700] text-center shadow-lg cursor-pointer"
            >
              <CalendarDays className="w-4 h-4 text-[#F5B700]" />
              <span className="font-display text-[10px] font-extrabold text-white leading-tight">MISI HARIAN</span>
              {readyMissions > 0 && (
                <span className="absolute -top-1 -right-1 px-1 rounded-full bg-[#F5B700] text-slate-950 text-[8px] font-black">
                  {readyMissions}
                </span>
              )}
            </button>
          </div>

          {/* Right-Edge 3D Orbit Zoom, Emote, Explore Map & Voice Controls */}
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => onZoomChange(-0.9)}
              aria-label="Zoom In"
              title="Zoom In"
              className="ls-btn-press p-1.5 rounded-lg bg-[#070D16]/90 border border-slate-700 hover:border-sky-400 text-slate-200 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onZoomChange(0.9)}
              aria-label="Zoom Out"
              title="Zoom Out"
              className="ls-btn-press p-1.5 rounded-lg bg-[#070D16]/90 border border-slate-700 hover:border-sky-400 text-slate-200 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSetPoseMode(poseMode === 'EMOTE' ? 'IDLE' : 'EMOTE', account.loadout.equippedEmote)}
              aria-label="Trigger Emote"
              title="Play Equipped Emote"
              className={`ls-btn-press p-1.5 rounded-lg border cursor-pointer ${
                poseMode === 'EMOTE'
                  ? 'bg-[#F5B700] border-amber-300 text-slate-950'
                  : 'bg-[#070D16]/90 border-slate-700 text-[#F5B700] hover:border-[#F5B700]'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleVoice}
              aria-label="Toggle Party Voice Chat"
              title="Party Voice Chat"
              className={`ls-btn-press p-1.5 rounded-lg border cursor-pointer ${
                voiceActive
                  ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                  : 'bg-[#070D16]/90 border-slate-700 text-slate-300 hover:border-sky-400'
              }`}
            >
              {voiceActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onExploreIsland}
              aria-label="Explore Pulau Nawasena 3D Map"
              title="Explore 3D Island Map"
              className="ls-btn-press p-1.5 rounded-lg bg-[#070D16]/90 border border-slate-700 hover:border-sky-400 text-sky-300 cursor-pointer"
            >
              <Compass className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenCSharp}
              aria-label="Inspect Unity C# Source"
              title="Inspect Unity C# Scripts"
              className="ls-btn-press hidden sm:flex p-1.5 rounded-lg bg-[#070D16]/90 border border-slate-700 hover:border-[#F5B700] text-[#F5B700] cursor-pointer"
            >
              <FolderGit2 className="w-4 h-4" />
            </button>
          </div>
        </aside>
      </div>

      {/* BOTTOM ROW: Bottom-Left Chat + Bottom Nav | Bottom-Right Mode Selector + START CTA */}
      <footer className="flex flex-col md:flex-row items-stretch md:items-end justify-between gap-2.5">
        {/* BOTTOM-LEFT: Compact Live Chat Bar + Bottom Navigation Bar */}
        <div className="pointer-events-auto flex flex-col gap-1.5 min-w-0">
          {/* Compact Chat Ticker Bar */}
          <button
            type="button"
            onClick={() => onOpenChat('world')}
            className="ls-btn-press flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#070D16]/92 border border-slate-700/85 hover:border-sky-400 text-left shadow-lg cursor-pointer max-w-full sm:max-w-[410px]"
          >
            <MessageSquare className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="text-[11px] font-mono font-bold text-[#F5B700] shrink-0">[{chatChannelTag}]</span>
            <span className="text-xs text-slate-200 truncate">
              {latestChatMessage
                ? `${latestChatMessage.senderName}: ${latestChatMessage.text}`
                : 'Tap to open Global, Team, Guild & Private Chat...'}
            </span>
          </button>

          {/* Bottom Navigation Bar */}
          <nav
            aria-label="Bottom Navigation"
            className="flex items-center gap-1 bg-[#070D16]/95 border border-slate-700/90 rounded-lg p-1 shadow-xl overflow-x-auto"
          >
            {bottomNavItems.map((nav) => {
              const active = activeBottomNav === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={nav.onClick}
                  className={`ls-btn-press relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-display text-[11px] font-extrabold tracking-wide whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#F5B700]/18 text-[#F5B700] border-b-2 border-[#F5B700]'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  {nav.icon}
                  {nav.label}
                  {nav.badge && nav.badge > 0 ? (
                    <span className="px-1 rounded-full bg-red-600 text-white text-[9px] font-bold">
                      {nav.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        {/* BOTTOM-RIGHT: Mode + Map Card + SOLO/DUO/SQUAD Toggle + Big Golden START Button */}
        <div className="pointer-events-auto flex flex-col items-stretch sm:items-end gap-1.5">
          {/* Battle Mode Card */}
          <div className="bg-[#070D16]/95 border border-slate-700/90 rounded-lg overflow-hidden shadow-2xl min-w-[258px] sm:min-w-[278px]">
            <button
              type="button"
              onClick={onOpenModeSelect}
              className="w-full flex items-center justify-between gap-3 px-3 py-2 hover:bg-slate-800/60 text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {/* Inline Pulau Nawasena Mini Map Thumbnail */}
                <svg
                  viewBox="0 0 44 32"
                  className="w-11 h-8 rounded border border-slate-600 bg-[#0d3b66] shrink-0"
                  aria-hidden="true"
                >
                  <path
                    d="M7,20 C6,12 13,6 22,5 C31,4 38,10 37,19 C36,26 28,28 20,27 C12,26 8,24 7,20 Z"
                    fill="#2e6f40"
                    stroke="#d6b47a"
                    strokeWidth="1.5"
                  />
                  <path d="M12,18 L22,12 L31,17" stroke="#f5b700" strokeWidth="1.2" fill="none" />
                  <circle cx="22" cy="14" r="2.2" fill="#f5b700" />
                </svg>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-xs sm:text-sm font-extrabold text-white uppercase truncate">
                      {modeMeta.name}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#F5B700] shrink-0" />
                  </div>
                  <div className="text-[10px] font-mono text-sky-300 truncate">
                    {mapMeta.name.toUpperCase()} · {party.queueType.toUpperCase()} · {party.members.length}/4
                  </div>
                </div>
              </div>
            </button>

            {/* Direct SOLO / DUO / SQUAD Segmented Selector */}
            <div className="grid grid-cols-3 border-t border-slate-800 bg-[#0B1320]">
              {(['solo', 'duo', 'squad'] as const).map((ts) => {
                const selected = party.teamSize === ts;
                return (
                  <button
                    key={ts}
                    type="button"
                    disabled={!isLeader}
                    onClick={() => onQuickTeamSize(ts)}
                    className={`ls-btn-press py-1.5 text-[11px] font-display font-extrabold uppercase tracking-wider cursor-pointer disabled:opacity-70 ${
                      selected
                        ? 'bg-[#F5B700] text-slate-950'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    {ts}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary START / READY CTA Row */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExploreIsland}
              title="Open 3D Pulau Nawasena Map Explorer"
              className="ls-btn-press hidden sm:inline-flex items-center justify-center px-3 py-3 rounded-lg bg-[#070D16]/95 border border-slate-600 hover:border-sky-400 text-sky-300 font-display font-bold text-xs uppercase cursor-pointer shadow-lg"
            >
              <Compass className="w-4 h-4 mr-1" />
              Map 3D
            </button>

            {isLeader ? (
              <button
                type="button"
                data-start="true"
                onClick={onStartMatch}
                className="ls-btn-press ls-start-btn flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-10 sm:px-14 py-3 rounded-lg bg-[#F5B700] hover:bg-amber-400 text-slate-950 font-display font-black text-lg sm:text-xl tracking-wider uppercase cursor-pointer whitespace-nowrap"
              >
                START
                <ChevronsRight className="w-5 h-5 stroke-[2.8]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleReady}
                className={`ls-btn-press flex-1 sm:flex-none px-10 py-3 rounded-lg font-display font-black text-base tracking-wider uppercase shadow-2xl cursor-pointer ${
                  selfMember?.isReady
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                }`}
              >
                {selfMember?.isReady ? 'READY' : 'READY UP'}
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
