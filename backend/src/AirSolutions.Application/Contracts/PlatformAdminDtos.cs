namespace AirSolutions.Application.Contracts;

public sealed record PlatformAdminLoginRequest(string Username, string Password);

public sealed record PlatformAdminMeResponse(string Username);

public sealed record PlatformCompanyResponse(
    Guid CompanyId,
    string Name,
    string Slug,
    string? LogoUrl,
    string? PrimaryColor,
    string? SecondaryColor,
    bool IsActive,
    DateTimeOffset CreatedAt,
    string? FirstAdminUsername);

public sealed record PlatformCompanyAdminResponse(
    Guid UserId,
    string Username,
    bool IsActive,
    bool IsCompanyPrimaryAdmin);

public sealed record CreatePlatformCompanyRequest(
    string CompanyName,
    string CompanySlug,
    bool IsActive,
    string AdminUsername,
    string AdminPassword);

public sealed record UpdatePlatformCompanyRequest(
    string CompanyName,
    string CompanySlug,
    string? PrimaryColor,
    string? SecondaryColor);

public sealed record SetPlatformCompanyStatusRequest(bool IsActive);
