using AirSolutions.Domain.Entities;
using AirSolutions.Domain.Enums;
using AirSolutions.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace AirSolutions.DbTools.Commands;

internal static class UpsertUsersCommand
{
    private const string AdminPasswordEnvVar = "AIRSOLUTIONS_ADMIN_PASSWORD";
    private const string TechnicianPasswordEnvVar = "AIRSOLUTIONS_TECHNICIAN_PASSWORD";
    private const string DefaultCompanySlug = "airsolutions";

    public static async Task RunAsync(AirSolutionsDbContext dbContext, CommandArguments arguments, CancellationToken cancellationToken)
    {
        var companySlug = arguments.Get("company-slug")?.Trim();
        if (string.IsNullOrWhiteSpace(companySlug))
        {
            companySlug = DefaultCompanySlug;
        }

        var company = await dbContext.Companies.FirstOrDefaultAsync(x => x.Slug == companySlug, cancellationToken);
        if (company is null)
        {
            throw new InvalidOperationException($"No company with slug '{companySlug}' exists.");
        }

        var technicianName = arguments.Get("technician-name");
        if (string.IsNullOrWhiteSpace(technicianName))
        {
            throw new InvalidOperationException("Missing required --technician-name value.");
        }

        var adminPassword = Environment.GetEnvironmentVariable(AdminPasswordEnvVar);
        if (string.IsNullOrWhiteSpace(adminPassword))
        {
            throw new InvalidOperationException($"Missing required environment variable '{AdminPasswordEnvVar}'.");
        }

        var technicianPassword = Environment.GetEnvironmentVariable(TechnicianPasswordEnvVar);
        if (string.IsNullOrWhiteSpace(technicianPassword))
        {
            throw new InvalidOperationException($"Missing required environment variable '{TechnicianPasswordEnvVar}'.");
        }

        var technician = await dbContext.Technicians.FirstOrDefaultAsync(
            x => x.CompanyId == company.Id && x.Name == technicianName.Trim(),
            cancellationToken);
        if (technician is null)
        {
            throw new InvalidOperationException($"No technician named '{technicianName}' exists. Seed technicians first or pass a valid --technician-name.");
        }

        var passwordHasher = new PasswordHasher<UserAccount>();

        await UpsertUserAsync(dbContext, passwordHasher, company.Id, "admin", adminPassword, UserRole.Admin, technicianId: null, cancellationToken);
        await UpsertUserAsync(dbContext, passwordHasher, company.Id, "tecnico", technicianPassword, UserRole.Technician, technician.Id, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static async Task UpsertUserAsync(
        AirSolutionsDbContext dbContext,
        PasswordHasher<UserAccount> passwordHasher,
        Guid companyId,
        string username,
        string password,
        UserRole role,
        Guid? technicianId,
        CancellationToken cancellationToken)
    {
        var user = await dbContext.Users.FirstOrDefaultAsync(x => x.CompanyId == companyId && x.Username == username, cancellationToken);
        if (user is null)
        {
            user = new UserAccount
            {
                Id = Guid.NewGuid(),
                CompanyId = companyId,
                Username = username,
                IsActive = true,
                AuthVersion = Guid.NewGuid().ToString("N"),
            };

            dbContext.Users.Add(user);
        }

        user.CompanyId = companyId;
        user.IsActive = true;
        user.AuthVersion = Guid.NewGuid().ToString("N");
        user.PasswordChangedAt = DateTimeOffset.UtcNow;
        user.Role = role;
        user.TechnicianId = technicianId;
        user.PasswordHash = passwordHasher.HashPassword(user, password);
    }
}
