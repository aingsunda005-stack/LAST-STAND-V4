using Godot;
using LastStand.Core;
using LastStand.Core.Models;
using LastStand.Core.Systems;

namespace LastStand.Game;

/// <summary>
/// HUD, Minimap, Toggleable Full Map, Android Touch Controls, Safe Zone Warnings, and LAST STAND WINNER overlay.
/// </summary>
public partial class BattleRoyaleHud : CanvasLayer
{
    private BattleRoyaleGameController? _controller;
    private Label _aliveLabel = null!;
    private Label _phaseWarningLabel = null!;
    private Label _altitudeLabel = null!;
    private Label _healthLabel = null!;
    private Button _actionButton = null!;
    private Button _mapToggleButton = null!;
    private Panel _fullMapPanel = null!;
    private Control _minimapCanvas = null!;
    private Control _fullMapCanvas = null!;
    private Panel _winnerPanel = null!;
    private Label _winnerTitleLabel = null!;
    private Label _winnerSummaryLabel = null!;

    public Vector2 TouchJoystickVector { get; private set; }
    private bool _fullMapOpen;

    public override void _Ready()
    {
        BuildHudTree();
    }

    public void BindController(BattleRoyaleGameController controller)
    {
        _controller = controller;
    }

    public void ToggleFullMap()
    {
        _fullMapOpen = !_fullMapOpen;
        _fullMapPanel.Visible = _fullMapOpen;
    }

    public void RefreshHud(BattleRoyaleGameController controller)
    {
        _controller = controller;
        _aliveLabel.Text = $"ALIVE {controller.Match.AliveCount} / {controller.Match.TotalPlayers}";

        var local = controller.Match.GetLocalHumanPlayer();
        if (local != null)
        {
            _altitudeLabel.Text = $"ALT {Mathf.RoundToInt(local.Altitude)}m · {local.State}";
            _healthLabel.Text = $"HP {Mathf.RoundToInt(local.Health)} / {Mathf.RoundToInt(local.MaxHealth)}";

            _actionButton.Visible = local.State == PlayerLifecycleState.InAirplane || local.State == PlayerLifecycleState.Skydiving;
            _actionButton.Text = local.State == PlayerLifecycleState.InAirplane
                ? (controller.Airplane.CanJumpNow ? "JUMP FROM PLANE [SPACE]" : "WAIT FOR DROP ZONE")
                : "DEPLOY PARACHUTE [SPACE]";
            _actionButton.Disabled = local.State == PlayerLifecycleState.InAirplane && !controller.Airplane.CanJumpNow;
        }

        if (controller.Match.CurrentPhase == MatchPhase.Preparation)
        {
            _phaseWarningLabel.Text = $"MATCH STARTING IN {Mathf.CeilToInt(controller.Match.PreparationRemainingSeconds)}s";
        }
        else if (!string.IsNullOrEmpty(controller.SafeZone.WarningMessage))
        {
            _phaseWarningLabel.Text = controller.SafeZone.WarningMessage;
        }
        else
        {
            _phaseWarningLabel.Text = $"SAFE ZONE PHASE {controller.SafeZone.CurrentPhaseNumber} · {Mathf.CeilToInt(controller.SafeZone.StageTimerSeconds)}s";
        }

        if (controller.Winner.Result != null)
        {
            var r = controller.Winner.Result;
            _winnerPanel.Visible = true;
            _winnerTitleLabel.Text = r.AnnouncementText;
            _winnerSummaryLabel.Text = $"Winner: {r.WinnerCallsign} | Your Rank: #{r.LocalPlayerPlacement}/{r.TotalParticipants} | Duration: {r.MatchDurationSeconds:F1}s";
        }
        else
        {
            _winnerPanel.Visible = false;
        }

        _minimapCanvas.QueueRedraw();
        if (_fullMapOpen) _fullMapCanvas.QueueRedraw();
    }

