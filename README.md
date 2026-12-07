# MAEJ INOUT – Comparativa REST vs GraphQL con Docker

## Contexto

MAEJ INOUT es un sistema de control de **ingresos, gastos, equipos y fondo de inversión** de una empresa. [Describe aquí en una o dos frases el problema que resuelve].

El proyecto expone **el mismo CRUD** mediante dos arquitecturas de API para poder compararlas:

- **API REST** (Express): rutas `/api/...` sobre verbos HTTP.
- **API GraphQL** (graphql-http + Express): un único endpoint `/graphql` con queries y mutations. Incluye la interfaz web del sistema.

Ambas APIs reutilizan la misma lógica de negocio y se conectan a la **misma base de datos MongoDB**, por lo que lo que se crea por una se ve en la otra. Todo se empaqueta en tres imágenes Docker: REST, GraphQL y MongoDB (con datos iniciales).

## Integrantes

| Nombre | Rol |
|---|---|
| [Nombre Apellido] | [Rol] |
| [Nombre Apellido] | [Rol] |

## Estructura de archivos

```
MAEJ_INOUT_ARQ.SOFSS/
├── database/              Capa de datos compartida
├── data/                  Datos locales de desarrollo
├── mongo/
│   ├── Dockerfile         Imagen de MongoDB (mongo:7)
│   └── init/
│       └── seed.js        Datos iniciales (3 transacciones)
├── postman/               Colecciones de prueba
├── test/
│   └── api.test.js        Pruebas de la API
├── server.js              Servidor GraphQL + interfaz web (puerto 4000 en Docker)
├── server-rest.js         Servidor REST (puerto 3000 en Docker)
├── app.js                 Frontend (consume GraphQL)
├── index.html             Interfaz web
├── styles.css             Estilos
├── Dockerfile.rest        Imagen de la API REST
├── Dockerfile.graphql     Imagen de la API GraphQL
├── .dockerignore
├── docker-compose.yml     Orquesta mongo, rest-api y graphql-api
├── .env.example           Variables de entorno de ejemplo
├── package.json
└── README.md
```

## Imágenes y servicios

| Servicio | Imagen | Contenedor | Puerto |
|---|---|---|---|
| `mongo` | `maej-inout-mongo` | `maej-mongo` | 27017 (solo red interna) |
| `rest-api` | `maej-rest` | `maej-rest` | 3000 |
| `graphql-api` | `maej-graphql` | `maej-graphql` | 4000 |

El script `mongo/init/seed.js` se ejecuta solo la primera vez que arranca MongoDB con el volumen vacío. Inserta 3 transacciones de ejemplo en la colección `maej_test` de la base `maej_inout_test`.

## Requisitos

- Docker Desktop instalado y **en ejecución**.
- Puertos **3000** y **4000** libres (cierra cualquier `npm start` local).

## Cómo probar con Docker Compose (recomendado)

Desde la raíz del proyecto:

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

#1.1 Pobrarlo en DockerDesktop
git clone https://github.com/TU_USUARIO/TU_REPO.git
cd TU_REPO
docker compose up --build -d
docker compose ps
Deben aparecer tres contenedores: maej-mongo (healthy), maej-rest y maej-graphql.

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

## Verificar los datos iniciales de MongoDB

```powershell
docker exec -it maej-mongo mongosh maej_inout_test --eval "db.maej_test.find()"
```

## Equivalencia REST vs GraphQL

