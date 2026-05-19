import type { AppointmentPriority } from "@/lib/types";

const priorityClasses: Record<AppointmentPriority, string> = {
  Baja: "badge badge-soft",
  Normal: "badge badge-primary badge-soft",
  Alta: "badge badge-warning badge-soft",
  Emergencia: "badge badge-error badge-soft",
};

export function PriorityBadge({ priority }: { priority: AppointmentPriority }) {
  return <span className={priorityClasses[priority]}>{priority}</span>;
}
