using AirSolutions.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace AirSolutions.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("AirSolutionsDb");

        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                "Missing required configuration 'ConnectionStrings:AirSolutionsDb'. Set it via the ConnectionStrings__AirSolutionsDb environment variable or .NET user secrets.");
        }

        services.AddDbContext<AirSolutionsDbContext>(options => options.UseNpgsql(connectionString));

        return services;
    }
}
