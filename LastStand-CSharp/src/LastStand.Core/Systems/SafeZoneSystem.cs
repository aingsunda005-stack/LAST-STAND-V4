using System;
using System.Collections.Generic;
using LastStand.Core.Config;
using LastStand.Core.Models;

namespace LastStand.Core.Systems;

public enum SafeZoneStage
{
    Waiting = 0,
    Warning = 1,
    Shrinking = 2,
    Finalized = 3
}

/// <summary>
/// 4. Sistem Zona Aman:
/// - Zona aman berbentuk lingkaran.
/// - Mengecil secara bertahap per fase.
/// - Memberikan peringatan sebelum zona mengecil.
/// - Memberikan damage progresif bagi pemain di luar zona aman.
/// </summary>
public sealed class SafeZoneSystem
{
    private readonly BattleRoyaleConfig _config;
    private Random _rng = new();

    public Vector2F CurrentCenter { get; private set; }
    public float CurrentRadius { get; private set; }
    public Vector2F TargetCenter { get; private set; }
    public float TargetRadius { get; private set; }

    private Vector2F _shrinkStartCenter;
    private float _shrinkStartRadius;

    public int CurrentPhaseIndex { get; private set; }
    public int CurrentPhaseNumber => _config.SafeZonePhases.Count == 0
        ? 1
        : Math.Min(CurrentPhaseIndex + 1, _config.SafeZonePhases.Count);
    public SafeZoneStage Stage { get; private set; } = SafeZoneStage.Waiting;
    public float StageTimerSeconds { get; private set; }
    public float CurrentDamagePerSecond { get; private set; }
    public string WarningMessage { get; private set; } = string.Empty;

    public event Action<int, string>? OnShrinkWarning;
    public event Action<int>? OnShrinkStarted;

    public SafeZoneSystem(BattleRoyaleConfig config)
    {
        _config = config ?? throw new ArgumentNullException(nameof(config));
    }

    public void Initialize(int seed = 0)
    {
        _rng = seed == 0 ? new Random() : new Random(seed);
        CurrentCenter = _config.ArenaCenter;
        CurrentRadius = _config.ArenaSizeMeters * 0.62f;
        CurrentPhaseIndex = 0;

        SetupNextTargetCircle(0);
    }

    private void SetupNextTargetCircle(int phaseIndex)
    {
        CurrentPhaseIndex = phaseIndex;

        if (phaseIndex >= _config.SafeZonePhases.Count)
        {
            Stage = SafeZoneStage.Finalized;
            StageTimerSeconds = 0f;
            TargetCenter = CurrentCenter;
            TargetRadius = CurrentRadius;
            WarningMessage = "FINAL SAFE ZONE ACTIVE";
            return;
        }

        var phase = _config.SafeZonePhases[phaseIndex];
        _shrinkStartCenter = CurrentCenter;
        _shrinkStartRadius = CurrentRadius;
        TargetRadius = phase.TargetRadius;
        CurrentDamagePerSecond = phase.DamagePerSecond;

        // Pick a target center guaranteed to fit within the current safe zone
        float maxOffset = MathF.Max(0f, (CurrentRadius - TargetRadius) * 0.7f);
        float angle = (float)(_rng.NextDouble() * Math.PI * 2.0);
        float dist = (float)_rng.NextDouble() * maxOffset;
        TargetCenter = new Vector2F(
            Math.Clamp(CurrentCenter.X + MathF.Cos(angle) * dist, TargetRadius + 20f, _config.ArenaSizeMeters - TargetRadius - 20f),
            Math.Clamp(CurrentCenter.Y + MathF.Sin(angle) * dist, TargetRadius + 20f, _config.ArenaSizeMeters - TargetRadius - 20f)
        );

        Stage = SafeZoneStage.Waiting;
        StageTimerSeconds = phase.WaitDurationSeconds;
        WarningMessage = string.Empty;
    }

    public void Update(float deltaTime, IReadOnlyList<PlayerAgent> players, MatchSystem matchSystem)
    {
        if (CurrentPhaseIndex < _config.SafeZonePhases.Count)
        {
            var phase = _config.SafeZonePhases[CurrentPhaseIndex];

            if (Stage == SafeZoneStage.Waiting)
            {
                StageTimerSeconds = MathF.Max(0f, StageTimerSeconds - deltaTime);
                if (StageTimerSeconds <= phase.WarningLeadSeconds)
                {
                    Stage = SafeZoneStage.Warning;
                    WarningMessage = $"WARNING: SAFE ZONE PHASE {phase.PhaseNumber} SHRINKING SOON";
                    OnShrinkWarning?.Invoke(phase.PhaseNumber, WarningMessage);
                }
            }
            else if (Stage == SafeZoneStage.Warning)
            {
                StageTimerSeconds = MathF.Max(0f, StageTimerSeconds - deltaTime);
                WarningMessage = $"SAFE ZONE SHRINKING IN {MathF.Ceiling(StageTimerSeconds):0}s";
                if (StageTimerSeconds <= 0f)
                {
                    Stage = SafeZoneStage.Shrinking;
                    StageTimerSeconds = phase.ShrinkDurationSeconds;
                    WarningMessage = $"SAFE ZONE PHASE {phase.PhaseNumber} CLOSING";
                    OnShrinkStarted?.Invoke(phase.PhaseNumber);
                }
            }
            else if (Stage == SafeZoneStage.Shrinking)
            {
                StageTimerSeconds = MathF.Max(0f, StageTimerSeconds - deltaTime);
                float t = 1f - (StageTimerSeconds / MathF.Max(0.01f, phase.ShrinkDurationSeconds));
                CurrentCenter = Vector2F.Lerp(_shrinkStartCenter, TargetCenter, t);
                CurrentRadius = _shrinkStartRadius + (TargetRadius - _shrinkStartRadius) * t;

                if (StageTimerSeconds <= 0f)
                {
                    CurrentCenter = TargetCenter;
                    CurrentRadius = TargetRadius;
                    SetupNextTargetCircle(CurrentPhaseIndex + 1);
                }
            }
        }
        else if (Stage == SafeZoneStage.Finalized && CurrentRadius > 0f)
        {
            CurrentRadius = MathF.Max(0f, CurrentRadius - 2.5f * deltaTime);
        }

        // Apply Safe Zone damage to players outside the circular boundary once landed
        for (int i = 0; i < players.Count; i++)
        {
            var p = players[i];
            if (!p.IsAlive || p.State != PlayerLifecycleState.OnGround)
            {
                continue;
            }

            if (!IsInsideSafeZone(p.Position))
            {
                p.Health = MathF.Max(0f, p.Health - CurrentDamagePerSecond * deltaTime);
                if (p.Health <= 0f)
                {
                    if (matchSystem.AliveCount <= 1)
                    {
                        p.Health = 1f;
                        break;
                    }

                    matchSystem.EliminatePlayer(p, $"Collapsed outside Safe Zone (Phase {CurrentPhaseNumber})");
                }
            }
        }
    }

    public bool IsInsideSafeZone(in Vector2F position)
    {
        return Vector2F.Distance(position, CurrentCenter) <= CurrentRadius;
    }

    public float DistanceOutsideSafeZone(in Vector2F position)
    {
        return MathF.Max(0f, Vector2F.Distance(position, CurrentCenter) - CurrentRadius);
    }
}
