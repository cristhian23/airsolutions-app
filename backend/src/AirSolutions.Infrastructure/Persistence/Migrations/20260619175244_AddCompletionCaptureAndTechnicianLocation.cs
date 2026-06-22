using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AirSolutions.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCompletionCaptureAndTechnicianLocation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "LastKnownLatitude",
                table: "technicians",
                type: "numeric(9,6)",
                precision: 9,
                scale: 6,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "LastKnownLocationCapturedAt",
                table: "technicians",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "LastKnownLongitude",
                table: "technicians",
                type: "numeric(9,6)",
                precision: 9,
                scale: 6,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "Latitude",
                table: "service_status_events",
                type: "numeric(9,6)",
                precision: 9,
                scale: 6,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "Longitude",
                table: "service_status_events",
                type: "numeric(9,6)",
                precision: 9,
                scale: 6,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "CompletionCapturedAt",
                table: "service_appointments",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CompletionReceiverName",
                table: "service_appointments",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CompletionReceiverRelationship",
                table: "service_appointments",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CompletionSignatureDataUrl",
                table: "service_appointments",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CompletionWithoutSignatureDetail",
                table: "service_appointments",
                type: "character varying(250)",
                maxLength: 250,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CompletionWithoutSignatureReason",
                table: "service_appointments",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "LastKnownLatitude",
                table: "technicians");

            migrationBuilder.DropColumn(
                name: "LastKnownLocationCapturedAt",
                table: "technicians");

            migrationBuilder.DropColumn(
                name: "LastKnownLongitude",
                table: "technicians");

            migrationBuilder.DropColumn(
                name: "Latitude",
                table: "service_status_events");

            migrationBuilder.DropColumn(
                name: "Longitude",
                table: "service_status_events");

            migrationBuilder.DropColumn(
                name: "CompletionCapturedAt",
                table: "service_appointments");

            migrationBuilder.DropColumn(
                name: "CompletionReceiverName",
                table: "service_appointments");

            migrationBuilder.DropColumn(
                name: "CompletionReceiverRelationship",
                table: "service_appointments");

            migrationBuilder.DropColumn(
                name: "CompletionSignatureDataUrl",
                table: "service_appointments");

            migrationBuilder.DropColumn(
                name: "CompletionWithoutSignatureDetail",
                table: "service_appointments");

            migrationBuilder.DropColumn(
                name: "CompletionWithoutSignatureReason",
                table: "service_appointments");
        }
    }
}
