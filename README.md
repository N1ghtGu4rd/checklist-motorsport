# PitCheck Motorsport — Gestor IA de Taller para Coches y Motos

Aplicación Web / PWA profesional para gestionar reparaciones, restauraciones y mantenimientos de tus coches y motos, con **sistema de usuarios**, **panel de administración**, catálogo global de marcas/modelos e **IA conectada a internet**.

## Características principales

- **Usuarios y Admin autogenerado**: En el primer arranque/despliegue se crea automáticamente el usuario **`admin`** con contraseña **`admin123`**. Incluye registro de nuevos usuarios, sesiones seguras con cookies `HttpOnly` y **Panel Admin** para crear usuarios, cambiar contraseñas, cambiar roles y eliminar cuentas.
- **Catálogo masivo de Coches y Motos**: Combina la API oficial **NHTSA vPIC** en tiempo real con un catálogo curado de marcas y modelos europeos/motorsport + opción de modelo personalizado.
- **Checklist profesional (Lista + Kanban)**: Estados `Por hacer` → `En progreso` → `Completado`, categorías mecánicas, prioridades, costes estimados y repuestos.
- **Asistente IA Mecánico con Internet**: Google Gemini (`gemini-2.5-flash`) + **Google Search Grounding** para investigar fallos comunes y añadir tareas sugeridas en 1 clic.
- **PWA instalable**: Instalable en móvil y PC.

## Despliegue en Vercel desde GitHub

1. Sube este repositorio a **GitHub**.
2. En **Vercel**, importa el repositorio desde GitHub.
3. En Vercel → **Storage** (o Marketplace), añade una base de datos **Neon Postgres** (o **Supabase Postgres**) al proyecto: esto añadirá automáticamente `DATABASE_URL` / `POSTGRES_URL`.
4. En Vercel → **Settings → Environment Variables**, añade:
   - `GEMINI_API_KEY`: tu clave de [Google AI Studio](https://aistudio.google.com/apikey)
   - `AUTH_SECRET`: una cadena aleatoria larga para firmar las cookies de sesión
5. Haz **Deploy**. En el primer arranque la app creará automáticamente las tablas en PostgreSQL y el usuario **`admin`** / **`admin123`**.

## Desarrollo local

```bash
npm install
npm run dev
```

Abre `http://localhost:3000` e inicia sesión con `admin` / `admin123`.
