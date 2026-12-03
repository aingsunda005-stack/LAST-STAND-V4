using Godot;
using LastStand.Core;
using LastStand.Core.Systems;

namespace LastStand.Game;

/// <summary>
/// Renders the circular Safe Zone wall perimeter in 3D space.
/// </summary>
public partial class SafeZoneVisuals : Node3D
{
    private MeshInstance3D _zoneWall = null!;

    public void Initialize(BattleRoyaleGameController controller)
    {
        var cyl = new CylinderMesh
        {
            TopRadius = 1f,
            BottomRadius = 1f,
            Height = 140f,
            RadialSegments = 64,
            Rings = 1
        };

        var mat = new StandardMaterial3D
        {
            AlbedoColor = new Color(0.18f, 0.65f, 1.0f, 0.22f),
            Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
            CullMode = BaseMaterial3D.CullModeEnum.Disabled,
            ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded
        };

        _zoneWall = new MeshInstance3D
        {
            Mesh = cyl,
            MaterialOverride = mat
        };
        AddChild(_zoneWall);
        SyncWithSystem(controller.SafeZone);
    }

    public void SyncWithSystem(SafeZoneSystem safeZone)
    {
        if (_zoneWall == null) return;
        _zoneWall.GlobalPosition = new Vector3(safeZone.CurrentCenter.X, 70f, safeZone.CurrentCenter.Y);
        _zoneWall.Scale = new Vector3(safeZone.CurrentRadius, 1f, safeZone.CurrentRadius);
    }
}
