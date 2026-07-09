using AirSolutions.Domain.Enums;

namespace AirSolutions.Domain.Services;

public static class AppointmentEvidencePolicy
{
    public const int MaxFilesPerPhase = 2;
    public const int MinimumRequiredFilesPerPhase = 1;
    public const long MaxFileSizeBytes = 4_000_000;

    public static bool CanUpload(AppointmentStatus status, AppointmentEvidencePhase phase)
    {
        return phase switch
        {
            AppointmentEvidencePhase.Start => status is AppointmentStatus.EnCamino or AppointmentStatus.Trabajando,
            AppointmentEvidencePhase.Completed => status == AppointmentStatus.Trabajando,
            _ => false,
        };
    }

    public static string ToStorageSegment(AppointmentEvidencePhase phase)
    {
        return phase == AppointmentEvidencePhase.Start ? "start" : "completed";
    }
}