    private void BuildHudTree()
    {
        _aliveLabel = new Label { Position = new Vector2(24, 20), Text = "ALIVE 50 / 50" };
        _phaseWarningLabel = new Label { Position = new Vector2(440, 20), Text = "PREPARING MATCH" };
        _altitudeLabel = new Label { Position = new Vector2(24, 52), Text = "ALT 1200m" };
        _healthLabel = new Label { Position = new Vector2(24, 84), Text = "HP 100 / 100" };

        _actionButton = new Button { Position = new Vector2(24, 620), Size = new Vector2(260, 52), Text = "JUMP FROM PLANE" };
        _actionButton.Pressed += () =>
        {
            if (GetParent() is BattleRoyaleBootstrap boot) boot.HandleJumpOrDeployAction();
        };

        _mapToggleButton = new Button { Position = new Vector2(1060, 20), Size = new Vector2(196, 40), Text = "TOGGLE MAP [M]" };
        _mapToggleButton.Pressed += ToggleFullMap;

        _minimapCanvas = new MapRadarControl(this, false) { Position = new Vector2(1060, 72), Size = new Vector2(196, 196) };

        _fullMapPanel = new Panel { Position = new Vector2(340, 70), Size = new Vector2(600, 600), Visible = false };
        _fullMapCanvas = new MapRadarControl(this, true) { Position = new Vector2(20, 20), Size = new Vector2(560, 560) };
        _fullMapPanel.AddChild(_fullMapCanvas);

        _winnerPanel = new Panel { Position = new Vector2(360, 210), Size = new Vector2(560, 260), Visible = false };
        _winnerTitleLabel = new Label { Position = new Vector2(40, 40), Text = "LAST STAND WINNER" };
        _winnerSummaryLabel = new Label { Position = new Vector2(40, 100), Text = "" };
        var restartBtn = new Button { Position = new Vector2(40, 170), Size = new Vector2(200, 48), Text = "PLAY AGAIN" };
        restartBtn.Pressed += () => _controller?.StartNewMatch(50);

        _winnerPanel.AddChild(_winnerTitleLabel);
        _winnerPanel.AddChild(_winnerSummaryLabel);
        _winnerPanel.AddChild(restartBtn);

        AddChild(_aliveLabel);
        AddChild(_phaseWarningLabel);
        AddChild(_altitudeLabel);
        AddChild(_healthLabel);
        AddChild(_actionButton);
        AddChild(_mapToggleButton);
        AddChild(_minimapCanvas);
        AddChild(_fullMapPanel);
        AddChild(_winnerPanel);
    }

    private sealed partial class MapRadarControl : Control
    {
        private readonly BattleRoyaleHud _hud;
        private readonly bool _isFullMap;

        public MapRadarControl(BattleRoyaleHud hud, bool isFullMap)
        {
            _hud = hud;
            _isFullMap = isFullMap;
        }

        public override void _Draw()
        {
            var c = _hud._controller;
            if (c == null) return;

            DrawRect(new Rect2(Vector2.Zero, Size), new Color(0.06f, 0.09f, 0.14f, 0.92f));
            float scale = Size.X / c.Config.ArenaSizeMeters;

            // Target safe zone (white dashed/thin ring)
            Vector2 targetCenter = new(c.SafeZone.TargetCenter.X * scale, c.SafeZone.TargetCenter.Y * scale);
            DrawArc(targetCenter, c.SafeZone.TargetRadius * scale, 0f, Mathf.Tau, 64, new Color(1f, 1f, 1f, 0.7f), 1.5f);

            // Current shrinking safe zone (blue boundary)
            Vector2 currentCenter = new(c.SafeZone.CurrentCenter.X * scale, c.SafeZone.CurrentCenter.Y * scale);
            DrawArc(currentCenter, c.SafeZone.CurrentRadius * scale, 0f, Mathf.Tau, 64, new Color(0.22f, 0.68f, 1f, 0.95f), _isFullMap ? 3f : 2f);

            // Airplane flight path
            if (c.Airplane.IsActive)
            {
                Vector2 p0 = new(c.Airplane.StartPosition.X * scale, c.Airplane.StartPosition.Y * scale);
                Vector2 p1 = new(c.Airplane.EndPosition.X * scale, c.Airplane.EndPosition.Y * scale);
                DrawLine(p0, p1, new Color(0.96f, 0.68f, 0.2f, 0.75f), 1.5f);

                Vector2 planePos = new(c.Airplane.CurrentPosition.X * scale, c.Airplane.CurrentPosition.Y * scale);
                DrawCircle(planePos, 4.5f, new Color(1f, 0.8f, 0.25f));
            }

            // Local human player marker
            var local = c.Match.GetLocalHumanPlayer();
            if (local != null && local.IsAlive)
            {
                Vector2 lp = new(local.Position.X * scale, local.Position.Y * scale);
                DrawCircle(lp, _isFullMap ? 5f : 3.5f, new Color(0.2f, 0.95f, 0.55f));
            }
        }
    }
}
