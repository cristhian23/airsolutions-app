using AirSolutions.Api.Extensions;
using AirSolutions.Api.Health;
using AirSolutions.Api;
using AirSolutions.Infrastructure;
using AirSolutions.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.HttpLogging;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.EntityFrameworkCore;
using System.Net;
using System.Security.Claims;
using System.Text.Json;
using System.Threading.RateLimiting;
using System.Text.Json.Serialization;

var builder = WebApplication.CreateBuilder(args);

if (builder.Environment.IsDevelopment())
{
    ConfigureLocalDevelopmentEnvironment(builder.Configuration, builder.Environment.ContentRootPath);
}

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });
builder.Services.AddProblemDetails(options =>
{
    options.CustomizeProblemDetails = context =>
    {
        context.ProblemDetails.Extensions["traceId"] = context.HttpContext.TraceIdentifier;
    };
});
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddOpenApi();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddHttpLogging(options =>
{
    options.LoggingFields = HttpLoggingFields.RequestMethod
        | HttpLoggingFields.RequestPath
        | HttpLoggingFields.ResponseStatusCode
        | HttpLoggingFields.Duration;
});
builder.Logging.AddJsonConsole();
builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        var allowsInsecureRequestCookies = builder.Environment.IsDevelopment()
            || builder.Environment.IsEnvironment("Testing");

        options.Cookie.Name = "airsolutions.auth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = allowsInsecureRequestCookies
            ? CookieSecurePolicy.SameAsRequest
            : CookieSecurePolicy.Always;
        options.SlidingExpiration = true;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.Events = new CookieAuthenticationEvents
        {
            OnRedirectToLogin = context =>
            {
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                return Task.CompletedTask;
            },
            OnRedirectToAccessDenied = context =>
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                return Task.CompletedTask;
            },
            OnValidatePrincipal = async context =>
            {
                if (!AuthenticatedActorContextAccessor.IsValid(context.Principal!))
                {
                    context.RejectPrincipal();
                    await context.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
                    return;
                }

                var actor = AuthenticatedActorContextAccessor.From(context.Principal!);
                var dbContext = context.HttpContext.RequestServices.GetRequiredService<AirSolutionsDbContext>();
                var userSessionState = await dbContext.Users
                    .Where(user => user.Id == actor.UserId)
                    .Select(user => new
                    {
                        user.IsActive,
                        user.AuthVersion,
                        CompanyIsActive = user.Company != null && user.Company.IsActive,
                    })
                    .FirstOrDefaultAsync(context.HttpContext.RequestAborted);

                if (userSessionState is null
                    || !userSessionState.IsActive
                    || !userSessionState.CompanyIsActive
                    || !string.Equals(userSessionState.AuthVersion, context.Principal!.FindFirstValue(AuthClaimTypes.AuthVersion), StringComparison.Ordinal))
                {
                    context.RejectPrincipal();
                    await context.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
                }
            },
        };
    })
    .AddCookie(PlatformAdminAuthDefaults.AuthenticationScheme, options =>
    {
        var allowsInsecureRequestCookies = builder.Environment.IsDevelopment()
            || builder.Environment.IsEnvironment("Testing");

        options.Cookie.Name = "airsolutions.platform";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = allowsInsecureRequestCookies
            ? CookieSecurePolicy.SameAsRequest
            : CookieSecurePolicy.Always;
        options.SlidingExpiration = true;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.Events = new CookieAuthenticationEvents
        {
            OnRedirectToLogin = context =>
            {
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                return Task.CompletedTask;
            },
            OnRedirectToAccessDenied = context =>
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                return Task.CompletedTask;
            },
            OnValidatePrincipal = async context =>
            {
                if (!PlatformAdminContextAccessor.IsValid(context.Principal!))
                {
                    context.RejectPrincipal();
                    await context.HttpContext.SignOutAsync(PlatformAdminAuthDefaults.AuthenticationScheme);
                }
            },
        };
    });
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy(PlatformAdminAuthDefaults.PolicyName, policy =>
    {
        policy.AuthenticationSchemes.Add(PlatformAdminAuthDefaults.AuthenticationScheme);
        policy.RequireAuthenticatedUser();
        policy.RequireClaim(PlatformAdminClaimTypes.IsPlatformAdmin, bool.TrueString);
    });
});

var allowedOrigins = builder.Configuration.GetSection("AllowedOrigins").Get<string[]>();

if ((allowedOrigins is null || allowedOrigins.Length == 0) && builder.Environment.IsDevelopment())
{
    allowedOrigins = ["http://localhost:3000", "http://127.0.0.1:3000"];
}

var hasCorsPolicy = allowedOrigins is { Length: > 0 };

