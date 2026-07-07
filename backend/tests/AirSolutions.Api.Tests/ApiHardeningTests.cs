using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc.Testing;

namespace AirSolutions.Api.Tests;

public class ApiHardeningTests : IClassFixture<TestApplicationFactory>
{
    private readonly TestApplicationFactory _factory;

    public ApiHardeningTests(TestApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Unhandled_exceptions_are_returned_as_problem_details()
    {
        var client = _factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.GetAsync("/api/testing/throw");
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.InternalServerError);
        response.Content.Headers.ContentType?.MediaType.Should().Be("application/problem+json");
        body.Should().Contain("traceId");
        body.Should().Contain("An unexpected error occurred.");
    }

    [Fact]
    public async Task Login_endpoint_is_rate_limited()
    {
        var client = _factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-RateLimit-Key", Guid.NewGuid().ToString("N"));

        for (var attempt = 0; attempt < 5; attempt++)
        {
            var response = await client.PostAsJsonAsync("/api/auth/login", new { companySlug = "airsolutions", username = "admin", password = "wrong-password" });
            response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        }

        var rejectedResponse = await client.PostAsJsonAsync("/api/auth/login", new { companySlug = "airsolutions", username = "admin", password = "wrong-password" });
        var rejectedBody = await rejectedResponse.Content.ReadAsStringAsync();

        rejectedResponse.StatusCode.Should().Be(HttpStatusCode.TooManyRequests, rejectedBody);
        rejectedResponse.Content.Headers.ContentType?.MediaType.Should().Be("application/problem+json");
    }
}
