namespace AirSolutions.Domain.Entities;

public class Technician
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
}
