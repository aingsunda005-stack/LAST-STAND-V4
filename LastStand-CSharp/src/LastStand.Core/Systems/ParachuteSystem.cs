using System;
using LastStand.Core.Config;
using LastStand.Core.Models;

namespace LastStand.Core.Systems;

/// <summary>
/// 3. Sistem Parasut:
/// - Pemain menggunakan parasut saat terjun dari pesawat.
/// - Mengelola state animasi terjun (FreefallTuck -> DeployingCanopy -> GlidingOpen -> LandingFlare -> Detached).
/// - Pemain dapat mengendalikan arah pergerakan saat turun.
/// - Parasut otomatis selesai digunakan saat mendarat di tanah.
/// </summary>
public sealed class ParachuteSystem
{
    private readonly BattleRoyaleConfig _config;

    public event Action<PlayerAgent>? OnParachuteDeployed;
    public event Action<PlayerAgent>? OnPlayerLanded;

    public ParachuteSystem(BattleRoyaleConfig config)
    {
        _config = config ?? throw new ArgumentNullException(nameof(config));
    }

    public bool TryDeployParachute(PlayerAgent player)
    {
        if (player.State != PlayerLifecycleState.Skydiving)
        {
            return false;
        }

        player.State = PlayerLifecycleState.Parachuting;
        player.ParachuteAnim = ParachuteAnimState.DeployingCanopy;
        player.ParachuteDeployProgress = 0f;
        OnParachuteDeployed?.Invoke(player);
        return true;
    }

    public void UpdatePlayerDescent(PlayerAgent player, in Vector2F steerInput, float deltaTime, float matchElapsedSeconds)
    {
        if (player.State != PlayerLifecycleState.Skydiving && player.State != PlayerLifecycleState.Parachuting)
        {
            return;
        }

        Vector2F clampedSteer = steerInput.LengthSquared() > 1f ? steerInput.Normalized() : steerInput;

        if (player.State == PlayerLifecycleState.Skydiving)
        {
            player.ParachuteAnim = ParachuteAnimState.FreefallTuck;
            player.Velocity = clampedSteer * _config.SkydiveHorizontalSpeed;
            player.Position = ClampToArena(player.Position + player.Velocity * deltaTime);
            player.Altitude = MathF.Max(0f, player.Altitude - _config.SkydiveFallSpeed * deltaTime);

            if (clampedSteer.LengthSquared() > 0.01f)
            {
                player.HeadingRadians = MathF.Atan2(clampedSteer.Y, clampedSteer.X);
            }

            // Automatic parachute deployment at safe opening altitude
            if (player.Altitude <= _config.ParachuteAutoDeployAltitude)
            {
                TryDeployParachute(player);
            }
        }
        else if (player.State == PlayerLifecycleState.Parachuting)
        {
            // Advance canopy opening animation progress
            if (player.ParachuteDeployProgress < 1f)
            {
                float step = deltaTime / MathF.Max(0.1f, _config.ParachuteDeployAnimDuration);
                player.ParachuteDeployProgress = MathF.Min(1f, player.ParachuteDeployProgress + step);
                player.ParachuteAnim = player.ParachuteDeployProgress < 1f
                    ? ParachuteAnimState.DeployingCanopy
                    : ParachuteAnimState.GlidingOpen;
            }
            else if (player.Altitude <= 38f)
            {
                player.ParachuteAnim = ParachuteAnimState.LandingFlare;
            }
            else
            {
                player.ParachuteAnim = ParachuteAnimState.GlidingOpen;
            }

            player.ParachuteSwayPhase += deltaTime * 3.4f;
            player.Velocity = clampedSteer * _config.ParachuteHorizontalSpeed;
            player.Position = ClampToArena(player.Position + player.Velocity * deltaTime);
            player.Altitude = MathF.Max(0f, player.Altitude - _config.ParachuteFallSpeed * deltaTime);

            if (clampedSteer.LengthSquared() > 0.01f)
            {
                player.HeadingRadians = MathF.Atan2(clampedSteer.Y, clampedSteer.X);
            }

            // Automatically finish & detach parachute upon touching the ground
            if (player.Altitude <= 0f)
            {
                CompleteLanding(player, matchElapsedSeconds);
            }
        }
    }

    private void CompleteLanding(PlayerAgent player, float matchElapsedSeconds)
    {
        player.Altitude = 0f;
        player.Velocity = Vector2F.Zero;
        player.State = PlayerLifecycleState.OnGround;
        player.ParachuteAnim = ParachuteAnimState.Detached;
        player.LandTimestamp = matchElapsedSeconds;
        OnPlayerLanded?.Invoke(player);
    }

    private Vector2F ClampToArena(in Vector2F pos)
    {
        float margin = 12f;
        float max = _config.ArenaSizeMeters - margin;
        return new Vector2F(Math.Clamp(pos.X, margin, max), Math.Clamp(pos.Y, margin, max));
    }
}
