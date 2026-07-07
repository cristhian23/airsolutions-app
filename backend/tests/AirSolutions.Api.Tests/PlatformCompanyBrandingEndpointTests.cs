using AirSolutions.Application.Contracts;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc.Testing;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace AirSolutions.Api.Tests;

public class PlatformCompanyBrandingEndpointTests : IClassFixture<TestApplicationFactory>
{
    private static readonly WebApplicationFactoryClientOptions ClientOptions = new()
    {
        AllowAutoRedirect = false,
        HandleCookies = true,
    };

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly TestApplicationFactory _factory;

    public PlatformCompanyBrandingEndpointTests(TestApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Platform_admin_can_upload_company_logo()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsPlatformAdminAsync(client);

        var companies = await GetCompaniesAsync(client);
        var airSolutions = companies.Single(x => x.Slug == "airsolutions");

        using var form = new MultipartFormDataContent();
        using var fileContent = new ByteArrayContent([1, 2, 3, 4]);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        form.Add(fileContent, "file", "logo.png");

        var response = await client.PostAsync($"/api/admin/companies/{airSolutions.CompanyId}/logo", form);
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.OK, body);
        var updated = JsonSerializer.Deserialize<PlatformCompanyResponse>(body, JsonOptions);
        updated.Should().NotBeNull();
        updated!.LogoUrl.Should().NotBeNull();
        updated.LogoUrl.Should().StartWith("https://example.test/storage/");
    }

    [Fact]
    public async Task Platform_admin_can_remove_company_logo()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsPlatformAdminAsync(client);

        var companies = await GetCompaniesAsync(client);
        var airSolutions = companies.Single(x => x.Slug == "airsolutions");

        using (var uploadForm = new MultipartFormDataContent())
        {
            using var fileContent = new ByteArrayContent([1, 2, 3, 4]);
            fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            uploadForm.Add(fileContent, "file", "logo.png");

            var uploadResponse = await client.PostAsync($"/api/admin/companies/{airSolutions.CompanyId}/logo", uploadForm);
            uploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await uploadResponse.Content.ReadAsStringAsync());
        }

        var deleteResponse = await client.DeleteAsync($"/api/admin/companies/{airSolutions.CompanyId}/logo");
        var deleteBody = await deleteResponse.Content.ReadAsStringAsync();

        deleteResponse.StatusCode.Should().Be(HttpStatusCode.OK, deleteBody);
        var updated = JsonSerializer.Deserialize<PlatformCompanyResponse>(deleteBody, JsonOptions);
        updated.Should().NotBeNull();
        updated!.LogoUrl.Should().BeNull();
    }

    private static async Task LoginAsPlatformAdminAsync(HttpClient client)
    {
        var loginResponse = await client.PostAsJsonAsync("/api/admin/auth/login", new PlatformAdminLoginRequest("platform-owner", "platform-secret"));
        var loginBody = await loginResponse.Content.ReadAsStringAsync();
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK, loginBody);
    }

    private static async Task<List<PlatformCompanyResponse>> GetCompaniesAsync(HttpClient client)
    {
        var response = await client.GetAsync("/api/admin/companies");
        var body = await response.Content.ReadAsStringAsync();
        response.StatusCode.Should().Be(HttpStatusCode.OK, body);
        return JsonSerializer.Deserialize<List<PlatformCompanyResponse>>(body, JsonOptions)!;
    }
}
