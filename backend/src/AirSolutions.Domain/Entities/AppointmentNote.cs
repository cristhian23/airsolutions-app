namespace AirSolutions.Domain.Entities;

public class AppointmentNote
{
    public Guid Id { get; set; }
    public Guid CompanyId { get; set; }
    public Company? Company { get; set; }
    public Guid AppointmentId { get; set; }
    public ServiceAppointment Appointment { get; set; } = null!;
    public string AuthorName { get; set; } = string.Empty;
    public string AuthorRole { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public DateTimeOffset CreatedAt { get; set; }
}
