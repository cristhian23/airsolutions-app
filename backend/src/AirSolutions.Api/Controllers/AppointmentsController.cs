using AirSolutions.Api.Extensions;
using AirSolutions.Application.Contracts;
using AirSolutions.Domain.Entities;
using AirSolutions.Domain.Enums;
using AirSolutions.Domain.Services;
using AirSolutions.Infrastructure.Persistence;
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
public class AppointmentsController(AirSolutionsDbContext dbContext) : ControllerBase
{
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
        return actor.TechnicianId.HasValue && appointment.TechnicianId == actor.TechnicianId.Value;
    }

    private static bool CanBeDeleted(AppointmentStatus status)
    {
        return status is not AppointmentStatus.Completado and not AppointmentStatus.Cancelado;
    }

    [HttpGet("appointments")]
    public async Task<ActionResult<IReadOnlyList<AppointmentResponse>>> GetAppointments(
        [FromQuery] DateTimeOffset? from,
        [FromQuery] DateTimeOffset? to,
        [FromQuery] Guid? technicianId,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Appointments
            .Include(x => x.Customer)
            .Include(x => x.Technician)
            .AsQueryable();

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

        var actor = AuthenticatedActorContextAccessor.From(HttpContext);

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
        var appointment = await dbContext.Appointments
            .Include(x => x.Customer)
            .Include(x => x.Technician)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (appointment is null)
        {
            return NotFound();
        }

        var actor = AuthenticatedActorContextAccessor.From(HttpContext);

        if (actor.EffectiveRole == UserRole.Technician && !TechnicianOwnsAppointment(actor, appointment))
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var events = await dbContext.StatusEvents
            .Where(x => x.AppointmentId == id)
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
            .Where(x => x.AppointmentId == id)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new AppointmentNoteResponse(
                x.Id,
                x.AuthorName,
                x.AuthorRole,
                x.Content,
                x.CreatedAt))
            .ToListAsync(cancellationToken);

        return Ok(new AppointmentDetailResponse(appointment.ToResponse(), events, notes));
    }

    [HttpGet("appointments/{id:guid}/events")]
    public async Task<ActionResult<IReadOnlyList<AppointmentStatusEventResponse>>> GetEvents(Guid id, CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        var appointment = await dbContext.Appointments
            .Include(x => x.Technician)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (appointment is null)
        {
            return NotFound();
        }

        if (actor.EffectiveRole == UserRole.Technician && !TechnicianOwnsAppointment(actor, appointment))
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var events = await dbContext.StatusEvents
            .Where(x => x.AppointmentId == id)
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
            .Where(x => x.TechnicianId == actor.TechnicianId.Value)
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

        var customer = await dbContext.Customers.FirstOrDefaultAsync(x => x.Id == request.CustomerId, cancellationToken);
        var technician = await dbContext.Technicians.FirstOrDefaultAsync(x => x.Id == request.TechnicianId, cancellationToken);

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
            .FirstAsync(x => x.Id == appointment.Id, cancellationToken);

        var detail = new AppointmentDetailResponse(created.ToResponse(), [], []);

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

        var appointment = await dbContext.Appointments
            .Include(x => x.Customer)
            .Include(x => x.Technician)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (appointment is null)
        {
            return NotFound();
        }

        var customer = await dbContext.Customers.FirstOrDefaultAsync(x => x.Id == request.CustomerId, cancellationToken);
        var technician = await dbContext.Technicians.FirstOrDefaultAsync(x => x.Id == request.TechnicianId, cancellationToken);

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

            dbContext.StatusEvents.Add(new ServiceStatusEvent
            {
                Id = Guid.NewGuid(),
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
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (appointment is null)
        {
            return NotFound();
        }

        if (!CanBeDeleted(appointment.Status))
        {
            return BadRequest(new { message = "Solo se pueden eliminar servicios agendados que no estén completados o cancelados." });
        }

        var relatedNotifications = await dbContext.Notifications
            .Where(x => x.AppointmentId == id)
            .ToListAsync(cancellationToken);

        foreach (var notification in relatedNotifications)
        {
            notification.AppointmentId = null;
        }

        dbContext.Appointments.Remove(appointment);
        await dbContext.SaveChangesAsync(cancellationToken);

        return NoContent();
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
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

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

        var previous = appointment.Status;
        appointment.Status = request.Status;
        appointment.UpdatedAt = DateTimeOffset.UtcNow;
        appointment.UpdatedBy = actor.ActorName;

        dbContext.StatusEvents.Add(new ServiceStatusEvent
        {
            Id = Guid.NewGuid(),
            AppointmentId = appointment.Id,
            FromStatus = previous,
            ToStatus = request.Status,
            ActorName = actor.ActorName,
            ActorRole = actor.EffectiveRole,
            ChangedAt = DateTimeOffset.UtcNow,
        });

        if (request.Status is AppointmentStatus.Completado or AppointmentStatus.Cancelado)
        {
            dbContext.Notifications.Add(new NotificationRecord
            {
                Id = Guid.NewGuid(),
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
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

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
