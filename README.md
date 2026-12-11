# Planner Agrícola La Cabaña

PWA multiusuario para planificar y hacer seguimiento de las tareas agrícolas del campo: **Cerezos 2018, Cerezos 2024 y Maíz**.

- Tareas con sector, labor, cuartel, **responsable de ejecución**, prioridad, fecha inicio y fecha límite
- Avance en % con nota, marcar **ejecutada** y luego **finalizada** (cierre del gerente)
- Observaciones y bitácora automática por tarea (quién hizo qué y cuándo)
- Panel con pendientes, atrasadas, por finalizar y avance por sector
- Vista **Revisión semanal** para el gerente (pendientes por responsable, ejecutadas por cerrar)
- **Correo automático los lunes** ~8:00 con lo ejecutado en la semana y todas las pendientes con detalle
- Funciona con mala señal (caché offline) y se instala en el celular como app

**App en producción:** https://planner-agricola.vercel.app · Firebase: proyecto `planner-agricola` · Repo: `rodrigobrionesfriz-ux/planner-agricola`. Configuración completa y correo semanal probado el 08-12-2026.

Stack: HTML/CSS/JS sin compilación · Firebase Auth + Firestore (plan gratis Spark) · Vercel (hosting + cron + función de correo) · GitHub.

## Áreas
La app tiene tres áreas: **Agrícola** (cerezos y maíz), **Forestal** (predios y rodales) y **Transportes** (camiones y maquinaria). Cada área tiene sus propias tareas, responsables, sectores y labores. Gerente y Super administrador tienen las tres y eligen una al entrar (se cambia desde el menú lateral). Cada Administrador tiene las áreas que le asigne el Super administrador en Administración > Usuarios. El correo de reporte incluye un resumen y el detalle de las tres áreas.

## Perfiles

| Perfil | Puede |
|---|---|
| Super administrador | Todo. Aprueba usuarios, asigna perfiles, invita, configura catálogos y correo |
| Gerente | Ver todo, crear/editar, **finalizar**, reabrir y eliminar tareas, gestionar responsables y catálogos, enviar el correo |
| Administrador | Crear tareas, registrar avances, marcar ejecutadas, comentar. No finaliza ni edita tareas finalizadas |

El correo `rodrigo.briones.friz@gmail.com` entra como Super administrador automáticamente. Los demás: o los invitas desde **Admin > Usuarios** (entran directo con su perfil) o se registran y quedan esperando aprobación.

## Puesta en marcha

### 1. Firebase (gratis)
1. https://console.firebase.google.com > **Agregar proyecto** (ej: `planner-agricola-lacabana`). Analytics no es necesario.
2. **Compilación > Authentication > Comenzar > Correo electrónico/contraseña > Habilitar.**
3. **Compilación > Firestore Database > Crear base de datos** > ubicación `southamerica-east1 (São Paulo)` > modo producción.
4. En Firestore > **Reglas**: pega el contenido de `firestore.rules` y **Publicar**.
5. **Configuración del proyecto (engranaje) > General > Tus apps > Web (</>)** > registrar app > copia el objeto `firebaseConfig` en `firebase-config.js`.
6. **Configuración del proyecto > Cuentas de servicio > Generar nueva clave privada**. Se descarga un JSON: lo usarás en Vercel (no lo subas a GitHub).
7. Cuando tengas la URL de Vercel: **Authentication > Configuración > Dominios autorizados > Agregar** `tu-app.vercel.app`.

### 2. Correo (elige uno)
- **Gmail (más simple):** en la cuenta Google que enviará, activa verificación en 2 pasos y crea una *contraseña de aplicación* en https://myaccount.google.com/apppasswords.
- **Resend:** requiere verificar el dominio `forestallacabana.cl` (registros DNS) para poder enviar a otros correos.

### 3. Vercel: variables de entorno (Settings > Environment Variables)
| Variable | Valor |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | Contenido completo del JSON de la cuenta de servicio |
| `CRON_SECRET` | Un texto largo al azar |
| `GMAIL_USER` / `GMAIL_APP_PASSWORD` | Si usas Gmail |
| `RESEND_API_KEY` / `REPORT_FROM` | Si usas Resend |
| `APP_URL` | (opcional) `https://tu-app.vercel.app` |

Después de agregarlas: **Deployments > Redeploy**.

El cron está en `vercel.json`: `0 11 * * 1` = lunes 11:00 UTC (08:00 en horario de verano de Chile, 07:00 en invierno). Los destinatarios se editan en la app: **Admin > Correo semanal**. Ahí también hay **Vista previa** y **Enviar ahora** para probar.

## Modo demo
Mientras `firebase-config.js` tenga `PEGAR_AQUI`, la app abre en modo demo con datos de ejemplo (nada se guarda). Sirve para revisar pantallas antes de configurar.

## Estructura
```
index.html, styles.css, app.js   App (SPA con rutas #/inicio, #/tareas, #/tarea/ID, #/revision, #/admin)
firebase-config.js               Configuración pública de Firebase
lib/reporte.js                   Genera el correo semanal (se usa en la app y en la función)
api/reporte-semanal.js           Función de Vercel que envía el correo
firestore.rules                  Reglas de seguridad por perfil
sw.js, manifest.webmanifest      PWA
```

## Datos (Firestore)
- `usuarios/{uid}`: email, nombre, rol, activo
- `invitaciones/{email}`: rol, nombre
- `responsables/{id}`: nombre, cargo, activo
- `tareas/{id}`: titulo, sector, labor, cuartel, responsableId/Nombre, prioridad, fechaInicio, fechaLimite, estado (`pendiente` · `en_avance` · `ejecutada` · `finalizada`), avance, ultimoComentario, fechas de ejecución y cierre
- `tareas/{id}/comentarios/{id}`: tipo (comentario · avance · estado), texto, autor, fecha
- `config/catalogos`: sectores, labores · `config/reporte`: destinatarios, activo, último envío
