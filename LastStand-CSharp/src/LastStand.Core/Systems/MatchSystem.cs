using System;
using System.Collections.Generic;
using LastStand.Core.Config;
using LastStand.Core.Models;

namespace LastStand.Core.Systems;

/// <summary>
/// 1. Sistem Pertandingan:
/// - Maksimal 50 pemain dalam satu arena.
/// - Memulai pertandingan setelah fase persiapan selesai.
/// - Menghitung jumlah pemain yang masih bertahan secara real-time.
/// </summary>
public sealed class MatchSystem
{
    private readonly BattleRoyaleConfig _config;
    private readonly List<PlayerAgent> _players = new(BattleRoyaleConfig.AbsoluteMaxPlayers);

    public MatchPhase CurrentPhase { get; private set; } = MatchPhase.Preparation;
    public float PreparationRemainingSeconds { get; private set; }
    public float ElapsedMatchSeconds { get; private set; }
    public int AliveCount { get; private set; }
    public int TotalPlayers => _players.Count;
    public IReadOnlyList<PlayerAgent> Players => _players;

    public event Action<MatchPhase>? OnMatchPhaseChanged;
    public event Action<int>? OnAliveCountChanged;
    public event Action<PlayerAgent>? OnPlayerEliminated;

    public MatchSystem(BattleRoyaleConfig config)
    {
        _config = config ?? throw new ArgumentNullException(nameof(config));
    }

    public void InitializeMatch(int requestedPlayerCount, int seed = 0)
    {
        _players.Clear();
        int count = Math.Clamp(requestedPlayerCount, 2, _config.ClampedMaxPlayers);

        var rng = seed == 0 ? new Random() : new Random(seed);
        for (int i = 0; i < count; i++)
        {
            bool isHuman = i == 0;
            string callsign = isHuman ? "YOU-01" : $"UNIT-{(i + 1):00}";
            var agent = new PlayerAgent(i + 1, callsign, isHuman)
            {
                State = PlayerLifecycleState.InPreparation,
                PlannedJumpProgress = 0.14f + (float)rng.NextDouble() * 0.72f
            };
            _players.Add(agent);
        }

        CurrentPhase = MatchPhase.Preparation;
        PreparationRemainingSeconds = _config.PreparationDurationSeconds;
        ElapsedMatchSeconds = 0f;
        AliveCount = _players.Count;

        OnMatchPhaseChanged?.Invoke(CurrentPhase);
        OnAliveCountChanged?.Invoke(AliveCount);
    }

    public void SkipPreparation()
    {
        if (CurrentPhase == MatchPhase.Preparation)
        {
            PreparationRemainingSeconds = 0f;
        }
    }

    public void Update(float deltaTime, Action onPreparationFinished)
    {
        if (CurrentPhase == MatchPhase.Completed)
        {
            return;
        }

        if (CurrentPhase == MatchPhase.Preparation)
        {
            PreparationRemainingSeconds = MathF.Max(0f, PreparationRemainingSeconds - deltaTime);
            if (PreparationRemainingSeconds <= 0f)
            {
                CurrentPhase = MatchPhase.AirborneDrop;
                OnMatchPhaseChanged?.Invoke(CurrentPhase);
                onPreparationFinished?.Invoke();
            }
            return;
        }

        ElapsedMatchSeconds += deltaTime;
    }

    public void EnterCombatSurvivalPhase()
    {
        if (CurrentPhase == MatchPhase.AirborneDrop)
        {
            CurrentPhase = MatchPhase.CombatSurvival;
            OnMatchPhaseChanged?.Invoke(CurrentPhase);
        }
    }

    public void MarkCompleted()
    {
        if (CurrentPhase != MatchPhase.Completed)
        {
            CurrentPhase = MatchPhase.Completed;
            OnMatchPhaseChanged?.Invoke(CurrentPhase);
        }
    }

    public void EliminatePlayer(PlayerAgent player, string reason)
    {
        if (!player.IsAlive)
        {
            return;
        }

        int placement = AliveCount;
        player.Health = 0f;
        player.State = PlayerLifecycleState.Eliminated;
        player.ParachuteAnim = ParachuteAnimState.Detached;
        player.EliminationTimestamp = ElapsedMatchSeconds;
        player.FinalPlacement = placement;
        player.EliminationReason = reason;

        AliveCount = Math.Max(0, AliveCount - 1);
        OnPlayerEliminated?.Invoke(player);
        OnAliveCountChanged?.Invoke(AliveCount);
    }

    public PlayerAgent? GetLocalHumanPlayer()
    {
        for (int i = 0; i < _players.Count; i++)
        {
            if (_players[i].IsLocalHuman)
            {
                return _players[i];
            }
        }
        return null;
    }

    public int RecalculateAliveCount()
    {
        int alive = 0;
        for (int i = 0; i < _players.Count; i++)
        {
            if (_players[i].IsAlive)
            {
                alive++;
            }
        }
        AliveCount = alive;
        return alive;
    }
}
