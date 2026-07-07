using AirSolutions.Domain.Enums;

namespace AirSolutions.Application.Contracts;

public sealed record LoginRequest(string CompanySlug, string Username, string Password);

public sealed record AuthMeResponse(
    Guid UserId,
    Guid CompanyId,
    string CompanyName,
    string CompanySlug,
    string? CompanyLogoUrl,
    string? CompanyPrimaryColor,
    string? CompanySecondaryColor,
    string Username,
    bool IsCompanyPrimaryAdmin,
    UserRole ActualRole,
    UserRole EffectiveRole,
    Guid? TechnicianId,
    string? TechnicianName,
    bool IsViewingAsTechnician);

public sealed record ViewAsTechnicianRequest(Guid TechnicianId);

public sealed record ChangePasswordRequest(string CurrentPassword, string NewPassword);
