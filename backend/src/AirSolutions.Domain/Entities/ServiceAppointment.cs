using AirSolutions.Domain.Enums;

namespace AirSolutions.Domain.Entities;

public class ServiceAppointment
{
    public Guid Id { get; set; }
    public Guid CompanyId { get; set; }
    public Company? Company { get; set; }
    public Guid CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;
    public Guid TechnicianId { get; set; }
    public Technician Technician { get; set; } = null!;
    public DateTimeOffset ScheduledStart { get; set; }
    public DateTimeOffset ScheduledStartHour { get; set; }
    public int EstimatedDurationMinutes { get; set; }
    public List<ServiceType> ServiceTypes { get; set; } = [];
    public AppointmentPriority Priority { get; set; }
    public AppointmentStatus Status { get; set; }
    public string Address { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
    public string? MapLink { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public CompletionReceiverRelationship? CompletionReceiverRelationship { get; set; }
    public string? CompletionReceiverName { get; set; }
    public string? CompletionSignatureDataUrl { get; set; }
    public CompletionWithoutSignatureReason? CompletionWithoutSignatureReason { get; set; }
    public string? CompletionWithoutSignatureDetail { get; set; }
    public DateTimeOffset? CompletionCapturedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public string CreatedBy { get; set; } = string.Empty;
    public string UpdatedBy { get; set; } = string.Empty;
    public List<ServiceStatusEvent> StatusEvents { get; set; } = [];
    public List<AppointmentNote> NotesHistory { get; set; } = [];
    public List<AppointmentEvidence> Evidences { get; set; } = [];
}
