using System;

namespace LastStand.Core.Models;

/// <summary>
/// Allocation-free 3D position struct (X, Y = ground plane, Altitude = height).
/// </summary>
public readonly struct Vector3F : IEquatable<Vector3F>
{
    public readonly float X;
    public readonly float Y;
    public readonly float Z;

    public static readonly Vector3F Zero = new(0f, 0f, 0f);

    public Vector3F(float x, float y, float z)
    {
        X = x;
        Y = y;
        Z = z;
    }

    public Vector2F Horizontal => new(X, Z);

    public bool Equals(Vector3F other) => X.Equals(other.X) && Y.Equals(other.Y) && Z.Equals(other.Z);
    public override bool Equals(object? obj) => obj is Vector3F other && Equals(other);
    public override int GetHashCode() => HashCode.Combine(X, Y, Z);
}
