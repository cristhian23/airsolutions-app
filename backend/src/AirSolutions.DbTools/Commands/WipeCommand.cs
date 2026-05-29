using AirSolutions.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AirSolutions.DbTools.Commands;

internal static class WipeCommand
{
    public static async Task RunAsync(AirSolutionsDbContext dbContext, CommandArguments arguments, CancellationToken cancellationToken)
    {
        var confirm = arguments.Get("confirm");
        if (!string.Equals(confirm, "WIPE", StringComparison.Ordinal))
        {
            throw new InvalidOperationException("Missing required confirmation. Re-run with --confirm WIPE.");
        }

        var sql = BuildTruncateSql(dbContext);
        await dbContext.Database.ExecuteSqlRawAsync(sql, cancellationToken);
    }

    internal static string BuildTruncateSql(AirSolutionsDbContext dbContext)
    {
        var tableNames = dbContext.Model.GetEntityTypes()
            .Select(entityType => new
            {
                Schema = entityType.GetSchema() ?? "public",
                Table = entityType.GetTableName(),
            })
            .Where(x => !string.IsNullOrWhiteSpace(x.Table))
            .Select(x => $"\"{x.Schema}\".\"{x.Table!}\"")
            .Distinct(StringComparer.Ordinal)
            .OrderBy(x => x, StringComparer.Ordinal)
            .ToArray();

        if (tableNames.Length == 0)
        {
            throw new InvalidOperationException("No mapped tables were found to truncate.");
        }

        return $"TRUNCATE TABLE {string.Join(", ", tableNames)} RESTART IDENTITY CASCADE;";
    }
}
