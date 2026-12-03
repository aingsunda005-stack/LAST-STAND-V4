using Godot;
using LastStand.Core.Models;

namespace LastStand.Game;

/// <summary>
/// Animates the player skydive posture, canopy opening sequence, directional tilt, and auto-detachment.
/// </summary>
public partial class ParachuteAnimator : Node3D
{
    private MeshInstance3D _bodyMesh = null!;
    private Node3D _canopyPivot = null!;
    private MeshInstance3D _canopyDome = null!;

    public override void _Ready()
    {
        _bodyMesh = new MeshInstance3D
        {
            Mesh = new CapsuleMesh { Radius = 1.4f, Height = 4.4f },
            Position = new Vector3(0f, 2.2f, 0f),
            MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(0.22f, 0.74f, 0.96f) }
        };

        _canopyPivot = new Node3D { Position = new Vector3(0f, 7.2f, 0f), Visible = false };
        _canopyDome = new MeshInstance3D
        {
            Mesh = new SphereMesh { Radius = 4.6f, Height = 2.8f, IsHemisphere = true },
            MaterialOverride = new StandardMaterial3D
            {
                AlbedoColor = new Color(0.95f, 0.62f, 0.14f),
                Roughness = 0.7f
            }
        };

        _canopyPivot.AddChild(_canopyDome);
        AddChild(_bodyMesh);
        AddChild(_canopyPivot);
    }

    public void SyncState(PlayerAgent player, Vector3 worldPos, float dt)
    {
        Visible = player.IsAlive && player.State != PlayerLifecycleState.InAirplane;
        if (!Visible) return;

        GlobalPosition = worldPos;

        float targetPitch = 0f;
        float targetRoll = 0f;

        switch (player.ParachuteAnim)
        {
            case ParachuteAnimState.FreefallTuck:
                _canopyPivot.Visible = false;
                targetPitch = 0.72f; // Horizontal diving posture
                break;

            case ParachuteAnimState.DeployingCanopy:
                _canopyPivot.Visible = true;
                float s = Mathf.Clamp(player.ParachuteDeployProgress, 0.05f, 1f);
                _canopyPivot.Scale = new Vector3(s, s, s);
                targetPitch = 0.25f * (1f - s);
                break;

            case ParachuteAnimState.GlidingOpen:
                _canopyPivot.Visible = true;
                _canopyPivot.Scale = Vector3.One;
                targetRoll = Mathf.Sin(player.ParachuteSwayPhase) * 0.14f;
                targetPitch = 0.08f;
                break;

            case ParachuteAnimState.LandingFlare:
                _canopyPivot.Visible = true;
                _canopyPivot.Scale = new Vector3(1.06f, 0.92f, 1.06f);
                targetPitch = -0.15f;
                break;

            case ParachuteAnimState.Detached:
            default:
                _canopyPivot.Visible = false;
                break;
        }

        float yaw = -player.HeadingRadians + Mathf.Pi * 0.5f;
        Vector3 targetRot = new(targetPitch, yaw, targetRoll);
        Rotation = Rotation.Lerp(targetRot, Mathf.Clamp(dt * 10f, 0f, 1f));
    }
}