| Operación | REST (puerto 3000) | GraphQL (puerto 4000) |
|---|---|---|
| Listar transacciones | `GET /api/transactions` | `query { transactions { ... } }` |
| Obtener una | `GET /api/transactions/:id` | `query { transaction(id: "...") { ... } }` |
| Crear | `POST /api/transactions` | `mutation { createTransaction(input: {...}) }` |
| Editar | `PUT /api/transactions/:id` | `mutation { updateTransaction(id, input) }` |
| Eliminar | `DELETE /api/transactions/:id` | `mutation { deleteTransaction(id) }` |
| Listar equipos | `GET /api/equipment` | `query { equipment { ... } }` |
| Crear equipo | `POST /api/equipment` | `mutation { createEquipment(input) }` |
| Editar equipo | `PUT /api/equipment/:id` | `mutation { updateEquipment(id, input) }` |
| Eliminar equipo | `DELETE /api/equipment/:id` | `mutation { deleteEquipment(id) }` |
| Fondo de inversión | `GET/PUT /api/investment-fund` | `investmentFund` / `setInvestmentFund` |
| Panel principal | `GET /api/dashboard` | `query { dashboard { ... } }` |
| Resumen mensual | `GET /api/monthly-summary` | `query { monthlySummary { ... } }` |

## Ejemplos de prueba (PowerShell)

**REST – crear una transacción**

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/transactions `
  -ContentType "application/json" `
  -Body '{"type":"income","date":"2026-12-03","concept":"Prueba REST","amount":100,"method":"Efectivo"}'
```

**REST – listar, editar y eliminar**

```powershell
Invoke-RestMethod http://localhost:3000/api/transactions
Invoke-RestMethod -Method Put -Uri http://localhost:3000/api/transactions/<id> -ContentType "application/json" -Body '{"amount":200}'
Invoke-RestMethod -Method Delete -Uri http://localhost:3000/api/transactions/<id>
```

**GraphQL – listar transacciones**

```powershell
$q = '{"query":"{ transactions { id concept amount type } }"}'
$q | curl.exe -X POST http://localhost:4000/graphql -H "Content-Type: application/json" --data-binary "@-"
```

También puedes usar Postman: `POST http://localhost:4000/graphql`, Body → raw → JSON.

> Nota: en PowerShell, `curl.exe` con comillas escapadas (`\"`) falla. Usa `Invoke-RestMethod` o envía el cuerpo por tubería como en el ejemplo anterior.

## Comparar ambas APIs

1. Crea un registro por REST (puerto 3000).
2. Consúltalo por GraphQL (puerto 4000) o míralo en la interfaz web.
3. Como ambas usan la misma MongoDB, el dato aparece en las dos.

## Variables de entorno

| Variable | Descripción | Valor en Docker |
|---|---|---|
| `MONGODB_URI` | Cadena de conexión a MongoDB | `mongodb://mongo:27017/maej_inout_test` |
| `MONGODB_COLLECTION` | Colección donde se guardan los registros | `maej_test` |
| `PORT` | Puerto del servidor | `3000` (REST) / `4000` (GraphQL) |

Dentro de la red de Docker se usa el nombre del servicio (`mongo`) en lugar de `localhost`.

## Solución de problemas

- **`port is already allocated` o `EADDRINUSE`:** otro proceso usa el puerto 3000 o 4000. Detén `npm start` o los contenedores antiguos.
- **`container name is already in use`:** ejecuta `docker rm -f maej-mongo maej-rest maej-graphql` y vuelve a levantar.
- **El seed no aparece:** el volumen ya tenía datos. Ejecuta `docker compose down -v` y luego `docker compose up --build`.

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

### Escalar o detener

Para aumentar réplicas de las APIs:

```powershell
kubectl scale deployment/rest-api --replicas=3 -n maej-inout
kubectl scale deployment/graphql-api --replicas=3 -n maej-inout
```

Para revisar logs:

```powershell
kubectl logs deployment/rest-api -n maej-inout
kubectl logs deployment/graphql-api -n maej-inout
kubectl logs deployment/mongo -n maej-inout
```

Para eliminar todos los recursos del namespace:

```powershell
kubectl delete namespace maej-inout
```

Esto también elimina el PVC y, por tanto, los datos de MongoDB. El seed vuelve a ejecutarse cuando MongoDB inicialice un volumen vacío.
