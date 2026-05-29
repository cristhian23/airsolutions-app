using AirSolutions.DbTools.Commands;
using AirSolutions.Infrastructure;
using AirSolutions.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace AirSolutions.DbTools;

internal static class Program
{
    public static async Task<int> Main(string[] args)
    {
        var cancellationToken = CancellationToken.None;

        try
        {
            if (args.Length == 0)
            {
                PrintUsage();
                return 1;
            }

            var command = args[0];
            var commandArguments = new CommandArguments(args.Skip(1).ToArray());

            var configuration = new ConfigurationBuilder()
                .AddEnvironmentVariables()
                .Build();

            var services = new ServiceCollection();
            services.AddInfrastructure(configuration);

            await using var serviceProvider = services.BuildServiceProvider();
            await using var scope = serviceProvider.CreateAsyncScope();
            var dbContext = scope.ServiceProvider.GetRequiredService<AirSolutionsDbContext>();

            if (dbContext.Database.IsRelational())
            {
                await dbContext.Database.MigrateAsync(cancellationToken);
            }

            switch (command)
            {
                case "wipe":
                    await WipeCommand.RunAsync(dbContext, commandArguments, cancellationToken);
                    Console.WriteLine("Database wipe completed without touching EF migration history.");
                    return 0;

                case "seed-people":
                    await SeedPeopleCommand.RunAsync(dbContext, commandArguments, cancellationToken);
                    Console.WriteLine("Customers and technicians were inserted or updated successfully.");
                    return 0;

                case "upsert-users":
                    await UpsertUsersCommand.RunAsync(dbContext, commandArguments, cancellationToken);
                    Console.WriteLine("Login users were created or updated successfully.");
                    return 0;

                case "help":
                case "--help":
                case "-h":
                    PrintUsage();
                    return 0;

                default:
                    throw new InvalidOperationException($"Unknown command '{command}'. Run with help for usage.");
            }
        }
        catch (Exception exception)
        {
            Console.Error.WriteLine(exception.Message);
            return 1;
        }
    }

    private static void PrintUsage()
    {
        Console.WriteLine("AirSolutions.DbTools commands:");
        Console.WriteLine("  wipe --confirm WIPE");
        Console.WriteLine("  seed-people --input <path-to-json>");
        Console.WriteLine("  upsert-users --technician-name <existing-technician-name>");
    }
}
