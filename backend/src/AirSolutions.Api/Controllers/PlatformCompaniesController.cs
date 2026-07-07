using AirSolutions.Api.Extensions;
using AirSolutions.Application.Contracts;
using AirSolutions.Domain.Entities;
using AirSolutions.Domain.Enums;
using AirSolutions.Infrastructure.Persistence;
using AirSolutions.Infrastructure.Storage;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AirSolutions.Api.Controllers;

[ApiController]
[Route("api/admin/companies")]
[Authorize(Policy = PlatformAdminAuthDefaults.PolicyName)]
public class PlatformCompaniesController(AirSolutionsDbContext dbContext, ICompanyLogoStorage companyLogoStorage) : ControllerBase
{
    private const long MaxLogoBytes = 2 * 1024 * 1024;
    private static readonly TimeSpan LogoUrlLifetime = TimeSpan.FromHours(8);
    private static readonly HashSet<string> AllowedLogoContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/png",
        "image/jpeg",
        "image/webp",
    };

    private readonly PasswordHasher<UserAccount> _passwordHasher = new();

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<PlatformCompanyResponse>>> Get(CancellationToken cancellationToken)
    {
        var companies = await dbContext.Companies
            .OrderBy(x => x.Name)
            .ToListAsync(cancellationToken);

        var firstAdminUsernames = await dbContext.Users
            .Where(user => user.Role == UserRole.Admin)
            .GroupBy(user => user.CompanyId)
            .Select(group => new
            {
                CompanyId = group.Key,
                Username = group
                    .OrderByDescending(user => user.IsCompanyPrimaryAdmin)
                    .ThenBy(user => user.Username)
                    .Select(user => user.Username)
                    .FirstOrDefault(),
            })
            .ToDictionaryAsync(x => x.CompanyId, x => x.Username, cancellationToken);

        var responses = new List<PlatformCompanyResponse>(companies.Count);
        foreach (var company in companies)
        {
            firstAdminUsernames.TryGetValue(company.Id, out var firstAdminUsername);
            responses.Add(await ToResponseAsync(company, firstAdminUsername, cancellationToken));
        }

        return Ok(responses);
    }

    [HttpPost]
    public async Task<ActionResult<PlatformCompanyResponse>> Create([FromBody] CreatePlatformCompanyRequest request, CancellationToken cancellationToken)
    {
        var companyName = request.CompanyName.Trim();
        var companySlug = request.CompanySlug.Trim().ToLowerInvariant();
        var adminUsername = request.AdminUsername.Trim();

        if (string.IsNullOrWhiteSpace(companyName) || string.IsNullOrWhiteSpace(companySlug))
        {
            return BadRequest(new { message = "El nombre y el slug de la empresa son obligatorios." });
        }

        if (string.IsNullOrWhiteSpace(adminUsername) || string.IsNullOrWhiteSpace(request.AdminPassword))
        {
            return BadRequest(new { message = "El usuario y la clave del primer admin son obligatorios." });
        }

        if (!IsValidSlug(companySlug))
        {
            return BadRequest(new { message = "El slug debe usar letras minúsculas, números o guiones." });
        }

        var slugExists = await dbContext.Companies.AnyAsync(x => x.Slug == companySlug, cancellationToken);
        if (slugExists)
        {
            return Conflict(new { message = "Ya existe una empresa con ese slug." });
        }

        var company = new Company
        {
            Id = Guid.NewGuid(),
            Name = companyName,
            Slug = companySlug,
            PrimaryColor = null,
            SecondaryColor = null,
            IsActive = request.IsActive,
            CreatedAt = DateTimeOffset.UtcNow,
        };

        var adminUser = new UserAccount
        {
            Id = Guid.NewGuid(),
            CompanyId = company.Id,
            Company = company,
            Username = adminUsername,
            IsActive = true,
            IsCompanyPrimaryAdmin = true,
            AuthVersion = Guid.NewGuid().ToString("N"),
            PasswordChangedAt = DateTimeOffset.UtcNow,
            Role = UserRole.Admin,
        };
        adminUser.PasswordHash = _passwordHasher.HashPassword(adminUser, request.AdminPassword.Trim());

        dbContext.Companies.Add(company);
        dbContext.Users.Add(adminUser);
        await dbContext.SaveChangesAsync(cancellationToken);

        return Created(
            $"/api/admin/companies/{company.Id}",
            await ToResponseAsync(company, adminUser.Username, cancellationToken));
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<PlatformCompanyResponse>> Update(Guid id, [FromBody] UpdatePlatformCompanyRequest request, CancellationToken cancellationToken)
    {
        var company = await dbContext.Companies.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (company is null)
        {
            return NotFound();
        }

        var companyName = request.CompanyName.Trim();
        var companySlug = request.CompanySlug.Trim().ToLowerInvariant();

        if (string.IsNullOrWhiteSpace(companyName) || string.IsNullOrWhiteSpace(companySlug))
        {
            return BadRequest(new { message = "El nombre y el slug de la empresa son obligatorios." });
        }

        if (!IsValidSlug(companySlug))
        {
            return BadRequest(new { message = "El slug debe usar letras minúsculas, números o guiones." });
        }

        var slugExists = await dbContext.Companies.AnyAsync(x => x.Id != id && x.Slug == companySlug, cancellationToken);
        if (slugExists)
        {
            return Conflict(new { message = "Ya existe una empresa con ese slug." });
        }

        var normalizedPrimaryColor = NormalizeColorOrNull(request.PrimaryColor);
        if (request.PrimaryColor is not null && normalizedPrimaryColor is null)
        {
            return BadRequest(new { message = "El color primario debe estar en formato hexadecimal #RRGGBB." });
        }

        var normalizedSecondaryColor = NormalizeColorOrNull(request.SecondaryColor);
        if (request.SecondaryColor is not null && normalizedSecondaryColor is null)
        {
            return BadRequest(new { message = "El color secundario debe estar en formato hexadecimal #RRGGBB." });
        }

        company.Name = companyName;
        company.Slug = companySlug;
        company.PrimaryColor = normalizedPrimaryColor;
        company.SecondaryColor = normalizedSecondaryColor;
        await dbContext.SaveChangesAsync(cancellationToken);

        var firstAdminUsername = await dbContext.Users
            .Where(x => x.CompanyId == company.Id && x.Role == UserRole.Admin)
            .OrderByDescending(x => x.IsCompanyPrimaryAdmin)
            .ThenBy(x => x.Username)
            .Select(x => x.Username)
            .FirstOrDefaultAsync(cancellationToken);

        return Ok(await ToResponseAsync(company, firstAdminUsername, cancellationToken));
    }

    [HttpPatch("{id:guid}/status")]
    public async Task<ActionResult<PlatformCompanyResponse>> SetStatus(Guid id, [FromBody] SetPlatformCompanyStatusRequest request, CancellationToken cancellationToken)
    {
        var company = await dbContext.Companies.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (company is null)
        {
            return NotFound();
        }

        company.IsActive = request.IsActive;
        await dbContext.SaveChangesAsync(cancellationToken);

        var firstAdminUsername = await dbContext.Users
            .Where(x => x.CompanyId == company.Id && x.Role == UserRole.Admin)
            .OrderByDescending(x => x.IsCompanyPrimaryAdmin)
            .ThenBy(x => x.Username)
            .Select(x => x.Username)
            .FirstOrDefaultAsync(cancellationToken);

        return Ok(await ToResponseAsync(company, firstAdminUsername, cancellationToken));
    }

    [HttpPost("{id:guid}/logo")]
    [RequestSizeLimit(MaxLogoBytes)]
    public async Task<ActionResult<PlatformCompanyResponse>> UploadLogo(Guid id, IFormFile file, CancellationToken cancellationToken)
    {
        var company = await dbContext.Companies.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (company is null)
        {
            return NotFound();
        }

        if (!companyLogoStorage.IsConfigured)
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new { message = "El almacenamiento de logos no está configurado." });
        }

        if (file.Length == 0)
        {
            return BadRequest(new { message = "Debes subir un archivo de logo." });
        }

        if (file.Length > MaxLogoBytes)
        {
            return BadRequest(new { message = "El logo no puede pasar de 2 MB." });
        }

        if (!AllowedLogoContentTypes.Contains(file.ContentType))
        {
            return BadRequest(new { message = "El logo debe ser PNG, JPG o WebP." });
        }

        var newLogoPath = BuildCompanyLogoPath(company.Id, file.ContentType);
        var previousLogoPath = company.LogoPath;

        await using var stream = file.OpenReadStream();
        await companyLogoStorage.UploadAsync(newLogoPath, stream, file.ContentType, cancellationToken);

        company.LogoPath = newLogoPath;
        await dbContext.SaveChangesAsync(cancellationToken);

        if (!string.IsNullOrWhiteSpace(previousLogoPath) && !string.Equals(previousLogoPath, newLogoPath, StringComparison.Ordinal))
        {
            try
            {
                await companyLogoStorage.DeleteAsync(previousLogoPath, cancellationToken);
            }
            catch (Exception cleanupError)
            {
                Console.Error.WriteLine($"Failed to delete old company logo '{previousLogoPath}': {cleanupError}");
            }
        }

        var firstAdminUsername = await dbContext.Users
            .Where(x => x.CompanyId == company.Id && x.Role == UserRole.Admin)
            .OrderByDescending(x => x.IsCompanyPrimaryAdmin)
            .ThenBy(x => x.Username)
            .Select(x => x.Username)
            .FirstOrDefaultAsync(cancellationToken);

        return Ok(await ToResponseAsync(company, firstAdminUsername, cancellationToken));
    }

    [HttpDelete("{id:guid}/logo")]
    public async Task<ActionResult<PlatformCompanyResponse>> DeleteLogo(Guid id, CancellationToken cancellationToken)
    {
        var company = await dbContext.Companies.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (company is null)
        {
            return NotFound();
        }

        var previousLogoPath = company.LogoPath;
        company.LogoPath = null;
        await dbContext.SaveChangesAsync(cancellationToken);

        if (!string.IsNullOrWhiteSpace(previousLogoPath) && companyLogoStorage.IsConfigured)
        {
            try
            {
                await companyLogoStorage.DeleteAsync(previousLogoPath, cancellationToken);
            }
            catch (Exception cleanupError)
            {
                Console.Error.WriteLine($"Failed to delete removed company logo '{previousLogoPath}': {cleanupError}");
            }
        }

        var firstAdminUsername = await dbContext.Users
            .Where(x => x.CompanyId == company.Id && x.Role == UserRole.Admin)
            .OrderByDescending(x => x.IsCompanyPrimaryAdmin)
            .ThenBy(x => x.Username)
            .Select(x => x.Username)
            .FirstOrDefaultAsync(cancellationToken);

        return Ok(await ToResponseAsync(company, firstAdminUsername, cancellationToken));
    }

    [HttpGet("{id:guid}/admins")]
    public async Task<ActionResult<IReadOnlyList<PlatformCompanyAdminResponse>>> GetAdmins(Guid id, CancellationToken cancellationToken)
    {
        var companyExists = await dbContext.Companies.AnyAsync(x => x.Id == id, cancellationToken);
        if (!companyExists)
        {
            return NotFound();
        }

        var admins = await dbContext.Users
            .Where(x => x.CompanyId == id && x.Role == UserRole.Admin)
            .OrderByDescending(x => x.IsCompanyPrimaryAdmin)
            .ThenBy(x => x.Username)
            .Select(x => new PlatformCompanyAdminResponse(x.Id, x.Username, x.IsActive, x.IsCompanyPrimaryAdmin))
            .ToListAsync(cancellationToken);

        return Ok(admins);
    }

    [HttpPatch("{companyId:guid}/admins/{userId:guid}/status")]
    public async Task<ActionResult<PlatformCompanyAdminResponse>> SetAdminStatus(Guid companyId, Guid userId, [FromBody] SetCompanyUserStatusRequest request, CancellationToken cancellationToken)
    {
        var user = await dbContext.Users
            .FirstOrDefaultAsync(x => x.Id == userId && x.CompanyId == companyId && x.Role == UserRole.Admin, cancellationToken);
        if (user is null)
        {
            return NotFound();
        }

        user.IsActive = request.IsActive;
        user.AuthVersion = Guid.NewGuid().ToString("N");
        await dbContext.SaveChangesAsync(cancellationToken);

        return Ok(new PlatformCompanyAdminResponse(user.Id, user.Username, user.IsActive, user.IsCompanyPrimaryAdmin));
    }

    private static bool IsValidSlug(string value)
    {
        return value.All(character => char.IsLower(character) || char.IsDigit(character) || character == '-');
    }

    private async Task<PlatformCompanyResponse> ToResponseAsync(Company company, string? firstAdminUsername, CancellationToken cancellationToken)
    {
        string? logoUrl = null;
        if (!string.IsNullOrWhiteSpace(company.LogoPath) && companyLogoStorage.IsConfigured)
        {
            logoUrl = await companyLogoStorage.CreateSignedReadUrlAsync(company.LogoPath, LogoUrlLifetime, cancellationToken);
        }

        return new PlatformCompanyResponse(
            company.Id,
            company.Name,
            company.Slug,
            logoUrl,
            company.PrimaryColor,
            company.SecondaryColor,
            company.IsActive,
            company.CreatedAt,
            firstAdminUsername);
    }

    private static string BuildCompanyLogoPath(Guid companyId, string contentType)
    {
        var uniqueSuffix = Guid.NewGuid().ToString("N");
        var extension = contentType.ToLowerInvariant() switch
        {
            "image/png" => "png",
            "image/jpeg" => "jpg",
            "image/webp" => "webp",
            _ => throw new InvalidOperationException($"Unsupported content type '{contentType}'."),
        };

        return $"companies/{companyId:D}/logo-{DateTimeOffset.UtcNow:yyyyMMddHHmmss}-{uniqueSuffix}.{extension}";
    }

    private static string? NormalizeColorOrNull(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        var trimmed = value.Trim();
        if (trimmed.Length != 7 || trimmed[0] != '#')
        {
            return null;
        }

        for (var index = 1; index < trimmed.Length; index++)
        {
            if (!Uri.IsHexDigit(trimmed[index]))
            {
                return null;
            }
        }

        return trimmed.ToLowerInvariant();
    }
}
