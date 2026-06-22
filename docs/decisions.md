# AirSolutions technical decisions

- Backend runs on .NET 10 because that SDK is available in the current environment.
- PostgreSQL runs in Docker for local development.
- The MVP conflict rule is `same technician + same hour`.
- Estimated duration is stored on each appointment, but it does not affect conflicts yet.
- Technician can move a service through operational statuses up to `Completado`.
- Only Admin can cancel a service.
- Every status change is logged with actor and timestamp.
- Notifications are stored as application records in MVP, ready for future push delivery.
- Completing a service now requires receiver capture: relationship + name + either a signature or a no-signature reason.
- Customer signature is operational evidence captured as a finger-drawn image in the mobile UI, not a biometric fingerprint or legal digital-signature flow.
- Technician location is not required to open the app, but it is required to move a service to `EnCamino`.
- The app should silently refresh technician last-known location on app entry only when geolocation permission was already granted; it must not trigger a permission prompt just from opening the app.
- Offline mode is intentionally deferred to a later version rather than mixed into the signature/location release.
- Only real technician accounts may publish technician live location; admin `view as technician` is intentionally excluded from location updates to avoid contaminating the technician's last-known position.
- Scheduling forms are limited to `Pendiente` and `Confirmado`; operational transitions like `EnCamino`, `Trabajando`, `Completado`, and `Cancelado` must go through the dedicated service actions and server-side transition rules.
