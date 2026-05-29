using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AirSolutions.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCustomerMapLink : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "MapLink",
                table: "customers",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "MapLink",
                table: "customers");
        }
    }
}
