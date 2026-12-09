# MAEJ INOUT – Comparativa REST vs GraphQL con Docker

## Contexto

**MAEJ INOUT** es una aplicación web para la microempresa **MAEJ 3D** que centraliza el control de **ingresos, gastos, equipos y fondo de inversión**, reemplazando registros manuales dispersos por un sistema accesible desde cualquier dispositivo. Permite registrar cada movimiento con fecha, monto, método de pago, categoría (en gastos) y notas, además de calcular automáticamente los totales mensuales, la ganancia y el balance por periodo para facilitar el seguimiento financiero y la toma de decisiones.

El proyecto expone **el mismo CRUD** mediante dos arquitecturas de API para poder compararlas:

- **API REST** (Express): rutas `/api/...` sobre verbos HTTP.
- **API GraphQL** (graphql-http + Express): un único endpoint `/graphql` con queries y mutations. Incluye la interfaz web del sistema.

Ambas APIs reutilizan la misma lógica de negocio y se conectan a la **misma base de datos MongoDB**, por lo que lo que se crea por una se ve en la otra. Todo se empaqueta en tres imágenes Docker: REST, GraphQL y MongoDB (con datos iniciales).

## Integrantes

| Nombre | Rol |
|---|---|
| Joel Jimenez | Dueño y Desarrollador |
| Joshua Angon | Desarrollador |
| Joshua Vazquez | Desarrollador |
| Mario Galindo | Desarrollador |

## Imágenes y servicios

| Servicio | Imagen (Compose / manual) | Contenedor | Puerto |
|---|---|---|---|
| `mongo` | `maej-inout-mongo` / `maej-mongo` | `maej-mongo` | 27017 (solo red interna) |
| `rest-api` | `maej-rest` | `maej-rest` | 3000 |
| `graphql-api` | `maej-graphql` | `maej-graphql` | 4000 |

El script `mongo/init/seed.js` se ejecuta solo la primera vez que arranca MongoDB con el volumen vacío. Inserta 3 transacciones de ejemplo en la colección `maej_test` de la base `maej_inout_test`.

## Requisitos

- **Con Docker:** Docker Desktop instalado y **en ejecución**, y puertos **3000** y **4000** libres (cierra cualquier `npm start` local).
- **En local (sin Docker):** Node.js `>= 22.5.0` y una instancia de MongoDB en ejecución.

## Cómo probar con Docker Compose (recomendado)

Si aún no tienes el repositorio en tu equipo, clónalo y entra a la carpeta del proyecto:

```powershell
git clone https://github.com/TU_USUARIO/MAEJCONTAINER.git
cd MAEJCONTAINER
```

Desde la raíz del proyecto, construye y levanta los servicios:

```powershell
docker compose up --build -d
docker compose ps
```

Deben aparecer `maej-mongo` (healthy), `maej-rest` y `maej-graphql`.

| Qué | URL |
|---|---|
| Interfaz web + GraphQL | http://localhost:4000 |
| Endpoint GraphQL | http://localhost:4000/graphql |
| API REST | http://localhost:3000/api/transactions |

Ver logs y detener:

```powershell
docker compose logs -f rest-api
docker compose logs -f graphql-api
docker compose down        # detiene y elimina contenedores
docker compose down -v     # además borra el volumen (el seed se vuelve a cargar)
```

## Cómo probar sin Docker Compose (docker network)

```powershell
# 1. Construir las imágenes
docker build -t maej-mongo ./mongo
docker build -f Dockerfile.rest -t maej-rest .
docker build -f Dockerfile.graphql -t maej-graphql .

# 2. Crear la red
docker network create maej-net

# 3. Levantar los contenedores en esa red
docker run -d --name maej-mongo --network maej-net maej-mongo

docker run -d --name maej-rest --network maej-net -p 3000:3000 `
  -e MONGODB_URI=mongodb://maej-mongo:27017/maej_inout_test `
  -e MONGODB_COLLECTION=maej_test -e PORT=3000 maej-rest

docker run -d --name maej-graphql --network maej-net -p 4000:4000 `
  -e MONGODB_URI=mongodb://maej-mongo:27017/maej_inout_test `
  -e MONGODB_COLLECTION=maej_test -e PORT=4000 maej-graphql
