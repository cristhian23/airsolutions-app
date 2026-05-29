namespace AirSolutions.Api.Validation;

internal static class GoogleMapsLinkValidator
{
    public static bool IsValid(string? mapLink)
    {
        if (string.IsNullOrWhiteSpace(mapLink))
        {
            return true;
        }

        if (!Uri.TryCreate(mapLink.Trim(), UriKind.Absolute, out var uri))
        {
            return false;
        }

        if (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps)
        {
            return false;
        }

        var host = uri.Host.ToLowerInvariant();

        return host is "maps.app.goo.gl" or "goo.gl" or "google.com" or "www.google.com" or "maps.google.com";
    }

    public static string? Normalize(string? mapLink)
    {
        return string.IsNullOrWhiteSpace(mapLink) ? null : mapLink.Trim();
    }
}
