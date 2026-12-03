using System;

namespace LastStand.Core.Models;

public sealed class MatchResult
{
    public int WinnerPlayerId { get; init; }
    public string WinnerCallsign { get; init; } = string.Empty;
    public int TotalParticipants { get; init; }
    public float MatchDurationSeconds { get; init; }
    public int FinalSafeZonePhase { get; init; }
    public string AnnouncementText { get; init; } = "LAST STAND WINNER";
    public int LocalPlayerPlacement { get; init; }
    public float LocalPlayerSurvivalSeconds { get; init; }
    public DateTime CompletedAtUtc { get; init; } = DateTime.UtcNow;
}
