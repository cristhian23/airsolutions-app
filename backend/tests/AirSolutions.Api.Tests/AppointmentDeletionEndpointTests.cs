using AirSolutions.Application.Contracts;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc.Testing;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace AirSolutions.Api.Tests;

public class AppointmentDeletionEndpointTests : IClassFixture<TestApplicationFactory>
{
    private static readonly Guid LuisMenaId = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private static readonly Guid PamelaMarteId = Guid.Parse("aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1");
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

    public AppointmentDeletionEndpointTests(TestApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Technician_cannot_delete_appointment()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsTechnicianAsync(client);

        var response = await client.DeleteAsync("/api/appointments/bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbb1");

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Admin_can_delete_scheduled_appointment_and_it_404s_after()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);

        var deleteResponse = await client.DeleteAsync("/api/appointments/bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbb1");
        var getResponse = await client.GetAsync("/api/appointments/bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbb1");

        deleteResponse.StatusCode.Should().Be(HttpStatusCode.NoContent);
        getResponse.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Deleting_appointment_unlinks_related_notifications()
    {
        var adminClient = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(adminClient);

        var createResponse = await adminClient.PostAsJsonAsync("/api/appointments", new CreateAppointmentRequest(
            PamelaMarteId,
            LuisMenaId,
            DateTimeOffset.UtcNow.AddDays(1),
            [Domain.Enums.ServiceType.Mantenimiento],
            Domain.Enums.AppointmentPriority.Normal,
            "Av. Prueba 123",
            "Servicio de prueba",
            null,
            Domain.Enums.AppointmentStatus.Pendiente));
        var createBody = await createResponse.Content.ReadAsStringAsync();
        createResponse.StatusCode.Should().Be(HttpStatusCode.Created, createBody);
        var created = JsonSerializer.Deserialize<AppointmentDetailResponse>(createBody, JsonOptions);
        created.Should().NotBeNull();

        var technicianClient = _factory.CreateClient(ClientOptions);
        await LoginAsTechnicianAsync(technicianClient);

        var beforeNotificationsResponse = await technicianClient.GetAsync("/api/notifications");
        var beforeNotificationsBody = await beforeNotificationsResponse.Content.ReadAsStringAsync();
        beforeNotificationsResponse.StatusCode.Should().Be(HttpStatusCode.OK, beforeNotificationsBody);
        var beforeNotifications = JsonSerializer.Deserialize<List<NotificationResponse>>(beforeNotificationsBody, JsonOptions);
        beforeNotifications.Should().NotBeNull();
        beforeNotifications!.Should().Contain(x => x.AppointmentId == created!.Appointment.Id);

        var deleteResponse = await adminClient.DeleteAsync($"/api/appointments/{created!.Appointment.Id}");
        deleteResponse.StatusCode.Should().Be(HttpStatusCode.NoContent);

        var afterNotificationsResponse = await technicianClient.GetAsync("/api/notifications");
        var afterNotificationsBody = await afterNotificationsResponse.Content.ReadAsStringAsync();
        afterNotificationsResponse.StatusCode.Should().Be(HttpStatusCode.OK, afterNotificationsBody);
        var afterNotifications = JsonSerializer.Deserialize<List<NotificationResponse>>(afterNotificationsBody, JsonOptions);
        afterNotifications.Should().NotBeNull();
        afterNotifications!.Should().Contain(x => x.AppointmentId == null && x.Title == "Nuevo trabajo asignado");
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
}
