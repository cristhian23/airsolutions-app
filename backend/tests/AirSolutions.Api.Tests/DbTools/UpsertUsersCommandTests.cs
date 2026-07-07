using AirSolutions.DbTools;
using AirSolutions.DbTools.Commands;
using AirSolutions.Infrastructure.Persistence;
using AirSolutions.Domain.Entities;
using AirSolutions.Domain.Enums;
using FluentAssertions;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace AirSolutions.Api.Tests.DbTools;

public class UpsertUsersCommandTests
{
    [Fact]
    public async Task RunAsync_creates_or_updates_login_users_with_valid_hashes()
    {
        const string adminPassword = "admin1234";
        const string technicianPassword = "tec1234";
        var databaseName = Guid.NewGuid().ToString();

        Environment.SetEnvironmentVariable("AIRSOLUTIONS_ADMIN_PASSWORD", adminPassword);
        Environment.SetEnvironmentVariable("AIRSOLUTIONS_TECHNICIAN_PASSWORD", technicianPassword);

        try
        {
            await RunUpsertAsync(databaseName);
            await RunUpsertAsync(databaseName);

            var options = new DbContextOptionsBuilder<AirSolutionsDbContext>()
                .UseInMemoryDatabase(databaseName)
                .Options;

            await using var verifyContext = new AirSolutionsDbContext(options);
            var users = await verifyContext.Users.OrderBy(x => x.Username).ToListAsync();
            users.Should().HaveCount(2);

            var admin = users.Single(x => x.Username == "admin");
            admin.Role.Should().Be(UserRole.Admin);

            var tecnico = users.Single(x => x.Username == "tecnico");
            tecnico.Role.Should().Be(UserRole.Technician);
            tecnico.TechnicianId.Should().NotBeNull();
            (await verifyContext.Technicians.AnyAsync(x => x.Id == tecnico.TechnicianId)).Should().BeTrue();

            var hasher = new PasswordHasher<UserAccount>();
            hasher.VerifyHashedPassword(admin, admin.PasswordHash, adminPassword).Should().NotBe(PasswordVerificationResult.Failed);
            hasher.VerifyHashedPassword(tecnico, tecnico.PasswordHash, technicianPassword).Should().NotBe(PasswordVerificationResult.Failed);
        }
        finally
        {
            Environment.SetEnvironmentVariable("AIRSOLUTIONS_ADMIN_PASSWORD", null);
            Environment.SetEnvironmentVariable("AIRSOLUTIONS_TECHNICIAN_PASSWORD", null);
        }
    }

    private static async Task RunUpsertAsync(string databaseName)
    {
        var options = new DbContextOptionsBuilder<AirSolutionsDbContext>()
            .UseInMemoryDatabase(databaseName)
            .Options;

        await using var dbContext = new AirSolutionsDbContext(options);

        if (!await dbContext.Companies.AnyAsync())
        {
            dbContext.Companies.Add(new Company
            {
                Id = Guid.NewGuid(),
                Name = "AirSolutions",
                Slug = "airsolutions",
                IsActive = true,
                CreatedAt = DateTimeOffset.UtcNow,
            });
            await dbContext.SaveChangesAsync();
        }

        if (!await dbContext.Technicians.AnyAsync())
        {
            var companyId = await dbContext.Companies.Select(x => x.Id).SingleAsync();
            dbContext.Technicians.Add(new Technician
            {
                Id = Guid.NewGuid(),
                CompanyId = companyId,
                Name = "Luis Mena",
                Phone = "809-555-0101",
            });
            await dbContext.SaveChangesAsync();
        }

        var arguments = new CommandArguments(["--technician-name", "Luis Mena"]);
        await UpsertUsersCommand.RunAsync(dbContext, arguments, CancellationToken.None);
    }
}
