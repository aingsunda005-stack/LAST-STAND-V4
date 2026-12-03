using Godot;
using LastStand.Core.Systems;

namespace LastStand.Game;

/// <summary>
/// Renders and moves the tactical transport airplane across the arena.
/// </summary>
public partial class AirplaneNode : Node3D
{
    private MeshInstance3D _fuselage = null!;
    private MeshInstance3D _wings = null!;

    public override void _Ready()
    {
        var hullMat = new StandardMaterial3D
        {
            AlbedoColor = new Color(0.24f, 0.28f, 0.34f),
            Metallic = 0.45f,
            Roughness = 0.45f
        };

        _fuselage = new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3(4.5f, 3.8f, 18f) },
            MaterialOverride = hullMat
        };
        _wings = new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3(24f, 0.6f, 4.2f) },
            Position = new Vector3(0f, 0.8f, -1.5f),
            MaterialOverride = hullMat
        };

        AddChild(_fuselage);
        AddChild(_wings);
    }

    public void SyncWithSystem(AirplaneSystem airplane, float planeAltitudeMeters)
    {
        Visible = airplane.IsActive;
        if (!Visible) return;

        GlobalPosition = new Vector3(airplane.CurrentPosition.X, planeAltitudeMeters * 0.08f, airplane.CurrentPosition.Y);
        Rotation = new Vector3(0f, -airplane.HeadingRadians + Mathf.Pi * 0.5f, 0f);
    }
}
