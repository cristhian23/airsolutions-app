using AirSolutions.Infrastructure.Persistence;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;

namespace AirSolutions.Api.Tests;

public class DevelopmentDataSeederTests
{
    [Fact]
    public async Task Seeder_requires_explicit_opt_in()
    {
        await using var dbContext = CreateDbContext();

        var act = () => DevelopmentDataSeeder.SeedAsync(dbContext);

        await act.Should().ThrowAsync<InvalidOperationException>()
            .WithMessage("*disabled*");
    }

    [Fact]
    public async Task Seeder_is_idempotent_when_enabled()
    {
        await using var dbContext = CreateDbContext();

        await DevelopmentDataSeeder.SeedAsync(dbContext, enabled: true);
        await DevelopmentDataSeeder.SeedAsync(dbContext, enabled: true);

        (await dbContext.Users.CountAsync()).Should().Be(2);
        (await dbContext.Technicians.CountAsync()).Should().Be(2);
        (await dbContext.Customers.CountAsync()).Should().Be(5);
        (await dbContext.Appointments.CountAsync()).Should().Be(2);

        var users = await dbContext.Users
            .OrderBy(x => x.Username)
            .Select(x => new { x.Username, x.Role })
            .ToListAsync();

        users.Should().BeEquivalentTo(
            [
                new { Username = "admin", Role = AirSolutions.Domain.Enums.UserRole.Admin },
                new { Username = "tecnico", Role = AirSolutions.Domain.Enums.UserRole.Technician },
            ]);
    }

    private static AirSolutionsDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<AirSolutionsDbContext>()
            .UseInMemoryDatabase($"seed-tests-{Guid.NewGuid()}")
            .Options;

        return new AirSolutionsDbContext(options);
    }
}
