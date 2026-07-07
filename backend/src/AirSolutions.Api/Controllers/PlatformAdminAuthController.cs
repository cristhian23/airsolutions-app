using AirSolutions.Api.Extensions;
using AirSolutions.Application.Contracts;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Configuration;

namespace AirSolutions.Api.Controllers;

[ApiController]
[Route("api/admin/auth")]
public class PlatformAdminAuthController(IConfiguration configuration) : ControllerBase
{
    [AllowAnonymous]
    [EnableRateLimiting("auth-login")]
    [HttpPost("login")]
    public async Task<ActionResult<PlatformAdminMeResponse>> Login([FromBody] PlatformAdminLoginRequest request)
    {
        var configuredUsername = configuration["PlatformAdmin:Username"] ?? configuration["AIRSOLUTIONS_PLATFORM_ADMIN_USERNAME"];
        var configuredPassword = configuration["PlatformAdmin:Password"] ?? configuration["AIRSOLUTIONS_PLATFORM_ADMIN_PASSWORD"];

        if (string.IsNullOrWhiteSpace(configuredUsername) || string.IsNullOrWhiteSpace(configuredPassword))
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new { message = "La administración de plataforma no está configurada." });
        }

        if (!string.Equals(request.Username.Trim(), configuredUsername.Trim(), StringComparison.Ordinal)
            || !string.Equals(request.Password, configuredPassword, StringComparison.Ordinal))
        {
            return Unauthorized(new { message = "Credenciales inválidas." });
        }

        var principal = PlatformAdminContextAccessor.CreatePrincipal(configuredUsername.Trim());
        await HttpContext.SignInAsync(
            PlatformAdminAuthDefaults.AuthenticationScheme,
            principal,
            new AuthenticationProperties
            {
                IsPersistent = true,
                ExpiresUtc = DateTimeOffset.UtcNow.AddHours(8),
            });

        return Ok(new PlatformAdminMeResponse(configuredUsername.Trim()));
    }

    [Authorize(Policy = PlatformAdminAuthDefaults.PolicyName)]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(PlatformAdminAuthDefaults.AuthenticationScheme);
        return NoContent();
    }

    [Authorize(Policy = PlatformAdminAuthDefaults.PolicyName)]
    [HttpGet("me")]
    public ActionResult<PlatformAdminMeResponse> Me()
    {
        var actor = PlatformAdminContextAccessor.From(HttpContext);
        return Ok(new PlatformAdminMeResponse(actor.Username));
    }
}