```

Para conectar un contenedor ya existente a la red: `docker network connect maej-net <contenedor>`.

Limpieza:

```powershell
docker rm -f maej-rest maej-graphql maej-mongo
docker network rm maej-net
```

## Ejecución local y pruebas (sin Docker)

Con MongoDB corriendo en local (`127.0.0.1:27017`):

```powershell
npm install
Copy-Item .env.example .env
npm start          # Inicia GraphQL + interfaz web (puerto definido en PORT, por defecto 3000)
```

Para levantar la API REST en paralelo en otro puerto (o en el `3000` si GraphQL usa el `4000`):

```powershell
$env:PORT=4000; node server.js       # Terminal 1 (GraphQL + web)
$env:PORT=3000; node server-rest.js  # Terminal 2 (REST)
```

Para ejecutar las pruebas automatizadas (`test/api.test.js`):

```powershell
npm test
```

## Comparar ambas APIs

1. Crea un registro por REST (puerto 3000).
2. Consúltalo por GraphQL (puerto 4000) o míralo en la interfaz web.
3. Como ambas usan la misma MongoDB, el dato aparece en las dos.

## Desplegar en Kubernetes

Los manifiestos están en `k8s/`. REST y GraphQL tienen dos réplicas cada uno y un Service interno que distribuye el tráfico entre sus Pods. MongoDB se ejecuta con una sola réplica y un PVC persistente: duplicar el contenedor Mongo sin configurar un replica set no replica los datos y puede causar inconsistencias. Esta configuración es adecuada para desarrollo y pruebas, no ofrece alta disponibilidad de la base de datos.

### Requisitos

- Docker Desktop instalado y en ejecución.
- Kubernetes habilitado en Docker Desktop.
- `kubectl` disponible en PowerShell (Docker Desktop normalmente lo instala).
- Postman para ejecutar la colección de pruebas.

### Iniciar Kubernetes en Docker Desktop

En Docker Desktop, abre **Settings → Kubernetes**, habilita Kubernetes y espera a que el clúster aparezca como activo. Después, verifica el contexto desde PowerShell:

```powershell
kubectl config get-contexts
kubectl config use-context docker-desktop
kubectl get nodes
```

Construye las tres imágenes desde la raíz del proyecto. Docker Desktop comparte estas imágenes locales con su clúster, por lo que no es necesario cargarlas por separado:

```powershell
docker build -t maej-mongo:1.0 -f .\mongo\Dockerfile .\mongo
docker build -t maej-rest:1.0 -f .\Dockerfile.rest .
docker build -t maej-graphql:1.0 -f .\Dockerfile.graphql .
```

Aplica el namespace y los recursos:

```powershell
kubectl apply -f .\k8s\namespace.yaml
kubectl apply -f .\k8s\workloads.yaml
```

Espera a que estén listos y confirma las réplicas:

```powershell
kubectl rollout status deployment/mongo -n maej-inout
kubectl rollout status deployment/rest-api -n maej-inout
kubectl rollout status deployment/graphql-api -n maej-inout
kubectl get deployments,pods,services,pvc -n maej-inout
```

`rest-api` y `graphql-api` deben mostrar `2/2` réplicas disponibles. MongoDB debe mostrar `1/1` y el PVC debe estar `Bound`.

### Acceder a las APIs

Abre dos terminales PowerShell y mantén activos estos comandos:

```powershell
kubectl port-forward service/rest-api 3000:3000 -n maej-inout
```

```powershell
kubectl port-forward service/graphql-api 4000:4000 -n maej-inout
```

Luego usa:

| Servicio | URL |
|---|---|
| Salud REST | http://localhost:3000/api/health |
| REST | http://localhost:3000/api/transactions |
| Interfaz web | http://localhost:4000 |
| GraphQL | http://localhost:4000/graphql |

El port-forward se conecta al Service, que selecciona Pods disponibles según sus readiness probes.

### Ejecutar pruebas de Postman

1. Importa `postman/MAEJ-Kubernetes.postman_collection.json` en Postman.
2. Comprueba que los dos port-forward siguen ejecutándose.
3. Ejecuta la colección completa en Collection Runner, respetando el orden de las solicitudes.
4. Verifica que pasen las pruebas de salud REST y GraphQL, creación de un ingreso por REST, lectura de ese mismo ingreso por GraphQL y eliminación por REST.

La colección genera un concepto único por ejecución y elimina el movimiento que crea. También comprueba que ambas APIs acceden a la misma base de datos.

### Detener

Para eliminar todos los recursos del namespace:

```powershell
kubectl delete namespace maej-inout
```

Esto también elimina el PVC y, por tanto, los datos de MongoDB. El seed vuelve a ejecutarse cuando MongoDB inicialice un volumen vacío.

## Conclusión

**MAEJ INOUT** resuelve una necesidad real de la microempresa **MAEJ 3D** al centralizar en un solo sistema web el control de ingresos, gastos, equipos y fondo de inversión, facilitando el seguimiento financiero y la toma de decisiones sin depender de registros manuales dispersos.

A nivel técnico, el proyecto demuestra cómo dos arquitecturas distintas (**REST** y **GraphQL**) pueden convivir compartiendo la misma lógica de negocio y una única base de datos en **MongoDB**, asegurando consistencia inmediata entre ambas interfaces. Además, el empaquetado con **Docker** y su despliegue en **Kubernetes** garantizan un entorno portable, reproducible y fácil de escalar para pruebas y evolución futura.