if (hasCorsPolicy)
{
    builder.Services.AddCors(options =>
    {
        options.AddPolicy("ConfiguredOrigins", policy =>
        {
            policy
                .WithOrigins(allowedOrigins!)
                .AllowAnyHeader()
                .AllowAnyMethod()
                .AllowCredentials();
        });
    });
}

builder.Services.AddHealthChecks()
    .AddCheck("self", () => HealthCheckResult.Healthy(), tags: ["live"])
    .AddCheck<DatabaseReadinessHealthCheck>("database", tags: ["ready"]);

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        var problem = new ProblemDetails
        {
            Status = StatusCodes.Status429TooManyRequests,
            Title = "Too many requests",
            Detail = "Too many requests. Please try again later.",
            Type = "https://httpstatuses.com/429",
        };
        problem.Extensions["traceId"] = context.HttpContext.TraceIdentifier;

        context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        context.HttpContext.Response.ContentType = "application/problem+json";
        await context.HttpContext.Response.WriteAsync(JsonSerializer.Serialize(problem), cancellationToken);
    };
    options.AddPolicy("auth-login", httpContext =>
    {
        var partitionKey = builder.Environment.IsEnvironment("Testing")
            ? httpContext.Request.Headers["X-Test-RateLimit-Key"].FirstOrDefault()
                ?? httpContext.TraceIdentifier
            : httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey,
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true,
            });
    });
});

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.ForwardLimit = 2;
    options.RequireHeaderSymmetry = true;

    var trustAllForwarders = builder.Configuration.GetValue<bool>("ForwardedHeaders:TrustAllForwarders");

    if (trustAllForwarders)
    {
        options.KnownIPNetworks.Clear();
        options.KnownProxies.Clear();
        return;
    }

    var knownProxyAddresses = builder.Configuration.GetSection("ForwardedHeaders:KnownProxies").Get<string[]>() ?? [];
    foreach (var knownProxyAddress in knownProxyAddresses)
    {
        if (IPAddress.TryParse(knownProxyAddress, out var proxyAddress))
        {
            options.KnownProxies.Add(proxyAddress);
        }
    }

    var knownNetworks = builder.Configuration.GetSection("ForwardedHeaders:KnownNetworks").Get<string[]>() ?? [];
    foreach (var knownNetwork in knownNetworks)
    {
        var parts = knownNetwork.Split('/', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length != 2)
        {
            continue;
        }

        if (IPAddress.TryParse(parts[0], out var prefix) && int.TryParse(parts[1], out var prefixLength))
        {
            options.KnownIPNetworks.Add(new System.Net.IPNetwork(prefix, prefixLength));
        }
    }
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var dbContext = scope.ServiceProvider.GetRequiredService<AirSolutionsDbContext>();

    if (dbContext.Database.IsRelational())
    {
        await dbContext.Database.MigrateAsync();
    }
    else
    {
        await dbContext.Database.EnsureCreatedAsync();
    }
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();

    var seedDataEnabled = app.Configuration.GetValue<bool>("SeedData:Enabled");

    if (seedDataEnabled)
    {
        using var scope = app.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AirSolutionsDbContext>();
        await DevelopmentDataSeeder.SeedAsync(dbContext, enabled: true);
    }
}

app.UseForwardedHeaders();

if (!app.Environment.IsDevelopment() && !app.Environment.IsEnvironment("Testing"))
{
    app.UseExceptionHandler();
    app.UseHsts();
    app.UseHttpsRedirection();
}
else
{
    app.UseExceptionHandler();
}

app.UseHttpLogging();

if (hasCorsPolicy)
{
    app.UseCors("ConfiguredOrigins");
}

app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

if (app.Environment.IsEnvironment("Testing"))
{
    app.MapGet("/api/testing/throw", (HttpContext _) => throw new InvalidOperationException("Synthetic test exception."));
}

app.MapHealthChecks("/api/health", new HealthCheckOptions
{
    Predicate = _ => true,
    ResponseWriter = WriteHealthResponse,
});
app.MapHealthChecks("/api/health/live", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("live"),
    ResponseWriter = WriteHealthResponse,
});
app.MapHealthChecks("/api/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready"),
    ResponseWriter = WriteHealthResponse,
});
app.MapControllers();

app.Run();

