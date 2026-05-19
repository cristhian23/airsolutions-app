using AirSolutions.Domain.Enums;

namespace AirSolutions.Application.Contracts;

public sealed record LoginRequest(string Username, string Password);

public sealed record AuthMeResponse(
    Guid UserId,
    string Username,
    UserRole ActualRole,
    UserRole EffectiveRole,
    Guid? TechnicianId,
    string? TechnicianName,
    bool IsViewingAsTechnician);

public sealed record ViewAsTechnicianRequest(Guid TechnicianId);
