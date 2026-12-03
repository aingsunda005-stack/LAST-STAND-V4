using LastStand.Core;
using LastStand.Core.Config;
using LastStand.Core.Models;
using Xunit;

namespace LastStand.Tests;

public sealed class BattleRoyaleSystemsTests
{
    [Fact]
    public void MatchSystem_EnforcesMax50PlayersAndStartsInPlaneAfterPrep()
    {
        var controller = new BattleRoyaleGameController(new BattleRoyaleConfig
        {
            PreparationDurationSeconds = 1.0f
        });

        controller.StartNewMatch(99, seed: 42);
        Assert.Equal(50, controller.Match.TotalPlayers);
        Assert.Equal(50, controller.Match.AliveCount);
        Assert.All(controller.Match.Players, p => Assert.Equal(PlayerLifecycleState.InAirplane, p.State));

        for (int i = 0; i < 30; i++)
        {
            controller.Tick(0.05f, Vector2F.Zero);
        }

        Assert.NotEqual(MatchPhase.Preparation, controller.Match.CurrentPhase);
        Assert.True(controller.Airplane.IsActive);
    }

    [Fact]
    public void ParachuteSystem_TransitionsFromJumpToSkydiveToParachuteToAutoLand()
    {
        var controller = new BattleRoyaleGameController(new BattleRoyaleConfig
        {
            PreparationDurationSeconds = 0.1f,
            PlaneAltitudeMeters = 600f,
            ParachuteAutoDeployAltitude = 200f
        });

        controller.StartNewMatch(10, seed: 7);
        for (int i = 0; i < 60; i++)
        {
            controller.Tick(0.05f, Vector2F.Zero);
            if (controller.Airplane.CanJumpNow)
            {
                break;
            }
        }

        Assert.True(controller.TryLocalPlayerJump());
        var human = controller.Match.GetLocalHumanPlayer()!;
        Assert.Equal(PlayerLifecycleState.Skydiving, human.State);
        Assert.Equal(ParachuteAnimState.FreefallTuck, human.ParachuteAnim);

        Assert.True(controller.TryLocalPlayerDeployParachute());
        Assert.Equal(PlayerLifecycleState.Parachuting, human.State);

        // Steer east while descending until landing
        for (int i = 0; i < 1500 && human.State != PlayerLifecycleState.OnGround; i++)
        {
            controller.Tick(0.05f, new Vector2F(1f, 0f));
        }

        Assert.Equal(PlayerLifecycleState.OnGround, human.State);
        Assert.Equal(ParachuteAnimState.Detached, human.ParachuteAnim);
        Assert.Equal(0f, human.Altitude);
    }

    [Fact]
    public void SafeZoneSystem_ShrinksAndWinnerSystemDeclaresLastStandWinner()
    {
        var config = new BattleRoyaleConfig
        {
            PreparationDurationSeconds = 0.05f,
            SafeZonePhases = new[]
            {
                new SafeZonePhaseConfig { PhaseNumber = 1, WaitDurationSeconds = 0.2f, WarningLeadSeconds = 0.1f, ShrinkDurationSeconds = 0.5f, TargetRadius = 40f, DamagePerSecond = 80f },
                new SafeZonePhaseConfig { PhaseNumber = 2, WaitDurationSeconds = 0.2f, WarningLeadSeconds = 0.1f, ShrinkDurationSeconds = 0.5f, TargetRadius = 5f, DamagePerSecond = 120f }
            }
        };

        var controller = new BattleRoyaleGameController(config);
        controller.StartNewMatch(6, seed: 11);

        // Advance simulation until only 1 survivor remains
        for (int i = 0; i < 2000 && controller.Winner.Result == null; i++)
        {
            var human = controller.Match.GetLocalHumanPlayer()!;
            if (human.State == PlayerLifecycleState.InAirplane && controller.Airplane.CanJumpNow)
            {
                controller.TryLocalPlayerJump();
            }

            // Human steers toward target center to survive
            Vector2F steer = (controller.SafeZone.TargetCenter - human.Position).Normalized();
            controller.Tick(0.05f, steer);
        }

        Assert.NotNull(controller.Winner.Result);
        Assert.Equal("LAST STAND WINNER", controller.Winner.Result!.AnnouncementText);
        Assert.Equal(1, controller.Match.AliveCount);
        Assert.Equal(MatchPhase.Completed, controller.Match.CurrentPhase);
    }
}
