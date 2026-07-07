using AirSolutions.Infrastructure.Persistence;
using AirSolutions.Infrastructure.Storage;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace AirSolutions.Api.Tests;

public sealed class TestApplicationFactory : WebApplicationFactory<Program>
{
    private readonly string _databaseName = $"airsolutions-api-tests-{Guid.NewGuid()}";

    public TestApplicationFactory()
    {
        Environment.SetEnvironmentVariable(
            "ConnectionStrings__AirSolutionsDb",
            "Host=localhost;Port=5432;Database=airsolutions-tests;Username=test;Password=test");
        Environment.SetEnvironmentVariable("SeedData__Enabled", "true");
        Environment.SetEnvironmentVariable("AIRSOLUTIONS_PLATFORM_ADMIN_USERNAME", "platform-owner");
        Environment.SetEnvironmentVariable("AIRSOLUTIONS_PLATFORM_ADMIN_PASSWORD", "platform-secret");
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<AirSolutionsDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<AirSolutionsDbContext>>();
            services.RemoveAll<AirSolutionsDbContext>();
            services.RemoveAll<IAppointmentEvidenceStorage>();
            services.RemoveAll<ICompanyLogoStorage>();
            services.AddDbContext<AirSolutionsDbContext>(options => options.UseInMemoryDatabase(_databaseName));
            services.AddSingleton<IAppointmentEvidenceStorage, FakeAppointmentEvidenceStorage>();
            services.AddSingleton<ICompanyLogoStorage, FakeAppointmentEvidenceStorage>();

            using var serviceProvider = services.BuildServiceProvider();
            using var scope = serviceProvider.CreateScope();
            var dbContext = scope.ServiceProvider.GetRequiredService<AirSolutionsDbContext>();
            DevelopmentDataSeeder.SeedAsync(dbContext, enabled: true).GetAwaiter().GetResult();
        });
    }
}
