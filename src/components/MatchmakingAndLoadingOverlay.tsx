import { AlertTriangle, Loader2, RefreshCw, ShieldCheck, Users, X } from 'lucide-react';
import { GAME_MODES, LOBBY_MAPS, MatchmakingState, PartyRoomState } from '../shared/lobbyTypes';

interface MatchmakingOverlayProps {
  matchmaking: MatchmakingState;
  party: PartyRoomState;
  onCancel: () => void;
  onRetry: () => void;
}

export function MatchmakingOverlay({ matchmaking, party, onCancel, onRetry }: MatchmakingOverlayProps) {
  if (matchmaking.status === 'idle') return null;

  const modeMeta = GAME_MODES.find((m) => m.id === party.mode);
  const mapMeta = LOBBY_MAPS.find((m) => m.id === party.mapId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Matchmaking Status"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
    >
      <div className="w-full max-w-md bg-[#0F1722] border border-slate-700 rounded-xl p-6 shadow-2xl text-center space-y-4">
        {matchmaking.status === 'failed' ? (
          <>
            <div className="mx-auto w-12 h-12 rounded-full bg-red-950/60 border border-red-500/50 flex items-center justify-center text-red-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-slate-50">Matchmaking Failed</h2>
              <p className="text-xs text-red-300 mt-1">
                {matchmaking.errorMessage || 'Unable to connect to arena server.'}
              </p>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={onRetry}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Retry
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 text-sm cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto w-12 h-12 rounded-full bg-sky-500/15 border border-sky-400/50 flex items-center justify-center text-sky-400">
              {matchmaking.status === 'found' ? (
                <ShieldCheck className="w-6 h-6 text-emerald-400" />
              ) : (
                <Loader2 className="w-6 h-6 animate-spin" />
              )}
            </div>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
                {modeMeta?.name} · {party.teamSize.toUpperCase()} · {party.queueType.toUpperCase()}
              </div>
              <h2 className="font-display text-xl font-bold text-slate-50 mt-0.5">
                {matchmaking.status === 'validating'
                  ? 'Validating Party & Account...'
                  : matchmaking.status === 'found'
                    ? 'Match Found! Preparing 3D Island...'
                    : 'Searching for Players...'}
              </h2>
              <div className="text-xs text-slate-400 mt-1">{mapMeta?.name}</div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#0B1117] border border-slate-800 flex items-center justify-between text-sm font-mono-tabular">
              <span className="inline-flex items-center gap-2 text-slate-300">
                <Users className="w-4 h-4 text-sky-400" />
                Players Found
              </span>
              <span className="text-lg font-bold text-amber-400">
                {matchmaking.playersFound}/{matchmaking.playersRequired}
              </span>
            </div>

            <button
              type="button"
              onClick={onCancel}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
            >
              <X className="w-4 h-4" />
              Cancel Search ({matchmaking.elapsedSeconds.toFixed(1)}s)
            </button>
          </>
        )}
      </div>
    </div>
  );
}

interface RealLoadingScreenProps {
  visible: boolean;
  progress: number; // 0..100
  stageLabel: string;
  resourceStatus: string;
  mapName: string;
  tip: string;
}

export function RealLoadingScreen({
  visible,
  progress,
  stageLabel,
  resourceStatus,
  mapName,
  tip,
}: RealLoadingScreenProps) {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label="Loading 3D Match"
      className="fixed inset-0 z-50 bg-[#0B1117] flex flex-col justify-between p-6 sm:p-12 overflow-hidden"
    >
      <img
        src="/src/assets/images/last_stand_hero_1796305112218.jpg"
        alt="Last Stand 3D Island Backdrop"
        className="absolute inset-0 w-full h-full object-cover opacity-40"
      />
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(180deg, rgba(11,17,23,0.75) 0%, rgba(11,17,23,0.94) 100%)' }}
      />

      {/* Top Logo & Map Info */}
      <div className="relative z-10 flex items-center justify-between gap-4">
        <div>
          <div className="font-display text-3xl sm:text-4xl font-extrabold tracking-wider text-slate-50">
            LAST <span className="text-amber-400">STAND</span>
          </div>
          <div className="text-xs font-mono text-sky-300 tracking-widest uppercase">
            Deploying to {mapName}
          </div>
        </div>
        <div className="px-3 py-1.5 rounded-lg bg-[#0B1117]/90 border border-slate-700 text-xs font-mono text-emerald-300">
          {resourceStatus}
        </div>
      </div>

      {/* Bottom Progress & Tips */}
      <div className="relative z-10 space-y-4 max-w-3xl w-full mx-auto">
        <div className="p-3.5 rounded-lg bg-[#0F1722]/90 border border-slate-700/80 text-xs sm:text-sm text-slate-200">
          <span className="font-bold text-amber-400 mr-2">TACTICAL TIP:</span>
          {tip}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono-tabular">
            <span className="text-slate-200 font-semibold">{stageLabel}</span>
            <span className="text-amber-400 font-bold">{Math.round(progress)}%</span>
          </div>
          <div className="h-3 w-full rounded-full bg-slate-800 border border-slate-700 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-400 to-amber-400 transition-all duration-150"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
