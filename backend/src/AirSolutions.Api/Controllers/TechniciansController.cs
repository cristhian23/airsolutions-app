using AirSolutions.Api.Extensions;
using AirSolutions.Application.Contracts;
using AirSolutions.Domain.Enums;
using AirSolutions.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AirSolutions.Api.Controllers;

[ApiController]
[Route("api/technicians")]
[Authorize]
public class TechniciansController(AirSolutionsDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<TechnicianResponse>>> Get(CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        if (actor.ActualRole != UserRole.Admin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var technicians = await dbContext.Technicians
            .Where(x => x.CompanyId == actor.CompanyId)
            .OrderBy(x => x.Name)
            .Select(x => new TechnicianResponse(
                x.Id,
                x.Name,
                x.Phone,
                x.LastKnownLatitude,
                x.LastKnownLongitude,
                x.LastKnownLocationCapturedAt))
            .ToListAsync(cancellationToken);

        return Ok(technicians);
    }
}
