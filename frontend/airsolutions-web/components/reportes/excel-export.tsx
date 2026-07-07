"use client";

import { useCallback, useState } from "react";
import * as XLSX from "xlsx";
import type { Appointment } from "@/lib/types";
import { formatAppointmentStatus } from "@/lib/appointment-utils";

interface ExcelExportProps {
  appointments: Appointment[];
  from: string;
  to: string;
}

export function ExcelExport({ appointments, from, to }: ExcelExportProps) {
  const [exporting, setExporting] = useState(false);

  const handleExport = useCallback(() => {
    try {
      setExporting(true);

      const rows = appointments.map((a) => ({
        "ID": a.id,
        "Cliente": a.customerName,
        "Teléfono": a.customerPhone,
        "Dirección": a.address,
        "Técnico": a.technicianName,
        "Fecha programada": new Date(Number(a.scheduledStart) || a.scheduledStart).toLocaleDateString("es-DO"),
        "Hora": new Date(Number(a.scheduledStart) || a.scheduledStart).toLocaleTimeString("es-DO", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        "Duración (min)": a.estimatedDurationMinutes,
        "Servicios": a.serviceTypes.join(", "),
        "Prioridad": a.priority,
        "Estado": formatAppointmentStatus(a.status),
        "Notas": a.notes || "",
      }));

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);

      // Column widths
      ws["!cols"] = [
        { wch: 30 },
        { wch: 22 },
        { wch: 14 },
        { wch: 28 },
        { wch: 20 },
        { wch: 14 },
        { wch: 8 },
        { wch: 12 },
        { wch: 24 },
        { wch: 12 },
        { wch: 14 },
        { wch: 40 },
      ];

      XLSX.utils.book_append_sheet(wb, ws, "Servicios");
      XLSX.writeFile(wb, `servicios-${from}-a-${to}.xlsx`);
    } catch (caught) {
      // Silently fail; could show a toast in a real app
      console.error("Export error:", caught);
    } finally {
      setExporting(false);
    }
  }, [appointments, from, to]);

  // Only show export if there's data
  if (appointments.length === 0) return null;

  return (
    <button
      type="button"
      className="btn btn-outline btn-sm w-full sm:w-fit"
      disabled={exporting}
      onClick={handleExport}
    >
      {exporting ? "Exportando…" : "Descargar Excel"}
    </button>
  );
}
