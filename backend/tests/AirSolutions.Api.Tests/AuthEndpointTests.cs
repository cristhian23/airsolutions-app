using AirSolutions.Application.Contracts;
using AirSolutions.Domain.Enums;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc.Testing;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace AirSolutions.Api.Tests;

public class AuthEndpointTests : IClassFixture<TestApplicationFactory>
{
    private static readonly Guid LuisMenaId = Guid.Parse("11111111-1111-1111-1111-111111111111");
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

    public AuthEndpointTests(TestApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Anonymous_user_cannot_access_protected_appointments_endpoint()
    {
        var client = _factory.CreateClient(ClientOptions);

        var response = await client.GetAsync("/api/appointments");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Login_me_and_logout_use_cookie_authentication()
    {
        var client = _factory.CreateClient(ClientOptions);

        var loginResponse = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("admin", "admin1234"));
        var loginBody = await loginResponse.Content.ReadAsStringAsync();
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK, loginBody);
        var me = JsonSerializer.Deserialize<AuthMeResponse>(loginBody, JsonOptions);

        var meAfterLoginResponse = await client.GetAsync("/api/auth/me");
        var meAfterLoginBody = await meAfterLoginResponse.Content.ReadAsStringAsync();
        meAfterLoginResponse.StatusCode.Should().Be(HttpStatusCode.OK, meAfterLoginBody);
        var meAfterLogin = JsonSerializer.Deserialize<AuthMeResponse>(meAfterLoginBody, JsonOptions);

        var logoutResponse = await client.PostAsync("/api/auth/logout", content: null);
        var meAfterLogoutResponse = await client.GetAsync("/api/auth/me");

        me.Should().NotBeNull();
        me!.Username.Should().Be("admin");
        me.ActualRole.Should().Be(UserRole.Admin);
        me.EffectiveRole.Should().Be(UserRole.Admin);

        meAfterLoginResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        meAfterLogin.Should().NotBeNull();
        meAfterLogin!.Username.Should().Be("admin");

        logoutResponse.StatusCode.Should().Be(HttpStatusCode.NoContent);
        meAfterLogoutResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Login_username_match_is_case_insensitive()
    {
        var client = _factory.CreateClient(ClientOptions);

        var loginResponse = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("  AdMiN  ", "admin1234"));
        var loginBody = await loginResponse.Content.ReadAsStringAsync();
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK, loginBody);
        var me = JsonSerializer.Deserialize<AuthMeResponse>(loginBody, JsonOptions);

        me.Should().NotBeNull();
        me!.Username.Should().Be("admin");
        me.ActualRole.Should().Be(UserRole.Admin);
        me.EffectiveRole.Should().Be(UserRole.Admin);
    }

    [Fact]
    public async Task Technician_only_sees_their_own_appointments()
    {
        var client = _factory.CreateClient(ClientOptions);

        var loginResponse = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("tecnico", "tec1234"));
        var loginBody = await loginResponse.Content.ReadAsStringAsync();
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK, loginBody);
        var appointmentsResponse = await client.GetAsync("/api/appointments");
        var appointmentsBody = await appointmentsResponse.Content.ReadAsStringAsync();
        appointmentsResponse.StatusCode.Should().Be(HttpStatusCode.OK, appointmentsBody);
        var appointments = JsonSerializer.Deserialize<List<AppointmentResponse>>(appointmentsBody, JsonOptions);

        appointments.Should().NotBeNullOrEmpty();
        appointments!.Should().OnlyContain(x => x.TechnicianId == LuisMenaId);
    }

    [Fact]
    public async Task Admin_can_view_as_technician_and_is_scoped_by_technician_id()
    {
        var client = _factory.CreateClient(ClientOptions);

        var loginResponse = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("admin", "admin1234"));
        var loginBody = await loginResponse.Content.ReadAsStringAsync();
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK, loginBody);
        var viewAsResponse = await client.PostAsJsonAsync("/api/auth/view-as-technician", new ViewAsTechnicianRequest(LuisMenaId));
        var viewAsBody = await viewAsResponse.Content.ReadAsStringAsync();
        viewAsResponse.StatusCode.Should().Be(HttpStatusCode.OK, viewAsBody);
        var me = JsonSerializer.Deserialize<AuthMeResponse>(viewAsBody, JsonOptions);
        var appointmentsResponse = await client.GetAsync("/api/appointments");
        var appointmentsBody = await appointmentsResponse.Content.ReadAsStringAsync();
        appointmentsResponse.StatusCode.Should().Be(HttpStatusCode.OK, appointmentsBody);
        var appointments = JsonSerializer.Deserialize<List<AppointmentResponse>>(appointmentsBody, JsonOptions);
        var clearResponse = await client.DeleteAsync("/api/auth/view-as-technician");

        me.Should().NotBeNull();
        me!.ActualRole.Should().Be(UserRole.Admin);
        me.EffectiveRole.Should().Be(UserRole.Technician);
        me.TechnicianId.Should().Be(LuisMenaId);
        me.IsViewingAsTechnician.Should().BeTrue();

        appointments.Should().NotBeNullOrEmpty();
        appointments!.Should().OnlyContain(x => x.TechnicianId == LuisMenaId);

        clearResponse.StatusCode.Should().Be(HttpStatusCode.OK);
    }
}
