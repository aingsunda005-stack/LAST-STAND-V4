namespace LastStand.Core.Models;

public enum MatchPhase
{
    Preparation = 0,
    AirborneDrop = 1,
    CombatSurvival = 2,
    Completed = 3
}

public enum PlayerLifecycleState
{
    InPreparation = 0,
    InAirplane = 1,
    Skydiving = 2,
    Parachuting = 3,
    OnGround = 4,
    Eliminated = 5
}

public enum ParachuteAnimState
{
    None = 0,
    FreefallTuck = 1,
    DeployingCanopy = 2,
    GlidingOpen = 3,
    LandingFlare = 4,
    Detached = 5
}
