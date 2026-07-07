using AirSolutions.Infrastructure.Storage;
using System.Collections.Concurrent;

namespace AirSolutions.Api.Tests;

internal sealed class FakeAppointmentEvidenceStorage : IAppointmentEvidenceStorage, ICompanyLogoStorage
{
    private readonly ConcurrentDictionary<string, byte[]> _objects = new(StringComparer.OrdinalIgnoreCase);

    public bool IsConfigured => true;

    public async Task UploadAsync(string objectPath, Stream content, string contentType, CancellationToken cancellationToken)
    {
        using var memoryStream = new MemoryStream();
        await content.CopyToAsync(memoryStream, cancellationToken);
        _objects[objectPath] = memoryStream.ToArray();
    }

    public Task DeleteAsync(string objectPath, CancellationToken cancellationToken)
    {
        _objects.TryRemove(objectPath, out _);
        return Task.CompletedTask;
    }

    public Task<string> CreateSignedReadUrlAsync(string objectPath, TimeSpan lifetime, CancellationToken cancellationToken)
    {
        if (!_objects.ContainsKey(objectPath))
        {
            throw new InvalidOperationException($"Missing fake evidence object at path '{objectPath}'.");
        }

        var expiresAt = DateTimeOffset.UtcNow.Add(lifetime).ToUnixTimeSeconds();
        var encodedPath = Uri.EscapeDataString(objectPath);
        return Task.FromResult($"https://example.test/storage/{encodedPath}?expires={expiresAt}");
    }
}
