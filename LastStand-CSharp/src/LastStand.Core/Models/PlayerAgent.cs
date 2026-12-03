namespace LastStand.Core.Models;

/// <summary>
/// Represents a single participant (up to 50 max) in the LAST STAND Battle Royale arena.
/// </summary>
public sealed class PlayerAgent
{
    public int Id { get; }
    public string Callsign { get; }
    public bool IsLocalHuman { get; }

    public Vector2F Position { get; set; }
    public float Altitude { get; set; }
    public Vector2F Velocity { get; set; }
    public float HeadingRadians { get; set; }

    public float Health { get; set; }
    public float MaxHealth { get; }
    public PlayerLifecycleState State { get; set; }
    public ParachuteAnimState ParachuteAnim { get; set; }
    public float ParachuteDeployProgress { get; set; }
    public float ParachuteSwayPhase { get; set; }

    public float JumpTimestamp { get; set; }
    public float LandTimestamp { get; set; }
    public float EliminationTimestamp { get; set; }
    public int FinalPlacement { get; set; }
    public string EliminationReason { get; set; } = string.Empty;

    // AI navigation state
    internal float PlannedJumpProgress { get; set; }
    internal Vector2F DesiredLandingTarget { get; set; }

    public bool IsAlive => State != PlayerLifecycleState.Eliminated;

    public PlayerAgent(int id, string callsign, bool isLocalHuman, float maxHealth = 100f)
    {
        Id = id;
        Callsign = callsign;
        IsLocalHuman = isLocalHuman;
        MaxHealth = maxHealth;
        Health = maxHealth;
        State = PlayerLifecycleState.InPreparation;
        ParachuteAnim = ParachuteAnimState.None;
    }
}
