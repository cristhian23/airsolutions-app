using AirSolutions.Domain.Entities;
using AirSolutions.Domain.Enums;
using AirSolutions.Domain.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace AirSolutions.Infrastructure.Persistence;

public static class DevelopmentDataSeeder
{
    public static async Task SeedAsync(
        AirSolutionsDbContext dbContext,
        bool enabled = false,
        CancellationToken cancellationToken = default)
    {
        if (!enabled)
        {
            throw new InvalidOperationException(
                "Development data seeding is disabled. Enable it explicitly before running the seeder.");
        }

        var passwordHasher = new PasswordHasher<UserAccount>();

        var technicianSeeds = new[]
        {
            new Technician { Id = Guid.Parse("11111111-1111-1111-1111-111111111111"), Name = "Luis Mena", Phone = "809-555-0101" },
            new Technician { Id = Guid.Parse("22222222-2222-2222-2222-222222222222"), Name = "Rosa Feliz", Phone = "809-555-0102" },
        };

        foreach (var technician in technicianSeeds)
        {
            var exists = await dbContext.Technicians.AnyAsync(x => x.Name == technician.Name, cancellationToken);
            if (!exists)
            {
                dbContext.Technicians.Add(technician);
            }
        }

        var customerSeeds = new[]
        {
            new Customer { Id = Guid.Parse("aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1"), Name = "Pamela Marte", Phone = "809-555-1101" },
            new Customer { Id = Guid.Parse("aaaaaaa2-aaaa-aaaa-aaaa-aaaaaaaaaaa2"), Name = "Hotel Cielo Azul", Phone = "809-555-1102" },
            new Customer { Id = Guid.Parse("aaaaaaa3-aaaa-aaaa-aaaa-aaaaaaaaaaa3"), Name = "Carlos Núñez", Phone = "809-555-1103" },
            new Customer { Id = Guid.Parse("aaaaaaa4-aaaa-aaaa-aaaa-aaaaaaaaaaa4"), Name = "Mariela Gómez", Phone = "809-555-1104" },
            new Customer { Id = Guid.Parse("aaaaaaa5-aaaa-aaaa-aaaa-aaaaaaaaaaa5"), Name = "Residencial Palma Real", Phone = "809-555-1105" },
        };

        foreach (var customer in customerSeeds)
        {
            var exists = await dbContext.Customers.AnyAsync(x => x.Name == customer.Name, cancellationToken);
            if (!exists)
            {
                dbContext.Customers.Add(customer);
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        var luisMena = await dbContext.Technicians.SingleAsync(x => x.Name == "Luis Mena", cancellationToken);
        var userSeeds = new[]
        {
            new UserAccount
            {
                Id = Guid.Parse("ccccccc1-cccc-cccc-cccc-ccccccccccc1"),
                Username = "admin",
                PasswordHash = string.Empty,
                Role = UserRole.Admin,
            },
            new UserAccount
            {
                Id = Guid.Parse("ccccccc2-cccc-cccc-cccc-ccccccccccc2"),
                Username = "tecnico",
                PasswordHash = string.Empty,
                Role = UserRole.Technician,
                TechnicianId = luisMena.Id,
            },
        };

        foreach (var userSeed in userSeeds)
        {
            userSeed.PasswordHash = passwordHasher.HashPassword(userSeed, userSeed.Username == "admin" ? "admin1234" : "tec1234");

            var existingUser = userSeed.Role == UserRole.Admin
                ? await dbContext.Users.FirstOrDefaultAsync(
                    x => x.Username == userSeed.Username || x.Username == "user",
                    cancellationToken)
                : await dbContext.Users.FirstOrDefaultAsync(x => x.Username == userSeed.Username, cancellationToken);

            if (existingUser is null)
            {
                dbContext.Users.Add(userSeed);
                continue;
            }

            existingUser.Username = userSeed.Username;
            existingUser.Role = userSeed.Role;
            existingUser.TechnicianId = userSeed.TechnicianId;
            existingUser.PasswordHash = userSeed.PasswordHash;
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        if (!await dbContext.Appointments.AnyAsync(cancellationToken))
        {
            var pamelaMarte = await dbContext.Customers.SingleAsync(x => x.Name == "Pamela Marte", cancellationToken);
            var hotelCieloAzul = await dbContext.Customers.SingleAsync(x => x.Name == "Hotel Cielo Azul", cancellationToken);
            var rosaFeliz = await dbContext.Technicians.SingleAsync(x => x.Name == "Rosa Feliz", cancellationToken);
            var today = DateTime.UtcNow.Date;
            var appointmentSeeds = new[]
            {
                new ServiceAppointment
                {
                    Id = Guid.Parse("bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbb1"),
                    CustomerId = pamelaMarte.Id,
                    TechnicianId = luisMena.Id,
                    ScheduledStart = new DateTimeOffset(today.AddHours(9), TimeSpan.Zero),
                    ScheduledStartHour = AppointmentPolicy.ToHourBucket(new DateTimeOffset(today.AddHours(9), TimeSpan.Zero)),
                    EstimatedDurationMinutes = AppointmentPolicy.GetEstimatedDuration(ServiceType.Mantenimiento),
                    ServiceTypes = [ServiceType.Mantenimiento, ServiceType.Lavado],
                    Priority = AppointmentPriority.Normal,
                    Status = AppointmentStatus.Pendiente,
                    Address = "Av. Winston Churchill 10, Santo Domingo",
                    Notes = "Revisar drenaje y limpieza general.",
                    Latitude = 18.471860m,
                    Longitude = -69.941210m,
                    CreatedAt = DateTimeOffset.UtcNow,
                    UpdatedAt = DateTimeOffset.UtcNow,
                    CreatedBy = "system",
                    UpdatedBy = "system",
                },
                new ServiceAppointment
                {
                    Id = Guid.Parse("bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2"),
                    CustomerId = hotelCieloAzul.Id,
                    TechnicianId = rosaFeliz.Id,
                    ScheduledStart = new DateTimeOffset(today.AddHours(14), TimeSpan.Zero),
                    ScheduledStartHour = AppointmentPolicy.ToHourBucket(new DateTimeOffset(today.AddHours(14), TimeSpan.Zero)),
                    EstimatedDurationMinutes = AppointmentPolicy.GetEstimatedDuration(ServiceType.Reparacion),
                    ServiceTypes = [ServiceType.Reparacion],
                    Priority = AppointmentPriority.Alta,
                    Status = AppointmentStatus.Confirmado,
                    Address = "Calle El Sol 25, Santiago",
                    Notes = "Equipo no enfría correctamente desde anoche.",
                    Latitude = null,
                    Longitude = null,
                    CreatedAt = DateTimeOffset.UtcNow,
                    UpdatedAt = DateTimeOffset.UtcNow,
                    CreatedBy = "system",
                    UpdatedBy = "system",
                },
            };

            dbContext.Appointments.AddRange(appointmentSeeds);
            await dbContext.SaveChangesAsync(cancellationToken);
        }
    }
}
