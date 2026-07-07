using AirSolutions.Api.Extensions;
using AirSolutions.Api.Validation;
using AirSolutions.Application.Contracts;
using AirSolutions.Domain.Entities;
using AirSolutions.Domain.Enums;
using AirSolutions.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AirSolutions.Api.Controllers;

[ApiController]
[Route("api/customers")]
[Authorize]
public class CustomersController(AirSolutionsDbContext dbContext) : ControllerBase
{
    private static string CleanText(string? value) => value?.Trim() ?? string.Empty;

    private static string NormalizeCustomerName(string? value) => value?.Trim().ToUpperInvariant() ?? string.Empty;

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<CustomerResponse>>> Get(CancellationToken cancellationToken)
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        if (actor.EffectiveRole != UserRole.Admin)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var customers = await dbContext.Customers
            .Where(x => x.CompanyId == actor.CompanyId)
            .OrderBy(x => x.Name)
            .Select(x => new CustomerResponse(x.Id, x.Name, x.Phone, x.MapLink))
            .ToListAsync(cancellationToken);

        return Ok(customers);
    }

    [HttpPost]
    public async Task<ActionResult<CustomerResponse>> Create([FromBody] CreateCustomerRequest request, CancellationToken cancellationToken)
    {
        if (!IsAdmin())
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Phone))
        {
            return BadRequest(new { message = "El nombre y el teléfono del cliente son obligatorios." });
        }

        if (!GoogleMapsLinkValidator.IsValid(request.MapLink))
        {
            return BadRequest(new { message = "El link del mapa debe ser una URL válida." });
        }

        var normalizedName = NormalizeCustomerName(request.Name);
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        var exists = await dbContext.Customers.AnyAsync(
            x => x.CompanyId == actor.CompanyId && x.Name.ToUpper() == normalizedName,
            cancellationToken);
        if (exists)
        {
            return Conflict(new { message = "Ya existe un cliente con ese nombre." });
        }

        var customer = new Customer
        {
            Id = Guid.NewGuid(),
            CompanyId = actor.CompanyId,
            Name = CleanText(request.Name),
            Phone = CleanText(request.Phone),
            MapLink = GoogleMapsLinkValidator.Normalize(request.MapLink),
        };

        dbContext.Customers.Add(customer);
        await dbContext.SaveChangesAsync(cancellationToken);

        return Created($"/api/customers/{customer.Id}", ToResponse(customer));
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<CustomerResponse>> Update(Guid id, [FromBody] UpdateCustomerRequest request, CancellationToken cancellationToken)
    {
        if (!IsAdmin())
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Phone))
        {
            return BadRequest(new { message = "El nombre y el teléfono del cliente son obligatorios." });
        }

        if (!GoogleMapsLinkValidator.IsValid(request.MapLink))
        {
            return BadRequest(new { message = "El link del mapa debe ser una URL válida." });
        }

        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        var customer = await dbContext.Customers.FirstOrDefaultAsync(x => x.Id == id && x.CompanyId == actor.CompanyId, cancellationToken);
        if (customer is null)
        {
            return NotFound();
        }

        var normalizedName = NormalizeCustomerName(request.Name);
        var exists = await dbContext.Customers.AnyAsync(
            x => x.CompanyId == actor.CompanyId && x.Id != id && x.Name.ToUpper() == normalizedName,
            cancellationToken);
        if (exists)
        {
            return Conflict(new { message = "Ya existe un cliente con ese nombre." });
        }

        customer.Name = CleanText(request.Name);
        customer.Phone = CleanText(request.Phone);
        customer.MapLink = GoogleMapsLinkValidator.Normalize(request.MapLink);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(ToResponse(customer));
    }

    private bool IsAdmin()
    {
        var actor = AuthenticatedActorContextAccessor.From(HttpContext);
        return actor.EffectiveRole == UserRole.Admin;
    }

    private static CustomerResponse ToResponse(Customer customer)
    {
        return new CustomerResponse(customer.Id, customer.Name, customer.Phone, customer.MapLink);
    }
}
