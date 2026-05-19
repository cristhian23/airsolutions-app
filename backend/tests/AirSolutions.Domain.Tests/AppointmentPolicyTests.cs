using AirSolutions.Domain.Enums;
using AirSolutions.Domain.Services;
using FluentAssertions;

namespace AirSolutions.Domain.Tests;

public class AppointmentPolicyTests
{
    [Fact]
    public void Returns_expected_duration_for_service_type()
    {
        AppointmentPolicy.GetEstimatedDuration(ServiceType.Mantenimiento).Should().Be(90);
        AppointmentPolicy.GetEstimatedDuration(ServiceType.Instalacion).Should().Be(180);
    }

    [Fact]
    public void Technician_cannot_cancel_service()
    {
        var allowed = AppointmentPolicy.CanTransition(
            AppointmentStatus.Trabajando,
            AppointmentStatus.Cancelado,
            UserRole.Technician);

        allowed.Should().BeFalse();
    }

    [Fact]
    public void Technician_can_complete_service_from_working()
    {
        var allowed = AppointmentPolicy.CanTransition(
            AppointmentStatus.Trabajando,
            AppointmentStatus.Completado,
            UserRole.Technician);

        allowed.Should().BeTrue();
    }
}
