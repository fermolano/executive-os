# Respaldos de la base de datos

## Resumen para el ejecutivo

- **Qué se respalda:** toda la información de Executive OS (personas, capturas, delegados, prioridades y el resto de las tablas) y las cuentas de acceso.
- **Cuándo:** todos los días a las 08:00 UTC, de forma automática. También se puede lanzar a mano.
- **Por cuánto tiempo:** cada respaldo se conserva 14 días y luego se borra solo.
- **Cómo está protegido:** el respaldo sale ya cifrado. Sin la llave privada nadie puede leerlo, ni siquiera quien vea el archivo en GitHub.

### Quién guarda la llave privada

La llave privada (archivo `clave.txt`) vive en el gestor de contraseñas del ejecutivo, más una segunda copia en el lugar que se acuerde. **Si se pierde la llave, los respaldos quedan inservibles**: no hay forma de recuperarlos. Si alguien más obtiene la llave y el archivo, puede leer todo. La llave nunca va en el repositorio, ni en un chat, ni en un correo.

### Configuración inicial (una sola vez)

1. Generar las llaves en una computadora de confianza:

   ```
   age-keygen -o clave.txt
   ```

   El comando muestra la llave pública (empieza con `age1...`). La privada queda dentro de `clave.txt`.
2. Guardar `clave.txt` en el gestor de contraseñas y en la segunda copia acordada.
3. En GitHub, Settings, Secrets and variables, Actions, pestaña Variables: crear `BACKUP_AGE_RECIPIENT` con la llave pública.
4. En Supabase, botón Connect, copiar la cadena de conexión del pooler en modo sesión. En GitHub, pestaña Secrets: crear `SUPABASE_DB_URL` con esa cadena (reemplazando la contraseña por la real).

### Lanzar un respaldo a mano

En GitHub: Actions, `backup`, Run workflow (rama `main`). O con la terminal:

```
gh workflow run backup.yml --ref main
```

Al terminar aparece un artefacto `backup-AAAA-MM-DD` con el archivo `.dump.age`, de tamaño mayor a cero.

### Prueba de restauración (recomendada cada cierto tiempo)

Un respaldo que nunca se probó no es una garantía. La prueba se hace en una base local desechable, nunca sobre producción.

```
gh run download --name backup-AAAA-MM-DD
age -d -i clave.txt backup-AAAA-MM-DD.dump.age > backup.dump
pg_restore --list backup.dump | grep -E "personas|capturas|delegados"
```

Esperado: aparecen las tablas `personas`, `capturas` y `delegados`. Borrar `backup.dump` al terminar, porque ya no está cifrado.

### Nota sobre el repositorio público

El repositorio es público: los registros y los artefactos de las ejecuciones los puede ver cualquiera. Por eso el volcado se cifra en el mismo paso, sin escribir nunca un archivo sin cifrar, y el registro no muestra la URL de la base ni datos. Si se sospecha que la llave privada se filtró, generar un par nuevo y actualizar `BACKUP_AGE_RECIPIENT`; los respaldos viejos seguirán abiertos para quien tenga la llave filtrada.

---

## Apéndice técnico

- Workflow: `.github/workflows/backup.yml`. Cron `0 8 * * *` y `workflow_dispatch`; el job solo corre en `main`; permisos `contents: read`.
- `pg_dump` 17 (repositorio PGDG; debe ser igual o mayor que el servidor, que es Postgres 17) con `--format=custom --no-owner --schema=public --schema=auth`, enlazado por tubería a `age -r "$BACKUP_AGE_RECIPIENT"`. `set -euo pipefail`, sin `set -x`, el secreto entra por `env:`. Si el archivo cifrado queda vacío, el job falla (`test -s`).
- Artefacto `backup-AAAA-MM-DD`, archivo `backup-AAAA-MM-DD.dump.age`, `retention-days: 14`.

### Restaurar en un Postgres local de prueba

```
docker run -d --name pg-prueba -e POSTGRES_PASSWORD=prueba -p 55432:5432 postgres:17
age -d -i clave.txt backup-AAAA-MM-DD.dump.age > backup.dump
createdb -h localhost -p 55432 -U postgres prueba
pg_restore -h localhost -p 55432 -U postgres -d prueba --no-owner --exit-on-error=false backup.dump
```

Pueden aparecer errores por roles o extensiones propias de Supabase (`anon`, `authenticated`, `auth.uid()`, `pgcrypto`, etc.); en un Postgres limpio es esperable y no invalida la prueba si las tablas y las filas están. Verificar con `select count(*) from public.personas;`. Al terminar: `docker rm -f pg-prueba` y borrar `backup.dump`.

### Advertencia sobre el esquema `auth`

El esquema `auth` pertenece a Supabase. Restaurarlo en un proyecto Supabase nuevo requiere cuidado: el proyecto ya trae su propio `auth` con migraciones y roles, y cargar el volcado encima puede dar conflictos de objetos duplicados o dejar el servicio de autenticación inconsistente. Restaurar `public` primero y tratar `auth` por separado (por ejemplo, solo los datos de `auth.users` e `auth.identities`).

### Desastre real

Para recuperar un proyecto de producción, seguir la guía oficial de Supabase sobre restaurar a un nuevo proyecto a partir de un volcado (Supabase Docs, "Restore a backup / Migrating within Supabase") y usar este respaldo como fuente de datos.
