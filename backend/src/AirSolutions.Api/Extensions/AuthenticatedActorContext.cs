using AirSolutions.Domain.Entities;
using AirSolutions.Domain.Enums;
using System.Security.Claims;

namespace AirSolutions.Api.Extensions;

public sealed record AuthenticatedActorContext(
    Guid UserId,
    string Username,
    UserRole ActualRole,
    UserRole EffectiveRole,
    Guid? TechnicianId,
    string? TechnicianName,
    bool IsViewingAsTechnician)
{
    public string ActorName => TechnicianName ?? Username;
}

public static class AuthClaimTypes
{
    public const string ActualRole = "airsolutions:actual_role";
    public const string TechnicianId = "airsolutions:technician_id";
    public const string TechnicianName = "airsolutions:technician_name";
    public const string ViewAsTechnicianId = "airsolutions:view_as_technician_id";
    public const string ViewAsTechnicianName = "airsolutions:view_as_technician_name";
}

public static class AuthenticatedActorContextAccessor
{
    public static bool IsValid(ClaimsPrincipal principal)
    {
        var userId = principal.FindFirstValue(ClaimTypes.NameIdentifier);
        var username = principal.FindFirstValue(ClaimTypes.Name);
        var actualRoleValue = principal.FindFirstValue(AuthClaimTypes.ActualRole);

        return Guid.TryParse(userId, out _)
            && !string.IsNullOrWhiteSpace(username)
            && Enum.TryParse<UserRole>(actualRoleValue, true, out _);
    }

    public static AuthenticatedActorContext From(HttpContext httpContext)
    {
        return From(httpContext.User);
    }

    public static AuthenticatedActorContext From(ClaimsPrincipal principal)
    {
        var userId = principal.FindFirstValue(ClaimTypes.NameIdentifier);
        var username = principal.FindFirstValue(ClaimTypes.Name);
        var actualRoleValue = principal.FindFirstValue(AuthClaimTypes.ActualRole);

        if (!Guid.TryParse(userId, out var parsedUserId)
            || string.IsNullOrWhiteSpace(username)
            || !Enum.TryParse<UserRole>(actualRoleValue, true, out var actualRole))
        {
            throw new InvalidOperationException("Authenticated user claims are incomplete.");
        }

        var baseTechnicianId = ParseGuidClaim(principal, AuthClaimTypes.TechnicianId);
        var baseTechnicianName = principal.FindFirstValue(AuthClaimTypes.TechnicianName);
        var viewAsTechnicianId = ParseGuidClaim(principal, AuthClaimTypes.ViewAsTechnicianId);
        var viewAsTechnicianName = principal.FindFirstValue(AuthClaimTypes.ViewAsTechnicianName);

        var isViewingAsTechnician = actualRole == UserRole.Admin && viewAsTechnicianId.HasValue;
        var effectiveRole = isViewingAsTechnician || actualRole == UserRole.Technician
            ? UserRole.Technician
            : actualRole;
        var effectiveTechnicianId = actualRole == UserRole.Technician
            ? baseTechnicianId
            : viewAsTechnicianId;
        var effectiveTechnicianName = actualRole == UserRole.Technician
            ? baseTechnicianName
            : viewAsTechnicianName;

        return new AuthenticatedActorContext(
            parsedUserId,
            username,
            actualRole,
            effectiveRole,
            effectiveTechnicianId,
            effectiveTechnicianName,
            isViewingAsTechnician);
    }

    public static ClaimsPrincipal CreatePrincipal(UserAccount user, Technician? viewAsTechnician = null)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.Username),
            new(AuthClaimTypes.ActualRole, user.Role.ToString()),
        };

        if (user.TechnicianId.HasValue)
        {
            claims.Add(new Claim(AuthClaimTypes.TechnicianId, user.TechnicianId.Value.ToString()));
        }

        if (user.Technician is not null)
        {
            claims.Add(new Claim(AuthClaimTypes.TechnicianName, user.Technician.Name));
        }

        if (viewAsTechnician is not null)
        {
            claims.Add(new Claim(AuthClaimTypes.ViewAsTechnicianId, viewAsTechnician.Id.ToString()));
            claims.Add(new Claim(AuthClaimTypes.ViewAsTechnicianName, viewAsTechnician.Name));
        }

        return new ClaimsPrincipal(new ClaimsIdentity(claims, "Cookies"));
    }

    private static Guid? ParseGuidClaim(ClaimsPrincipal principal, string claimType)
    {
        var value = principal.FindFirstValue(claimType);
        return Guid.TryParse(value, out var parsedValue) ? parsedValue : null;
    }
}
