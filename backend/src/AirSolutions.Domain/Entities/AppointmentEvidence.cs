using AirSolutions.Domain.Enums;

namespace AirSolutions.Domain.Entities;

public class AppointmentEvidence
{
    public Guid Id { get; set; }
    public Guid CompanyId { get; set; }
    public Company? Company { get; set; }
    public Guid AppointmentId { get; set; }
    public ServiceAppointment Appointment { get; set; } = null!;
    public AppointmentEvidencePhase Phase { get; set; }
    public string StoragePath { get; set; } = string.Empty;
    public string OriginalFileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public string UploadedByName { get; set; } = string.Empty;
    public string UploadedByRole { get; set; } = string.Empty;
    public DateTimeOffset CreatedAt { get; set; }
}
