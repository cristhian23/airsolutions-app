using AirSolutions.Domain.Enums;

namespace AirSolutions.Application.Contracts;

public sealed record CompanyUserResponse(
    Guid UserId,
    string Username,
    bool IsActive,
    bool IsCompanyPrimaryAdmin,
    UserRole Role,
    Guid? TechnicianId,
    string? TechnicianName,
    string? TechnicianPhone);

public sealed record CreateCompanyUserRequest(
    UserRole Role,
    string Username,
    string Password,
    string? TechnicianName,
    string? TechnicianPhone);

public sealed record UpdateCompanyUserRequest(
    string Username,
    string? TechnicianName,
    string? TechnicianPhone);

public sealed record ResetCompanyUserPasswordRequest(string NewPassword);

public sealed record SetCompanyUserStatusRequest(bool IsActive);
