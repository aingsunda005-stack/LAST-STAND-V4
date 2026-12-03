using System;
using System.Collections.Generic;
using LastStand.Core.Models;

namespace LastStand.Core.Config;

public sealed class SafeZonePhaseConfig
{
    public int PhaseNumber { get; init; }
    public float WaitDurationSeconds { get; init; }
    public float WarningLeadSeconds { get; init; }
    public float ShrinkDurationSeconds { get; init; }
    public float TargetRadius { get; init; }
    public float DamagePerSecond { get; init; }
}

/// <summary>
/// Centralized configuration for the LAST STAND Battle Royale systems.
/// Tuned for both Android mobile sessions and PC responsiveness.
/// </summary>
public sealed class BattleRoyaleConfig
{
    public const int AbsoluteMaxPlayers = 50;

    public int MaxPlayers { get; init; } = AbsoluteMaxPlayers;
    public float ArenaSizeMeters { get; init; } = 1000f;
    public float PreparationDurationSeconds { get; init; } = 3.5f;

    // Airplane parameters
    public float PlaneAltitudeMeters { get; init; } = 1200f;
    public float PlaneSpeedMetersPerSecond { get; init; } = 52f;
    public float JumpAllowedStartProgress { get; init; } = 0.08f;
    public float ForceEjectEndProgress { get; init; } = 0.92f;

    // Parachute & Skydiving parameters
    public float SkydiveFallSpeed { get; init; } = 48f;
    public float SkydiveHorizontalSpeed { get; init; } = 24f;
    public float ParachuteAutoDeployAltitude { get; init; } = 220f;
    public float ParachuteDeployAnimDuration { get; init; } = 0.65f;
    public float ParachuteFallSpeed { get; init; } = 12f;
    public float ParachuteHorizontalSpeed { get; init; } = 19f;
    public float GroundMoveSpeed { get; init; } = 11f;

    public Vector2F ArenaCenter => new(ArenaSizeMeters * 0.5f, ArenaSizeMeters * 0.5f);

    public IReadOnlyList<SafeZonePhaseConfig> SafeZonePhases { get; init; } = new[]
    {
        new SafeZonePhaseConfig { PhaseNumber = 1, WaitDurationSeconds = 10f, WarningLeadSeconds = 5f, ShrinkDurationSeconds = 12f, TargetRadius = 380f, DamagePerSecond = 4f },
        new SafeZonePhaseConfig { PhaseNumber = 2, WaitDurationSeconds = 8f,  WarningLeadSeconds = 5f, ShrinkDurationSeconds = 10f, TargetRadius = 250f, DamagePerSecond = 8f },
        new SafeZonePhaseConfig { PhaseNumber = 3, WaitDurationSeconds = 7f,  WarningLeadSeconds = 4f, ShrinkDurationSeconds = 9f,  TargetRadius = 150f, DamagePerSecond = 14f },
        new SafeZonePhaseConfig { PhaseNumber = 4, WaitDurationSeconds = 6f,  WarningLeadSeconds = 4f, ShrinkDurationSeconds = 8f,  TargetRadius = 75f,  DamagePerSecond = 22f },
        new SafeZonePhaseConfig { PhaseNumber = 5, WaitDurationSeconds = 5f,  WarningLeadSeconds = 3f, ShrinkDurationSeconds = 7f,  TargetRadius = 18f,  DamagePerSecond = 35f }
    };

    public int ClampedMaxPlayers => Math.Clamp(MaxPlayers, 2, AbsoluteMaxPlayers);
}
