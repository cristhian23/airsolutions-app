namespace AirSolutions.DbTools;

internal sealed class CommandArguments
{
    private readonly Dictionary<string, string?> _options;

    public CommandArguments(IReadOnlyList<string> args)
    {
        _options = new Dictionary<string, string?>(StringComparer.OrdinalIgnoreCase);

        for (var index = 0; index < args.Count; index++)
        {
            var current = args[index];
            if (!current.StartsWith("--", StringComparison.Ordinal))
            {
                continue;
            }

            var key = current[2..];
            string? value = null;

            if (index + 1 < args.Count && !args[index + 1].StartsWith("--", StringComparison.Ordinal))
            {
                value = args[index + 1];
                index++;
            }

            _options[key] = value;
        }
    }

    public string? Get(string key)
    {
        return _options.TryGetValue(key, out var value) ? value : null;
    }

    public bool HasFlag(string key)
    {
        return _options.ContainsKey(key);
    }
}
