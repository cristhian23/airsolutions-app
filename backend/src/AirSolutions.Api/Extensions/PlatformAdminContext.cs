using System.Security.Claims;

namespace AirSolutions.Api.Extensions;

public sealed record PlatformAdminContext(string Username);

public static class PlatformAdminClaimTypes
{
    public const string IsPlatformAdmin = "airsolutions:platform_admin";
}

public static class PlatformAdminContextAccessor
{
    public static bool IsValid(ClaimsPrincipal principal)
    {
        var username = principal.FindFirstValue(ClaimTypes.Name);
        var isPlatformAdmin = principal.FindFirstValue(PlatformAdminClaimTypes.IsPlatformAdmin);

        return !string.IsNullOrWhiteSpace(username)
            && string.Equals(isPlatformAdmin, bool.TrueString, StringComparison.OrdinalIgnoreCase);
    }

    public static PlatformAdminContext From(HttpContext httpContext)
    {
        return From(httpContext.User);
    }

    public static PlatformAdminContext From(ClaimsPrincipal principal)
    {
        var username = principal.FindFirstValue(ClaimTypes.Name);
        var isPlatformAdmin = principal.FindFirstValue(PlatformAdminClaimTypes.IsPlatformAdmin);

        if (string.IsNullOrWhiteSpace(username)
            || !string.Equals(isPlatformAdmin, bool.TrueString, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Platform admin claims are incomplete.");
        }

        return new PlatformAdminContext(username);
    }

    public static ClaimsPrincipal CreatePrincipal(string username)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.Name, username),
            new(PlatformAdminClaimTypes.IsPlatformAdmin, bool.TrueString),
        };

        return new ClaimsPrincipal(new ClaimsIdentity(claims, PlatformAdminAuthDefaults.AuthenticationScheme));
    }
}

public static class PlatformAdminAuthDefaults
{
    public const string AuthenticationScheme = "PlatformAdminCookies";
    public const string PolicyName = "PlatformAdminOnly";
}
