# AirSolutions technical decisions

- Backend runs on .NET 10 because that SDK is available in the current environment.
- PostgreSQL runs in Docker for local development.
- The MVP conflict rule is `same technician + same hour`.
- Estimated duration is stored on each appointment, but it does not affect conflicts yet.
- Technician can move a service through operational statuses up to `Completado`.
- Only Admin can cancel a service.
- Every status change is logged with actor and timestamp.
- Notifications are stored as application records in MVP, ready for future push delivery.
