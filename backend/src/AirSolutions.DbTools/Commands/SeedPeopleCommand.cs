using System.Text.Json;
using AirSolutions.Infrastructure.Persistence;
using AirSolutions.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace AirSolutions.DbTools.Commands;

internal static class SeedPeopleCommand
{
    public static async Task RunAsync(AirSolutionsDbContext dbContext, CommandArguments arguments, CancellationToken cancellationToken)
    {
        var inputPath = arguments.Get("input");
        if (string.IsNullOrWhiteSpace(inputPath))
        {
            throw new InvalidOperationException("Missing required --input path to a JSON file.");
        }

        if (!File.Exists(inputPath))
        {
            throw new FileNotFoundException("The people seed file was not found.", inputPath);
        }

        await using var stream = File.OpenRead(inputPath);
        var payload = await JsonSerializer.DeserializeAsync<PeopleSeedFile>(stream, JsonOptions.Instance, cancellationToken)
            ?? throw new InvalidOperationException("The people seed file is empty or invalid JSON.");

        foreach (var technicianSeed in payload.Technicians)
        {
            if (string.IsNullOrWhiteSpace(technicianSeed.Name) || string.IsNullOrWhiteSpace(technicianSeed.Phone))
            {
                throw new InvalidOperationException("Every technician entry requires non-empty name and phone values.");
            }

            var existing = await dbContext.Technicians.FirstOrDefaultAsync(x => x.Name == technicianSeed.Name, cancellationToken);
            if (existing is null)
            {
                dbContext.Technicians.Add(new Technician
                {
                    Id = technicianSeed.Id ?? Guid.NewGuid(),
                    Name = technicianSeed.Name.Trim(),
                    Phone = technicianSeed.Phone.Trim(),
                });
                continue;
            }

            existing.Phone = technicianSeed.Phone.Trim();
        }

        foreach (var customerSeed in payload.Customers)
        {
            if (string.IsNullOrWhiteSpace(customerSeed.Name) || string.IsNullOrWhiteSpace(customerSeed.Phone))
            {
                throw new InvalidOperationException("Every customer entry requires non-empty name and phone values.");
            }

            var existing = await dbContext.Customers.FirstOrDefaultAsync(x => x.Name == customerSeed.Name, cancellationToken);
            if (existing is null)
            {
                dbContext.Customers.Add(new Customer
                {
                    Id = customerSeed.Id ?? Guid.NewGuid(),
                    Name = customerSeed.Name.Trim(),
                    Phone = customerSeed.Phone.Trim(),
                });
                continue;
            }

            existing.Phone = customerSeed.Phone.Trim();
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    internal sealed record PeopleSeedFile(List<PersonSeed> Customers, List<PersonSeed> Technicians);

    internal sealed record PersonSeed(Guid? Id, string Name, string Phone);

    private static class JsonOptions
    {
        public static readonly JsonSerializerOptions Instance = new()
        {
            PropertyNameCaseInsensitive = true,
        };
    }
}
