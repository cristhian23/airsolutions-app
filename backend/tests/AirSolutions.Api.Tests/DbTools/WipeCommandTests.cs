using AirSolutions.DbTools.Commands;
using AirSolutions.Infrastructure.Persistence;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;

namespace AirSolutions.Api.Tests.DbTools;

public class WipeCommandTests
{
    [Fact]
    public void BuildTruncateSql_targets_all_app_tables_and_not_migration_history()
    {
        var options = new DbContextOptionsBuilder<AirSolutionsDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        using var dbContext = new AirSolutionsDbContext(options);

        var sql = WipeCommand.BuildTruncateSql(dbContext);

        sql.Should().Contain("\"public\".\"users\"");
        sql.Should().Contain("\"public\".\"customers\"");
        sql.Should().Contain("\"public\".\"technicians\"");
        sql.Should().Contain("\"public\".\"service_appointments\"");
        sql.Should().Contain("\"public\".\"service_status_events\"");
        sql.Should().Contain("\"public\".\"appointment_notes\"");
        sql.Should().Contain("\"public\".\"notifications\"");
        sql.Should().NotContain("__EFMigrationsHistory");
    }
}
