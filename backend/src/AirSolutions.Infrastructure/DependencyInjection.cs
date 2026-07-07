using AirSolutions.Infrastructure.Persistence;
using AirSolutions.Infrastructure.Storage;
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
        services.Configure<SupabaseEvidenceStorageOptions>(options =>
        {
            options.Url = configuration["SUPABASE_URL"] ?? configuration["Supabase:Url"];
            options.ServiceRoleKey = configuration["SUPABASE_SERVICE_ROLE_KEY"] ?? configuration["Supabase:ServiceRoleKey"];
            options.BucketName = configuration["SUPABASE_BUCKET_SERVICE_EVIDENCE"] ?? configuration["Supabase:BucketName"];
        });
        services.AddHttpClient<IAppointmentEvidenceStorage, SupabaseAppointmentEvidenceStorage>();
        services.AddHttpClient<ICompanyLogoStorage, SupabaseAppointmentEvidenceStorage>();

        return services;
    }
}
