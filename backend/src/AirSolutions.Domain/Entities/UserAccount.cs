using AirSolutions.Domain.Enums;

namespace AirSolutions.Domain.Entities;

public class UserAccount
{
    public Guid Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public UserRole Role { get; set; }
    public Guid? TechnicianId { get; set; }
    public Technician? Technician { get; set; }
}
