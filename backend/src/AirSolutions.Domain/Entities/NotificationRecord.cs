namespace AirSolutions.Domain.Entities;

public class NotificationRecord
{
    public Guid Id { get; set; }
    public Guid CompanyId { get; set; }
    public Company? Company { get; set; }
    public Guid? AppointmentId { get; set; }
    public string RecipientRole { get; set; } = string.Empty;
    public Guid? RecipientTechnicianId { get; set; }
    public string RecipientName { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}
