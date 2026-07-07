using AirSolutions.Api.Extensions;
using AirSolutions.Application.Contracts;
using AirSolutions.Domain.Entities;
using AirSolutions.Domain.Enums;
using AirSolutions.Infrastructure.Storage;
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
public class AuthController(AirSolutionsDbContext dbContext, ICompanyLogoStorage companyLogoStorage) : ControllerBase
{
    private const int MaxPasswordLength = 200;
    private static readonly TimeSpan CompanyLogoLifetime = TimeSpan.FromHours(8);
    private readonly PasswordHasher<UserAccount> _passwordHasher = new();

    [AllowAnonymous]
    [EnableRateLimiting("auth-login")]
    [HttpPost("login")]
    public async Task<ActionResult<AuthMeResponse>> Login([FromBody] LoginRequest request, CancellationToken cancellationToken)
    {
        var normalizedCompanySlug = request.CompanySlug.Trim().ToUpperInvariant();
        var normalizedUsername = request.Username.Trim().ToUpperInvariant();
        var matchingUsers = await dbContext.Users
            .Include(x => x.Company)
            .Include(x => x.Technician)
            .Where(x => x.Company != null
                && x.Company.Slug.ToUpper() == normalizedCompanySlug
                && x.Username.ToUpper() == normalizedUsername)
            .Take(2)
            .ToListAsync(cancellationToken);

        if (matchingUsers.Count != 1)
        {
            return Unauthorized(new { message = "Credenciales inválidas." });
        }

        var user = matchingUsers[0];

        if (user.Company is null)
        {
            return StatusCode(StatusCodes.Status500InternalServerError, new { message = "El usuario no tiene una compañía asignada." });
        }

        if (!user.IsActive)
        {
            return Unauthorized(new { message = "El usuario está inactivo." });
        }

        if (!user.Company.IsActive)
        {
            return Unauthorized(new { message = "La compañía está inactiva." });
        }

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

        return Ok(await ToResponseAsync(user.Company, AuthenticatedActorContextAccessor.From(principal), cancellationToken));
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
    public async Task<ActionResult<AuthMeResponse>> Me(CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        var company = await dbContext.Companies.FirstAsync(x => x.Id == actor.CompanyId, cancellationToken);
        return Ok(await ToResponseAsync(company, actor, cancellationToken));
    }

    [Authorize]
    [HttpPost("change-password")]
    public async Task<ActionResult<AuthMeResponse>> ChangePassword([FromBody] ChangePasswordRequest request, CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);

        if (string.IsNullOrWhiteSpace(request.CurrentPassword) || string.IsNullOrWhiteSpace(request.NewPassword))
        {
            return BadRequest(new { message = "Debes indicar la clave actual y la nueva clave." });
        }

        var cleanedNewPassword = request.NewPassword.Trim();
        if (cleanedNewPassword.Length > MaxPasswordLength)
        {
            return BadRequest(new { message = $"La nueva clave no puede pasar de {MaxPasswordLength} caracteres." });
        }

        var user = await dbContext.Users
            .Include(x => x.Company)
            .Include(x => x.Technician)
            .FirstAsync(x => x.Id == actor.UserId, cancellationToken);

        var verificationResult = _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.CurrentPassword);
        if (verificationResult == PasswordVerificationResult.Failed)
        {
            return Unauthorized(new { message = "La clave actual no es correcta." });
        }

        user.PasswordHash = _passwordHasher.HashPassword(user, cleanedNewPassword);
        user.PasswordChangedAt = DateTimeOffset.UtcNow;
        user.AuthVersion = Guid.NewGuid().ToString("N");
        await dbContext.SaveChangesAsync(cancellationToken);

        var principal = AuthenticatedActorContextAccessor.CreatePrincipal(user);
        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            principal,
            new AuthenticationProperties
            {
                IsPersistent = true,
                ExpiresUtc = DateTimeOffset.UtcNow.AddHours(8),
            });

        return Ok(await ToResponseAsync(user.Company!, AuthenticatedActorContextAccessor.From(principal), cancellationToken));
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
            .Include(x => x.Company)
            .Include(x => x.Technician)
            .FirstAsync(x => x.Id == actor.UserId, cancellationToken);
        var technician = await dbContext.Technicians.FirstOrDefaultAsync(
            x => x.Id == request.TechnicianId && x.CompanyId == actor.CompanyId,
            cancellationToken);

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

        return Ok(await ToResponseAsync(user.Company!, AuthenticatedActorContextAccessor.From(principal), cancellationToken));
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
            .Include(x => x.Company)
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

        return Ok(await ToResponseAsync(user.Company!, AuthenticatedActorContextAccessor.From(principal), cancellationToken));
    }

    private async Task<AuthMeResponse> ToResponseAsync(Company company, AuthenticatedActorContext actor, CancellationToken cancellationToken)
    {
        var companyLogoUrl = await CreateCompanyLogoUrlAsync(company, cancellationToken);

        return new AuthMeResponse(
            actor.UserId,
            company.Id,
            company.Name,
            company.Slug,
            companyLogoUrl,
            company.PrimaryColor,
            company.SecondaryColor,
            actor.Username,
            actor.IsCompanyPrimaryAdmin,
            actor.ActualRole,
            actor.EffectiveRole,
            actor.TechnicianId,
            actor.TechnicianName,
            actor.IsViewingAsTechnician);
    }

    private async Task<string?> CreateCompanyLogoUrlAsync(Company company, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(company.LogoPath))
        {
            return null;
        }

        if (!companyLogoStorage.IsConfigured)
        {
            return null;
        }

        return await companyLogoStorage.CreateSignedReadUrlAsync(company.LogoPath, CompanyLogoLifetime, cancellationToken);
    }
}
