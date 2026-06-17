using System.Net;
using System.Text;
using AirSolutions.Infrastructure.Storage;
using FluentAssertions;
using Microsoft.Extensions.Options;

namespace AirSolutions.Api.Tests;

public class SupabaseAppointmentEvidenceStorageTests
{
    [Theory]
    [InlineData("signedUrl", "https://rpqqqylxokqxtzuewnwu.supabase.co/storage/v1/object/sign/service-evidence/evidences/demo/start/image.webp?token=abc", "https://rpqqqylxokqxtzuewnwu.supabase.co/storage/v1/object/sign/service-evidence/evidences/demo/start/image.webp?token=abc")]
    [InlineData("signedURL", "//rpqqqylxokqxtzuewnwu.supabase.co/storage/v1/object/sign/service-evidence/evidences/demo/start/image.webp?token=abc", "https://rpqqqylxokqxtzuewnwu.supabase.co/storage/v1/object/sign/service-evidence/evidences/demo/start/image.webp?token=abc")]
    [InlineData("signedUrl", "/object/sign/service-evidence/evidences/demo/start/image.webp?token=abc", "https://rpqqqylxokqxtzuewnwu.supabase.co/storage/v1/object/sign/service-evidence/evidences/demo/start/image.webp?token=abc")]
    [InlineData("signedUrl", "object/sign/service-evidence/evidences/demo/start/image.webp?token=abc", "https://rpqqqylxokqxtzuewnwu.supabase.co/storage/v1/object/sign/service-evidence/evidences/demo/start/image.webp?token=abc")]
    [InlineData("signedUrl", "/storage/v1/object/sign/service-evidence/evidences/demo/start/image.webp?token=abc", "https://rpqqqylxokqxtzuewnwu.supabase.co/storage/v1/object/sign/service-evidence/evidences/demo/start/image.webp?token=abc")]
    public async Task CreateSignedReadUrlAsync_normalizes_supported_signed_url_shapes(
        string propertyName,
        string signedUrl,
        string expected)
    {
        var storage = CreateStorage($"{{\"{propertyName}\":\"{signedUrl}\"}}");

        var result = await storage.CreateSignedReadUrlAsync(
            "evidences/demo/start/image.webp",
            TimeSpan.FromMinutes(5),
            CancellationToken.None);

        result.Should().Be(expected);
    }

    [Fact]
    public async Task CreateSignedReadUrlAsync_posts_to_supabase_sign_endpoint()
    {
        HttpRequestMessage? capturedRequest = null;
        var storage = CreateStorage(
            """
            {"signedUrl":"/object/sign/service-evidence/evidences/demo/start/image.webp?token=abc"}
            """,
            request => capturedRequest = request);

        await storage.CreateSignedReadUrlAsync(
            "evidences/demo/start/image.webp",
            TimeSpan.FromMinutes(5),
            CancellationToken.None);

        capturedRequest.Should().NotBeNull();
        capturedRequest!.Method.Should().Be(HttpMethod.Post);
        capturedRequest.RequestUri.Should().Be(new Uri("https://rpqqqylxokqxtzuewnwu.supabase.co/storage/v1/object/sign/service-evidence/evidences/demo/start/image.webp"));
    }

    private static SupabaseAppointmentEvidenceStorage CreateStorage(
        string responseJson,
        Action<HttpRequestMessage>? inspectRequest = null)
    {
        var handler = new StubHttpMessageHandler(request =>
        {
            inspectRequest?.Invoke(request);

            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(responseJson, Encoding.UTF8, "application/json"),
            };
        });

        var client = new HttpClient(handler);
        var options = Options.Create(new SupabaseEvidenceStorageOptions
        {
            Url = "https://rpqqqylxokqxtzuewnwu.supabase.co",
            BucketName = "service-evidence",
            ServiceRoleKey = "service-role-key",
        });

        return new SupabaseAppointmentEvidenceStorage(client, options);
    }

    private sealed class StubHttpMessageHandler(Func<HttpRequestMessage, HttpResponseMessage> responseFactory) : HttpMessageHandler
    {
        private readonly Func<HttpRequestMessage, HttpResponseMessage> _responseFactory = responseFactory;

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            return Task.FromResult(_responseFactory(request));
        }
    }
}
