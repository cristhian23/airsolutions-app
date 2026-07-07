using AirSolutions.Domain.Enums;

namespace AirSolutions.Domain.Entities;

public class ServiceStatusEvent
{
    public Guid Id { get; set; }
    public Guid CompanyId { get; set; }
    public Company? Company { get; set; }
    public Guid AppointmentId { get; set; }
    public ServiceAppointment Appointment { get; set; } = null!;
    public AppointmentStatus FromStatus { get; set; }
    public AppointmentStatus ToStatus { get; set; }
    public string ActorName { get; set; } = string.Empty;
    public UserRole ActorRole { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public DateTimeOffset ChangedAt { get; set; }
}
