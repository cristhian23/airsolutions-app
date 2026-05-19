using AirSolutions.Domain.Enums;

namespace AirSolutions.Domain.Services;

public static class AppointmentPolicy
{
    private static readonly IReadOnlyDictionary<ServiceType, int> EstimatedMinutesByType = new Dictionary<ServiceType, int>
    {
        [ServiceType.Instalacion] = 180,
        [ServiceType.Mantenimiento] = 90,
        [ServiceType.Reparacion] = 120,
        [ServiceType.Diagnostico] = 60,
        [ServiceType.RecargaDeGas] = 90,
        [ServiceType.Lavado] = 75,
        [ServiceType.Desinstalacion] = 120,
    };

    public static int GetEstimatedDuration(ServiceType serviceType) => EstimatedMinutesByType[serviceType];

    public static int GetEstimatedDuration(IEnumerable<ServiceType> serviceTypes)
    {
        return serviceTypes.Max(GetEstimatedDuration);
    }

    public static bool CanTransition(AppointmentStatus currentStatus, AppointmentStatus nextStatus, UserRole actorRole)
    {
        if (nextStatus == currentStatus)
        {
            return true;
        }

        if (actorRole == UserRole.Admin)
        {
            return true;
        }

        return currentStatus switch
        {
            AppointmentStatus.Pendiente => nextStatus is AppointmentStatus.Confirmado or AppointmentStatus.EnCamino,
            AppointmentStatus.Confirmado => nextStatus is AppointmentStatus.EnCamino,
            AppointmentStatus.EnCamino => nextStatus is AppointmentStatus.Trabajando,
            AppointmentStatus.Trabajando => nextStatus is AppointmentStatus.Completado,
            _ => false,
        };
    }

    public static DateTimeOffset ToHourBucket(DateTimeOffset scheduledStart)
    {
        return new DateTimeOffset(
            scheduledStart.Year,
            scheduledStart.Month,
            scheduledStart.Day,
            scheduledStart.Hour,
            0,
            0,
            scheduledStart.Offset);
    }
}
