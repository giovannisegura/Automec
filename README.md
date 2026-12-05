# Automec

App de auxilio vial para Perú: un chofer con una avería pide grúa, mecánico, cerrajero,
batería, llanta o combustible; los proveedores cercanos ofertan monto y tiempo de llegada,
y el chofer elige.

## Estado

| Fase | Contenido | Estado |
| --- | --- | --- |
| 1 | Proyecto, modelo de datos, registro e inicio de sesión con roles | Hecho |
| 2 | Crear solicitud, recibir ofertas, aceptar, estados del servicio | Hecho |
| 3 | Mapa con seguimiento del proveedor | Hecho |
| 3b | Notificaciones y chat | Siguiente |
| 4 | Calificaciones, historial y disponibilidad del proveedor | Hecho |
| 4b | Panel de administración | Pendiente |
| 5 | Términos, privacidad, constancia de aceptación y eliminación de cuenta | Hecho |
| 6 | Publicación en Android | Siguiente |
| 7 | Pago dentro de la app (al inicio se paga en efectivo) | Pendiente |

## Tecnología

- **App:** React Native con Expo y TypeScript (una sola app para chofer y proveedor).
- **Servidor y base de datos:** Supabase.
- **Mapas:** MapLibre con el mapa base de [OpenFreeMap](https://openfreemap.org)
  (datos de OpenStreetMap), gratis y sin clave.

## Puesta en marcha

### 1. Crear el proyecto en Supabase (una sola vez)

1. Crea una cuenta gratuita en [supabase.com](https://supabase.com) y un proyecto nuevo.
2. Abre **SQL Editor** y ejecuta, en orden y cada uno en una consulta nueva, los archivos
   de [`supabase/migrations`](supabase/migrations): pega su contenido y pulsa **Run**.
   - `0001_init.sql`
   - `0002_solicitudes_y_ofertas.sql`
   - `0003_calificaciones_y_disponibilidad.sql`
   - `0004_legal_y_eliminar_cuenta.sql`
   - `0005_panel_de_administracion.sql`
   - `0006_documentos_del_proveedor.sql`
   - `0007_foto_de_perfil_y_checks.sql`
   - `0008_documentos_del_chofer_y_pagos.sql`
   - `0009_notificaciones.sql`
   - `0010_reportes_y_reputacion_del_chofer.sql`
   - `0011_revision_manual_y_codigo_de_llegada.sql`
   - `0012_servicios_a_medida_chat_y_mas.sql`
   - `0013_dni_declaraciones_y_reclamos.sql`
   - `0014_candado_antifraude.sql`
3. Mientras desarrollamos, desactiva la confirmación por correo:
   **Authentication → Sign In / Providers → Email → Confirm email** (apagado).

### 2. Conectar la app

1. Copia el archivo `.env.example` con el nombre `.env`.
2. En Supabase, pulsa **Connect** (o **Project Settings → API Keys**) y copia en `.env`
   la URL del proyecto y la clave pública (*publishable* o *anon*).
   Nunca pongas aquí la clave *secret* o *service_role*.

### 3. Ejecutar

Necesitas [Node.js](https://nodejs.org) (versión LTS) instalado en tu computadora.

```bash
npm install
```

```bash
npx expo start
```

Instala **Expo Go** en tu celular y escanea el código QR que aparece en la terminal.
Para verla en el navegador, pulsa `w` en esa misma terminal.

## Probar el flujo completo

Necesitas dos cuentas: una de chofer y una de proveedor aprobado que ofrezca el servicio.
En la computadora, abre la app en una ventana normal (chofer) y en una ventana de
incógnito (proveedor) para tener las dos sesiones a la vez.

1. Chofer: elige un servicio, permite la ubicación y pulsa **Pedir ayuda**.
2. Proveedor: abre la solicitud y envía su oferta (monto y minutos).
3. Chofer: acepta la oferta. Recién entonces cada uno ve el teléfono del otro.
4. Proveedor: avanza el servicio hasta **Trabajo terminado**.

## Textos legales

Los Términos y la Política de Privacidad están en [`src/constants/legal.ts`](src/constants/legal.ts).
Son un borrador: antes de lanzar hay que hacerlos revisar por un abogado. Al cambiar un texto hay que cambiar su
versión; la app vuelve a pedir la aceptación a todos.

## Aprobar a un proveedor

Los proveedores se registran con estado "En revisión". Hasta que exista el panel de
administración, se aprueban a mano: en Supabase, **Table Editor → providers**, cambia
`verification_status` a `approved`.

## Estructura

```
src/app/            Pantallas (cada archivo es una pantalla)
  (auth)/           Inicio de sesión y registro
  driver/           Pantallas del chofer
  provider/         Pantallas del proveedor
src/components/     Piezas visuales reutilizables
src/lib/            Conexión a Supabase, sesión y tipos
supabase/migrations Tablas y reglas de seguridad de la base de datos
```

## Comprobaciones

```bash
npx tsc --noEmit
```

```bash
npx eslint .
```
