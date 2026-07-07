using AirSolutions.Domain.Enums;

namespace AirSolutions.Domain.Entities;

public class UserAccount
{
    public Guid Id { get; set; }
    public Guid CompanyId { get; set; }
    public Company? Company { get; set; }
    public string Username { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public bool IsCompanyPrimaryAdmin { get; set; }
    public string AuthVersion { get; set; } = Guid.NewGuid().ToString("N");
    public DateTimeOffset? PasswordChangedAt { get; set; }
    public UserRole Role { get; set; }
    public Guid? TechnicianId { get; set; }
    public Technician? Technician { get; set; }
}
