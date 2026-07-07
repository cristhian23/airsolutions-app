using AirSolutions.Application.Contracts;
using AirSolutions.Domain.Entities;
using AirSolutions.Domain.Enums;
using AirSolutions.Infrastructure.Persistence;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace AirSolutions.Api.Tests;

public class CompanyUsersEndpointTests : IClassFixture<TestApplicationFactory>
{
    private static readonly WebApplicationFactoryClientOptions ClientOptions = new()
    {
        AllowAutoRedirect = false,
        HandleCookies = true,
    };

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly TestApplicationFactory _factory;

    public CompanyUsersEndpointTests(TestApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Admin_only_sees_users_from_the_current_company()
    {
        await SeedOtherCompanyAdminAsync();

        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);

        var response = await client.GetAsync("/api/company-users");
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.OK, body);
        var users = JsonSerializer.Deserialize<List<CompanyUserResponse>>(body, JsonOptions);

        users.Should().NotBeNull();
        users!.Should().Contain(x => x.Username == "admin");
        users.Should().Contain(x => x.Username == "tecnico");
        users.Should().NotContain(x => x.Username == "admin-otra-company");
    }

    [Fact]
    public async Task Admin_can_create_a_same_company_technician_user()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);

        var response = await client.PostAsJsonAsync("/api/company-users", new CreateCompanyUserRequest(
            UserRole.Technician,
            "tecnico-nuevo",
            "clave1234",
            "Pedro Gómez",
            "809-555-0199"));
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.Created, body);
        var created = JsonSerializer.Deserialize<CompanyUserResponse>(body, JsonOptions);

        created.Should().NotBeNull();
        created!.Role.Should().Be(UserRole.Technician);
        created.Username.Should().Be("tecnico-nuevo");
        created.IsActive.Should().BeTrue();
        created.IsCompanyPrimaryAdmin.Should().BeFalse();
        created.TechnicianName.Should().Be("Pedro Gómez");
        created.TechnicianPhone.Should().Be("809-555-0199");

        using var scope = _factory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AirSolutionsDbContext>();
        var persistedUser = await dbContext.Users.Include(x => x.Technician).SingleAsync(x => x.Username == "tecnico-nuevo");
        persistedUser.CompanyId.Should().Be((await dbContext.Companies.SingleAsync(x => x.Slug == "airsolutions")).Id);
        persistedUser.Technician.Should().NotBeNull();
        persistedUser.Technician!.CompanyId.Should().Be(persistedUser.CompanyId);
        persistedUser.Technician.CreatedBy.Should().Be("admin");
        persistedUser.Technician.CreatedAt.Should().NotBe(default);
    }

    [Fact]
    public async Task Primary_admin_can_reset_same_company_technician_password()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);

        var usersResponse = await client.GetAsync("/api/company-users");
        var users = JsonSerializer.Deserialize<List<CompanyUserResponse>>(await usersResponse.Content.ReadAsStringAsync(), JsonOptions)!;
        var technicianUser = users.Single(x => x.Username == "tecnico");

        var resetResponse = await client.PostAsJsonAsync($"/api/company-users/{technicianUser.UserId}/reset-password", new ResetCompanyUserPasswordRequest("tec9999"));
        resetResponse.StatusCode.Should().Be(HttpStatusCode.NoContent);

        await client.PostAsync("/api/auth/logout", content: null);

        var oldLogin = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("airsolutions", "tecnico", "tec1234"));
        oldLogin.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var newLogin = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("airsolutions", "tecnico", "tec9999"));
        newLogin.StatusCode.Should().Be(HttpStatusCode.OK);

        using var scope = _factory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AirSolutionsDbContext>();
        var technician = await dbContext.Users.SingleAsync(x => x.Username == "tecnico");
        technician.PasswordHash = new Microsoft.AspNetCore.Identity.PasswordHasher<UserAccount>().HashPassword(technician, "tec1234");
        technician.PasswordChangedAt = DateTimeOffset.UtcNow;
        technician.AuthVersion = Guid.NewGuid().ToString("N");
        await dbContext.SaveChangesAsync();
    }

    [Fact]
    public async Task Admin_can_update_same_company_technician_without_changing_password()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);

        var usersResponse = await client.GetAsync("/api/company-users");
        var users = JsonSerializer.Deserialize<List<CompanyUserResponse>>(await usersResponse.Content.ReadAsStringAsync(), JsonOptions)!;
        var technicianUser = users.Single(x => x.Username == "tecnico");

        var updateResponse = await client.PutAsJsonAsync(
            $"/api/company-users/{technicianUser.UserId}",
            new UpdateCompanyUserRequest("tecnico-editado", "Jer Técnico Editado", "809-555-0111"));
        var body = await updateResponse.Content.ReadAsStringAsync();

        updateResponse.StatusCode.Should().Be(HttpStatusCode.OK, body);
        var updated = JsonSerializer.Deserialize<CompanyUserResponse>(body, JsonOptions);
        updated.Should().NotBeNull();
        updated!.Username.Should().Be("tecnico-editado");
        updated.TechnicianName.Should().Be("Jer Técnico Editado");
        updated.TechnicianPhone.Should().Be("809-555-0111");
        updated.Role.Should().Be(UserRole.Technician);

        await client.PostAsync("/api/auth/logout", content: null);

        var oldLogin = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("airsolutions", "tecnico", "tec1234"));
        oldLogin.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var newLogin = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("airsolutions", "tecnico-editado", "tec1234"));
        var loginBody = await newLogin.Content.ReadAsStringAsync();
        newLogin.StatusCode.Should().Be(HttpStatusCode.OK, loginBody);

        using var scope = _factory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AirSolutionsDbContext>();
        var persistedUser = await dbContext.Users.Include(x => x.Technician).SingleAsync(x => x.Id == technicianUser.UserId);
        persistedUser.Username.Should().Be("tecnico-editado");
        persistedUser.Technician.Should().NotBeNull();
        persistedUser.Technician!.Name.Should().Be("Jer Técnico Editado");
        persistedUser.Technician.Phone.Should().Be("809-555-0111");

        persistedUser.Username = "tecnico";
        persistedUser.Technician.Name = "Jer Pascual";
        persistedUser.Technician.Phone = "809-555-0102";
        await dbContext.SaveChangesAsync();
    }

    [Fact]
    public async Task Primary_admin_can_deactivate_same_company_technician()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);

        var usersResponse = await client.GetAsync("/api/company-users");
        var users = JsonSerializer.Deserialize<List<CompanyUserResponse>>(await usersResponse.Content.ReadAsStringAsync(), JsonOptions)!;
        var technicianUser = users.Single(x => x.Username == "tecnico");

        var deactivateResponse = await client.PatchAsJsonAsync($"/api/company-users/{technicianUser.UserId}/status", new SetCompanyUserStatusRequest(false));
        var body = await deactivateResponse.Content.ReadAsStringAsync();
        deactivateResponse.StatusCode.Should().Be(HttpStatusCode.OK, body);
        var updated = JsonSerializer.Deserialize<CompanyUserResponse>(body, JsonOptions);
        updated!.IsActive.Should().BeFalse();

        await client.PostAsync("/api/auth/logout", content: null);

        var loginResponse = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("airsolutions", "tecnico", "tec1234"));
        loginResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        using var scope = _factory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AirSolutionsDbContext>();
        var technician = await dbContext.Users.SingleAsync(x => x.Username == "tecnico");
        technician.IsActive = true;
        technician.AuthVersion = Guid.NewGuid().ToString("N");
        await dbContext.SaveChangesAsync();
    }

    [Fact]
    public async Task Non_primary_admin_cannot_deactivate_other_same_company_admin()
    {
        await SeedSecondaryAdminAsync();

        var client = _factory.CreateClient(ClientOptions);
        await LoginAsSecondaryAdminAsync(client);

        using var scope = _factory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AirSolutionsDbContext>();
        var primaryAdmin = await dbContext.Users.SingleAsync(x => x.Username == "admin");

        var response = await client.PatchAsJsonAsync($"/api/company-users/{primaryAdmin.Id}/status", new SetCompanyUserStatusRequest(false));

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Non_primary_admin_cannot_create_other_admins()
    {
        await SeedSecondaryAdminAsync();

        var client = _factory.CreateClient(ClientOptions);
        await LoginAsSecondaryAdminAsync(client);

        var response = await client.PostAsJsonAsync("/api/company-users", new CreateCompanyUserRequest(
            UserRole.Admin,
            "admin-nuevo",
            "clave1234",
            null,
            null));

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Admin_cannot_update_own_account_from_company_users_endpoint()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);

        using var scope = _factory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AirSolutionsDbContext>();
        var admin = await dbContext.Users.SingleAsync(x => x.Username == "admin");

        var response = await client.PutAsJsonAsync(
            $"/api/company-users/{admin.Id}",
            new UpdateCompanyUserRequest("admin-editado", string.Empty, string.Empty));
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest, body);
    }

    [Fact]
    public async Task Technician_cannot_access_company_user_management()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsTechnicianAsync(client);

        var response = await client.GetAsync("/api/company-users");

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    private async Task SeedOtherCompanyAdminAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AirSolutionsDbContext>();

        if (await dbContext.Companies.AnyAsync(x => x.Slug == "otra-company"))
        {
            return;
        }

        var company = new Company
        {
            Id = Guid.NewGuid(),
            Name = "Otra Company",
            Slug = "otra-company",
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
        };

        var admin = new UserAccount
        {
            Id = Guid.NewGuid(),
            CompanyId = company.Id,
            Username = "admin-otra-company",
            Role = UserRole.Admin,
            PasswordHash = "hash-placeholder",
        };

        dbContext.Companies.Add(company);
        dbContext.Users.Add(admin);
        await dbContext.SaveChangesAsync();
    }

    private async Task SeedSecondaryAdminAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AirSolutionsDbContext>();

        if (await dbContext.Users.AnyAsync(x => x.Username == "admin-secundario"))
        {
            return;
        }

        var companyId = await dbContext.Companies.Where(x => x.Slug == "airsolutions").Select(x => x.Id).SingleAsync();
        var user = new UserAccount
        {
            Id = Guid.NewGuid(),
            CompanyId = companyId,
            Username = "admin-secundario",
            Role = UserRole.Admin,
            IsActive = true,
            IsCompanyPrimaryAdmin = false,
            AuthVersion = Guid.NewGuid().ToString("N"),
            PasswordChangedAt = DateTimeOffset.UtcNow,
        };
        user.PasswordHash = new Microsoft.AspNetCore.Identity.PasswordHasher<UserAccount>().HashPassword(user, "adminsec123");

        dbContext.Users.Add(user);
        await dbContext.SaveChangesAsync();
    }

    private static async Task LoginAsAdminAsync(HttpClient client)
    {
        var loginResponse = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("airsolutions", "admin", "admin1234"));
        var loginBody = await loginResponse.Content.ReadAsStringAsync();
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK, loginBody);
    }

    private static async Task LoginAsTechnicianAsync(HttpClient client)
    {
        var loginResponse = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("airsolutions", "tecnico", "tec1234"));
        var loginBody = await loginResponse.Content.ReadAsStringAsync();
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK, loginBody);
    }

    private static async Task LoginAsSecondaryAdminAsync(HttpClient client)
    {
        var loginResponse = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("airsolutions", "admin-secundario", "adminsec123"));
        var loginBody = await loginResponse.Content.ReadAsStringAsync();
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK, loginBody);
    }
}
