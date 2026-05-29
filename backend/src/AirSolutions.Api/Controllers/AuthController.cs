using AirSolutions.Api.Extensions;
using AirSolutions.Application.Contracts;
using AirSolutions.Domain.Entities;
using AirSolutions.Domain.Enums;
using AirSolutions.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace AirSolutions.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(AirSolutionsDbContext dbContext) : ControllerBase
{
    private readonly PasswordHasher<UserAccount> _passwordHasher = new();

    [AllowAnonymous]
    [EnableRateLimiting("auth-login")]
    [HttpPost("login")]
    public async Task<ActionResult<AuthMeResponse>> Login([FromBody] LoginRequest request, CancellationToken cancellationToken)
    {
        var normalizedUsername = request.Username.Trim().ToUpperInvariant();
        var matchingUsers = await dbContext.Users
            .Include(x => x.Technician)
            .Where(x => x.Username.ToUpper() == normalizedUsername)
            .Take(2)
            .ToListAsync(cancellationToken);

        if (matchingUsers.Count != 1)
        {
            return Unauthorized(new { message = "Credenciales inválidas." });
        }

        var user = matchingUsers[0];

        var verificationResult = _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);
        if (verificationResult == PasswordVerificationResult.Failed)
        {
            return Unauthorized(new { message = "Credenciales inválidas." });
        }

        if (user.Role == UserRole.Technician && user.Technician is null)
        {
            return StatusCode(StatusCodes.Status500InternalServerError, new { message = "El usuario técnico no tiene un técnico asignado." });
        }

        var principal = AuthenticatedActorContextAccessor.CreatePrincipal(user);

        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            principal,
            new AuthenticationProperties
            {
                IsPersistent = true,
                ExpiresUtc = DateTimeOffset.UtcNow.AddHours(8),
            });

        return Ok(ToResponse(AuthenticatedActorContextAccessor.From(principal)));
    }

    [Authorize]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return NoContent();
    }

    [Authorize]
    [HttpGet("me")]
    public ActionResult<AuthMeResponse> Me()
    {
        return Ok(ToResponse(AuthenticatedActorContextAccessor.From(HttpContext)));
    }

    [Authorize]
    [HttpPost("view-as-technician")]
    public async Task<ActionResult<AuthMeResponse>> ViewAsTechnician([FromBody] ViewAsTechnicianRequest request, CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        if (actor.ActualRole != UserRole.Admin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var user = await dbContext.Users
            .Include(x => x.Technician)
            .FirstAsync(x => x.Id == actor.UserId, cancellationToken);
        var technician = await dbContext.Technicians.FirstOrDefaultAsync(x => x.Id == request.TechnicianId, cancellationToken);

        if (technician is null)
        {
            return BadRequest(new { message = "Técnico inválido." });
        }

        var principal = AuthenticatedActorContextAccessor.CreatePrincipal(user, technician);

        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            principal,
            new AuthenticationProperties
            {
                IsPersistent = true,
                ExpiresUtc = DateTimeOffset.UtcNow.AddHours(8),
            });

        return Ok(ToResponse(AuthenticatedActorContextAccessor.From(principal)));
    }

    [Authorize]
    [HttpDelete("view-as-technician")]
    public async Task<ActionResult<AuthMeResponse>> ClearViewAsTechnician(CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        if (actor.ActualRole != UserRole.Admin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var user = await dbContext.Users
            .Include(x => x.Technician)
            .FirstAsync(x => x.Id == actor.UserId, cancellationToken);

        var principal = AuthenticatedActorContextAccessor.CreatePrincipal(user);

        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            principal,
            new AuthenticationProperties
            {
                IsPersistent = true,
                ExpiresUtc = DateTimeOffset.UtcNow.AddHours(8),
            });

        return Ok(ToResponse(AuthenticatedActorContextAccessor.From(principal)));
    }

    private static AuthMeResponse ToResponse(AuthenticatedActorContext actor)
    {
        return new AuthMeResponse(
            actor.UserId,
            actor.Username,
            actor.ActualRole,
            actor.EffectiveRole,
            actor.TechnicianId,
            actor.TechnicianName,
            actor.IsViewingAsTechnician);
    }
}
