using AirSolutions.Application.Contracts;
using AirSolutions.Domain.Enums;
using AirSolutions.Infrastructure.Persistence;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace AirSolutions.Api.Tests;

public class AppointmentEvidenceEndpointTests : IClassFixture<TestApplicationFactory>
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

    public AppointmentEvidenceEndpointTests(TestApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Technician_cannot_move_service_to_working_without_start_evidence()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        var appointmentId = await CreateAppointmentForLuisAsync(client);
        await LoginAsTechnicianAsync(client);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Confirmado);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.EnCamino);

        var response = await client.PostAsJsonAsync($"/api/appointments/{appointmentId}/status", new ChangeAppointmentStatusRequest(AppointmentStatus.Trabajando));
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest, body);
        body.Should().Contain("foto de inicio");
    }

    [Fact]
    public async Task Technician_can_upload_start_evidence_and_then_move_service_to_working()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        var appointmentId = await CreateAppointmentForLuisAsync(client);
        await LoginAsTechnicianAsync(client);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Confirmado);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.EnCamino);

        var uploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("start", "inicio-1.webp"));
        var uploadBody = await uploadResponse.Content.ReadAsStringAsync();
        uploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, uploadBody);
        var summary = JsonSerializer.Deserialize<AppointmentEvidenceSummaryResponse>(uploadBody, JsonOptions);
        summary.Should().NotBeNull();
        summary!.StartCount.Should().Be(1);

        var statusResponse = await client.PostAsJsonAsync($"/api/appointments/{appointmentId}/status", new ChangeAppointmentStatusRequest(AppointmentStatus.Trabajando));
        var statusBody = await statusResponse.Content.ReadAsStringAsync();
        statusResponse.StatusCode.Should().Be(HttpStatusCode.NoContent, statusBody);

        var detailResponse = await client.GetAsync($"/api/appointments/{appointmentId}");
        var detailBody = await detailResponse.Content.ReadAsStringAsync();
        detailResponse.StatusCode.Should().Be(HttpStatusCode.OK, detailBody);
        var detail = JsonSerializer.Deserialize<AppointmentDetailResponse>(detailBody, JsonOptions);
        detail.Should().NotBeNull();
        detail!.EvidenceSummary.StartCount.Should().Be(1);
        detail.Appointment.Status.Should().Be(AppointmentStatus.Trabajando);
    }

    [Fact]
    public async Task Technician_cannot_move_service_to_en_camino_without_location()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        var appointmentId = await CreateAppointmentForLuisAsync(client);
        await LoginAsTechnicianAsync(client);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Confirmado);

        var response = await client.PostAsJsonAsync($"/api/appointments/{appointmentId}/status", new ChangeAppointmentStatusRequest(AppointmentStatus.EnCamino));
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest, body);
        body.Should().Contain("ubicación");
    }

    [Fact]
    public async Task Technician_can_move_service_to_en_camino_with_location_and_updates_last_known_position()
    {
        const decimal latitude = 18.486058m;
        const decimal longitude = -69.931212m;

        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        var appointmentId = await CreateAppointmentForLuisAsync(client);
        await LoginAsTechnicianAsync(client);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Confirmado);

        var response = await client.PostAsJsonAsync(
            $"/api/appointments/{appointmentId}/status",
            new ChangeAppointmentStatusRequest(AppointmentStatus.EnCamino, new TechnicianLocationRequest(latitude, longitude)));
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.NoContent, body);

        using var scope = _factory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AirSolutionsDbContext>();
        var technician = await dbContext.Technicians.FirstAsync(x => x.Id == LuisMenaId);
        technician.LastKnownLatitude.Should().Be(latitude);
        technician.LastKnownLongitude.Should().Be(longitude);
        technician.LastKnownLocationCapturedAt.Should().NotBeNull();
    }

    [Fact]
    public async Task Technician_needs_completed_evidence_before_completing_and_gallery_loads_signed_urls()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        var appointmentId = await CreateAppointmentForLuisAsync(client);
        await LoginAsTechnicianAsync(client);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Confirmado);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.EnCamino);

        var startUploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("start", "inicio-1.webp"));
        startUploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await startUploadResponse.Content.ReadAsStringAsync());

        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Trabajando);

        var completeWithoutEvidenceResponse = await client.PostAsJsonAsync($"/api/appointments/{appointmentId}/status", new ChangeAppointmentStatusRequest(AppointmentStatus.Completado));
        var completeWithoutEvidenceBody = await completeWithoutEvidenceResponse.Content.ReadAsStringAsync();
        completeWithoutEvidenceResponse.StatusCode.Should().Be(HttpStatusCode.BadRequest, completeWithoutEvidenceBody);
        completeWithoutEvidenceBody.Should().Contain("foto final");

        var completedUploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("completed", "final-1.webp"));
        completedUploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await completedUploadResponse.Content.ReadAsStringAsync());

        var galleryResponse = await client.GetAsync($"/api/appointments/{appointmentId}/evidences");
        var galleryBody = await galleryResponse.Content.ReadAsStringAsync();
        galleryResponse.StatusCode.Should().Be(HttpStatusCode.OK, galleryBody);
        var gallery = JsonSerializer.Deserialize<AppointmentEvidenceGalleryResponse>(galleryBody, JsonOptions);
        gallery.Should().NotBeNull();
        gallery!.Start.Should().ContainSingle();
        gallery.Completed.Should().ContainSingle();
        gallery.Start[0].FileUrl.Should().StartWith("https://example.test/storage/");
        gallery.Completed[0].FileUrl.Should().StartWith("https://example.test/storage/");

        var completeResponse = await client.PostAsJsonAsync(
            $"/api/appointments/{appointmentId}/status",
            new ChangeAppointmentStatusRequest(
                AppointmentStatus.Completado,
                null,
                new AppointmentCompletionRequest(
                    CompletionReceiverRelationship.Cliente,
                    "Pamela Marte",
                    null,
                    CompletionWithoutSignatureReason.ClienteNoQuisoFirmar,
                    null)));
        var completeBody = await completeResponse.Content.ReadAsStringAsync();
        completeResponse.StatusCode.Should().Be(HttpStatusCode.NoContent, completeBody);
    }

    [Fact]
    public async Task Technician_cannot_complete_service_without_receiver_data()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        var appointmentId = await CreateAppointmentForLuisAsync(client);
        await LoginAsTechnicianAsync(client);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Confirmado);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.EnCamino, new TechnicianLocationRequest(18.5m, -69.9m));

        var startUploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("start", "inicio-1.webp"));
        startUploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await startUploadResponse.Content.ReadAsStringAsync());
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Trabajando);

        var completedUploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("completed", "final-1.webp"));
        completedUploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await completedUploadResponse.Content.ReadAsStringAsync());

        var response = await client.PostAsJsonAsync($"/api/appointments/{appointmentId}/status", new ChangeAppointmentStatusRequest(AppointmentStatus.Completado));
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest, body);
        body.Should().Contain("recibió el servicio");
    }

    [Fact]
    public async Task Technician_can_complete_service_with_receiver_data_and_reason_without_signature()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        var appointmentId = await CreateAppointmentForLuisAsync(client);
        await LoginAsTechnicianAsync(client);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Confirmado);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.EnCamino, new TechnicianLocationRequest(18.5m, -69.9m));

        var startUploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("start", "inicio-1.webp"));
        startUploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await startUploadResponse.Content.ReadAsStringAsync());
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Trabajando);

        var completedUploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("completed", "final-1.webp"));
        completedUploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await completedUploadResponse.Content.ReadAsStringAsync());

        var completion = new AppointmentCompletionRequest(
            CompletionReceiverRelationship.Cliente,
            "Pamela Marte",
            null,
            CompletionWithoutSignatureReason.ClienteNoQuisoFirmar,
            null);

        var completeResponse = await client.PostAsJsonAsync(
            $"/api/appointments/{appointmentId}/status",
            new ChangeAppointmentStatusRequest(AppointmentStatus.Completado, null, completion));
        var completeBody = await completeResponse.Content.ReadAsStringAsync();
        completeResponse.StatusCode.Should().Be(HttpStatusCode.NoContent, completeBody);

        var detailResponse = await client.GetAsync($"/api/appointments/{appointmentId}");
        var detailBody = await detailResponse.Content.ReadAsStringAsync();
        detailResponse.StatusCode.Should().Be(HttpStatusCode.OK, detailBody);
        var detail = JsonSerializer.Deserialize<AppointmentDetailResponse>(detailBody, JsonOptions);
        detail.Should().NotBeNull();
        detail!.Completion.Should().NotBeNull();
        detail.Completion!.ReceiverName.Should().Be("Pamela Marte");
        detail.Completion.WithoutSignatureReason.Should().Be(CompletionWithoutSignatureReason.ClienteNoQuisoFirmar);
    }

    [Fact]
    public async Task Technician_cannot_complete_service_with_other_reason_without_detail()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        var appointmentId = await CreateAppointmentForLuisAsync(client);
        await LoginAsTechnicianAsync(client);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Confirmado);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.EnCamino, new TechnicianLocationRequest(18.5m, -69.9m));

        var startUploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("start", "inicio-1.webp"));
        startUploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await startUploadResponse.Content.ReadAsStringAsync());
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Trabajando);

        var completedUploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("completed", "final-1.webp"));
        completedUploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await completedUploadResponse.Content.ReadAsStringAsync());

        var response = await client.PostAsJsonAsync(
            $"/api/appointments/{appointmentId}/status",
            new ChangeAppointmentStatusRequest(
                AppointmentStatus.Completado,
                null,
                new AppointmentCompletionRequest(
                    CompletionReceiverRelationship.Otro,
                    "Encargado",
                    null,
                    CompletionWithoutSignatureReason.Otro,
                    null)));
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest, body);
        body.Should().Contain("Describe el motivo");
    }

    [Fact]
    public async Task Technician_cannot_complete_service_with_receiver_name_too_long()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        var appointmentId = await CreateAppointmentForLuisAsync(client);
        await LoginAsTechnicianAsync(client);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Confirmado);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.EnCamino, new TechnicianLocationRequest(18.5m, -69.9m));

        var startUploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("start", "inicio-1.webp"));
        startUploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await startUploadResponse.Content.ReadAsStringAsync());
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Trabajando);

        var completedUploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("completed", "final-1.webp"));
        completedUploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await completedUploadResponse.Content.ReadAsStringAsync());

        var response = await client.PostAsJsonAsync(
            $"/api/appointments/{appointmentId}/status",
            new ChangeAppointmentStatusRequest(
                AppointmentStatus.Completado,
                null,
                new AppointmentCompletionRequest(
                    CompletionReceiverRelationship.Cliente,
                    new string('N', 151),
                    null,
                    CompletionWithoutSignatureReason.ClienteNoQuisoFirmar,
                    null)));
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest, body);
        body.Should().Contain("no puede pasar de 150 caracteres");
    }

    [Fact]
    public async Task Technician_cannot_complete_service_with_other_reason_detail_too_long()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        var appointmentId = await CreateAppointmentForLuisAsync(client);
        await LoginAsTechnicianAsync(client);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Confirmado);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.EnCamino, new TechnicianLocationRequest(18.5m, -69.9m));

        var startUploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("start", "inicio-1.webp"));
        startUploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await startUploadResponse.Content.ReadAsStringAsync());
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Trabajando);

        var completedUploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("completed", "final-1.webp"));
        completedUploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await completedUploadResponse.Content.ReadAsStringAsync());

        var response = await client.PostAsJsonAsync(
            $"/api/appointments/{appointmentId}/status",
            new ChangeAppointmentStatusRequest(
                AppointmentStatus.Completado,
                null,
                new AppointmentCompletionRequest(
                    CompletionReceiverRelationship.Otro,
                    "Encargado",
                    null,
                    CompletionWithoutSignatureReason.Otro,
                    new string('D', 251))));
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest, body);
        body.Should().Contain("no puede pasar de 250 caracteres");
    }

    [Fact]
    public async Task Technician_cannot_complete_service_with_signature_payload_too_large()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        var appointmentId = await CreateAppointmentForLuisAsync(client);
        await LoginAsTechnicianAsync(client);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Confirmado);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.EnCamino, new TechnicianLocationRequest(18.5m, -69.9m));

        var startUploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("start", "inicio-1.webp"));
        startUploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await startUploadResponse.Content.ReadAsStringAsync());
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Trabajando);

        var completedUploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("completed", "final-1.webp"));
        completedUploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await completedUploadResponse.Content.ReadAsStringAsync());

        var largeSignature = "data:image/png;base64," + string.Concat(Enumerable.Repeat("AAAA", 50_001));
        var response = await client.PostAsJsonAsync(
            $"/api/appointments/{appointmentId}/status",
            new ChangeAppointmentStatusRequest(
                AppointmentStatus.Completado,
                null,
                new AppointmentCompletionRequest(
                    CompletionReceiverRelationship.Cliente,
                    "Pamela Marte",
                    largeSignature,
                    null,
                    null)));
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest, body);
        body.Should().Contain("demasiado grande");
    }

    [Fact]
    public async Task Technician_can_update_last_known_location_from_app_entry_endpoint()
    {
        const decimal latitude = 18.471200m;
        const decimal longitude = -69.892300m;

        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        await LoginAsTechnicianAsync(client);

        var response = await client.PostAsJsonAsync("/api/technicians/me/location", new TechnicianLocationRequest(latitude, longitude));
        var body = await response.Content.ReadAsStringAsync();
        response.StatusCode.Should().Be(HttpStatusCode.NoContent, body);

        using var scope = _factory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AirSolutionsDbContext>();
        var technician = await dbContext.Technicians.FirstAsync(x => x.Id == LuisMenaId);
        technician.LastKnownLatitude.Should().Be(latitude);
        technician.LastKnownLongitude.Should().Be(longitude);
        technician.LastKnownLocationCapturedAt.Should().NotBeNull();
    }

    [Fact]
    public async Task Admin_viewing_as_technician_cannot_update_last_known_location_endpoint()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        await ViewAsLuisAsync(client);

        var response = await client.PostAsJsonAsync("/api/technicians/me/location", new TechnicianLocationRequest(18.471200m, -69.892300m));
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden, body);
    }

    [Fact]
    public async Task Admin_cannot_create_appointment_directly_in_working_without_evidence()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);

        var response = await client.PostAsJsonAsync("/api/appointments", new CreateAppointmentRequest(
            PamelaMarteId,
            LuisMenaId,
            DateTimeOffset.UtcNow.AddDays(4),
            [ServiceType.Mantenimiento],
            AppointmentPriority.Normal,
            "Av. Evidence 456",
            "Intento inválido",
            null,
            AppointmentStatus.Trabajando));
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest, body);
        body.Should().Contain("Pendiente o Confirmado");
    }

    [Fact]
    public async Task Admin_cannot_update_appointment_to_completed_from_edit_form()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        var appointmentId = await CreateAppointmentForLuisAsync(client);

        var response = await client.PutAsJsonAsync($"/api/appointments/{appointmentId}", new UpdateAppointmentRequest(
            PamelaMarteId,
            LuisMenaId,
            DateTimeOffset.UtcNow.AddDays(3),
            [ServiceType.Mantenimiento],
            AppointmentPriority.Normal,
            "Av. Evidence 123",
            "Intento inválido de completar desde el formulario",
            null,
            AppointmentStatus.Completado));
        var body = await response.Content.ReadAsStringAsync();

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest, body);
        body.Should().Contain("acciones del servicio");
    }

    [Fact]
    public async Task Technician_can_delete_non_required_evidence_and_gallery_updates()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        var appointmentId = await CreateAppointmentForLuisAsync(client);
        await LoginAsTechnicianAsync(client);

        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Confirmado);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.EnCamino);

        var firstUpload = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("start", "inicio-1.webp"));
        firstUpload.StatusCode.Should().Be(HttpStatusCode.OK, await firstUpload.Content.ReadAsStringAsync());

        var secondUpload = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("start", "inicio-2.webp"));
        secondUpload.StatusCode.Should().Be(HttpStatusCode.OK, await secondUpload.Content.ReadAsStringAsync());

        var galleryResponse = await client.GetAsync($"/api/appointments/{appointmentId}/evidences");
        var galleryBody = await galleryResponse.Content.ReadAsStringAsync();
        galleryResponse.StatusCode.Should().Be(HttpStatusCode.OK, galleryBody);
        var gallery = JsonSerializer.Deserialize<AppointmentEvidenceGalleryResponse>(galleryBody, JsonOptions);
        gallery.Should().NotBeNull();
        gallery!.Start.Should().HaveCount(2);

        var deleteResponse = await client.DeleteAsync($"/api/appointments/{appointmentId}/evidences/{gallery.Start[0].Id}");
        var deleteBody = await deleteResponse.Content.ReadAsStringAsync();
        deleteResponse.StatusCode.Should().Be(HttpStatusCode.OK, deleteBody);
        var summary = JsonSerializer.Deserialize<AppointmentEvidenceSummaryResponse>(deleteBody, JsonOptions);
        summary.Should().NotBeNull();
        summary!.StartCount.Should().Be(1);

        var refreshedGalleryResponse = await client.GetAsync($"/api/appointments/{appointmentId}/evidences");
        var refreshedGalleryBody = await refreshedGalleryResponse.Content.ReadAsStringAsync();
        refreshedGalleryResponse.StatusCode.Should().Be(HttpStatusCode.OK, refreshedGalleryBody);
        var refreshedGallery = JsonSerializer.Deserialize<AppointmentEvidenceGalleryResponse>(refreshedGalleryBody, JsonOptions);
        refreshedGallery.Should().NotBeNull();
        refreshedGallery!.Start.Should().ContainSingle();
    }

    [Fact]
    public async Task Technician_cannot_delete_last_required_start_evidence_while_working()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);
        var appointmentId = await CreateAppointmentForLuisAsync(client);
        await LoginAsTechnicianAsync(client);

        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Confirmado);
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.EnCamino);

        var uploadResponse = await client.PostAsync($"/api/appointments/{appointmentId}/evidences", BuildEvidenceForm("start", "inicio-1.webp"));
        uploadResponse.StatusCode.Should().Be(HttpStatusCode.OK, await uploadResponse.Content.ReadAsStringAsync());
        await MoveToStatusAsync(client, appointmentId, AppointmentStatus.Trabajando);

        var galleryResponse = await client.GetAsync($"/api/appointments/{appointmentId}/evidences");
        var galleryBody = await galleryResponse.Content.ReadAsStringAsync();
        galleryResponse.StatusCode.Should().Be(HttpStatusCode.OK, galleryBody);
        var gallery = JsonSerializer.Deserialize<AppointmentEvidenceGalleryResponse>(galleryBody, JsonOptions);
        gallery.Should().NotBeNull();

        var deleteResponse = await client.DeleteAsync($"/api/appointments/{appointmentId}/evidences/{gallery!.Start[0].Id}");
        var deleteBody = await deleteResponse.Content.ReadAsStringAsync();
        deleteResponse.StatusCode.Should().Be(HttpStatusCode.BadRequest, deleteBody);
        deleteBody.Should().Contain("última foto de inicio");
    }

    private static MultipartFormDataContent BuildEvidenceForm(string phase, string fileName)
    {
        var form = new MultipartFormDataContent();
        form.Add(new StringContent(phase), "phase");

        var fileContent = new ByteArrayContent(Encoding.UTF8.GetBytes("fake-webp-binary"));
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/webp");
        form.Add(fileContent, "files", fileName);

        return form;
    }

    private static async Task LoginAsAdminAsync(HttpClient client)
    {
        await LoginWithRetryAsync(client, new LoginRequest("airsolutions", "admin", "admin1234"));
    }

    private static async Task LoginAsTechnicianAsync(HttpClient client)
    {
        await LoginWithRetryAsync(client, new LoginRequest("airsolutions", "tecnico", "tec1234"));
    }

    private static async Task ViewAsLuisAsync(HttpClient client)
    {
        var viewAsResponse = await client.PostAsJsonAsync("/api/auth/view-as-technician", new ViewAsTechnicianRequest(LuisMenaId));
        var viewAsBody = await viewAsResponse.Content.ReadAsStringAsync();
        viewAsResponse.StatusCode.Should().Be(HttpStatusCode.OK, viewAsBody);
    }

    private static async Task LoginWithRetryAsync(HttpClient client, LoginRequest request)
    {
        for (var attempt = 0; attempt < 3; attempt++)
        {
            var loginResponse = await client.PostAsJsonAsync("/api/auth/login", request);
            var loginBody = await loginResponse.Content.ReadAsStringAsync();

            if (loginResponse.StatusCode == HttpStatusCode.TooManyRequests && attempt < 2)
            {
                await Task.Delay(TimeSpan.FromSeconds(61));
                continue;
            }

            loginResponse.StatusCode.Should().Be(HttpStatusCode.OK, loginBody);
            return;
        }
    }

    private static async Task<string> CreateAppointmentForLuisAsync(HttpClient client)
    {
        var createResponse = await client.PostAsJsonAsync("/api/appointments", new CreateAppointmentRequest(
            PamelaMarteId,
            LuisMenaId,
            DateTimeOffset.UtcNow.AddDays(3),
            [ServiceType.Mantenimiento],
            AppointmentPriority.Normal,
            "Av. Evidence 123",
            "Servicio para pruebas de evidencias",
            null,
            AppointmentStatus.Pendiente));
        var createBody = await createResponse.Content.ReadAsStringAsync();
        createResponse.StatusCode.Should().Be(HttpStatusCode.Created, createBody);
        var detail = JsonSerializer.Deserialize<AppointmentDetailResponse>(createBody, JsonOptions);
        detail.Should().NotBeNull();
        return detail!.Appointment.Id.ToString();
    }

    private static async Task MoveToStatusAsync(HttpClient client, string appointmentId, AppointmentStatus status, TechnicianLocationRequest? technicianLocation = null, AppointmentCompletionRequest? completion = null)
    {
        var effectiveLocation = status == AppointmentStatus.EnCamino
            ? technicianLocation ?? new TechnicianLocationRequest(18.486058m, -69.931212m)
            : technicianLocation;

        var response = await client.PostAsJsonAsync($"/api/appointments/{appointmentId}/status", new ChangeAppointmentStatusRequest(status, effectiveLocation, completion));
        var body = await response.Content.ReadAsStringAsync();
        response.StatusCode.Should().Be(HttpStatusCode.NoContent, body);
    }
}
