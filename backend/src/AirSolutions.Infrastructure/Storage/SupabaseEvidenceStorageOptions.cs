namespace AirSolutions.Infrastructure.Storage;

public sealed class SupabaseEvidenceStorageOptions
{
    public string? Url { get; set; }

    public string? ServiceRoleKey { get; set; }

    public string? BucketName { get; set; }

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(Url)
        && !string.IsNullOrWhiteSpace(ServiceRoleKey)
        && !string.IsNullOrWhiteSpace(BucketName);
}