static void ConfigureLocalDevelopmentEnvironment(ConfigurationManager configuration, string contentRootPath)
{
    var envFilePath = FindLocalInfraEnvFile(contentRootPath);
    if (envFilePath is null)
    {
        return;
    }

    var envValues = ParseDotEnvFile(envFilePath);

    var localOverrides = new List<KeyValuePair<string, string?>>();

    if (string.IsNullOrWhiteSpace(configuration.GetConnectionString("AirSolutionsDb"))
        && envValues.TryGetValue("AIRSOLUTIONS_DB_NAME", out var databaseName)
        && envValues.TryGetValue("AIRSOLUTIONS_DB_USER", out var username)
        && envValues.TryGetValue("AIRSOLUTIONS_DB_PASSWORD", out var password)
        && !string.IsNullOrWhiteSpace(databaseName)
        && !string.IsNullOrWhiteSpace(username)
        && !string.IsNullOrWhiteSpace(password))
    {
        localOverrides.Add(
            new KeyValuePair<string, string?>(
                "ConnectionStrings:AirSolutionsDb",
                $"Host=localhost;Port=5432;Database={databaseName};Username={username};Password={password}"));
    }

    AddEnvOverrideIfMissing(configuration, envValues, localOverrides, "SUPABASE_URL");
    AddEnvOverrideIfMissing(configuration, envValues, localOverrides, "SUPABASE_SERVICE_ROLE_KEY");
    AddEnvOverrideIfMissing(configuration, envValues, localOverrides, "SUPABASE_BUCKET_SERVICE_EVIDENCE");

    if (!envValues.TryGetValue("PlatformAdmin__Username", out var platformAdminUsername)
        || string.IsNullOrWhiteSpace(platformAdminUsername))
    {
        envValues.TryGetValue("AIRSOLUTIONS_PLATFORM_ADMIN_USERNAME", out platformAdminUsername);
    }

    if (!envValues.TryGetValue("PlatformAdmin__Password", out var platformAdminPassword)
        || string.IsNullOrWhiteSpace(platformAdminPassword))
    {
        envValues.TryGetValue("AIRSOLUTIONS_PLATFORM_ADMIN_PASSWORD", out platformAdminPassword);
    }

    if (string.IsNullOrWhiteSpace(configuration["PlatformAdmin:Username"])
        && !string.IsNullOrWhiteSpace(platformAdminUsername))
    {
        localOverrides.Add(new KeyValuePair<string, string?>("PlatformAdmin:Username", platformAdminUsername));
    }

    if (string.IsNullOrWhiteSpace(configuration["PlatformAdmin:Password"])
        && !string.IsNullOrWhiteSpace(platformAdminPassword))
    {
        localOverrides.Add(new KeyValuePair<string, string?>("PlatformAdmin:Password", platformAdminPassword));
    }

    if (localOverrides.Count > 0)
    {
        configuration.AddInMemoryCollection(localOverrides);
    }
}

static void AddEnvOverrideIfMissing(
    ConfigurationManager configuration,
    IReadOnlyDictionary<string, string> envValues,
    ICollection<KeyValuePair<string, string?>> localOverrides,
    string key)
{
    if (!string.IsNullOrWhiteSpace(configuration[key]))
    {
        return;
    }

    if (envValues.TryGetValue(key, out var value) && !string.IsNullOrWhiteSpace(value))
    {
        localOverrides.Add(new KeyValuePair<string, string?>(key, value));
    }
}

static string? FindLocalInfraEnvFile(string contentRootPath)
{
    var currentDirectory = new DirectoryInfo(contentRootPath);

    while (currentDirectory is not null)
    {
        var candidatePath = Path.Combine(currentDirectory.FullName, "infra", ".env");
        if (File.Exists(candidatePath))
        {
            return candidatePath;
        }

        currentDirectory = currentDirectory.Parent;
    }

    return null;
}

static Dictionary<string, string> ParseDotEnvFile(string filePath)
{
    var values = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

    foreach (var line in File.ReadLines(filePath))
    {
        var trimmedLine = line.Trim();
        if (string.IsNullOrWhiteSpace(trimmedLine) || trimmedLine.StartsWith('#'))
        {
            continue;
        }

        var separatorIndex = trimmedLine.IndexOf('=');
        if (separatorIndex <= 0)
        {
            continue;
        }

        var key = trimmedLine[..separatorIndex].Trim();
        var value = trimmedLine[(separatorIndex + 1)..].Trim();

        if (!string.IsNullOrWhiteSpace(key))
        {
            values[key] = value;
        }
    }

    return values;
}

static Task WriteHealthResponse(HttpContext context, HealthReport report)
{
    context.Response.ContentType = "application/json";

    var payload = new
    {
        status = report.Status.ToString().ToLowerInvariant(),
        checks = report.Entries.Select(entry => new
        {
            name = entry.Key,
            status = entry.Value.Status.ToString().ToLowerInvariant(),
            description = entry.Value.Description,
        }),
    };

    return context.Response.WriteAsJsonAsync(payload);
}

public partial class Program;
