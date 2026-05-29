using AirSolutions.DbTools;
using AirSolutions.DbTools.Commands;
using AirSolutions.Infrastructure.Persistence;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;

namespace AirSolutions.Api.Tests.DbTools;

public class SeedPeopleCommandTests
{
    [Fact]
    public async Task RunAsync_is_idempotent_by_name()
    {
        var databaseName = Guid.NewGuid().ToString();
        var tempFile = Path.GetTempFileName();

        try
        {
            await File.WriteAllTextAsync(tempFile, """
            {
              "customers": [
                { "name": "Cliente Uno", "phone": "809-555-1001" }
              ],
              "technicians": [
                { "name": "Tecnico Uno", "phone": "809-555-2001" }
              ]
            }
            """);

            await SeedOnceAsync(databaseName, tempFile);
            await SeedOnceAsync(databaseName, tempFile);

            var options = new DbContextOptionsBuilder<AirSolutionsDbContext>()
                .UseInMemoryDatabase(databaseName)
                .Options;

            await using var verifyContext = new AirSolutionsDbContext(options);
            verifyContext.Customers.Should().HaveCount(1);
            verifyContext.Technicians.Should().HaveCount(1);
            verifyContext.Customers.Single().Phone.Should().Be("809-555-1001");
            verifyContext.Technicians.Single().Phone.Should().Be("809-555-2001");
        }
        finally
        {
            File.Delete(tempFile);
        }
    }

    private static async Task SeedOnceAsync(string databaseName, string inputPath)
    {
        var options = new DbContextOptionsBuilder<AirSolutionsDbContext>()
            .UseInMemoryDatabase(databaseName)
            .Options;

        await using var dbContext = new AirSolutionsDbContext(options);
        var arguments = new CommandArguments(["--input", inputPath]);
        await SeedPeopleCommand.RunAsync(dbContext, arguments, CancellationToken.None);
    }
}
