namespace AirSolutions.Infrastructure.Storage;

public interface IAppointmentEvidenceStorage
{
    bool IsConfigured { get; }

    Task UploadAsync(string objectPath, Stream content, string contentType, CancellationToken cancellationToken);

    Task DeleteAsync(string objectPath, CancellationToken cancellationToken);

    Task<string> CreateSignedReadUrlAsync(string objectPath, TimeSpan lifetime, CancellationToken cancellationToken);
}
