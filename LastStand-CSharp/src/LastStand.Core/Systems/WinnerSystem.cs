using System;
using System.Collections.Generic;
using LastStand.Core.Models;

namespace LastStand.Core.Systems;

/// <summary>
/// 5. Sistem Pemenang:
/// - Memantau jumlah pemain yang bertahan.
/// - Mengakhiri pertandingan ketika hanya tersisa 1 pemain.
/// - Menghasilkan pengumuman LAST STAND WINNER beserta hasil pertandingan.
/// </summary>
public sealed class WinnerSystem
{
    public MatchResult? Result { get; private set; }
    public bool HasWinner => Result != null;

    public event Action<MatchResult>? OnWinnerDeclared;

    public void Reset()
    {
        Result = null;
    }

    public MatchResult? EvaluateWinner(MatchSystem matchSystem, SafeZoneSystem safeZoneSystem)
    {
        if (Result != null)
        {
            return Result;
        }

        if (matchSystem.CurrentPhase == MatchPhase.Preparation)
        {
            return null;
        }

        int aliveCount = matchSystem.RecalculateAliveCount();
        if (aliveCount > 1)
        {
            return null;
        }

        PlayerAgent? winner = FindSoleSurvivor(matchSystem.Players);
        if (winner == null)
        {
            return null;
        }

        winner.FinalPlacement = 1;
        PlayerAgent? localHuman = matchSystem.GetLocalHumanPlayer();

        Result = new MatchResult
        {
            WinnerPlayerId = winner.Id,
            WinnerCallsign = winner.Callsign,
            TotalParticipants = matchSystem.TotalPlayers,
            MatchDurationSeconds = matchSystem.ElapsedMatchSeconds,
            FinalSafeZonePhase = safeZoneSystem.CurrentPhaseNumber,
            AnnouncementText = "LAST STAND WINNER",
            LocalPlayerPlacement = localHuman?.FinalPlacement > 0 ? localHuman.FinalPlacement : 1,
            LocalPlayerSurvivalSeconds = localHuman != null
                ? (localHuman.IsAlive ? matchSystem.ElapsedMatchSeconds : localHuman.EliminationTimestamp)
                : matchSystem.ElapsedMatchSeconds
        };

        matchSystem.MarkCompleted();
        OnWinnerDeclared?.Invoke(Result);
        return Result;
    }

    private static PlayerAgent? FindSoleSurvivor(IReadOnlyList<PlayerAgent> players)
    {
        for (int i = 0; i < players.Count; i++)
        {
            if (players[i].IsAlive)
            {
                return players[i];
            }
        }
        return null;
    }
}
