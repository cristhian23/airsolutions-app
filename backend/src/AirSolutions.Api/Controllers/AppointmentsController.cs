using AirSolutions.Api.Extensions;
using AirSolutions.Application.Contracts;
using AirSolutions.Domain.Entities;
using AirSolutions.Domain.Enums;
using AirSolutions.Domain.Services;
using AirSolutions.Infrastructure.Persistence;
using AirSolutions.Infrastructure.Storage;
using AirSolutions.Api.Validation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using System;

namespace AirSolutions.Api.Controllers;

[ApiController]
[Route("api")]
[Authorize]
public class AppointmentsController(
    AirSolutionsDbContext dbContext,
    IAppointmentEvidenceStorage evidenceStorage) : ControllerBase
{
    private const int SignedEvidenceUrlLifetimeSeconds = 300;
    private const int MaxCompletionReceiverNameLength = 150;
    private const int MaxCompletionWithoutSignatureDetailLength = 250;
    private const int MaxCompletionSignatureDataUrlLength = 200_000;

    private static string CleanText(string? value) => value?.Trim() ?? string.Empty;

    private static string FormatServiceSummary(IReadOnlyList<ServiceType> serviceTypes) => string.Join(", ", serviceTypes);

    private static bool HasSelectedServices(IReadOnlyList<ServiceType>? serviceTypes)
    {
        return serviceTypes is { Count: > 0 };
    }

    private static bool HasValidCoordinates(decimal? latitude, decimal? longitude)
    {
        if (!latitude.HasValue && !longitude.HasValue)
        {
            return true;
        }

        if (!latitude.HasValue || !longitude.HasValue)
        {
            return false;
        }

        return latitude.Value is >= -90 and <= 90 && longitude.Value is >= -180 and <= 180;
    }

    private static bool TechnicianOwnsAppointment(AuthenticatedActorContext actor, ServiceAppointment appointment)
    {
        return actor.TechnicianId.HasValue
            && appointment.CompanyId == actor.CompanyId
            && appointment.TechnicianId == actor.TechnicianId.Value;
    }

    private static IQueryable<ServiceAppointment> ScopeAppointmentsToCompany(IQueryable<ServiceAppointment> query, AuthenticatedActorContext actor)
    {
        return query.Where(x => x.CompanyId == actor.CompanyId);
    }

    private static bool CanBeDeleted(AppointmentStatus status)
    {
        return status is not AppointmentStatus.Completado and not AppointmentStatus.Cancelado;
    }

    private static bool CanCreateAppointmentInStatus(AppointmentStatus status)
    {
        return status is AppointmentStatus.Pendiente or AppointmentStatus.Confirmado;
    }

    private static bool CanManageAppointmentFromForm(AppointmentStatus status)
    {
        return status is AppointmentStatus.Pendiente or AppointmentStatus.Confirmado;
    }

    private static bool TryParseEvidencePhase(string? value, out AppointmentEvidencePhase phase)
    {
        if (string.Equals(value, "start", StringComparison.OrdinalIgnoreCase))
        {
            phase = AppointmentEvidencePhase.Start;
            return true;
        }

        if (string.Equals(value, "completed", StringComparison.OrdinalIgnoreCase))
        {
            phase = AppointmentEvidencePhase.Completed;
            return true;
        }

        phase = default;
        return false;
    }

    private static string ToEvidencePhaseValue(AppointmentEvidencePhase phase)
    {
        return AppointmentEvidencePolicy.ToStorageSegment(phase);
    }

    private static string BuildEvidenceStoragePath(Guid appointmentId, AppointmentEvidencePhase phase)
    {
        return $"evidences/{appointmentId}/{AppointmentEvidencePolicy.ToStorageSegment(phase)}/{DateTimeOffset.UtcNow:yyyyMMddHHmmss}-{Guid.NewGuid():N}.webp";
    }

    private static string? GetEvidenceUploadStatusError(AppointmentStatus status, AppointmentEvidencePhase phase)
    {
        if (AppointmentEvidencePolicy.CanUpload(status, phase))
        {
            return null;
        }

        return phase == AppointmentEvidencePhase.Start
            ? "Las fotos de inicio solo se pueden subir cuando el servicio está En Camino o Trabajando."
            : "Las fotos finales solo se pueden subir cuando el servicio está Trabajando.";
    }

    private async Task<AppointmentEvidenceSummaryResponse> BuildEvidenceSummaryAsync(
        Guid companyId,
        Guid appointmentId,
        AppointmentStatus status,
        CancellationToken cancellationToken)
    {
        var phaseCounts = await dbContext.AppointmentEvidences
            .Where(x => x.CompanyId == companyId && x.AppointmentId == appointmentId)
            .GroupBy(x => x.Phase)
            .Select(group => new { Phase = group.Key, Count = group.Count() })
            .ToListAsync(cancellationToken);

        var startCount = phaseCounts.FirstOrDefault(x => x.Phase == AppointmentEvidencePhase.Start)?.Count ?? 0;
        var completedCount = phaseCounts.FirstOrDefault(x => x.Phase == AppointmentEvidencePhase.Completed)?.Count ?? 0;

        return new AppointmentEvidenceSummaryResponse(
            startCount,
            completedCount,
            AppointmentEvidencePolicy.MaxFilesPerPhase,
            AppointmentEvidencePolicy.MinimumRequiredFilesPerPhase,
            AppointmentEvidencePolicy.CanUpload(status, AppointmentEvidencePhase.Start),
            AppointmentEvidencePolicy.CanUpload(status, AppointmentEvidencePhase.Completed));
    }

    private async Task<string?> GetEvidenceRequirementErrorAsync(
        Guid companyId,
        Guid appointmentId,
        AppointmentStatus nextStatus,
        CancellationToken cancellationToken)
    {
        if (nextStatus is not AppointmentStatus.Trabajando and not AppointmentStatus.Completado)
        {
            return null;
        }

        var summary = await BuildEvidenceSummaryAsync(companyId, appointmentId, nextStatus, cancellationToken);

        if (nextStatus == AppointmentStatus.Trabajando && summary.StartCount < AppointmentEvidencePolicy.MinimumRequiredFilesPerPhase)
        {
            return "Debes subir al menos una foto de inicio antes de pasar el servicio a Trabajando.";
        }

        if (nextStatus == AppointmentStatus.Completado)
        {
            var missingStart = summary.StartCount < AppointmentEvidencePolicy.MinimumRequiredFilesPerPhase;
            var missingCompleted = summary.CompletedCount < AppointmentEvidencePolicy.MinimumRequiredFilesPerPhase;

            if (missingStart && missingCompleted)
            {
                return "Debes subir al menos una foto de inicio y una foto final antes de completar el servicio.";
            }

            if (missingStart)
            {
                return "Debes subir al menos una foto de inicio antes de completar el servicio.";
            }

            if (missingCompleted)
            {
                return "Debes subir al menos una foto final antes de completar el servicio.";
            }
        }

        return null;
    }

    private static string? GetEvidenceDeletionError(AppointmentStatus currentStatus, AppointmentEvidencePhase phase, int remainingCount)
    {
        if (remainingCount >= AppointmentEvidencePolicy.MinimumRequiredFilesPerPhase)
        {
            return null;
        }

        if (phase == AppointmentEvidencePhase.Start && currentStatus is AppointmentStatus.Trabajando or AppointmentStatus.Completado)
        {
            return currentStatus == AppointmentStatus.Trabajando
                ? "No puedes borrar la última foto de inicio mientras el servicio esté en Trabajando."
                : "No puedes borrar la última foto de inicio mientras el servicio esté Completado.";
        }

        if (phase == AppointmentEvidencePhase.Completed && currentStatus == AppointmentStatus.Completado)
        {
            return "No puedes borrar la última foto final mientras el servicio esté Completado.";
        }

        return null;
    }

    private static bool IsValidSignatureDataUrl(string value)
    {
        const string prefix = "data:image/png;base64,";

        if (!value.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        try
        {
            _ = Convert.FromBase64String(value[prefix.Length..]);
            return true;
        }
        catch (FormatException)
        {
            return false;
        }
    }

    private static void ApplyTechnicianLocation(Technician technician, TechnicianLocationRequest location)
    {
        technician.LastKnownLatitude = location.Latitude;
        technician.LastKnownLongitude = location.Longitude;
        technician.LastKnownLocationCapturedAt = DateTimeOffset.UtcNow;
    }

    private static AppointmentCompletionResponse? BuildCompletionResponse(ServiceAppointment appointment)
    {
        if (!appointment.CompletionReceiverRelationship.HasValue
            || string.IsNullOrWhiteSpace(appointment.CompletionReceiverName)
            || !appointment.CompletionCapturedAt.HasValue)
        {
            return null;
        }

        return new AppointmentCompletionResponse(
            appointment.CompletionReceiverRelationship.Value,
            appointment.CompletionReceiverName,
            appointment.CompletionSignatureDataUrl,
            appointment.CompletionWithoutSignatureReason,
            appointment.CompletionWithoutSignatureDetail,
            appointment.CompletionCapturedAt.Value);
    }

    private static string? ValidateCompletionRequest(AppointmentCompletionRequest? completion)
    {
        if (completion is null)
        {
            return "Debes registrar quién recibió el servicio antes de completarlo.";
        }

        if (!Enum.IsDefined(completion.ReceiverRelationship))
        {
            return "Selecciona quién recibió el servicio.";
        }

        if (string.IsNullOrWhiteSpace(completion.ReceiverName))
        {
            return "Indica el nombre de quien recibió el servicio.";
        }

        if (completion.ReceiverName.Trim().Length > MaxCompletionReceiverNameLength)
        {
            return $"El nombre de quien recibió el servicio no puede pasar de {MaxCompletionReceiverNameLength} caracteres.";
        }

        var hasSignature = !string.IsNullOrWhiteSpace(completion.SignatureDataUrl);
        if (hasSignature && !IsValidSignatureDataUrl(completion.SignatureDataUrl!))
        {
            return "La firma capturada no tiene un formato válido.";
        }

        if (hasSignature && completion.SignatureDataUrl!.Length > MaxCompletionSignatureDataUrlLength)
        {
            return "La firma capturada es demasiado grande. Limpia la firma y vuelve a intentarlo.";
        }

        if (hasSignature)
        {
            return null;
        }

        if (!completion.WithoutSignatureReason.HasValue)
        {
            return "Selecciona un motivo si el cliente no firma.";
        }

        if (!Enum.IsDefined(completion.WithoutSignatureReason.Value))
        {
            return "Selecciona un motivo válido si el cliente no firma.";
        }

        if (completion.WithoutSignatureReason == CompletionWithoutSignatureReason.Otro
            && string.IsNullOrWhiteSpace(completion.WithoutSignatureDetail))
        {
            return "Describe el motivo cuando eliges “Otro”.";
        }

        if (!string.IsNullOrWhiteSpace(completion.WithoutSignatureDetail)
            && completion.WithoutSignatureDetail.Trim().Length > MaxCompletionWithoutSignatureDetailLength)
        {
            return $"El detalle del motivo no puede pasar de {MaxCompletionWithoutSignatureDetailLength} caracteres.";
        }

        return null;
    }

    private static void ApplyCompletionRequest(ServiceAppointment appointment, AppointmentCompletionRequest completion)
    {
        var hasSignature = !string.IsNullOrWhiteSpace(completion.SignatureDataUrl);

        appointment.CompletionReceiverRelationship = completion.ReceiverRelationship;
        appointment.CompletionReceiverName = CleanText(completion.ReceiverName);
        appointment.CompletionSignatureDataUrl = hasSignature ? completion.SignatureDataUrl!.Trim() : null;
        appointment.CompletionWithoutSignatureReason = hasSignature ? null : completion.WithoutSignatureReason;
        appointment.CompletionWithoutSignatureDetail = hasSignature
            ? null
            : (completion.WithoutSignatureReason == CompletionWithoutSignatureReason.Otro ? CleanText(completion.WithoutSignatureDetail) : null);
        appointment.CompletionCapturedAt = DateTimeOffset.UtcNow;
    }

    private static string? ValidateTechnicianLocation(TechnicianLocationRequest? technicianLocation)
    {
        if (technicianLocation is null)
        {
            return "Debes compartir tu ubicación para marcar el servicio En Camino.";
        }

        return HasValidCoordinates(technicianLocation.Latitude, technicianLocation.Longitude)
            ? null
            : "La ubicación enviada no es válida.";
    }

    [HttpGet("appointments")]
    public async Task<ActionResult<IReadOnlyList<AppointmentResponse>>> GetAppointments(
        [FromQuery] DateTimeOffset? from,
        [FromQuery] DateTimeOffset? to,
        [FromQuery] Guid? technicianId,
        CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        var query = ScopeAppointmentsToCompany(
            dbContext.Appointments
            .Include(x => x.Customer)
            .Include(x => x.Technician)
            .AsQueryable(),
            actor);

        if (from.HasValue)
        {
            query = query.Where(x => x.ScheduledStart >= from.Value);
        }

        if (to.HasValue)
        {
            query = query.Where(x => x.ScheduledStart <= to.Value);
        }

        if (technicianId.HasValue)
        {
            query = query.Where(x => x.TechnicianId == technicianId.Value);
        }

        if (actor.EffectiveRole == UserRole.Technician)
        {
            if (!actor.TechnicianId.HasValue)
            {
                return StatusCode(StatusCodes.Status403Forbidden);
            }

            query = query.Where(x => x.TechnicianId == actor.TechnicianId.Value);
        }

        var items = await query
            .OrderBy(x => x.ScheduledStart)
            .ToListAsync(cancellationToken);

        return Ok(items.Select(x => x.ToResponse()).ToList());
    }

    [HttpGet("appointments/{id:guid}")]
    public async Task<ActionResult<AppointmentDetailResponse>> GetAppointment(Guid id, CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        var appointment = await dbContext.Appointments
            .Include(x => x.Customer)
            .Include(x => x.Technician)
            .FirstOrDefaultAsync(x => x.Id == id && x.CompanyId == actor.CompanyId, cancellationToken);

        if (appointment is null)
        {
            return NotFound();
        }

        if (actor.EffectiveRole == UserRole.Technician && !TechnicianOwnsAppointment(actor, appointment))
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var events = await dbContext.StatusEvents
            .Where(x => x.CompanyId == actor.CompanyId && x.AppointmentId == id)
            .OrderByDescending(x => x.ChangedAt)
            .Select(x => new AppointmentStatusEventResponse(
                x.Id,
                x.FromStatus,
                x.ToStatus,
                x.ActorName,
                x.ActorRole.ToString(),
                x.ChangedAt))
            .ToListAsync(cancellationToken);

        var notes = await dbContext.AppointmentNotes
            .Where(x => x.CompanyId == actor.CompanyId && x.AppointmentId == id)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new AppointmentNoteResponse(
                x.Id,
                x.AuthorName,
                x.AuthorRole,
                x.Content,
                x.CreatedAt))
            .ToListAsync(cancellationToken);

        var evidenceSummary = await BuildEvidenceSummaryAsync(actor.CompanyId, appointment.Id, appointment.Status, cancellationToken);

        return Ok(new AppointmentDetailResponse(appointment.ToResponse(), events, notes, evidenceSummary, BuildCompletionResponse(appointment)));
    }

    [HttpPost("technicians/me/location")]
    public async Task<IActionResult> UpdateMyLocation(
        [FromBody] TechnicianLocationRequest request,
        CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);

        if (actor.ActualRole != UserRole.Technician || !actor.TechnicianId.HasValue)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        if (!HasValidCoordinates(request.Latitude, request.Longitude))
        {
            return BadRequest(new { message = "La ubicación enviada no es válida." });
        }

        var technician = await dbContext.Technicians.FirstOrDefaultAsync(x => x.Id == actor.TechnicianId.Value && x.CompanyId == actor.CompanyId, cancellationToken);
        if (technician is null)
        {
            return NotFound();
        }

        ApplyTechnicianLocation(technician, request);
        await dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpGet("appointments/{id:guid}/events")]
    public async Task<ActionResult<IReadOnlyList<AppointmentStatusEventResponse>>> GetEvents(Guid id, CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        var appointment = await dbContext.Appointments
            .Include(x => x.Technician)
            .FirstOrDefaultAsync(x => x.Id == id && x.CompanyId == actor.CompanyId, cancellationToken);

        if (appointment is null)
        {
            return NotFound();
        }

        if (actor.EffectiveRole == UserRole.Technician && !TechnicianOwnsAppointment(actor, appointment))
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var events = await dbContext.StatusEvents
            .Where(x => x.CompanyId == actor.CompanyId && x.AppointmentId == id)
            .OrderByDescending(x => x.ChangedAt)
            .Select(x => new AppointmentStatusEventResponse(
                x.Id,
                x.FromStatus,
                x.ToStatus,
                x.ActorName,
                x.ActorRole.ToString(),
                x.ChangedAt))
            .ToListAsync(cancellationToken);

        return Ok(events);
    }

    [HttpGet("appointments/{id:guid}/evidences")]
    public async Task<ActionResult<AppointmentEvidenceGalleryResponse>> GetEvidences(Guid id, CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        var appointment = await dbContext.Appointments
            .Include(x => x.Technician)
            .FirstOrDefaultAsync(x => x.Id == id && x.CompanyId == actor.CompanyId, cancellationToken);

        if (appointment is null)
        {
            return NotFound();
        }

        if (actor.EffectiveRole == UserRole.Technician && !TechnicianOwnsAppointment(actor, appointment))
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        if (!evidenceStorage.IsConfigured)
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new { message = "El almacenamiento de evidencias no está configurado todavía." });
        }

        var evidences = await dbContext.AppointmentEvidences
            .Where(x => x.CompanyId == actor.CompanyId && x.AppointmentId == id)
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync(cancellationToken);

        var mapped = await Task.WhenAll(evidences.Select(async evidence =>
        {
            var signedUrl = await evidenceStorage.CreateSignedReadUrlAsync(
                evidence.StoragePath,
                TimeSpan.FromSeconds(SignedEvidenceUrlLifetimeSeconds),
                cancellationToken);

            return new AppointmentEvidenceResponse(
                evidence.Id,
                ToEvidencePhaseValue(evidence.Phase),
                signedUrl,
                evidence.ContentType,
                evidence.SizeBytes,
                evidence.UploadedByName,
                evidence.UploadedByRole,
                evidence.CreatedAt);
        }));

        return Ok(new AppointmentEvidenceGalleryResponse(
            mapped.Where(x => x.Phase == "start").ToList(),
            mapped.Where(x => x.Phase == "completed").ToList()));
    }

    [HttpDelete("appointments/{id:guid}/evidences/{evidenceId:guid}")]
    public async Task<ActionResult<AppointmentEvidenceSummaryResponse>> DeleteEvidence(
        Guid id,
        Guid evidenceId,
        CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        var appointment = await dbContext.Appointments
            .Include(x => x.Technician)
            .FirstOrDefaultAsync(x => x.Id == id && x.CompanyId == actor.CompanyId, cancellationToken);

        if (appointment is null)
        {
            return NotFound();
        }

        if (actor.EffectiveRole == UserRole.Technician && !TechnicianOwnsAppointment(actor, appointment))
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        if (!evidenceStorage.IsConfigured)
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new { message = "El almacenamiento de evidencias no está configurado todavía." });
        }

        var evidence = await dbContext.AppointmentEvidences
            .FirstOrDefaultAsync(x => x.Id == evidenceId && x.CompanyId == actor.CompanyId && x.AppointmentId == id, cancellationToken);

        if (evidence is null)
        {
            return NotFound();
        }

        var samePhaseCount = await dbContext.AppointmentEvidences
            .CountAsync(x => x.CompanyId == actor.CompanyId && x.AppointmentId == id && x.Phase == evidence.Phase, cancellationToken);
        var remainingCount = Math.Max(0, samePhaseCount - 1);
        var deletionError = GetEvidenceDeletionError(appointment.Status, evidence.Phase, remainingCount);

        if (deletionError is not null)
        {
            return BadRequest(new { message = deletionError });
        }

        await evidenceStorage.DeleteAsync(evidence.StoragePath, cancellationToken);
        dbContext.AppointmentEvidences.Remove(evidence);
        appointment.UpdatedAt = DateTimeOffset.UtcNow;
        appointment.UpdatedBy = actor.ActorName;
        await dbContext.SaveChangesAsync(cancellationToken);

        return Ok(await BuildEvidenceSummaryAsync(actor.CompanyId, appointment.Id, appointment.Status, cancellationToken));
    }

    [HttpGet("my-agenda")]
    public async Task<ActionResult<IReadOnlyList<AppointmentResponse>>> GetMyAgenda(
        [FromQuery] DateTimeOffset? from,
        [FromQuery] DateTimeOffset? to,
        CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);

        if (actor.EffectiveRole != UserRole.Technician || !actor.TechnicianId.HasValue)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var query = dbContext.Appointments
            .Include(x => x.Customer)
            .Include(x => x.Technician)
            .Where(x => x.CompanyId == actor.CompanyId && x.TechnicianId == actor.TechnicianId.Value)
            .AsQueryable();

        if (from.HasValue)
        {
            query = query.Where(x => x.ScheduledStart >= from.Value);
        }

        if (to.HasValue)
        {
            query = query.Where(x => x.ScheduledStart <= to.Value);
        }

        var items = await query.OrderBy(x => x.ScheduledStart).ToListAsync(cancellationToken);
        return Ok(items.Select(x => x.ToResponse()).ToList());
    }

    [HttpPost("appointments")]
    public async Task<ActionResult<AppointmentDetailResponse>> CreateAppointment(
        [FromBody] CreateAppointmentRequest request,
        CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);

        if (actor.EffectiveRole != UserRole.Admin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        if (string.IsNullOrWhiteSpace(request.Address))
        {
            return BadRequest(new { message = "La dirección es obligatoria." });
        }

        if (!HasSelectedServices(request.ServiceTypes))
        {
            return BadRequest(new { message = "Debe seleccionar al menos un tipo de servicio." });
        }

        if (!GoogleMapsLinkValidator.IsValid(request.MapLink))
        {
            return BadRequest(new { message = "El link del mapa debe ser una URL válida." });
        }

        if (!CanCreateAppointmentInStatus(request.Status))
        {
            return BadRequest(new { message = "Los servicios creados desde el formulario solo pueden iniciar en Pendiente o Confirmado." });
        }

        var customer = await dbContext.Customers.FirstOrDefaultAsync(x => x.Id == request.CustomerId && x.CompanyId == actor.CompanyId, cancellationToken);
        var technician = await dbContext.Technicians.FirstOrDefaultAsync(x => x.Id == request.TechnicianId && x.CompanyId == actor.CompanyId, cancellationToken);

        if (customer is null || technician is null)
        {
            return BadRequest(new { message = "Cliente o técnico inválido." });
        }

        var scheduledStartUtc = request.ScheduledStart.ToUniversalTime();
        var serviceSummary = FormatServiceSummary(request.ServiceTypes);
        var cleanedMapLink = GoogleMapsLinkValidator.Normalize(request.MapLink);

        var appointment = new ServiceAppointment
        {
            Id = Guid.NewGuid(),
            CompanyId = actor.CompanyId,
            CustomerId = request.CustomerId,
            TechnicianId = request.TechnicianId,
            ScheduledStart = scheduledStartUtc,
            ScheduledStartHour = AppointmentPolicy.ToHourBucket(scheduledStartUtc),
            EstimatedDurationMinutes = AppointmentPolicy.GetEstimatedDuration(request.ServiceTypes),
            ServiceTypes = [.. request.ServiceTypes],
            Priority = request.Priority,
            Status = request.Status,
            Address = CleanText(request.Address),
            Notes = CleanText(request.Notes),
            MapLink = cleanedMapLink,
            Latitude = null,
            Longitude = null,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
            CreatedBy = actor.ActorName,
            UpdatedBy = actor.ActorName,
        };

        dbContext.Appointments.Add(appointment);
        dbContext.Notifications.Add(new NotificationRecord
        {
            Id = Guid.NewGuid(),
            CompanyId = actor.CompanyId,
            AppointmentId = appointment.Id,
            RecipientRole = UserRole.Technician.ToString(),
            RecipientTechnicianId = technician.Id,
            RecipientName = technician.Name,
            Title = "Nuevo trabajo asignado",
            Message = $"Tienes un nuevo servicio ({serviceSummary}) programado para {appointment.ScheduledStart:dd/MM h:mm tt}.",
            CreatedAt = DateTimeOffset.UtcNow,
        });

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            return Conflict(new { message = "Ese técnico ya tiene un trabajo asignado en esa hora." });
        }

        var created = await dbContext.Appointments
            .Include(x => x.Customer)
            .Include(x => x.Technician)
            .FirstAsync(x => x.Id == appointment.Id && x.CompanyId == actor.CompanyId, cancellationToken);

        var detail = new AppointmentDetailResponse(
            created.ToResponse(),
            [],
            [],
            await BuildEvidenceSummaryAsync(actor.CompanyId, created.Id, created.Status, cancellationToken),
            BuildCompletionResponse(created));

        return CreatedAtAction(nameof(GetAppointment), new { id = created.Id }, detail);
    }

    [HttpPut("appointments/{id:guid}")]
    public async Task<ActionResult<AppointmentResponse>> UpdateAppointment(
        Guid id,
        [FromBody] UpdateAppointmentRequest request,
        CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);

        if (actor.EffectiveRole != UserRole.Admin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        if (string.IsNullOrWhiteSpace(request.Address))
        {
            return BadRequest(new { message = "La dirección es obligatoria." });
        }

        if (!HasSelectedServices(request.ServiceTypes))
        {
            return BadRequest(new { message = "Debe seleccionar al menos un tipo de servicio." });
        }

        if (!GoogleMapsLinkValidator.IsValid(request.MapLink))
        {
            return BadRequest(new { message = "El link del mapa debe ser una URL válida." });
        }

        if (!CanManageAppointmentFromForm(request.Status))
        {
            return BadRequest(new { message = "Los cambios operativos de estado deben hacerse desde las acciones del servicio, no desde el formulario de edición." });
        }

        var appointment = await dbContext.Appointments
            .Include(x => x.Customer)
            .Include(x => x.Technician)
            .FirstOrDefaultAsync(x => x.Id == id && x.CompanyId == actor.CompanyId, cancellationToken);

        if (appointment is null)
        {
            return NotFound();
        }

        var customer = await dbContext.Customers.FirstOrDefaultAsync(x => x.Id == request.CustomerId && x.CompanyId == actor.CompanyId, cancellationToken);
        var technician = await dbContext.Technicians.FirstOrDefaultAsync(x => x.Id == request.TechnicianId && x.CompanyId == actor.CompanyId, cancellationToken);

        if (customer is null || technician is null)
        {
            return BadRequest(new { message = "Cliente o técnico inválido." });
        }

        var technicianChanged = appointment.TechnicianId != request.TechnicianId;
        var previousStatus = appointment.Status;
        var statusChanged = previousStatus != request.Status;
        var serviceSummary = FormatServiceSummary(request.ServiceTypes);
        var cleanedMapLink = GoogleMapsLinkValidator.Normalize(request.MapLink);

        appointment.CustomerId = request.CustomerId;
        appointment.TechnicianId = request.TechnicianId;
        var scheduledStartUtc = request.ScheduledStart.ToUniversalTime();

        appointment.ScheduledStart = scheduledStartUtc;
        appointment.ScheduledStartHour = AppointmentPolicy.ToHourBucket(scheduledStartUtc);
        appointment.EstimatedDurationMinutes = AppointmentPolicy.GetEstimatedDuration(request.ServiceTypes);
        appointment.ServiceTypes = [.. request.ServiceTypes];
        appointment.Priority = request.Priority;
        appointment.Status = request.Status;
        appointment.Address = CleanText(request.Address);
        appointment.Notes = CleanText(request.Notes);
        appointment.MapLink = cleanedMapLink;

        if (cleanedMapLink is not null)
        {
            appointment.Latitude = null;
            appointment.Longitude = null;
        }
        appointment.UpdatedAt = DateTimeOffset.UtcNow;
        appointment.UpdatedBy = actor.ActorName;

        if (statusChanged)
        {
            if (!AppointmentPolicy.CanTransition(previousStatus, request.Status, actor.EffectiveRole))
            {
                return BadRequest(new { message = "Transición de estado no permitida." });
            }

            var evidenceRequirementError = await GetEvidenceRequirementErrorAsync(actor.CompanyId, appointment.Id, request.Status, cancellationToken);
            if (evidenceRequirementError is not null)
            {
                return BadRequest(new { message = evidenceRequirementError });
            }

            dbContext.StatusEvents.Add(new ServiceStatusEvent
            {
                Id = Guid.NewGuid(),
                CompanyId = actor.CompanyId,
                AppointmentId = appointment.Id,
                FromStatus = previousStatus,
                ToStatus = request.Status,
                ActorName = actor.ActorName,
                ActorRole = actor.EffectiveRole,
                ChangedAt = DateTimeOffset.UtcNow,
            });
        }

        if (technicianChanged)
        {
            dbContext.Notifications.Add(new NotificationRecord
            {
                Id = Guid.NewGuid(),
                CompanyId = actor.CompanyId,
                AppointmentId = appointment.Id,
                RecipientRole = UserRole.Technician.ToString(),
                RecipientTechnicianId = technician.Id,
                RecipientName = technician.Name,
                Title = "Trabajo reasignado",
                Message = $"Se te asignó un servicio ({serviceSummary}) para {appointment.ScheduledStart:dd/MM h:mm tt}.",
                CreatedAt = DateTimeOffset.UtcNow,
            });
        }

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            return Conflict(new { message = "Ese técnico ya tiene un trabajo asignado en esa hora." });
        }

        await dbContext.Entry(appointment).Reference(x => x.Customer).LoadAsync(cancellationToken);
        await dbContext.Entry(appointment).Reference(x => x.Technician).LoadAsync(cancellationToken);
        return Ok(appointment.ToResponse());
    }

    [HttpDelete("appointments/{id:guid}")]
    public async Task<IActionResult> DeleteAppointment(Guid id, CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);

        if (actor.EffectiveRole != UserRole.Admin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var appointment = await dbContext.Appointments
            .FirstOrDefaultAsync(x => x.Id == id && x.CompanyId == actor.CompanyId, cancellationToken);

        if (appointment is null)
        {
            return NotFound();
        }

        if (!CanBeDeleted(appointment.Status))
        {
            return BadRequest(new { message = "Solo se pueden eliminar servicios agendados que no estén completados o cancelados." });
        }

        var relatedNotifications = await dbContext.Notifications
            .Where(x => x.CompanyId == actor.CompanyId && x.AppointmentId == id)
            .ToListAsync(cancellationToken);

        foreach (var notification in relatedNotifications)
        {
            notification.AppointmentId = null;
        }

        dbContext.Appointments.Remove(appointment);
        await dbContext.SaveChangesAsync(cancellationToken);

        return NoContent();
    }

    [HttpPost("appointments/{id:guid}/evidences")]
    [RequestFormLimits(MultipartBodyLengthLimit = 9_000_000)]
    [RequestSizeLimit(9_000_000)]
    public async Task<ActionResult<AppointmentEvidenceSummaryResponse>> UploadEvidence(
        Guid id,
        [FromForm] string phase,
        [FromForm] List<IFormFile> files,
        CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        var appointment = await dbContext.Appointments
            .Include(x => x.Technician)
            .FirstOrDefaultAsync(x => x.Id == id && x.CompanyId == actor.CompanyId, cancellationToken);

        if (appointment is null)
        {
            return NotFound();
        }

        if (actor.EffectiveRole == UserRole.Technician && !TechnicianOwnsAppointment(actor, appointment))
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        if (!TryParseEvidencePhase(phase, out var evidencePhase))
        {
            return BadRequest(new { message = "La fase de evidencia debe ser 'start' o 'completed'." });
        }

        var uploadStatusError = GetEvidenceUploadStatusError(appointment.Status, evidencePhase);
        if (uploadStatusError is not null)
        {
            return BadRequest(new { message = uploadStatusError });
        }

        if (files.Count == 0)
        {
            return BadRequest(new { message = "Debes seleccionar al menos una imagen." });
        }

        if (files.Count > AppointmentEvidencePolicy.MaxFilesPerPhase)
        {
            return BadRequest(new { message = $"Solo puedes subir hasta {AppointmentEvidencePolicy.MaxFilesPerPhase} imágenes por intento." });
        }

        var existingCount = await dbContext.AppointmentEvidences
            .CountAsync(x => x.CompanyId == actor.CompanyId && x.AppointmentId == id && x.Phase == evidencePhase, cancellationToken);

        if (existingCount + files.Count > AppointmentEvidencePolicy.MaxFilesPerPhase)
        {
            return BadRequest(new { message = $"Solo se permiten {AppointmentEvidencePolicy.MaxFilesPerPhase} evidencias por fase en este servicio." });
        }

        if (!evidenceStorage.IsConfigured)
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new { message = "El almacenamiento de evidencias no está configurado todavía." });
        }

        foreach (var file in files)
        {
            if (file.Length <= 0)
            {
                return BadRequest(new { message = "Una de las imágenes está vacía." });
            }

            if (file.Length > AppointmentEvidencePolicy.MaxFileSizeBytes)
            {
                return BadRequest(new { message = "Cada imagen debe pesar 4 MB o menos." });
            }

            if (!string.Equals(file.ContentType, "image/webp", StringComparison.OrdinalIgnoreCase))
            {
                return BadRequest(new { message = "Las evidencias deben subirse en formato WebP." });
            }
        }

        foreach (var file in files)
        {
            var storagePath = BuildEvidenceStoragePath(appointment.Id, evidencePhase);

            await using var content = file.OpenReadStream();
            await evidenceStorage.UploadAsync(storagePath, content, file.ContentType, cancellationToken);

            dbContext.AppointmentEvidences.Add(new AppointmentEvidence
            {
                Id = Guid.NewGuid(),
                CompanyId = actor.CompanyId,
                AppointmentId = appointment.Id,
                Phase = evidencePhase,
                StoragePath = storagePath,
                OriginalFileName = Path.GetFileName(file.FileName),
                ContentType = file.ContentType,
                SizeBytes = file.Length,
                UploadedByName = actor.ActorName,
                UploadedByRole = actor.EffectiveRole.ToString(),
                CreatedAt = DateTimeOffset.UtcNow,
            });
        }

        appointment.UpdatedAt = DateTimeOffset.UtcNow;
        appointment.UpdatedBy = actor.ActorName;
        await dbContext.SaveChangesAsync(cancellationToken);

        return Ok(await BuildEvidenceSummaryAsync(actor.CompanyId, appointment.Id, appointment.Status, cancellationToken));
    }

    [HttpPost("appointments/{id:guid}/status")]
    public async Task<IActionResult> ChangeStatus(
        Guid id,
        [FromBody] ChangeAppointmentStatusRequest request,
        CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        var appointment = await dbContext.Appointments
            .Include(x => x.Technician)
            .FirstOrDefaultAsync(x => x.Id == id && x.CompanyId == actor.CompanyId, cancellationToken);

        if (appointment is null)
        {
            return NotFound();
        }

        if (actor.EffectiveRole == UserRole.Technician && !TechnicianOwnsAppointment(actor, appointment))
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        if (request.Status == AppointmentStatus.Cancelado && actor.EffectiveRole != UserRole.Admin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        if (!AppointmentPolicy.CanTransition(appointment.Status, request.Status, actor.EffectiveRole))
        {
            return BadRequest(new { message = "Transición de estado no permitida." });
        }

        var evidenceRequirementError = await GetEvidenceRequirementErrorAsync(actor.CompanyId, appointment.Id, request.Status, cancellationToken);
        if (evidenceRequirementError is not null)
        {
            return BadRequest(new { message = evidenceRequirementError });
        }

        if (request.TechnicianLocation is not null)
        {
            if (actor.ActualRole != UserRole.Technician)
            {
                return BadRequest(new { message = "Solo un técnico autenticado puede reportar ubicación en tiempo real." });
            }

            var providedLocationError = ValidateTechnicianLocation(request.TechnicianLocation);
            if (providedLocationError is not null)
            {
                return BadRequest(new { message = providedLocationError });
            }
        }

        if (request.Status == AppointmentStatus.EnCamino && actor.ActualRole == UserRole.Technician)
        {
            var locationError = ValidateTechnicianLocation(request.TechnicianLocation);
            if (locationError is not null)
            {
                return BadRequest(new { message = locationError });
            }
        }

        if (request.Status == AppointmentStatus.Completado)
        {
            var completionError = ValidateCompletionRequest(request.Completion);
            if (completionError is not null)
            {
                return BadRequest(new { message = completionError });
            }
        }

        var previous = appointment.Status;
        appointment.Status = request.Status;
        appointment.UpdatedAt = DateTimeOffset.UtcNow;
        appointment.UpdatedBy = actor.ActorName;

        if (request.TechnicianLocation is not null)
        {
            ApplyTechnicianLocation(appointment.Technician, request.TechnicianLocation);
        }

        if (request.Status == AppointmentStatus.Completado && request.Completion is not null)
        {
            ApplyCompletionRequest(appointment, request.Completion);
        }

        dbContext.StatusEvents.Add(new ServiceStatusEvent
        {
            Id = Guid.NewGuid(),
            CompanyId = actor.CompanyId,
            AppointmentId = appointment.Id,
            FromStatus = previous,
            ToStatus = request.Status,
            ActorName = actor.ActorName,
            ActorRole = actor.EffectiveRole,
            Latitude = request.TechnicianLocation?.Latitude,
            Longitude = request.TechnicianLocation?.Longitude,
            ChangedAt = DateTimeOffset.UtcNow,
        });

        if (request.Status is AppointmentStatus.Completado or AppointmentStatus.Cancelado)
        {
            dbContext.Notifications.Add(new NotificationRecord
            {
                Id = Guid.NewGuid(),
                CompanyId = actor.CompanyId,
                AppointmentId = appointment.Id,
                RecipientRole = UserRole.Admin.ToString(),
                RecipientName = "Admin",
                Title = request.Status == AppointmentStatus.Completado ? "Servicio completado" : "Servicio cancelado",
                Message = $"{appointment.Technician.Name} actualizó el servicio a {request.Status}.",
                CreatedAt = DateTimeOffset.UtcNow,
            });
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpPost("appointments/{id:guid}/notes")]
    public async Task<ActionResult<AppointmentNoteResponse>> AddNote(
        Guid id,
        [FromBody] AddAppointmentNoteRequest request,
        CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        var appointment = await dbContext.Appointments
            .Include(x => x.Technician)
            .FirstOrDefaultAsync(x => x.Id == id && x.CompanyId == actor.CompanyId, cancellationToken);

        if (appointment is null)
        {
            return NotFound();
        }

        if (actor.EffectiveRole == UserRole.Technician && !TechnicianOwnsAppointment(actor, appointment))
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        if (string.IsNullOrWhiteSpace(request.Content))
        {
            return BadRequest(new { message = "La nota no puede estar vacía." });
        }

        var note = new AppointmentNote
        {
            Id = Guid.NewGuid(),
            CompanyId = actor.CompanyId,
            AppointmentId = appointment.Id,
            AuthorName = actor.ActorName,
            AuthorRole = actor.EffectiveRole.ToString(),
            Content = CleanText(request.Content),
            CreatedAt = DateTimeOffset.UtcNow,
        };

        dbContext.AppointmentNotes.Add(note);
        await dbContext.SaveChangesAsync(cancellationToken);

        return Ok(new AppointmentNoteResponse(note.Id, note.AuthorName, note.AuthorRole, note.Content, note.CreatedAt));
    }
}
