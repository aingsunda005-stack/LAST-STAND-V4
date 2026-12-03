import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Map as MapIcon,
  Mic,
  MicOff,
  Send,
  Shield,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  GAME_MODES,
  GameModeId,
  LOBBY_MAPS,
  LobbyMapId,
  MatchQueueType,
  PartyChatMessage,
  PartyRoomState,
  PlayerAccountState,
  TeamSizeId,
} from '../shared/lobbyTypes';
import nawasenaMapPreview from '../assets/images/last_stand_hero_1796305112218.jpg';

interface ProfileModalProps {
  isOpen: boolean;
  account: PlayerAccountState;
  onClose: () => void;
  onSaveProfile: (nickname: string, avatarId: string) => void;
  onUpgradeGuestToGoogle?: () => Promise<void>;
  onLogout?: () => void;
}

const AVATARS = ['ranger', 'ghost', 'jungle', 'harbor', 'valkyrie', 'phantom'];

export function ProfileModal({
  isOpen,
  account,
  onClose,
  onSaveProfile,
  onUpgradeGuestToGoogle,
  onLogout,
}: ProfileModalProps) {
  const [nickname, setNickname] = useState(account.nickname);
  const [avatarId, setAvatarId] = useState(account.avatarId);
  const [copied, setCopied] = useState(false);
  const [upgradeBusy, setUpgradeBusy] = useState(false);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);

  if (!isOpen) return null;

  const kd = (account.stats.kills / Math.max(1, account.stats.deaths)).toFixed(2);
  const winRate = ((account.stats.wins / Math.max(1, account.stats.matchesPlayed)) * 100).toFixed(1);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Player Profile"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
    >
      <div className="w-full max-w-lg bg-[#0F1722] border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#0B1117] border-b border-slate-800">
          <h2 className="font-display text-lg font-bold text-slate-100">Operator Profile &amp; Stats</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#141E2E] border border-slate-800 rounded-lg p-3.5">
            <div>
              <div className="text-xs font-mono text-amber-400 font-semibold">
                {account.rankTier.toUpperCase()} ({account.rankPoints} RP)
              </div>
              <div className="font-display text-xl font-bold text-slate-50">{account.nickname}</div>
              <div className="text-xs text-slate-400 font-mono-tabular">
                Level {account.level} · EXP {account.exp}/{account.nextLevelExp}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(account.playerId).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs font-mono text-slate-300 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {account.playerId}
            </button>
          </div>

          {/* Nickname & Avatar Editor */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300">Nickname &amp; Avatar</label>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={20}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg bg-[#0B1117] border border-slate-700 text-sm text-slate-100 focus:border-sky-400 outline-none"
              />
              <button
                type="button"
                onClick={() => onSaveProfile(nickname, avatarId)}
                className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-xs cursor-pointer"
              >
                Save
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {AVATARS.map((av) => (
                <button
                  key={av}
                  type="button"
                  onClick={() => setAvatarId(av)}
                  className={`px-2.5 py-1 rounded text-xs font-mono capitalize cursor-pointer border ${
                    avatarId === av
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  {av}
                </button>
              ))}
            </div>
          </div>

          {/* Career Stats */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-lg bg-[#0B1117] border border-slate-800">
              <div className="text-[11px] text-slate-400">MATCHES</div>
              <div className="font-display text-lg font-bold text-slate-100 font-mono-tabular">
                {account.stats.matchesPlayed}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0B1117] border border-slate-800">
              <div className="text-[11px] text-slate-400">WINS ({winRate}%)</div>
              <div className="font-display text-lg font-bold text-amber-400 font-mono-tabular">
                {account.stats.wins}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0B1117] border border-slate-800">
              <div className="text-[11px] text-slate-400">K/D RATIO</div>
              <div className="font-display text-lg font-bold text-sky-400 font-mono-tabular">{kd}</div>
            </div>
            <div className="p-3 rounded-lg bg-[#0B1117] border border-slate-800">
              <div className="text-[11px] text-slate-400">KILLS</div>
              <div className="font-display text-lg font-bold text-slate-100 font-mono-tabular">
                {account.stats.kills}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0B1117] border border-slate-800">
              <div className="text-[11px] text-slate-400">TOP 10</div>
              <div className="font-display text-lg font-bold text-emerald-400 font-mono-tabular">
                {account.stats.top10Count}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0B1117] border border-slate-800">
              <div className="text-[11px] text-slate-400">DAMAGE</div>
              <div className="font-display text-lg font-bold text-slate-100 font-mono-tabular">
                {account.stats.damageDealt.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Account Link & Session Management */}
          <div className="p-3.5 rounded-lg bg-[#0B1117] border border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
            <div className="text-xs">
              <div className="font-semibold text-slate-200 capitalize">
                Account Type: {account.authProvider || 'guest'}
              </div>
              {account.email && <div className="text-[11px] text-slate-400">{account.email}</div>}
              {upgradeError && <div className="text-[11px] text-red-400 mt-0.5">{upgradeError}</div>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {account.authProvider === 'guest' && onUpgradeGuestToGoogle && (
                <button
                  type="button"
                  disabled={upgradeBusy}
                  onClick={async () => {
                    setUpgradeBusy(true);
                    setUpgradeError(null);
                    try {
                      await onUpgradeGuestToGoogle();
                    } catch (err) {
                      setUpgradeError(err instanceof Error ? err.message : 'Google link failed');
                    } finally {
                      setUpgradeBusy(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs cursor-pointer disabled:opacity-60"
                >
                  {upgradeBusy ? 'Linking...' : 'Upgrade to Google'}
                </button>
              )}
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 font-semibold text-xs cursor-pointer"
                >
                  Switch Account
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface FriendsAndPartyModalProps {
  isOpen: boolean;
  account: PlayerAccountState;
  party: PartyRoomState;
  voiceActive: boolean;
  onClose: () => void;
  onAddFriend: (nick: string) => void;
  onAcceptRequest: (reqId: string) => void;
  onInviteFriend: (friendId: string) => void;
  onJoinPartyCode: (code: string) => void;
  onLeaveParty: () => void;
  onKickMember: (playerId: string) => void;
  onToggleReady: (ready: boolean) => void;
  onToggleVoice: () => void;
}

export function FriendsAndPartyModal({
  isOpen,
  account,
  party,
  voiceActive,
  onClose,
  onAddFriend,
  onAcceptRequest,
  onInviteFriend,
  onJoinPartyCode,
  onLeaveParty,
  onKickMember,
  onToggleReady,
  onToggleVoice,
}: FriendsAndPartyModalProps) {
  const [friendInput, setFriendInput] = useState('');
  const [codeInput, setCodeInput] = useState('');

  if (!isOpen) return null;

  const isLeader = party.leaderId === account.playerId;
  const selfMember = party.members.find((m) => m.playerId === account.playerId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Friends and Squad Party"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
    >
      <div className="w-full max-w-3xl max-h-[90vh] bg-[#0F1722] border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#0B1117] border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-sky-400" />
            <h2 className="font-display text-lg font-bold text-slate-100">
              Friends &amp; Squad Party ({party.members.length}/4)
            </h2>
            <span className="px-2 py-0.5 rounded bg-slate-800 text-xs font-mono text-amber-300">
              Code: {party.partyCode}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Friends & Party"
            className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-800 overflow-y-auto">
          {/* Left: Current Party & Voice */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-200">Active Party</h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleVoice}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                    voiceActive
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 border border-slate-700'
                  }`}
                >
                  {voiceActive ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                  {voiceActive ? 'Voice On' : 'Voice Muted'}
                </button>
                {party.members.length > 1 && (
                  <button
                    type="button"
                    onClick={onLeaveParty}
                    className="px-2.5 py-1 rounded bg-red-950/60 border border-red-500/40 text-xs text-red-200 hover:bg-red-900/60 cursor-pointer"
                  >
                    Leave Party
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {party.members.map((m) => (
                <div
                  key={m.playerId}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-[#141E2E] border border-slate-800"
                >
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-bold text-slate-100">
                      {m.isLeader && <Crown className="w-3.5 h-3.5 text-amber-400" />}
                      {m.nickname}
                      {m.isSpeaking && <span className="text-[10px] font-mono text-emerald-400">[MIC]</span>}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400">
                      Lv.{m.level} · {m.rankTier}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                        m.isReady ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {m.isReady ? 'READY' : 'NOT READY'}
                    </span>
                    {isLeader && m.playerId !== account.playerId && (
                      <button
                        type="button"
                        onClick={() => onKickMember(m.playerId)}
                        title="Kick from Party"
                        className="p-1.5 rounded bg-red-950/60 hover:bg-red-900 text-red-300 cursor-pointer"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {selfMember && !selfMember.isLeader && (
              <button
                type="button"
                onClick={() => onToggleReady(!selfMember.isReady)}
                className={`w-full py-2 rounded-lg font-display font-bold text-xs cursor-pointer ${
                  selfMember.isReady
                    ? 'bg-slate-800 text-amber-300 border border-amber-500/40'
                    : 'bg-emerald-500 text-slate-950'
                }`}
              >
                {selfMember.isReady ? 'Set Not Ready' : 'Ready Up'}
              </button>
            )}

            <div className="pt-2 border-t border-slate-800 flex gap-2">
              <input
                type="text"
                placeholder="Enter Party Code (e.g. LS-1234)"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                className="flex-1 px-3 py-1.5 rounded bg-[#0B1117] border border-slate-700 text-xs text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  if (codeInput.trim()) onJoinPartyCode(codeInput.trim());
                }}
                className="px-3 py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Join Party
              </button>
            </div>
          </div>

          {/* Right: Friends & Requests */}
          <div className="p-4 space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-200">Friends List</h3>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Add Friend by Nickname or ID"
                value={friendInput}
                onChange={(e) => setFriendInput(e.target.value)}
                className="flex-1 px-3 py-1.5 rounded bg-[#0B1117] border border-slate-700 text-xs text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  if (friendInput.trim()) {
                    onAddFriend(friendInput.trim());
                    setFriendInput('');
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>

            {account.friendRequests.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-amber-300">PENDING REQUESTS</div>
                {account.friendRequests.map((req) => (
                  <div
                    key={req.requestId}
                    className="flex items-center justify-between p-2 rounded bg-amber-950/25 border border-amber-500/30 text-xs"
                  >
                    <span className="text-slate-100 font-semibold">
                      {req.nickname} (Lv.{req.level})
                    </span>
                    <button
                      type="button"
                      onClick={() => onAcceptRequest(req.requestId)}
                      className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                    >
                      Accept
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {account.friends.map((f) => {
                const inParty = party.members.some((m) => m.playerId === f.playerId);
                return (
                  <div
                    key={f.playerId}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[#141E2E] border border-slate-800"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-100">{f.nickname}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        Lv.{f.level} · {f.rankTier} · {f.status.toUpperCase()}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={inParty || party.members.length >= 4}
                      onClick={() => onInviteFriend(f.playerId)}
                      className="px-3 py-1.5 rounded bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      {inParty ? 'In Party' : 'Invite'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ChatAndGuildModalProps {
  isOpen: boolean;
  initialTab: 'chat' | 'guild';
  initialChannel?: 'world' | 'party' | 'guild' | 'private';
  account: PlayerAccountState;
  messages: PartyChatMessage[];
  onClose: () => void;
  onSendChat: (
    channel: 'party' | 'world' | 'guild' | 'private',
    text: string,
    recipientId?: string,
    recipientName?: string,
  ) => void;
}

export function ChatAndGuildModal({
  isOpen,
  initialTab,
  initialChannel = 'world',
  account,
  messages,
  onClose,
  onSendChat,
}: ChatAndGuildModalProps) {
  const [tab, setTab] = useState<'chat' | 'guild'>(initialTab);
  const [channel, setChannel] = useState<'party' | 'world' | 'guild' | 'private'>(initialChannel);
  const [privateFriendId, setPrivateFriendId] = useState<string>(account.friends[0]?.playerId ?? '');
  const [text, setText] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      if (initialChannel) setChannel(initialChannel);
    }
  }, [isOpen, initialTab, initialChannel]);

  if (!isOpen) return null;

  const activeFriend =
    account.friends.find((f) => f.playerId === privateFriendId) ?? account.friends[0] ?? null;
  const filtered = messages.filter((m) => m.channel === channel);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Squad Chat and Guild"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 pointer-events-auto"
    >
      <div className="ls-panel-enter w-full max-w-lg bg-[#0B121D] border border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
        <div className="flex items-center justify-between px-4 py-3 bg-[#070D16] border-b border-slate-800">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('chat')}
              className={`px-3 py-1 rounded text-xs font-bold cursor-pointer ${
                tab === 'chat' ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              Comms Chat
            </button>
            <button
              type="button"
              onClick={() => setTab('guild')}
              className={`px-3 py-1 rounded text-xs font-bold cursor-pointer ${
                tab === 'guild' ? 'bg-[#F5B700] text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              Guild [{account.guild.tag}]
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Chat"
            className="p-1.5 rounded border border-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {tab === 'chat' ? (
          <div className="flex flex-col flex-1 p-4 gap-3 overflow-hidden">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['world', 'Global'],
                  ['party', 'Team'],
                  ['guild', 'Guild'],
                  ['private', 'Private'],
                ] as const
              ).map(([c, label]) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setChannel(c)}
                  className={`px-3 py-1 rounded text-xs font-mono uppercase cursor-pointer ${
                    channel === c ? 'bg-[#F5B700] text-slate-950 font-bold' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {channel === 'private' && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400 font-mono">To:</span>
                {account.friends.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {account.friends.map((f) => (
                      <button
                        key={f.playerId}
                        type="button"
                        onClick={() => setPrivateFriendId(f.playerId)}
                        className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                          activeFriend?.playerId === f.playerId
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {f.nickname}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-slate-500">Add a friend to whisper privately</span>
                )}
              </div>
            )}

            <div className="flex-1 min-h-[200px] max-h-64 overflow-y-auto space-y-1.5 bg-[#070D16] border border-slate-800 rounded-lg p-3">
              {filtered.length === 0 ? (
                <div className="text-xs text-slate-500 text-center py-8">No messages in {channel} channel yet.</div>
              ) : (
                filtered.map((m) => (
                  <div key={m.id} className="text-xs">
                    <span className="font-bold text-[#F5B700]">
                      {m.senderName}
                      {m.channel === 'private' && m.recipientName ? ` → ${m.recipientName}` : ''}:{' '}
                    </span>
                    <span className="text-slate-200">{m.text}</span>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!text.trim()) return;
                onSendChat(
                  channel,
                  text.trim(),
                  channel === 'private' ? activeFriend?.playerId : undefined,
                  channel === 'private' ? activeFriend?.nickname : undefined,
                );
                setText('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                placeholder={
                  channel === 'private' && activeFriend
                    ? `Whisper to ${activeFriend.nickname}...`
                    : `Message ${channel === 'world' ? 'Global' : channel === 'party' ? 'Team' : channel} channel...`
                }
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg bg-[#070D16] border border-slate-700 text-xs text-slate-100"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </form>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            <div className="flex items-center gap-3 p-4 rounded-lg bg-[#141E2E] border border-slate-800">
              <Shield className="w-9 h-9 text-amber-400 shrink-0" />
              <div>
                <div className="font-display text-lg font-bold text-slate-50">
                  [{account.guild.tag}] {account.guild.name}
                </div>
                <div className="text-xs font-mono text-sky-300">
                  Guild Level {account.guild.level} · {account.guild.membersOnline} Operators Online
                </div>
                <p className="text-xs text-slate-400 mt-1">{account.guild.motto}</p>
              </div>
            </div>
            <div className="text-xs text-slate-300">
              Use the Guild chat tab to coordinate squad drops and earn weekly Guild Tournament tokens.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface ModeAndMapModalProps {
  isOpen: boolean;
  party: PartyRoomState;
  isLeader: boolean;
  onClose: () => void;
  onUpdateMode: (patch: {
    mode?: GameModeId;
    teamSize?: TeamSizeId;
    queueType?: MatchQueueType;
    mapId?: LobbyMapId;
  }) => void;
}

export function ModeAndMapModal({ isOpen, party, isLeader, onClose, onUpdateMode }: ModeAndMapModalProps) {
  if (!isOpen) return null;

  const mainMap = LOBBY_MAPS[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Mode and Map Selection"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
    >
      <div className="w-full max-w-2xl max-h-[90vh] bg-[#0F1722] border border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-3 bg-[#0B1117] border-b border-slate-800">
          <div className="flex items-center gap-2">
            <MapIcon className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-slate-100">Mode, Queue &amp; Map Selection</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Mode Selection"
            className="p-2 rounded-lg border border-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {!isLeader && (
            <div className="px-3 py-2 rounded bg-amber-950/50 border border-amber-500/40 text-xs text-amber-200">
              Only the Party Leader can change mode or queue settings.
            </div>
          )}

          {/* Mode Grid */}
          <div>
            <div className="text-xs font-semibold text-slate-400 mb-2">GAME MODE</div>
            <div className="grid grid-cols-2 gap-2.5">
              {GAME_MODES.map((gm) => (
                <button
                  key={gm.id}
                  type="button"
                  disabled={!isLeader}
                  onClick={() => onUpdateMode({ mode: gm.id })}
                  className={`p-2.5 sm:p-3 rounded-lg border text-left cursor-pointer disabled:opacity-60 ${
                    party.mode === gm.id
                      ? 'bg-amber-500/15 border-amber-400 text-slate-50'
                      : 'bg-[#141E2E] border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="font-display text-sm font-bold">{gm.name}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{gm.shortDesc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Team Size & Queue */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <div className="text-xs font-semibold text-slate-400 mb-1.5">TEAM SIZE</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['solo', 'duo', 'squad'] as const).map((ts) => (
                  <button
                    key={ts}
                    type="button"
                    disabled={!isLeader}
                    onClick={() => onUpdateMode({ teamSize: ts })}
                    className={`py-2 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
                      party.teamSize === ts
                        ? 'bg-sky-500 text-slate-950 border-sky-400'
                        : 'bg-[#141E2E] border-slate-800 text-slate-300'
                    }`}
                  >
                    {ts}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-400 mb-1.5">QUEUE TYPE</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(['ranked', 'casual'] as const).map((qt) => (
                  <button
                    key={qt}
                    type="button"
                    disabled={!isLeader}
                    onClick={() => onUpdateMode({ queueType: qt })}
                    className={`py-2 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
                      party.queueType === qt
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-[#141E2E] border-slate-800 text-slate-300'
                    }`}
                  >
                    {qt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Single Centered 3D Open World Map Card */}
          <div className="mx-auto w-full">
            <div className="text-xs font-semibold text-slate-400 mb-2 text-center sm:text-left">
              3D BATTLEGROUND MAP
            </div>
            <div className="w-full rounded-xl border border-sky-400/75 bg-[#141E2E] overflow-hidden shadow-lg flex flex-col sm:flex-row">
              <div className="relative w-full sm:w-52 h-32 sm:h-auto shrink-0 bg-[#0B1117]">
                <img
                  src={nawasenaMapPreview}
                  alt="Pulau Nawasena 3D Map Preview"
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0"
                  style={{ background: 'linear-gradient(180deg, rgba(11,17,23,0.12) 0%, rgba(11,17,23,0.72) 100%)' }}
                />
                <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono text-sky-200">
                  <span className="font-bold uppercase tracking-wider text-amber-300">{mainMap.worldType}</span>
                  <span>{mainMap.sizeLabel}</span>
                </div>
              </div>

              <div className="flex-1 p-3.5 flex flex-col justify-between gap-2 text-left">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-base font-extrabold text-white tracking-wide uppercase">
                      {mainMap.name}
                    </span>
                    <span className="text-[11px] font-mono font-semibold text-sky-300">
                      {mainMap.sizeLabel}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-mono text-amber-300">
                    <span>{mainMap.worldType}</span>
                    <span className="text-slate-600">•</span>
                    <span>{mainMap.locationsCountLabel}</span>
                    <span className="text-slate-600">•</span>
                    <span className="text-emerald-300">All Regions Connected</span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                    {mainMap.subtitle}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (isLeader && party.mapId !== 'pulau_nawasena') {
                onUpdateMode({ mapId: 'pulau_nawasena' });
              }
              onClose();
            }}
            className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
          >
            Confirm Selection
          </button>
        </div>
      </div>
    </div>
  );
}
