using AirSolutions.Api.Extensions;
using AirSolutions.Application.Contracts;
using AirSolutions.Domain.Entities;
using AirSolutions.Domain.Enums;
using AirSolutions.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AirSolutions.Api.Controllers;

[ApiController]
[Route("api/company-users")]
[Authorize]
public class CompanyUsersController(AirSolutionsDbContext dbContext) : ControllerBase
{
    private const int MaxUsernameLength = 80;
    private const int MaxPasswordLength = 200;
    private readonly PasswordHasher<UserAccount> _passwordHasher = new();

    private static CompanyUserResponse ToResponse(UserAccount user)
    {
        return new CompanyUserResponse(
            user.Id,
            user.Username,
            user.IsActive,
            user.IsCompanyPrimaryAdmin,
            user.Role,
            user.TechnicianId,
            user.Technician?.Name,
            user.Technician?.Phone);
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<CompanyUserResponse>>> Get(CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        if (actor.ActualRole != UserRole.Admin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var users = await dbContext.Users
            .Where(x => x.CompanyId == actor.CompanyId)
            .Include(x => x.Technician)
            .OrderBy(x => x.Role)
            .ThenBy(x => x.Username)
            .Select(x => new CompanyUserResponse(
                x.Id,
                x.Username,
                x.IsActive,
                x.IsCompanyPrimaryAdmin,
                x.Role,
                x.TechnicianId,
                x.Technician != null ? x.Technician.Name : null,
                x.Technician != null ? x.Technician.Phone : null))
            .ToListAsync(cancellationToken);

        return Ok(users);
    }

    [HttpPost]
    public async Task<ActionResult<CompanyUserResponse>> Create([FromBody] CreateCompanyUserRequest request, CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        if (actor.ActualRole != UserRole.Admin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var cleanedUsername = request.Username.Trim();
        if (string.IsNullOrWhiteSpace(cleanedUsername))
        {
            return BadRequest(new { message = "El usuario es obligatorio." });
        }

        if (cleanedUsername.Length > MaxUsernameLength)
        {
            return BadRequest(new { message = $"El usuario no puede pasar de {MaxUsernameLength} caracteres." });
        }

        if (string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest(new { message = "La clave es obligatoria." });
        }

        var cleanedPassword = request.Password.Trim();
        if (cleanedPassword.Length > MaxPasswordLength)
        {
            return BadRequest(new { message = $"La clave no puede pasar de {MaxPasswordLength} caracteres." });
        }

        if (request.Role is not UserRole.Admin and not UserRole.Technician)
        {
            return BadRequest(new { message = "El rol solicitado no es válido." });
        }

        if (request.Role == UserRole.Admin && !actor.IsCompanyPrimaryAdmin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var userExists = await dbContext.Users.AnyAsync(
            x => x.CompanyId == actor.CompanyId && x.Username == cleanedUsername,
            cancellationToken);
        if (userExists)
        {
            return Conflict(new { message = "Ya existe un usuario con ese nombre en esta empresa." });
        }

        Technician? technician = null;
        if (request.Role == UserRole.Technician)
        {
            var cleanedTechnicianName = request.TechnicianName?.Trim() ?? string.Empty;
            var cleanedTechnicianPhone = request.TechnicianPhone?.Trim() ?? string.Empty;

            if (string.IsNullOrWhiteSpace(cleanedTechnicianName) || string.IsNullOrWhiteSpace(cleanedTechnicianPhone))
            {
                return BadRequest(new { message = "El técnico requiere nombre y teléfono." });
            }

            technician = new Technician
            {
                Id = Guid.NewGuid(),
                CompanyId = actor.CompanyId,
                Name = cleanedTechnicianName,
                Phone = cleanedTechnicianPhone,
                CreatedAt = DateTimeOffset.UtcNow,
                CreatedBy = actor.ActorName,
            };

            dbContext.Technicians.Add(technician);
        }

        var user = new UserAccount
        {
            Id = Guid.NewGuid(),
            CompanyId = actor.CompanyId,
            Username = cleanedUsername,
            IsActive = true,
            IsCompanyPrimaryAdmin = false,
            AuthVersion = Guid.NewGuid().ToString("N"),
            PasswordChangedAt = DateTimeOffset.UtcNow,
            Role = request.Role,
            Technician = technician,
            TechnicianId = technician?.Id,
        };
        user.PasswordHash = _passwordHasher.HashPassword(user, cleanedPassword);

        dbContext.Users.Add(user);
        await dbContext.SaveChangesAsync(cancellationToken);

        var response = ToResponse(user);

        return Created($"/api/company-users/{user.Id}", response);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<CompanyUserResponse>> Update(Guid id, [FromBody] UpdateCompanyUserRequest request, CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        if (actor.ActualRole != UserRole.Admin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var targetUser = await dbContext.Users
            .Include(x => x.Technician)
            .FirstOrDefaultAsync(x => x.Id == id && x.CompanyId == actor.CompanyId, cancellationToken);
        if (targetUser is null)
        {
            return NotFound();
        }

        if (targetUser.Id == actor.UserId)
        {
            return BadRequest(new { message = "Tu propia cuenta se gestiona desde cambiar mi clave o desde el panel principal según corresponda." });
        }

        if (targetUser.Role == UserRole.Admin && !actor.IsCompanyPrimaryAdmin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        if (targetUser.IsCompanyPrimaryAdmin && !actor.IsCompanyPrimaryAdmin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var cleanedUsername = request.Username.Trim();
        if (string.IsNullOrWhiteSpace(cleanedUsername))
        {
            return BadRequest(new { message = "El usuario es obligatorio." });
        }

        if (cleanedUsername.Length > MaxUsernameLength)
        {
            return BadRequest(new { message = $"El usuario no puede pasar de {MaxUsernameLength} caracteres." });
        }

        var userExists = await dbContext.Users.AnyAsync(
            x => x.CompanyId == actor.CompanyId && x.Id != id && x.Username == cleanedUsername,
            cancellationToken);
        if (userExists)
        {
            return Conflict(new { message = "Ya existe un usuario con ese nombre en esta empresa." });
        }

        targetUser.Username = cleanedUsername;

        if (targetUser.Role == UserRole.Technician)
        {
            var cleanedTechnicianName = request.TechnicianName?.Trim() ?? string.Empty;
            var cleanedTechnicianPhone = request.TechnicianPhone?.Trim() ?? string.Empty;

            if (string.IsNullOrWhiteSpace(cleanedTechnicianName) || string.IsNullOrWhiteSpace(cleanedTechnicianPhone))
            {
                return BadRequest(new { message = "El técnico requiere nombre y teléfono." });
            }

            if (targetUser.Technician is null)
            {
                return StatusCode(StatusCodes.Status500InternalServerError, new { message = "El usuario técnico no tiene un técnico asignado." });
            }

            targetUser.Technician.Name = cleanedTechnicianName;
            targetUser.Technician.Phone = cleanedTechnicianPhone;
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        return Ok(ToResponse(targetUser));
    }

    [HttpPost("{id:guid}/reset-password")]
    public async Task<IActionResult> ResetPassword(Guid id, [FromBody] ResetCompanyUserPasswordRequest request, CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        if (actor.ActualRole != UserRole.Admin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        if (string.IsNullOrWhiteSpace(request.NewPassword))
        {
            return BadRequest(new { message = "La nueva clave es obligatoria." });
        }

        var cleanedPassword = request.NewPassword.Trim();
        if (cleanedPassword.Length > MaxPasswordLength)
        {
            return BadRequest(new { message = $"La nueva clave no puede pasar de {MaxPasswordLength} caracteres." });
        }

        var targetUser = await dbContext.Users
            .FirstOrDefaultAsync(x => x.Id == id && x.CompanyId == actor.CompanyId, cancellationToken);
        if (targetUser is null)
        {
            return NotFound();
        }

        if (targetUser.Id == actor.UserId)
        {
            return BadRequest(new { message = "Usa la opción de cambiar mi clave para tu propia cuenta." });
        }

        if (targetUser.Role == UserRole.Admin && !actor.IsCompanyPrimaryAdmin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        if (targetUser.IsCompanyPrimaryAdmin && !actor.IsCompanyPrimaryAdmin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        targetUser.PasswordHash = _passwordHasher.HashPassword(targetUser, cleanedPassword);
        targetUser.PasswordChangedAt = DateTimeOffset.UtcNow;
        targetUser.AuthVersion = Guid.NewGuid().ToString("N");
        await dbContext.SaveChangesAsync(cancellationToken);

        return NoContent();
    }

    [HttpPatch("{id:guid}/status")]
    public async Task<ActionResult<CompanyUserResponse>> SetStatus(Guid id, [FromBody] SetCompanyUserStatusRequest request, CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        if (actor.ActualRole != UserRole.Admin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var targetUser = await dbContext.Users
            .Include(x => x.Technician)
            .FirstOrDefaultAsync(x => x.Id == id && x.CompanyId == actor.CompanyId, cancellationToken);
        if (targetUser is null)
        {
            return NotFound();
        }

        if (targetUser.Id == actor.UserId && !request.IsActive)
        {
            return BadRequest(new { message = "No puedes desactivar tu propia cuenta." });
        }

        if (targetUser.Role == UserRole.Admin && !actor.IsCompanyPrimaryAdmin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        if (targetUser.IsCompanyPrimaryAdmin && !request.IsActive)
        {
            return BadRequest(new { message = "El admin principal solo puede ser desactivado desde el panel principal de plataforma." });
        }

        targetUser.IsActive = request.IsActive;
        targetUser.AuthVersion = Guid.NewGuid().ToString("N");
        await dbContext.SaveChangesAsync(cancellationToken);

        return Ok(ToResponse(targetUser));
    }
}
