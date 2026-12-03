using System;
using LastStand.Core.Config;
using LastStand.Core.Models;
using LastStand.Core.Systems;

namespace LastStand.Core;

/// <summary>
/// Unified modular orchestrator integrating Match, Airplane, Parachute, SafeZone, and Winner systems.
/// </summary>
public sealed class BattleRoyaleGameController
{
    public BattleRoyaleConfig Config { get; }
    public MatchSystem Match { get; }
    public AirplaneSystem Airplane { get; }
    public ParachuteSystem Parachute { get; }
    public SafeZoneSystem SafeZone { get; }
    public WinnerSystem Winner { get; }

    public BattleRoyaleGameController(BattleRoyaleConfig? config = null)
    {
        Config = config ?? new BattleRoyaleConfig();
        Match = new MatchSystem(Config);
        Airplane = new AirplaneSystem(Config);
        Parachute = new ParachuteSystem(Config);
        SafeZone = new SafeZoneSystem(Config);
        Winner = new WinnerSystem();
    }

    public void StartNewMatch(int playerCount = BattleRoyaleConfig.AbsoluteMaxPlayers, int seed = 0)
    {
        Winner.Reset();
        Match.InitializeMatch(playerCount, seed);
        SafeZone.Initialize(seed);
        Airplane.InitializeFlightPath(Match.Players, seed);

        // Assign AI landing targets near the first Safe Zone target circle
        var rng = seed == 0 ? new Random() : new Random(seed + 17);
        for (int i = 0; i < Match.Players.Count; i++)
        {
            var p = Match.Players[i];
            if (!p.IsLocalHuman)
            {
                float angle = (float)(rng.NextDouble() * Math.PI * 2.0);
                float radius = (float)rng.NextDouble() * SafeZone.TargetRadius * 0.9f;
                p.DesiredLandingTarget = new Vector2F(
                    Math.Clamp(SafeZone.TargetCenter.X + MathF.Cos(angle) * radius, 30f, Config.ArenaSizeMeters - 30f),
                    Math.Clamp(SafeZone.TargetCenter.Y + MathF.Sin(angle) * radius, 30f, Config.ArenaSizeMeters - 30f)
                );
            }
        }
    }

    public void Tick(float rawDeltaTime, in Vector2F localPlayerInput)
    {
        if (Match.CurrentPhase == MatchPhase.Completed)
        {
            return;
        }

        float dt = Math.Clamp(rawDeltaTime, 0f, 0.05f);

        Match.Update(dt, () => Airplane.StartFlight());
        if (Match.CurrentPhase == MatchPhase.Preparation)
        {
            return;
        }

        Airplane.Update(dt, Match.Players, Match.ElapsedMatchSeconds, _ => { });

        bool anyStillInPlane = false;
        for (int i = 0; i < Match.Players.Count; i++)
        {
            var player = Match.Players[i];
            if (!player.IsAlive)
            {
                continue;
            }

            if (player.State == PlayerLifecycleState.InAirplane)
            {
                anyStillInPlane = true;
                continue;
            }

            Vector2F input = player.IsLocalHuman
                ? localPlayerInput
                : ComputeBotMovementVector(player);

            if (player.State == PlayerLifecycleState.Skydiving || player.State == PlayerLifecycleState.Parachuting)
            {
                Parachute.UpdatePlayerDescent(player, input, dt, Match.ElapsedMatchSeconds);
            }
            else if (player.State == PlayerLifecycleState.OnGround)
            {
                Vector2F clamped = input.LengthSquared() > 1f ? input.Normalized() : input;
                player.Velocity = clamped * Config.GroundMoveSpeed;
                player.Position = new Vector2F(
                    Math.Clamp(player.Position.X + player.Velocity.X * dt, 10f, Config.ArenaSizeMeters - 10f),
                    Math.Clamp(player.Position.Y + player.Velocity.Y * dt, 10f, Config.ArenaSizeMeters - 10f)
                );
                if (clamped.LengthSquared() > 0.01f)
                {
                    player.HeadingRadians = MathF.Atan2(clamped.Y, clamped.X);
                }
            }
        }

        if (!anyStillInPlane && !Airplane.IsActive)
        {
            Match.EnterCombatSurvivalPhase();
        }

        SafeZone.Update(dt, Match.Players, Match);
        Winner.EvaluateWinner(Match, SafeZone);
    }

    public bool TryLocalPlayerJump()
    {
        var human = Match.GetLocalHumanPlayer();
        return human != null && Airplane.TryJumpPlayer(human, Match.ElapsedMatchSeconds);
    }

    public bool TryLocalPlayerDeployParachute()
    {
        var human = Match.GetLocalHumanPlayer();
        return human != null && Parachute.TryDeployParachute(human);
    }

    private Vector2F ComputeBotMovementVector(PlayerAgent bot)
    {
        if (bot.State == PlayerLifecycleState.Skydiving || bot.State == PlayerLifecycleState.Parachuting)
        {
            return (bot.DesiredLandingTarget - bot.Position).Normalized();
        }

        if (!SafeZone.IsInsideSafeZone(bot.Position))
        {
            return (SafeZone.TargetCenter - bot.Position).Normalized();
        }

        float distToTarget = Vector2F.Distance(bot.Position, SafeZone.TargetCenter);
        if (distToTarget > SafeZone.TargetRadius * 0.72f)
        {
            return (SafeZone.TargetCenter - bot.Position).Normalized();
        }

        return Vector2F.Zero;
    }
}
