using Godot;
using System.Collections.Generic;
using LastStand.Core;
using LastStand.Core.Config;
using LastStand.Core.Models;

namespace LastStand.Game;

/// <summary>
/// Entry point integrating the modular BattleRoyaleGameController with the Godot 3D/2D scene.
/// Optimized with MultiMeshInstance3D for up to 50 players (single draw call on Android & PC).
/// </summary>
public partial class BattleRoyaleBootstrap : Node3D
{
    private BattleRoyaleGameController _controller = null!;
    private Camera3D _camera = null!;
    private AirplaneNode _airplaneNode = null!;
    private ParachuteAnimator _localPlayerRig = null!;
    private SafeZoneVisuals _safeZoneVisuals = null!;
    private BattleRoyaleHud _hud = null!;
    private MultiMeshInstance3D _remoteAgentsMesh = null!;

    public override void _Ready()
    {
        var config = new BattleRoyaleConfig();
        _controller = new BattleRoyaleGameController(config);
        _controller.StartNewMatch(BattleRoyaleConfig.AbsoluteMaxPlayers);

        _camera = GetNode<Camera3D>("CameraRig");
        _airplaneNode = GetNode<AirplaneNode>("AirplaneNode");
        _localPlayerRig = GetNode<ParachuteAnimator>("LocalPlayerRig");
        _safeZoneVisuals = GetNode<SafeZoneVisuals>("SafeZoneVisuals");
        _hud = GetNode<BattleRoyaleHud>("BattleRoyaleHud");

        CreateArenaGroundHook(config.ArenaSizeMeters);
        CreateRemoteAgentsMultiMesh(BattleRoyaleConfig.AbsoluteMaxPlayers);

        _hud.BindController(_controller);
        _safeZoneVisuals.Initialize(_controller);
    }

    public override void _Process(double delta)
    {
        float dt = (float)delta;
        Vector2 moveInput = GetCombinedDirectionalInput();

        if (Input.IsActionJustPressed("jump_or_deploy"))
        {
            HandleJumpOrDeployAction();
        }

        if (Input.IsActionJustPressed("toggle_map"))
        {
            _hud.ToggleFullMap();
        }

        _controller.Tick(dt, new Vector2F(moveInput.X, moveInput.Y));

        _airplaneNode.SyncWithSystem(_controller.Airplane, _controller.Config.PlaneAltitudeMeters);
        SyncLocalPlayerAndCamera(dt);
        SyncRemoteAgentsMultiMesh();
        _safeZoneVisuals.SyncWithSystem(_controller.SafeZone);
        _hud.RefreshHud(_controller);
    }

    public void HandleJumpOrDeployAction()
    {
        var local = _controller.Match.GetLocalHumanPlayer();
        if (local == null) return;

        if (local.State == PlayerLifecycleState.InAirplane)
        {
            _controller.TryLocalPlayerJump();
        }
        else if (local.State == PlayerLifecycleState.Skydiving)
        {
            _controller.TryLocalPlayerDeployParachute();
        }
    }

    private Vector2 GetCombinedDirectionalInput()
    {
        Vector2 kb = Input.GetVector("move_left", "move_right", "move_up", "move_down");
        Vector2 touch = _hud.TouchJoystickVector;
        Vector2 combined = kb.LengthSquared() > 0.01f ? kb : touch;
        return combined.LengthSquared() > 1f ? combined.Normalized() : combined;
    }

    private void SyncLocalPlayerAndCamera(float dt)
    {
        var local = _controller.Match.GetLocalHumanPlayer();
        if (local == null) return;

        float scaleY = 0.08f; // Visual vertical altitude compression for crisp framing
        Vector3 worldPos = new(local.Position.X, local.Altitude * scaleY, local.Position.Y);
        _localPlayerRig.SyncState(local, worldPos, dt);

        Vector3 camOffset = local.State switch
        {
            PlayerLifecycleState.InAirplane => new Vector3(0f, 32f, 44f),
            PlayerLifecycleState.Skydiving => new Vector3(0f, 20f, 28f),
            PlayerLifecycleState.Parachuting => new Vector3(0f, 16f, 24f),
            _ => new Vector3(0f, 14f, 18f)
        };

        _camera.GlobalPosition = _camera.GlobalPosition.Lerp(worldPos + camOffset, Mathf.Clamp(dt * 6f, 0f, 1f));
        _camera.LookAt(worldPos, Vector3.Up);
    }

    private void CreateArenaGroundHook(float arenaSize)
    {
        // Minimal ground plane surface hook; leaves external Map & Location systems untouched
        var ground = new MeshInstance3D
        {
            Mesh = new PlaneMesh { Size = new Vector2(arenaSize, arenaSize) },
            Position = new Vector3(arenaSize * 0.5f, 0f, arenaSize * 0.5f)
        };
        var mat = new StandardMaterial3D
        {
            AlbedoColor = new Color(0.14f, 0.21f, 0.17f),
            Roughness = 0.92f
        };
        ground.MaterialOverride = mat;
        AddChild(ground);
    }

    private void CreateRemoteAgentsMultiMesh(int maxAgents)
    {
        _remoteAgentsMesh = new MultiMeshInstance3D();
        var mm = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D,
            UseColors = true,
            InstanceCount = maxAgents,
            Mesh = new CapsuleMesh { Radius = 1.6f, Height = 5.0f }
        };
        _remoteAgentsMesh.Multimesh = mm;
        AddChild(_remoteAgentsMesh);
    }

    private void SyncRemoteAgentsMultiMesh()
    {
        var players = _controller.Match.Players;
        var mm = _remoteAgentsMesh.Multimesh;
        int visibleCount = 0;

        for (int i = 0; i < players.Count; i++)
        {
            var p = players[i];
            if (p.IsLocalHuman || !p.IsAlive || p.State == PlayerLifecycleState.InAirplane)
            {
                continue;
            }

            Vector3 pos = new(p.Position.X, p.Altitude * 0.08f + 2.5f, p.Position.Y);
            Transform3D xform = new(Basis.Identity, pos);
            mm.SetInstanceTransform(visibleCount, xform);
            mm.SetInstanceColor(visibleCount, p.State == PlayerLifecycleState.Parachuting
                ? new Color(0.95f, 0.72f, 0.22f)
                : new Color(0.86f, 0.28f, 0.28f));
            visibleCount++;
        }

        mm.VisibleInstanceCount = visibleCount;
    }
}
