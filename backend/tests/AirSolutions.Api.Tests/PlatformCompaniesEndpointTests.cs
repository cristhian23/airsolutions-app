using AirSolutions.Application.Contracts;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace AirSolutions.Api.Tests;

public class PlatformCompaniesEndpointTests : IClassFixture<TestApplicationFactory>
{
    private static readonly WebApplicationFactoryClientOptions ClientOptions = new()
    {
        AllowAutoRedirect = false,
        HandleCookies = true,
    };

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly TestApplicationFactory _factory;

    public PlatformCompaniesEndpointTests(TestApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Platform_admin_can_create_company_with_first_admin()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsPlatformAdminAsync(client);

        var response = await client.PostAsJsonAsync("/api/admin/companies", new CreatePlatformCompanyRequest(
            "Clima Express",
            "clima-express",
            true,
            "admin-clima",
            "clave1234"));
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.Created, body);
        var created = JsonSerializer.Deserialize<PlatformCompanyResponse>(body, JsonOptions);

        created.Should().NotBeNull();
        created!.Slug.Should().Be("clima-express");
        created.FirstAdminUsername.Should().Be("admin-clima");
    }

    [Fact]
    public async Task Platform_admin_can_toggle_company_status()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsPlatformAdminAsync(client);

        var companiesResponse = await client.GetAsync("/api/admin/companies");
        var companiesBody = await companiesResponse.Content.ReadAsStringAsync();
        companiesResponse.StatusCode.Should().Be(HttpStatusCode.OK, companiesBody);
        var companies = JsonSerializer.Deserialize<List<PlatformCompanyResponse>>(companiesBody, JsonOptions);
        var airSolutions = companies!.Single(x => x.Slug == "airsolutions");

        var patchResponse = await client.PatchAsJsonAsync($"/api/admin/companies/{airSolutions.CompanyId}/status", new SetPlatformCompanyStatusRequest(false));
        var patchBody = await patchResponse.Content.ReadAsStringAsync();
        patchResponse.StatusCode.Should().Be(HttpStatusCode.OK, patchBody);
        var updated = JsonSerializer.Deserialize<PlatformCompanyResponse>(patchBody, JsonOptions);

        updated.Should().NotBeNull();
        updated!.IsActive.Should().BeFalse();

        var restoreResponse = await client.PatchAsJsonAsync($"/api/admin/companies/{airSolutions.CompanyId}/status", new SetPlatformCompanyStatusRequest(true));
        restoreResponse.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Platform_admin_can_update_company_name_and_slug()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsPlatformAdminAsync(client);

        var companiesResponse = await client.GetAsync("/api/admin/companies");
        var companiesBody = await companiesResponse.Content.ReadAsStringAsync();
        companiesResponse.StatusCode.Should().Be(HttpStatusCode.OK, companiesBody);
        var companies = JsonSerializer.Deserialize<List<PlatformCompanyResponse>>(companiesBody, JsonOptions);
        var airSolutions = companies!.Single(x => x.Slug == "airsolutions");

        var updateResponse = await client.PutAsJsonAsync(
            $"/api/admin/companies/{airSolutions.CompanyId}",
            new UpdatePlatformCompanyRequest("AirSolutions Editada", "airsolutions-editada", "#112233", "#445566"));
        var updateBody = await updateResponse.Content.ReadAsStringAsync();

        updateResponse.StatusCode.Should().Be(HttpStatusCode.OK, updateBody);
        var updated = JsonSerializer.Deserialize<PlatformCompanyResponse>(updateBody, JsonOptions);
        updated.Should().NotBeNull();
        updated!.Name.Should().Be("AirSolutions Editada");
        updated.Slug.Should().Be("airsolutions-editada");
        updated.PrimaryColor.Should().Be("#112233");
        updated.SecondaryColor.Should().Be("#445566");

        var restoreResponse = await client.PutAsJsonAsync(
            $"/api/admin/companies/{airSolutions.CompanyId}",
            new UpdatePlatformCompanyRequest("AirSolutions", "airsolutions", null, null));
        restoreResponse.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Platform_admin_cannot_update_company_to_duplicate_slug()
    {
        var uniqueSuffix = Guid.NewGuid().ToString("N")[..8];
        var duplicateSlug = $"clima-express-{uniqueSuffix}";
        var duplicateName = $"Clima Express {uniqueSuffix}";
        var duplicateAdmin = $"admin-clima-{uniqueSuffix}";

        var client = _factory.CreateClient(ClientOptions);
        await LoginAsPlatformAdminAsync(client);

        var createResponse = await client.PostAsJsonAsync("/api/admin/companies", new CreatePlatformCompanyRequest(
            duplicateName,
            duplicateSlug,
            true,
            duplicateAdmin,
            "clave1234"));
        createResponse.StatusCode.Should().Be(HttpStatusCode.Created, await createResponse.Content.ReadAsStringAsync());

        var companiesResponse = await client.GetAsync("/api/admin/companies");
        var companies = JsonSerializer.Deserialize<List<PlatformCompanyResponse>>(await companiesResponse.Content.ReadAsStringAsync(), JsonOptions)!;
        var airSolutions = companies.Single(x => x.Slug == "airsolutions");

        var updateResponse = await client.PutAsJsonAsync(
            $"/api/admin/companies/{airSolutions.CompanyId}",
            new UpdatePlatformCompanyRequest("AirSolutions", duplicateSlug, null, null));

        updateResponse.StatusCode.Should().Be(HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task Platform_admin_can_update_company_branding_colors()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsPlatformAdminAsync(client);

        var companiesResponse = await client.GetAsync("/api/admin/companies");
        var companies = JsonSerializer.Deserialize<List<PlatformCompanyResponse>>(await companiesResponse.Content.ReadAsStringAsync(), JsonOptions)!;
        var airSolutions = companies.Single(x => x.Slug == "airsolutions");

        var updateResponse = await client.PutAsJsonAsync(
            $"/api/admin/companies/{airSolutions.CompanyId}",
            new UpdatePlatformCompanyRequest("AirSolutions", "airsolutions", "#1553A0", "#5A9FD6"));
        var updateBody = await updateResponse.Content.ReadAsStringAsync();

        updateResponse.StatusCode.Should().Be(HttpStatusCode.OK, updateBody);
        var updated = JsonSerializer.Deserialize<PlatformCompanyResponse>(updateBody, JsonOptions);
        updated.Should().NotBeNull();
        updated!.PrimaryColor.Should().Be("#1553a0");
        updated.SecondaryColor.Should().Be("#5a9fd6");
    }

    [Fact]
    public async Task Platform_admin_can_deactivate_company_admin()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsPlatformAdminAsync(client);

        var companiesResponse = await client.GetAsync("/api/admin/companies");
        var companies = JsonSerializer.Deserialize<List<PlatformCompanyResponse>>(await companiesResponse.Content.ReadAsStringAsync(), JsonOptions)!;
        var airSolutions = companies.Single(x => x.Slug == "airsolutions");

        var adminsResponse = await client.GetAsync($"/api/admin/companies/{airSolutions.CompanyId}/admins");
        var admins = JsonSerializer.Deserialize<List<PlatformCompanyAdminResponse>>(await adminsResponse.Content.ReadAsStringAsync(), JsonOptions)!;
        var primaryAdmin = admins.Single(x => x.Username == "admin");

        var patchResponse = await client.PatchAsJsonAsync($"/api/admin/companies/{airSolutions.CompanyId}/admins/{primaryAdmin.UserId}/status", new SetCompanyUserStatusRequest(false));
        var body = await patchResponse.Content.ReadAsStringAsync();
        patchResponse.StatusCode.Should().Be(HttpStatusCode.OK, body);
        var updated = JsonSerializer.Deserialize<PlatformCompanyAdminResponse>(body, JsonOptions);
        updated!.IsActive.Should().BeFalse();

        var restoreResponse = await client.PatchAsJsonAsync($"/api/admin/companies/{airSolutions.CompanyId}/admins/{primaryAdmin.UserId}/status", new SetCompanyUserStatusRequest(true));
        restoreResponse.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Normal_company_admin_cannot_access_platform_companies_api()
    {
        using (var scope = _factory.Services.CreateScope())
        {
            var dbContext = scope.ServiceProvider.GetRequiredService<Infrastructure.Persistence.AirSolutionsDbContext>();
            var airSolutions = await dbContext.Companies.SingleAsync(x => x.Slug == "airsolutions");
            airSolutions.IsActive = true;
            await dbContext.SaveChangesAsync();
        }

        var client = _factory.CreateClient(ClientOptions);

        var loginResponse = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("airsolutions", "admin", "admin1234"));
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        var response = await client.GetAsync("/api/admin/companies");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    private static async Task LoginAsPlatformAdminAsync(HttpClient client)
    {
        var loginResponse = await client.PostAsJsonAsync("/api/admin/auth/login", new PlatformAdminLoginRequest("platform-owner", "platform-secret"));
        var loginBody = await loginResponse.Content.ReadAsStringAsync();
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK, loginBody);
    }
}
