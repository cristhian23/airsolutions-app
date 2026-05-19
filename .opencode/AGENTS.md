# AirSolutions App

App PWA/mobile-first para agendar servicios técnicos de aires acondicionados.

Reglas:
- Primero plan, luego código.
- No crear features enormes de golpe.
- Pensar en móvil primero.
- Código simple, claro y mantenible.
- Backend con .NET.
- Frontend con Next.js/React + TypeScript.
- QA debe revisar cada feature antes de cerrarla.

Módulos iniciales:

AIRSOLUTIONS APP - MODULOS PRINCIPALES

la idea principal es usarla desde el celular, android y iOS.


tecnologias a usar: 

la idea es hacer un pwa para verlo en iPhone y android  y que use estas tecnologias

Frontend:
Next.js + TypeScript + Tailwind/DaisyUI

Modo app:
PWA con manifest.json + service worker

Backend:
.NET API

Base de datos:
PostgreSQL



====================================================
MÓDULO— AUTENTICACIÓN
====================================================

REQUERIMIENTOS

Login
- Correo y contraseña
- Mantener sesión iniciada
- Recuperar contraseña

Roles
- Admin
- Técnico

Permisos

Admin
- Crear/editar/eliminar servicios
- Ver todos los técnicos
- Ver estadísticas
- Administrar clientes

Técnico
- Ver solo sus trabajos
- Cambiar estados
- Subir fotos/notas


====================================================
MÓDULO — SERVICIOS / AGENDA
====================================================

REQUERIMIENTOS PRINCIPALES

Crear servicio

Campos:
- Cliente
- Fecha
- Hora
- Técnico asignado
- Tipo de servicio
- Prioridad
- Dirección
- Notas
- Estado

Tipos de servicio
- Instalación
- Mantenimiento
- Reparación
- Diagnóstico
- Recarga de gas
- Lavado
- Desinstalación

Prioridad
- Baja
- Normal
- Alta
- Emergencia

Estados
- Pendiente
- Confirmado
- En camino
- Trabajando
- Completado
- Cancelado


====================================================
MÓDULO 5 — CALENDARIO
====================================================

VISTAS
- Día
- Semana
- Mes

FUNCIONES
- Arrastrar servicio
- Reasignar técnico
- Cambiar hora rápido
- Ver conflictos de horario


====================================================
MÓDULO — APP DEL TÉCNICO
====================================================

PANTALLA PRINCIPAL

Mostrar:
- Trabajos de hoy
- Próximo trabajo
- Estado actual

DETALLE DEL SERVICIO

Mostrar:
- Datos del cliente
- Teléfono
- Dirección
- Notas
- Tipo de servicio

Acciones:
- Abrir Google Maps
- Llamar cliente
- Enviar WhatsApp
- Cambiar estado
- Subir fotos
- Agregar notas


====================================================
MÓDULO — FOTOS Y EVIDENCIAS
====================================================

REQUERIMIENTOS

Subir:
- Fotos antes (Cuando se inicia un servicio es obligatorio poner esta foto)
- Fotos después (Cuando se finaliza un servicio es obligatorio poner esta foto)

Opcional futuro:
- Firma cliente
- Video corto
- Audio nota


====================================================
MÓDULO  — NOTIFICACIONES
====================================================

ADMIN
- Técnico aceptó trabajo
- Servicio completado
- Servicio cancelado

TÉCNICO
- Nuevo servicio asignado
- Recordatorio próximo servicio


====================================================
MÓDULO — IA
====================================================

IDEAS

Chat interno

Ejemplo:
“Agenda un mantenimiento mañana a las 3pm para Pamela”

La IA:
- Busca cliente
- Crea servicio
- Asigna técnico
- Llena campos


Genera:
- Crea el servicio en la hora estipulada y si hay choques con otro, te lo dice antes de hacer cualquier cambio.
