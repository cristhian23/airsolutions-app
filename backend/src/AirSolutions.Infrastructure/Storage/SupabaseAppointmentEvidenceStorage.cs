using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;

namespace AirSolutions.Infrastructure.Storage;

public sealed class SupabaseAppointmentEvidenceStorage(
    HttpClient httpClient,
    IOptions<SupabaseEvidenceStorageOptions> optionsAccessor) : IAppointmentEvidenceStorage, ICompanyLogoStorage
{
    private readonly HttpClient _httpClient = httpClient;
    private readonly SupabaseEvidenceStorageOptions _options = optionsAccessor.Value;

    public bool IsConfigured => _options.IsConfigured;

    public async Task UploadAsync(string objectPath, Stream content, string contentType, CancellationToken cancellationToken)
    {
        EnsureConfigured();

        using var request = new HttpRequestMessage(HttpMethod.Post, BuildStorageUri($"object/{EncodeBucket()}/{EncodeObjectPath(objectPath)}"));
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.ServiceRoleKey);
        request.Headers.TryAddWithoutValidation("apikey", _options.ServiceRoleKey);
        request.Headers.TryAddWithoutValidation("x-upsert", "false");
        var multipartContent = new MultipartFormDataContent();
        var fileContent = new StreamContent(content);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        multipartContent.Add(fileContent, "file", Path.GetFileName(objectPath));
        request.Content = multipartContent;

        using var response = await _httpClient.SendAsync(request, cancellationToken);
        await EnsureSuccessAsync(response, cancellationToken);
    }

    public async Task DeleteAsync(string objectPath, CancellationToken cancellationToken)
    {
        EnsureConfigured();

        using var request = new HttpRequestMessage(HttpMethod.Delete, BuildStorageUri($"object/{EncodeBucket()}/{EncodeObjectPath(objectPath)}"));
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.ServiceRoleKey);
        request.Headers.TryAddWithoutValidation("apikey", _options.ServiceRoleKey);

        using var response = await _httpClient.SendAsync(request, cancellationToken);
        await EnsureSuccessAsync(response, cancellationToken);
    }

    public async Task<string> CreateSignedReadUrlAsync(string objectPath, TimeSpan lifetime, CancellationToken cancellationToken)
    {
        EnsureConfigured();

        using var request = new HttpRequestMessage(HttpMethod.Post, BuildStorageUri($"object/sign/{EncodeBucket()}/{EncodeObjectPath(objectPath)}"));
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.ServiceRoleKey);
        request.Headers.TryAddWithoutValidation("apikey", _options.ServiceRoleKey);
        request.Content = JsonContent.Create(new { expiresIn = Math.Max(1, (int)lifetime.TotalSeconds) });

        using var response = await _httpClient.SendAsync(request, cancellationToken);
        await EnsureSuccessAsync(response, cancellationToken);

        await using var responseStream = await response.Content.ReadAsStreamAsync(cancellationToken);
        var payload = await JsonSerializer.DeserializeAsync<SignedUrlPayload>(responseStream, cancellationToken: cancellationToken);

        var signedUrl = payload?.SignedUrl ?? payload?.SignedURL;

        if (string.IsNullOrWhiteSpace(signedUrl))
        {
            throw new InvalidOperationException("Supabase did not return a signed evidence URL.");
        }

        if (signedUrl.StartsWith("//", StringComparison.Ordinal))
        {
            var baseUri = new Uri(_options.Url!, UriKind.Absolute);
            return new Uri($"{baseUri.Scheme}:{signedUrl}", UriKind.Absolute).ToString();
        }

        if (signedUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
            || signedUrl.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
        {
            return new Uri(signedUrl, UriKind.Absolute).ToString();
        }

        return BuildSignedObjectUri(signedUrl).ToString();
    }

    private string EncodeBucket() => Uri.EscapeDataString(_options.BucketName!);

    private static string EncodeObjectPath(string objectPath)
    {
        return string.Join('/', objectPath.Split('/', StringSplitOptions.RemoveEmptyEntries).Select(Uri.EscapeDataString));
    }

    private Uri BuildStorageUri(string relativePath)
    {
        return new Uri($"{_options.Url!.TrimEnd('/')}/storage/v1/{relativePath}", UriKind.Absolute);
    }

    private Uri BuildSignedObjectUri(string signedUrl)
    {
        var trimmed = signedUrl.Trim();

        if (trimmed.StartsWith("/storage/v1/", StringComparison.OrdinalIgnoreCase))
        {
            return new Uri($"{_options.Url!.TrimEnd('/')}{trimmed}", UriKind.Absolute);
        }

        return BuildStorageUri(trimmed.TrimStart('/'));
    }

    private void EnsureConfigured()
    {
        if (!IsConfigured)
        {
            throw new InvalidOperationException("Supabase evidence storage is not configured.");
        }
    }

    private static async Task EnsureSuccessAsync(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        if (response.IsSuccessStatusCode)
        {
            return;
        }

        var errorBody = await response.Content.ReadAsStringAsync(cancellationToken);
        throw new HttpRequestException($"Supabase storage request failed with status {(int)response.StatusCode}: {errorBody}");
    }

    private sealed class SignedUrlPayload
    {
        [JsonPropertyName("signedUrl")]
        public string? SignedUrl { get; set; }

        [JsonPropertyName("signedURL")]
        public string? SignedURL { get; set; }
    }
}
