using AirSolutions.Api.Extensions;
using AirSolutions.Application.Contracts;
using AirSolutions.Domain.Enums;
using AirSolutions.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AirSolutions.Api.Controllers;

[ApiController]
[Route("api/notifications")]
[Authorize]
public class NotificationsController(AirSolutionsDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<NotificationResponse>>> Get(CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);

        var query = dbContext.Notifications.Where(x => x.CompanyId == actor.CompanyId).AsQueryable();

        if (actor.EffectiveRole == UserRole.Technician)
        {
            if (!actor.TechnicianId.HasValue)
            {
                return StatusCode(StatusCodes.Status403Forbidden);
            }

            query = query.Where(x => x.RecipientRole == UserRole.Technician.ToString() && x.RecipientTechnicianId == actor.TechnicianId.Value);
        }
        else
        {
            query = query.Where(x => x.RecipientRole == UserRole.Admin.ToString());
        }

        var notifications = await query
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new NotificationResponse(
                x.Id,
                x.AppointmentId,
                x.RecipientRole,
                x.RecipientName,
                x.Title,
                x.Message,
                x.IsRead,
                x.CreatedAt))
            .ToListAsync(cancellationToken);

        return Ok(notifications);
    }

    [HttpPatch("{id:guid}/read")]
    public async Task<IActionResult> MarkAsRead(Guid id, CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        var notification = await dbContext.Notifications.FirstOrDefaultAsync(x => x.Id == id && x.CompanyId == actor.CompanyId, cancellationToken);

        if (notification is null)
        {
            return NotFound();
        }

        var canAccess = actor.EffectiveRole == UserRole.Admin
            ? notification.RecipientRole == UserRole.Admin.ToString()
            : actor.TechnicianId.HasValue
              && notification.RecipientRole == UserRole.Technician.ToString()
              && notification.RecipientTechnicianId == actor.TechnicianId.Value;

        if (!canAccess)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        notification.IsRead = true;
        await dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }
}
