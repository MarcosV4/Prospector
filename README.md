# Prospector — web

La parte de escritorio (`VALIDAR.bat`, en la otra carpeta) sigue buscando y
puntuando empresas en tu ordenador. Esta web no hace scraping ni puntuación:
solo lee lo que ese proceso genera y es donde el equipo trabaja después
—llamadas, estados, seguimientos.

```
tu ordenador (VALIDAR.bat) -> genera CSV -> subes el CSV en /importar -> Supabase
                                                                          |
                                                    esta web lee/escribe aqui
```

## Puesta en marcha

### 1. Supabase

1. Crea un proyecto en supabase.com
2. SQL Editor -> pega el contenido de `supabase/schema.sql` -> Run
3. Settings -> API -> copia `Project URL` y la clave `service_role`
   (no la `anon` -- esta app necesita permisos de escritura completos)

### 2. Variables de entorno

Copia `.env.example` a `.env.local` y rellena:

```
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=ey...
APP_PASSWORD=
```

Deja `APP_PASSWORD` vacio mientras no haga falta login. El dia que si,
pones un valor ahi y en las variables de entorno de Vercel -- no hay que
tocar codigo.

### 3. Local

```bash
npm install
npm run dev
```

Abre http://localhost:3000

### 4. Desplegar en Vercel

1. Sube este codigo a un repo de GitHub
2. Vercel -> Import Project -> elige el repo
3. Settings -> Environment Variables -> pega las mismas tres variables del
   paso 2
4. Deploy

Cada `git push` a la rama principal despliega solo.

## Como se usa

**Cargar resultados.** Despues de correr `VALIDAR.bat`, abre `/importar`,
elige la herramienta (cafe o viales) y sube el CSV de la carpeta `data/`.
Las empresas nuevas se anaden; las que ya existian (mismo dominio) solo
actualizan su puntuacion -- el estado comercial y las llamadas registradas
no se tocan nunca desde una carga.

**Trabajar.** La pantalla `/trabajar` es la home. Arriba los seguimientos
que ya tocan, debajo las empresas sin empezar por prioridad. Cada tarjeta
permite registrar una gestion (llamada, visita, email, nota), cambiar el
estado, o resolver directamente con Si / Dudosa / No.

**Puntuacion.** `/empresas` es el listado completo filtrable por nivel,
para revisar el trabajo del motor de puntuacion en si.

## Decisiones de diseño

**Todo pasa por el servidor, nunca el cliente habla con Supabase
directo.** La `service_role key` vive solo en variables de entorno de
Vercel y se usa exclusivamente dentro de las API routes. Si en el futuro
se quisiera hablar con Supabase desde el navegador, haria falta revisar
las politicas de RLS primero -- ahora mismo estan cerradas a proposito.

**Importar nunca pisa el trabajo comercial.** `commercial_status`,
`verdict` y `next_action_at` solo cambian desde `/trabajar`, nunca desde
`/importar`. Es la garantia de que corres `VALIDAR.bat` en otra ciudad
sin miedo a perder lo que el equipo ya avanzo.

**Seguimiento sin fecha no existe.** Si se pone una empresa en
"Seguimiento pendiente" sin indicar cuando, se asume una semana. Un
seguimiento sin fecha es una empresa a la que nunca se vuelve a llamar.
