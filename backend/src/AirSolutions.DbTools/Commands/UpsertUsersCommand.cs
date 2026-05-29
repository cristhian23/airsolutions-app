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

    public static async Task RunAsync(AirSolutionsDbContext dbContext, CommandArguments arguments, CancellationToken cancellationToken)
    {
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

        var technician = await dbContext.Technicians.FirstOrDefaultAsync(x => x.Name == technicianName.Trim(), cancellationToken);
        if (technician is null)
        {
            throw new InvalidOperationException($"No technician named '{technicianName}' exists. Seed technicians first or pass a valid --technician-name.");
        }

        var passwordHasher = new PasswordHasher<UserAccount>();

        await UpsertUserAsync(dbContext, passwordHasher, "admin", adminPassword, UserRole.Admin, technicianId: null, cancellationToken);
        await UpsertUserAsync(dbContext, passwordHasher, "tecnico", technicianPassword, UserRole.Technician, technician.Id, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static async Task UpsertUserAsync(
        AirSolutionsDbContext dbContext,
        PasswordHasher<UserAccount> passwordHasher,
        string username,
        string password,
        UserRole role,
        Guid? technicianId,
        CancellationToken cancellationToken)
    {
        var user = await dbContext.Users.FirstOrDefaultAsync(x => x.Username == username, cancellationToken);
        if (user is null)
        {
            user = new UserAccount
            {
                Id = Guid.NewGuid(),
                Username = username,
            };

            dbContext.Users.Add(user);
        }

        user.Role = role;
        user.TechnicianId = technicianId;
        user.PasswordHash = passwordHasher.HashPassword(user, password);
    }
}
