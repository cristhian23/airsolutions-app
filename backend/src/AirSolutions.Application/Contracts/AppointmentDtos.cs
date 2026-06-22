using AirSolutions.Domain.Enums;

namespace AirSolutions.Application.Contracts;

public sealed record CreateAppointmentRequest(
    Guid CustomerId,
    Guid TechnicianId,
    DateTimeOffset ScheduledStart,
    IReadOnlyList<ServiceType> ServiceTypes,
    AppointmentPriority Priority,
    string Address,
    string Notes,
    string? MapLink,
    AppointmentStatus Status);

public sealed record UpdateAppointmentRequest(
    Guid CustomerId,
    Guid TechnicianId,
    DateTimeOffset ScheduledStart,
    IReadOnlyList<ServiceType> ServiceTypes,
    AppointmentPriority Priority,
    string Address,
    string Notes,
    string? MapLink,
    AppointmentStatus Status);

public sealed record TechnicianLocationRequest(decimal Latitude, decimal Longitude);

public sealed record AppointmentCompletionRequest(
    CompletionReceiverRelationship ReceiverRelationship,
    string ReceiverName,
    string? SignatureDataUrl,
    CompletionWithoutSignatureReason? WithoutSignatureReason,
    string? WithoutSignatureDetail);

public sealed record ChangeAppointmentStatusRequest(
    AppointmentStatus Status,
    TechnicianLocationRequest? TechnicianLocation = null,
    AppointmentCompletionRequest? Completion = null);

public sealed record AddAppointmentNoteRequest(string Content);

public sealed record CreateCustomerRequest(string Name, string Phone, string? MapLink);

public sealed record UpdateCustomerRequest(string Name, string Phone, string? MapLink);

public sealed record AppointmentResponse(
    Guid Id,
    Guid CustomerId,
    string CustomerName,
    string CustomerPhone,
    Guid TechnicianId,
    string TechnicianName,
    DateTimeOffset ScheduledStart,
    int EstimatedDurationMinutes,
    IReadOnlyList<ServiceType> ServiceTypes,
    AppointmentPriority Priority,
    AppointmentStatus Status,
    string Address,
    string Notes,
    string? MapLink,
    decimal? Latitude,
    decimal? Longitude);

public sealed record AppointmentStatusEventResponse(
    Guid Id,
    AppointmentStatus FromStatus,
    AppointmentStatus ToStatus,
    string ActorName,
    string ActorRole,
    DateTimeOffset ChangedAt);

public sealed record AppointmentNoteResponse(
    Guid Id,
    string AuthorName,
    string AuthorRole,
    string Content,
    DateTimeOffset CreatedAt);

public sealed record AppointmentEvidenceSummaryResponse(
    int StartCount,
    int CompletedCount,
    int MaxFilesPerPhase,
    int MinimumRequiredFilesPerPhase,
    bool CanUploadStart,
    bool CanUploadCompleted);

public sealed record AppointmentEvidenceResponse(
    Guid Id,
    string Phase,
    string FileUrl,
    string ContentType,
    long SizeBytes,
    string UploadedByName,
    string UploadedByRole,
    DateTimeOffset CreatedAt);

public sealed record AppointmentEvidenceGalleryResponse(
    IReadOnlyList<AppointmentEvidenceResponse> Start,
    IReadOnlyList<AppointmentEvidenceResponse> Completed);

public sealed record AppointmentCompletionResponse(
    CompletionReceiverRelationship ReceiverRelationship,
    string ReceiverName,
    string? SignatureDataUrl,
    CompletionWithoutSignatureReason? WithoutSignatureReason,
    string? WithoutSignatureDetail,
    DateTimeOffset CapturedAt);

public sealed record AppointmentDetailResponse(
    AppointmentResponse Appointment,
    IReadOnlyList<AppointmentStatusEventResponse> Events,
    IReadOnlyList<AppointmentNoteResponse> Notes,
    AppointmentEvidenceSummaryResponse EvidenceSummary,
    AppointmentCompletionResponse? Completion);

public sealed record TechnicianResponse(
    Guid Id,
    string Name,
    string Phone,
    decimal? LastKnownLatitude,
    decimal? LastKnownLongitude,
    DateTimeOffset? LastKnownLocationCapturedAt);

public sealed record CustomerResponse(Guid Id, string Name, string Phone, string? MapLink);

public sealed record NotificationResponse(
    Guid Id,
    Guid? AppointmentId,
    string RecipientRole,
    string RecipientName,
    string Title,
    string Message,
    bool IsRead,
    DateTimeOffset CreatedAt);
