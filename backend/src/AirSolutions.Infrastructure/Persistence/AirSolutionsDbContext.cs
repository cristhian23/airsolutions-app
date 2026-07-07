using AirSolutions.Domain.Entities;
using AirSolutions.Domain.Enums;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;

namespace AirSolutions.Infrastructure.Persistence;

public class AirSolutionsDbContext(DbContextOptions<AirSolutionsDbContext> options) : DbContext(options)
{
    public DbSet<Company> Companies => Set<Company>();
    public DbSet<UserAccount> Users => Set<UserAccount>();
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Technician> Technicians => Set<Technician>();
    public DbSet<ServiceAppointment> Appointments => Set<ServiceAppointment>();
    public DbSet<AppointmentEvidence> AppointmentEvidences => Set<AppointmentEvidence>();
    public DbSet<ServiceStatusEvent> StatusEvents => Set<ServiceStatusEvent>();
    public DbSet<AppointmentNote> AppointmentNotes => Set<AppointmentNote>();
    public DbSet<NotificationRecord> Notifications => Set<NotificationRecord>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Company>(builder =>
        {
            builder.ToTable("companies");
            builder.HasKey(x => x.Id);
            builder.Property(x => x.Name).HasMaxLength(150);
            builder.Property(x => x.Slug).HasMaxLength(120);
            builder.Property(x => x.LogoPath).HasMaxLength(1200);
            builder.Property(x => x.PrimaryColor).HasMaxLength(7);
            builder.Property(x => x.SecondaryColor).HasMaxLength(7);
            builder.HasIndex(x => x.Slug).IsUnique();
        });

