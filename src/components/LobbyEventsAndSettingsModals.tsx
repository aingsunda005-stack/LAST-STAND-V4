import { useEffect, useState } from 'react';
import { Award, CalendarCheck, Download, Gift, Mail, Sliders, Trophy, Volume2, X } from 'lucide-react';
import { AccountSettingsData, PlayerAccountState } from '../shared/lobbyTypes';

export type EventsModalTab = 'events' | 'battlepass' | 'achievements' | 'inbox';

interface EventsAndInboxModalProps {
  isOpen: boolean;
  initialTab: EventsModalTab;
  account: PlayerAccountState;
  onClose: () => void;
  onClaim: (kind: 'daily_login' | 'mission' | 'battle_pass' | 'inbox', id?: string) => void;
}

export function EventsAndInboxModal({
  isOpen,
  initialTab,
  account,
  onClose,
  onClaim,
}: EventsAndInboxModalProps) {
  const [tab, setTab] = useState<EventsModalTab>(initialTab);

  useEffect(() => {
    if (isOpen) setTab(initialTab);
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const today = new Date().toISOString().slice(0, 10);
  const dailyClaimed = account.lastDailyClaimDate === today;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Events, Battle Pass, Missions & Inbox"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
    >
      <div className="w-full max-w-3xl max-h-[90vh] bg-[#0F1722] border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#0B1117] border-b border-slate-800">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['events', 'Events & Missions'],
                ['battlepass', 'Battle Pass'],
                ['achievements', 'Achievements'],
                ['inbox', `Inbox (${account.inbox.filter((m) => !m.claimed).length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  tab === id ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Events"
            className="p-2 rounded-lg border border-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {tab === 'events' && (
            <>
              {/* Daily Login 7-Day Reward */}
              <div className="p-4 rounded-xl bg-[#141E2E] border border-amber-500/35 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarCheck className="w-5 h-5 text-amber-400" />
                    <h3 className="font-display text-sm font-bold text-slate-100">
                      7-Day Tactical Login Supply (Day {account.dailyLoginDay}/7)
                    </h3>
                  </div>
                  <button
                    type="button"
                    disabled={dailyClaimed}
                    onClick={() => onClaim('daily_login')}
                    className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    {dailyClaimed ? 'Claimed Today' : 'Claim Daily Supply'}
                  </button>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                    <div
                      key={day}
                      className={`p-2 rounded text-center text-[11px] font-mono border ${
                        day < account.dailyLoginDay
                          ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                          : day === account.dailyLoginDay
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                            : 'bg-slate-900 border-slate-800 text-slate-500'
                      }`}
                    >
                      D{day}
                      <div className="text-[10px]">{day % 3 === 0 ? '+50D' : `+${500 + day * 150}G`}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Daily & Weekly Missions */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-400">DAILY &amp; WEEKLY MISSIONS</div>
                {account.missions
                  .filter((m) => m.kind === 'daily' || m.kind === 'weekly')
                  .map((m) => {
                    const ready = m.progress >= m.target && !m.claimed;
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#141E2E] border border-slate-800"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono uppercase text-sky-300">
                              {m.kind}
                            </span>
                            <span className="text-sm font-semibold text-slate-100">{m.title}</span>
                          </div>
                          <div className="text-xs font-mono-tabular text-slate-400 mt-0.5">
                            Progress: {m.progress}/{m.target} · Reward: {m.rewardAmount}{' '}
                            {m.rewardCurrency.toUpperCase()}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!ready}
                          onClick={() => onClaim('mission', m.id)}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs cursor-pointer"
                        >
                          {m.claimed ? 'Claimed' : ready ? 'Claim' : 'In Progress'}
                        </button>
                      </div>
                    );
                  })}
              </div>
            </>
          )}

          {tab === 'battlepass' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between p-4 rounded-xl bg-[#141E2E] border border-sky-500/35">
                <div className="flex items-center gap-2.5">
                  <Trophy className="w-6 h-6 text-amber-400" />
                  <div>
                    <div className="font-display text-base font-bold text-slate-50">
                      LAST STAND Elite Pass · Tier {account.battlePassLevel}
                    </div>
                    <div className="text-xs font-mono text-sky-300">
                      Pass EXP: {account.battlePassExp}/100 (Earn EXP by completing missions)
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((tier) => {
                  const unlocked = tier <= account.battlePassLevel;
                  const claimed = account.claimedBattlePassTiers.includes(tier);
                  return (
                    <div
                      key={tier}
                      className={`p-3 rounded-lg border flex flex-col gap-2 ${
                        unlocked ? 'bg-[#141E2E] border-sky-500/40' : 'bg-slate-900/60 border-slate-800 opacity-60'
                      }`}
                    >
                      <div className="text-xs font-mono font-bold text-amber-300">TIER {tier}</div>
                      <div className="text-xs text-slate-200 flex items-center gap-1">
                        <Gift className="w-3.5 h-3.5 text-sky-400" />
                        {350 * tier}G {tier % 2 === 0 ? '+ 25D' : ''}
                      </div>
                      <button
                        type="button"
                        disabled={!unlocked || claimed}
                        onClick={() => onClaim('battle_pass', String(tier))}
                        className="py-1 rounded bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-[11px] cursor-pointer"
                      >
                        {claimed ? 'Claimed' : unlocked ? 'Claim' : 'Locked'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'achievements' && (
            <div className="space-y-2.5">
              {account.missions
                .filter((m) => m.kind === 'achievement')
                .map((m) => {
                  const ready = m.progress >= m.target && !m.claimed;
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between p-3.5 rounded-lg bg-[#141E2E] border border-slate-800"
                    >
                      <div className="flex items-center gap-3">
                        <Award className="w-6 h-6 text-amber-400 shrink-0" />
                        <div>
                          <div className="text-sm font-bold text-slate-100">{m.title}</div>
                          <div className="text-xs font-mono text-slate-400">
                            {m.progress}/{m.target} · +{m.rewardAmount} {m.rewardCurrency.toUpperCase()}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => onClaim('mission', m.id)}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs cursor-pointer"
                      >
                        {m.claimed ? 'Completed' : ready ? 'Claim' : 'Locked'}
                      </button>
                    </div>
                  );
                })}
            </div>
          )}

          {tab === 'inbox' && (
            <div className="space-y-2.5">
              {account.inbox.map((msg) => (
                <div
                  key={msg.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-[#141E2E] border border-slate-800"
                >
                  <div className="flex items-start gap-2.5">
                    <Mail className="w-4 h-4 text-sky-400 mt-1 shrink-0" />
                    <div>
                      <div className="text-sm font-bold text-slate-100">{msg.title}</div>
                      <p className="text-xs text-slate-400 mt-0.5">{msg.body}</p>
                      {(msg.rewardGold > 0 || msg.rewardDiamond > 0) && (
                        <div className="text-[11px] font-mono text-amber-300 mt-1">
                          Attachment: {msg.rewardGold} Gold · {msg.rewardDiamond} Diamonds
                        </div>
                      )}
                    </div>
                  </div>
                  {!msg.claimed && (msg.rewardGold > 0 || msg.rewardDiamond > 0) && (
                    <button
                      type="button"
                      onClick={() => onClaim('inbox', msg.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shrink-0 cursor-pointer"
                    >
                      Claim
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface LobbySettingsModalProps {
  isOpen: boolean;
  account: PlayerAccountState;
  muted?: boolean;
  onToggleMute?: () => void;
  onClose: () => void;
  onSaveSettings: (patch: Partial<AccountSettingsData>) => void;
  onUpgradeGuestToGoogle?: () => Promise<void>;
  onLogout?: () => void;
}

export function LobbySettingsModal({
  isOpen,
  account,
  muted = false,
  onToggleMute,
  onClose,
  onSaveSettings,
  onUpgradeGuestToGoogle,
  onLogout,
}: LobbySettingsModalProps) {
  const [tab, setTab] = useState<'graphics' | 'audio' | 'controls' | 'account'>('graphics');
  const [downloadingPack, setDownloadingPack] = useState<string | null>(null);
  const [upgradeBusy, setUpgradeBusy] = useState(false);
  const [upgradeErr, setUpgradeErr] = useState<string | null>(null);
  const s = account.settings;

  if (!isOpen) return null;

  const packs = [
    { id: 'core_island', name: 'Last Stand 3D Island Terrain & Buildings', size: '184 MB' },
    { id: 'hd_textures', name: 'HD Weapon, Vehicle & Operator Materials', size: '126 MB' },
    { id: 'audio_hq', name: 'Tactical Audio & Lobby Synth Pack', size: '42 MB' },
  ];

  const handleDownloadPack = (id: string) => {
    setDownloadingPack(id);
    window.setTimeout(() => {
      const next = Array.from(new Set([...s.downloadedPacks, id]));
      onSaveSettings({ downloadedPacks: next });
      setDownloadingPack(null);
    }, 350);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Lobby Settings"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
    >
      <div className="w-full max-w-2xl max-h-[90vh] bg-[#0F1722] border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#0B1117] border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-sky-400" />
            <h2 className="font-display text-lg font-bold text-slate-100">System Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="p-2 rounded-lg border border-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-1.5 px-5 py-2.5 bg-[#0D141D] border-b border-slate-800 overflow-x-auto">
          {(
            [
              ['graphics', 'Graphics & FPS'],
              ['audio', 'Audio & Music'],
              ['controls', 'Sensitivity & Layout'],
              ['account', 'Resources & Account'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                tab === id ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {tab === 'graphics' && (
            <>
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">GRAPHICS QUALITY</div>
                <div className="grid grid-cols-4 gap-2">
                  {(['Low', 'Medium', 'High', 'Ultra'] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() =>
                        onSaveSettings({
                          graphicsQuality: q,
                          lodBias: q === 'Low' ? 0.65 : q === 'Medium' ? 0.85 : q === 'High' ? 1.1 : 1.4,
                          shadowsEnabled: q !== 'Low',
                        })
                      }
                      className={`py-2 rounded-lg border text-xs font-bold cursor-pointer ${
                        s.graphicsQuality === q
                          ? 'bg-sky-500 text-slate-950 border-sky-400'
                          : 'bg-[#0B1117] border-slate-700 text-slate-300'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">TARGET FRAME RATE</div>
                <div className="grid grid-cols-3 gap-2">
                  {([30, 60, 90] as const).map((fps) => (
                    <button
                      key={fps}
                      type="button"
                      onClick={() => onSaveSettings({ targetFps: fps })}
                      className={`py-2 rounded-lg border text-xs font-mono-tabular font-bold cursor-pointer ${
                        s.targetFps === fps
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-[#0B1117] border-slate-700 text-slate-300'
                      }`}
                    >
                      {fps} FPS
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    ['dynamicResolution', 'Dynamic Resolution'],
                    ['shadowsEnabled', '3D Character Shadows'],
                    ['occlusionCulling', 'Occlusion Culling'],
                    ['textureCompression', 'Texture Compression'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onSaveSettings({ [key]: !s[key] })}
                    className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-200 cursor-pointer"
                  >
                    <span>{label}</span>
                    <span className={s[key] ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                      {s[key] ? 'ON' : 'OFF'}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === 'audio' && (
            <div className="space-y-4">
              {onToggleMute && (
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#0B1117] border border-slate-700 text-xs text-slate-200 cursor-pointer"
                >
                  <span className="font-semibold">Mute All Game Audio</span>
                  <span className={muted ? 'text-red-400 font-bold' : 'text-emerald-400 font-bold'}>
                    {muted ? 'MUTED' : 'ACTIVE'}
                  </span>
                </button>
              )}
              {(
                [
                  ['masterVolume', 'Master Volume'],
                  ['musicVolume', 'Music Volume'],
                  ['sfxVolume', 'Sound Effects Volume'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <div className="flex justify-between text-xs text-slate-300 mb-1">
                    <span className="inline-flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                      {label}
                    </span>
                    <span className="font-mono">{Math.round(s[key] * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(s[key] * 100)}
                    onChange={(e) => onSaveSettings({ [key]: Number(e.target.value) / 100 })}
                    className="w-full accent-sky-400"
                  />
                </div>
              ))}
            </div>
          )}

          {tab === 'controls' && (
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Camera Sensitivity</span>
                  <span className="font-mono">{s.cameraSensitivity.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={220}
                  value={Math.round(s.cameraSensitivity * 100)}
                  onChange={(e) => onSaveSettings({ cameraSensitivity: Number(e.target.value) / 100 })}
                  className="w-full accent-amber-400"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>ADS Scope Sensitivity</span>
                  <span className="font-mono">{s.adsSensitivity.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={150}
                  value={Math.round(s.adsSensitivity * 100)}
                  onChange={(e) => onSaveSettings({ adsSensitivity: Number(e.target.value) / 100 })}
                  className="w-full accent-sky-400"
                />
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">CONTROL LAYOUT</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['standard', 'Standard 2-Thumb'],
                      ['claw_3', '3-Finger Claw'],
                      ['pro_4', '4-Finger Pro'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSaveSettings({ controlLayout: id })}
                      className={`py-2 px-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                        s.controlLayout === id
                          ? 'bg-sky-500 text-slate-950 border-sky-400'
                          : 'bg-[#0B1117] border-slate-700 text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">LANGUAGE</div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['en', 'English'],
                      ['id', 'Bahasa Indonesia'],
                    ] as const
                  ).map(([code, label]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onSaveSettings({ language: code })}
                      className={`py-2 rounded-lg border text-xs font-bold cursor-pointer ${
                        s.language === code
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-[#0B1117] border-slate-700 text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'account' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-lg bg-[#0B1117] border border-slate-800 text-xs space-y-2.5">
                <div>
                  <div className="font-bold text-slate-100">
                    Account: {account.nickname} · <span className="capitalize text-amber-300">{account.authProvider || 'guest'}</span>
                  </div>
                  <div className="font-mono text-slate-400">
                    UID: {account.playerId} {account.email ? `· ${account.email}` : ''}
                  </div>
                  {upgradeErr && <div className="text-red-400 mt-1">{upgradeErr}</div>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {account.authProvider === 'guest' && onUpgradeGuestToGoogle && (
                    <button
                      type="button"
                      disabled={upgradeBusy}
                      onClick={async () => {
                        setUpgradeBusy(true);
                        setUpgradeErr(null);
                        try {
                          await onUpgradeGuestToGoogle();
                        } catch (err) {
                          setUpgradeErr(err instanceof Error ? err.message : 'Google upgrade failed');
                        } finally {
                          setUpgradeBusy(false);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs cursor-pointer disabled:opacity-60"
                    >
                      {upgradeBusy ? 'Linking...' : 'Upgrade Guest to Google'}
                    </button>
                  )}
                  {onLogout && (
                    <button
                      type="button"
                      onClick={onLogout}
                      className="px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 font-semibold text-xs cursor-pointer"
                    >
                      Switch Account / Sign Out
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-300">RESOURCE PACKS</div>
                {packs.map((p) => {
                  const done = s.downloadedPacks.includes(p.id);
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-[#141E2E] border border-slate-800 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-100">{p.name}</div>
                        <div className="text-[11px] font-mono text-slate-400">{p.size}</div>
                      </div>
                      <button
                        type="button"
                        disabled={done || downloadingPack === p.id}
                        onClick={() => handleDownloadPack(p.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-sky-500 disabled:bg-emerald-950/60 disabled:text-emerald-300 text-slate-950 font-bold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {done ? 'Verified' : downloadingPack === p.id ? 'Downloading...' : 'Download'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
