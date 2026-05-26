import type { Appointment, NotificationItem } from "@/lib/types";

export const mockAppointments: Appointment[] = [
  {
    id: "1",
    customerId: "c1",
    customerName: "Pamela Marte",
    customerPhone: "809-555-1101",
    technicianId: "t1",
    technicianName: "Luis Mena",
    scheduledStart: new Date(new Date().setHours(9, 0, 0, 0)).toISOString(),
    estimatedDurationMinutes: 90,
    serviceTypes: ["Mantenimiento", "Lavado"],
    priority: "Normal",
    status: "Pendiente",
    address: "Av. Winston Churchill 10, Santo Domingo",
    mapLink: "https://www.google.com/maps/search/?api=1&query=18.47186,-69.94121",
    latitude: 18.47186,
    longitude: -69.94121,
    notes: "Revisar drenaje y limpiar filtros.",
  },
  {
    id: "2",
    customerId: "c2",
    customerName: "Hotel Cielo Azul",
    customerPhone: "809-555-1102",
    technicianId: "t2",
    technicianName: "Rosa Feliz",
    scheduledStart: new Date(new Date().setHours(11, 0, 0, 0)).toISOString(),
    estimatedDurationMinutes: 180,
    serviceTypes: ["Instalacion"],
    priority: "Alta",
    status: "Confirmado",
    address: "Av. Sarasota 20, Santo Domingo",
    mapLink: null,
    latitude: null,
    longitude: null,
    notes: "Unidad rooftop en el cuarto nivel.",
  },
];

export const mockNotifications: NotificationItem[] = [
  {
    id: "n1",
    appointmentId: "1",
    recipientRole: "Technician",
    recipientName: "Luis Mena",
    title: "Nuevo trabajo asignado",
    message: "Tienes un mantenimiento asignado hoy a las 9:00 AM.",
    isRead: false,
    createdAt: new Date().toISOString(),
  },
];