        modelBuilder.Entity<UserAccount>(builder =>
        {
            builder.ToTable("users");
            builder.HasKey(x => x.Id);
            builder.Property(x => x.CompanyId);
            builder.Property(x => x.Username).HasMaxLength(80).HasColumnType("citext");
            builder.Property(x => x.PasswordHash).HasMaxLength(500);
            builder.Property(x => x.AuthVersion).HasMaxLength(40);
            builder.Property(x => x.Role).HasConversion<string>();
            builder.HasIndex(x => new { x.CompanyId, x.Username }).IsUnique();
            builder.HasOne(x => x.Company).WithMany().HasForeignKey(x => x.CompanyId).OnDelete(DeleteBehavior.Restrict);
            builder.HasOne(x => x.Technician).WithMany().HasForeignKey(x => x.TechnicianId).OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Customer>(builder =>
        {
            builder.ToTable("customers");
            builder.HasKey(x => x.Id);
            builder.Property(x => x.CompanyId);
            builder.Property(x => x.Name).HasMaxLength(150);
            builder.Property(x => x.Phone).HasMaxLength(40);
            builder.Property(x => x.MapLink).HasMaxLength(2000);
            builder.HasIndex(x => new { x.CompanyId, x.Name });
            builder.HasOne(x => x.Company).WithMany().HasForeignKey(x => x.CompanyId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Technician>(builder =>
        {
            builder.ToTable("technicians");
            builder.HasKey(x => x.Id);
            builder.Property(x => x.CompanyId);
            builder.Property(x => x.Name).HasMaxLength(150);
            builder.Property(x => x.Phone).HasMaxLength(40);
            builder.Property(x => x.CreatedBy).HasMaxLength(120);
            builder.Property(x => x.LastKnownLatitude).HasPrecision(9, 6);
            builder.Property(x => x.LastKnownLongitude).HasPrecision(9, 6);
            builder.HasOne(x => x.Company).WithMany().HasForeignKey(x => x.CompanyId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ServiceAppointment>(builder =>
        {
            builder.ToTable("service_appointments");
            builder.HasKey(x => x.Id);
            builder.Property(x => x.CompanyId);
            var serviceTypesProperty = builder.Property(x => x.ServiceTypes)
                .HasConversion(
                    serviceTypes => JsonSerializer.Serialize(serviceTypes, (JsonSerializerOptions?)null),
                    value => JsonSerializer.Deserialize<List<ServiceType>>(value, (JsonSerializerOptions?)null) ?? new List<ServiceType>(),
                    new ValueComparer<List<ServiceType>>(
                        (left, right) => left!.SequenceEqual(right!),
                        serviceTypes => serviceTypes.Aggregate(0, (current, serviceType) => HashCode.Combine(current, serviceType)),
                        serviceTypes => serviceTypes.ToList()));

            if (Database.ProviderName == "Npgsql.EntityFrameworkCore.PostgreSQL")
            {
                serviceTypesProperty.HasColumnType("jsonb");
            }
            builder.Property(x => x.Priority).HasConversion<string>();
            builder.Property(x => x.Status).HasConversion<string>();
            builder.Property(x => x.Address).HasMaxLength(300);
            builder.Property(x => x.Notes).HasMaxLength(2000);
            builder.Property(x => x.MapLink).HasMaxLength(2000);
            builder.Property(x => x.Latitude).HasPrecision(9, 6);
            builder.Property(x => x.Longitude).HasPrecision(9, 6);
            builder.Property(x => x.CompletionReceiverRelationship).HasConversion<string>();
            builder.Property(x => x.CompletionReceiverName).HasMaxLength(150);
            builder.Property(x => x.CompletionSignatureDataUrl).HasColumnType("text");
            builder.Property(x => x.CompletionWithoutSignatureReason).HasConversion<string>();
            builder.Property(x => x.CompletionWithoutSignatureDetail).HasMaxLength(250);
            builder.Property(x => x.CreatedBy).HasMaxLength(120);
            builder.Property(x => x.UpdatedBy).HasMaxLength(120);
            builder.HasIndex(x => new { x.CompanyId, x.TechnicianId, x.ScheduledStartHour }).IsUnique();
            builder.HasOne(x => x.Company).WithMany().HasForeignKey(x => x.CompanyId).OnDelete(DeleteBehavior.Restrict);
            builder.HasOne(x => x.Customer).WithMany().HasForeignKey(x => x.CustomerId);
            builder.HasOne(x => x.Technician).WithMany().HasForeignKey(x => x.TechnicianId);
        });

        modelBuilder.Entity<AppointmentEvidence>(builder =>
        {
            builder.ToTable("appointment_evidences");
            builder.HasKey(x => x.Id);
            builder.Property(x => x.CompanyId);
            builder.Property(x => x.Phase).HasConversion<string>();
            builder.Property(x => x.StoragePath).HasMaxLength(1200);
            builder.Property(x => x.OriginalFileName).HasMaxLength(260);
            builder.Property(x => x.ContentType).HasMaxLength(120);
            builder.Property(x => x.UploadedByName).HasMaxLength(120);
            builder.Property(x => x.UploadedByRole).HasMaxLength(50);
            builder.HasIndex(x => new { x.AppointmentId, x.Phase });
            builder.HasOne(x => x.Company).WithMany().HasForeignKey(x => x.CompanyId).OnDelete(DeleteBehavior.Restrict);
            builder.HasOne(x => x.Appointment).WithMany(x => x.Evidences).HasForeignKey(x => x.AppointmentId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ServiceStatusEvent>(builder =>
        {
            builder.ToTable("service_status_events");
            builder.HasKey(x => x.Id);
            builder.Property(x => x.CompanyId);
            builder.Property(x => x.FromStatus).HasConversion<string>();
            builder.Property(x => x.ToStatus).HasConversion<string>();
            builder.Property(x => x.ActorRole).HasConversion<string>();
            builder.Property(x => x.ActorName).HasMaxLength(120);
            builder.Property(x => x.Latitude).HasPrecision(9, 6);
            builder.Property(x => x.Longitude).HasPrecision(9, 6);
            builder.HasOne(x => x.Company).WithMany().HasForeignKey(x => x.CompanyId).OnDelete(DeleteBehavior.Restrict);
            builder.HasOne(x => x.Appointment).WithMany(x => x.StatusEvents).HasForeignKey(x => x.AppointmentId);
        });

        modelBuilder.Entity<AppointmentNote>(builder =>
        {
            builder.ToTable("appointment_notes");
            builder.HasKey(x => x.Id);
            builder.Property(x => x.CompanyId);
            builder.Property(x => x.AuthorName).HasMaxLength(120);
            builder.Property(x => x.AuthorRole).HasMaxLength(50);
            builder.Property(x => x.Content).HasMaxLength(2000);
            builder.HasOne(x => x.Company).WithMany().HasForeignKey(x => x.CompanyId).OnDelete(DeleteBehavior.Restrict);
            builder.HasOne(x => x.Appointment).WithMany(x => x.NotesHistory).HasForeignKey(x => x.AppointmentId);
        });

        modelBuilder.Entity<NotificationRecord>(builder =>
        {
            builder.ToTable("notifications");
            builder.HasKey(x => x.Id);
            builder.Property(x => x.CompanyId);
            builder.Property(x => x.RecipientRole).HasMaxLength(50);
            builder.Property(x => x.RecipientTechnicianId);
            builder.Property(x => x.RecipientName).HasMaxLength(120);
            builder.Property(x => x.Title).HasMaxLength(200);
            builder.Property(x => x.Message).HasMaxLength(500);
            builder.HasIndex(x => x.CompanyId);
            builder.HasOne(x => x.Company).WithMany().HasForeignKey(x => x.CompanyId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}
