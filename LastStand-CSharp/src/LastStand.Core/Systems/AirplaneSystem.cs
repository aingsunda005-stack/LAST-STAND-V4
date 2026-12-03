using System;
using System.Collections.Generic;
using LastStand.Core.Config;
using LastStand.Core.Models;

namespace LastStand.Core.Systems;

/// <summary>
/// 2. Sistem Pesawat:
/// - Pesawat sebagai kendaraan memasuki arena.
/// - Semua pemain memulai pertandingan di dalam pesawat.
/// - Pesawat bergerak melintasi arena dan pemain memilih waktu melompat.
/// </summary>
public sealed class AirplaneSystem
{
    private readonly BattleRoyaleConfig _config;

    public Vector2F StartPosition { get; private set; }
    public Vector2F EndPosition { get; private set; }
    public Vector2F CurrentPosition { get; private set; }
    public float HeadingRadians { get; private set; }
    public float FlightProgress { get; private set; }
    public float TotalFlightDistance { get; private set; }
    public bool IsActive { get; private set; }
    public bool CanJumpNow => IsActive && FlightProgress >= _config.JumpAllowedStartProgress && FlightProgress <= _config.ForceEjectEndProgress;

    public event Action? OnFlightStarted;
    public event Action? OnFlightCompleted;
    public event Action<PlayerAgent>? OnPlayerJumped;

    public AirplaneSystem(BattleRoyaleConfig config)
    {
        _config = config ?? throw new ArgumentNullException(nameof(config));
    }

    public void InitializeFlightPath(IReadOnlyList<PlayerAgent> players, int seed = 0)
    {
        var rng = seed == 0 ? new Random() : new Random(seed);
        float angle = (float)(rng.NextDouble() * Math.PI * 2.0);
        float halfSpan = _config.ArenaSizeMeters * 0.56f;
        Vector2F center = _config.ArenaCenter;
        Vector2F dir = new(MathF.Cos(angle), MathF.Sin(angle));
        Vector2F perp = new(-dir.Y, dir.X);
        float lateralOffset = ((float)rng.NextDouble() - 0.5f) * (_config.ArenaSizeMeters * 0.24f);

        StartPosition = center - dir * halfSpan + perp * lateralOffset;
        EndPosition = center + dir * halfSpan + perp * lateralOffset;
        CurrentPosition = StartPosition;
        HeadingRadians = MathF.Atan2(dir.Y, dir.X);
        TotalFlightDistance = MathF.Max(1f, Vector2F.Distance(StartPosition, EndPosition));
        FlightProgress = 0f;
        IsActive = false;

        for (int i = 0; i < players.Count; i++)
        {
            var p = players[i];
            p.Position = StartPosition;
            p.Altitude = _config.PlaneAltitudeMeters;
            p.HeadingRadians = HeadingRadians;
            p.State = PlayerLifecycleState.InAirplane;
            p.ParachuteAnim = ParachuteAnimState.None;
        }
    }

    public void StartFlight()
    {
        IsActive = true;
        FlightProgress = 0f;
        CurrentPosition = StartPosition;
        OnFlightStarted?.Invoke();
    }

    public void Update(float deltaTime, IReadOnlyList<PlayerAgent> players, float matchElapsedSeconds, Action<PlayerAgent> ejectHandler)
    {
        if (!IsActive)
        {
            return;
        }

        float deltaProgress = (_config.PlaneSpeedMetersPerSecond * deltaTime) / TotalFlightDistance;
        FlightProgress = Math.Clamp(FlightProgress + deltaProgress, 0f, 1f);
        CurrentPosition = Vector2F.Lerp(StartPosition, EndPosition, FlightProgress);

        for (int i = 0; i < players.Count; i++)
        {
            var p = players[i];
            if (p.State != PlayerLifecycleState.InAirplane)
            {
                continue;
            }

            p.Position = CurrentPosition;
            p.Altitude = _config.PlaneAltitudeMeters;
            p.HeadingRadians = HeadingRadians;

            // AI jumps at its planned flight chord progress
            if (!p.IsLocalHuman && FlightProgress >= p.PlannedJumpProgress && CanJumpNow)
            {
                TryJumpPlayer(p, matchElapsedSeconds);
                ejectHandler?.Invoke(p);
            }
            // Force eject remaining passengers at the end of the drop corridor
            else if (FlightProgress >= _config.ForceEjectEndProgress)
            {
                TryJumpPlayer(p, matchElapsedSeconds);
                ejectHandler?.Invoke(p);
            }
        }

        if (FlightProgress >= 1f)
        {
            IsActive = false;
            OnFlightCompleted?.Invoke();
        }
    }

    public bool TryJumpPlayer(PlayerAgent player, float matchElapsedSeconds)
    {
        if (player.State != PlayerLifecycleState.InAirplane || !CanJumpNow)
        {
            return false;
        }

        player.State = PlayerLifecycleState.Skydiving;
        player.ParachuteAnim = ParachuteAnimState.FreefallTuck;
        player.Altitude = _config.PlaneAltitudeMeters;
        player.JumpTimestamp = matchElapsedSeconds;
        player.ParachuteDeployProgress = 0f;

        OnPlayerJumped?.Invoke(player);
        return true;
    }
}
