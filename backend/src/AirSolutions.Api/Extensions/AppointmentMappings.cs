using AirSolutions.Application.Contracts;
using AirSolutions.Domain.Entities;

namespace AirSolutions.Api.Extensions;

public static class AppointmentMappings
{
    public static AppointmentResponse ToResponse(this ServiceAppointment appointment)
    {
        return new AppointmentResponse(
            appointment.Id,
            appointment.CustomerId,
            appointment.Customer.Name,
            appointment.Customer.Phone,
            appointment.TechnicianId,
            appointment.Technician.Name,
            appointment.ScheduledStart,
            appointment.EstimatedDurationMinutes,
            appointment.ServiceTypes,
            appointment.Priority,
            appointment.Status,
            appointment.Address,
            appointment.Notes,
            appointment.MapLink,
            appointment.Latitude,
            appointment.Longitude);
    }
}
