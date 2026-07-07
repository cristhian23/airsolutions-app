using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AirSolutions.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCompanyScopeToOperationalData : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_service_appointments_TechnicianId_ScheduledStartHour",
                table: "service_appointments");

            migrationBuilder.AddColumn<Guid>(
                name: "CompanyId",
                table: "service_status_events",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "CompanyId",
                table: "service_appointments",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "CompanyId",
                table: "notifications",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "CompanyId",
                table: "customers",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "CompanyId",
                table: "appointment_notes",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "CompanyId",
                table: "appointment_evidences",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.CreateIndex(
                name: "IX_service_status_events_CompanyId",
                table: "service_status_events",
                column: "CompanyId");

            migrationBuilder.CreateIndex(
                name: "IX_service_appointments_CompanyId_TechnicianId_ScheduledStartH~",
                table: "service_appointments",
                columns: new[] { "CompanyId", "TechnicianId", "ScheduledStartHour" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_service_appointments_TechnicianId",
                table: "service_appointments",
                column: "TechnicianId");

            migrationBuilder.CreateIndex(
                name: "IX_notifications_CompanyId",
                table: "notifications",
                column: "CompanyId");

            migrationBuilder.CreateIndex(
                name: "IX_customers_CompanyId_Name",
                table: "customers",
                columns: new[] { "CompanyId", "Name" });

            migrationBuilder.CreateIndex(
                name: "IX_appointment_notes_CompanyId",
                table: "appointment_notes",
                column: "CompanyId");

            migrationBuilder.CreateIndex(
                name: "IX_appointment_evidences_CompanyId",
                table: "appointment_evidences",
                column: "CompanyId");

            migrationBuilder.AddForeignKey(
                name: "FK_appointment_evidences_companies_CompanyId",
                table: "appointment_evidences",
                column: "CompanyId",
                principalTable: "companies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_appointment_notes_companies_CompanyId",
                table: "appointment_notes",
                column: "CompanyId",
                principalTable: "companies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_customers_companies_CompanyId",
                table: "customers",
                column: "CompanyId",
                principalTable: "companies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_notifications_companies_CompanyId",
                table: "notifications",
                column: "CompanyId",
                principalTable: "companies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_service_appointments_companies_CompanyId",
                table: "service_appointments",
                column: "CompanyId",
                principalTable: "companies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_service_status_events_companies_CompanyId",
                table: "service_status_events",
                column: "CompanyId",
                principalTable: "companies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_appointment_evidences_companies_CompanyId",
                table: "appointment_evidences");

            migrationBuilder.DropForeignKey(
                name: "FK_appointment_notes_companies_CompanyId",
                table: "appointment_notes");

            migrationBuilder.DropForeignKey(
                name: "FK_customers_companies_CompanyId",
                table: "customers");

            migrationBuilder.DropForeignKey(
                name: "FK_notifications_companies_CompanyId",
                table: "notifications");

            migrationBuilder.DropForeignKey(
                name: "FK_service_appointments_companies_CompanyId",
                table: "service_appointments");

            migrationBuilder.DropForeignKey(
                name: "FK_service_status_events_companies_CompanyId",
                table: "service_status_events");

            migrationBuilder.DropIndex(
                name: "IX_service_status_events_CompanyId",
                table: "service_status_events");

            migrationBuilder.DropIndex(
                name: "IX_service_appointments_CompanyId_TechnicianId_ScheduledStartH~",
                table: "service_appointments");

            migrationBuilder.DropIndex(
                name: "IX_service_appointments_TechnicianId",
                table: "service_appointments");

            migrationBuilder.DropIndex(
                name: "IX_notifications_CompanyId",
                table: "notifications");

            migrationBuilder.DropIndex(
                name: "IX_customers_CompanyId_Name",
                table: "customers");

            migrationBuilder.DropIndex(
                name: "IX_appointment_notes_CompanyId",
                table: "appointment_notes");

            migrationBuilder.DropIndex(
                name: "IX_appointment_evidences_CompanyId",
                table: "appointment_evidences");

            migrationBuilder.DropColumn(
                name: "CompanyId",
                table: "service_status_events");

            migrationBuilder.DropColumn(
                name: "CompanyId",
                table: "service_appointments");

            migrationBuilder.DropColumn(
                name: "CompanyId",
                table: "notifications");

            migrationBuilder.DropColumn(
                name: "CompanyId",
                table: "customers");

            migrationBuilder.DropColumn(
                name: "CompanyId",
                table: "appointment_notes");

            migrationBuilder.DropColumn(
                name: "CompanyId",
                table: "appointment_evidences");

            migrationBuilder.CreateIndex(
                name: "IX_service_appointments_TechnicianId_ScheduledStartHour",
                table: "service_appointments",
                columns: new[] { "TechnicianId", "ScheduledStartHour" },
                unique: true);
        }
    }
}
