using System;

namespace LastStand.Core.Models;

/// <summary>
/// Allocation-free 2D vector struct optimized for Android and PC simulation loops.
/// </summary>
public readonly struct Vector2F : IEquatable<Vector2F>
{
    public readonly float X;
    public readonly float Y;

    public static readonly Vector2F Zero = new(0f, 0f);

    public Vector2F(float x, float y)
    {
        X = x;
        Y = y;
    }

    public float LengthSquared() => X * X + Y * Y;
    public float Length() => MathF.Sqrt(LengthSquared());

    public Vector2F Normalized()
    {
        float len = Length();
        return len > 1e-5f ? new Vector2F(X / len, Y / len) : Zero;
    }

    public static float Distance(in Vector2F a, in Vector2F b)
    {
        float dx = a.X - b.X;
        float dy = a.Y - b.Y;
        return MathF.Sqrt(dx * dx + dy * dy);
    }

    public static Vector2F Lerp(in Vector2F a, in Vector2F b, float t)
    {
        float clamped = Math.Clamp(t, 0f, 1f);
        return new Vector2F(a.X + (b.X - a.X) * clamped, a.Y + (b.Y - a.Y) * clamped);
    }

    public static Vector2F operator +(in Vector2F a, in Vector2F b) => new(a.X + b.X, a.Y + b.Y);
    public static Vector2F operator -(in Vector2F a, in Vector2F b) => new(a.X - b.X, a.Y - b.Y);
    public static Vector2F operator *(in Vector2F v, float s) => new(v.X * s, v.Y * s);

    public bool Equals(Vector2F other) => X.Equals(other.X) && Y.Equals(other.Y);
    public override bool Equals(object? obj) => obj is Vector2F other && Equals(other);
    public override int GetHashCode() => HashCode.Combine(X, Y);
    public override string ToString() => $"({X:F1}, {Y:F1})";
}
