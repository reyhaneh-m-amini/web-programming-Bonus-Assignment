# Study Tracker

A small app for organising study work: **courses** group **tasks** (`todo` / `doing` / `done`).
React client (served by nginx) + Express 5 API (routers, one central error handler) + MongoDB, started with one Docker Compose command.

## Run the whole stack (clean clone)

```bash
git clone <this repo> study-tracker && cd study-tracker
cp .env.example .env        # then edit .env and set a strong MONGO_ROOT_PASSWORD
docker compose up -d --build
docker compose exec api node seed.js   # optional: sample data, safe to repeat
```

Open <http://localhost:8080> (or the `WEB_PORT` you set).

Variables in the root `.env` (see `.env.example`):

| Variable | Meaning |
| --- | --- |
| `MONGO_ROOT_USER` / `MONGO_ROOT_PASSWORD` | MongoDB root credentials (authentication is enabled) |
| `MONGO_DB` | Database name |
| `WEB_PORT` | Host port for nginx, the **only** published port (default `8080`) |

## Development without Docker

Requires Node 22+ and a running MongoDB.

```bash
# API  (http://localhost:3000)
cd server
cp .env.example .env        # set MONGODB_URI
npm install
npm run dev                 # node --watch --env-file=.env server.js
npm run seed                # optional sample data

# Client  (http://localhost:5173)
cd client
npm install
npm run dev
```

The Vite dev server proxies `/api` to `http://localhost:3000` (`client/vite.config.js`), so the client only ever uses relative `/api/...` URLs. The Vite dev server also falls back to `index.html`, so refreshing `/courses/:id` works in development.

**Env loader choice:** I use Node's built-in `--env-file` rather than `dotenv`: it is one dependency fewer, `config.js` stays the only file that touches `process.env`, and in containers Compose supplies variables so no `.env` file is needed inside the image.

## File organisation

```
compose.yaml            three services: nginx, api, mongo
.env.example            variables for Compose
server/
  server.js             connects to MongoDB (with retry), then listens on 0.0.0.0
  app.js                builds the Express app: json parser, routers, notFound, errorHandler (last)
  config.js             the only reader of process.env; validates, converts, freezes
  seed.js               idempotent sample data (upserts)
  models/Course.js      name, unique upper-cased code
  models/Task.js        title, course ref, status enum, dueDate
  models/toJSON.js      shared transform: expose id, hide _id/__v
  routes/courses.js     /api/courses CRUD; 409 when deleting a course with tasks
  routes/tasks.js       /api/tasks CRUD; filters (status, course) and pagination
  middleware/HttpError.js     error class with status, message, details
  middleware/notFound.js      unmatched URL -> HttpError 404
  middleware/errorHandler.js  the single place that builds error responses
client/
  src/api/              request.js (fetch wrapper), courses.js, tasks.js
  src/pages/            TasksPage (/), CoursePage (/courses/:id), NotFoundPage
  src/components/       TaskTable, TaskForm, CourseForm, Pagination, ErrorMessage
  nginx.conf            static files + try_files fallback + /api reverse proxy
  Dockerfile            multi-stage: node build -> nginx with only dist/
```

## Testing evidence

All output below is copied from my terminal while running the Compose stack.

### 1. `docker compose ps` – only nginx publishes a port

```text
$ docker compose ps
NAME                    IMAGE                 COMMAND                  SERVICE   CREATED          STATUS                    PORTS
study-tracker-api-1     study-tracker-api     "docker-entrypoint.s…"   api       29 seconds ago   Up 22 seconds             3000/tcp
study-tracker-mongo-1   mongo:8               "docker-entrypoint.s…"   mongo     29 seconds ago   Up 29 seconds (healthy)   27017/tcp
study-tracker-nginx-1   study-tracker-nginx   "/docker-entrypoint.…"   nginx     29 seconds ago   Up 22 seconds             0.0.0.0:8080->80/tcp, [::]:8080->80/tcp
```

### 2. Error responses (same JSON shape everywhere)

Order: malformed JSON, malformed id, unknown id, validation failure, duplicate code, deleting a course that has tasks, unknown URL.

```text
$ curl -si -X POST localhost:8080/api/courses -H Content-Type: application/json -d {bad
HTTP/1.1 400 Bad Request
Server: nginx/1.27.5
Date: Fri, 11 Dec 2026 19:57:44 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 49
Connection: keep-alive
X-Powered-By: Express
ETag: W/"31-XPBB75WGinBSNrp3LPwcvuN8Ac4"

{"error":{"status":400,"message":"Invalid JSON"}}
$ curl -si localhost:8080/api/courses/not-an-id
HTTP/1.1 400 Bad Request
Server: nginx/1.27.5
Date: Fri, 11 Dec 2026 19:57:44 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 47
Connection: keep-alive
X-Powered-By: Express
ETag: W/"2f-x/7+SghWYSEUWNLwnbdtd7iB1LQ"

{"error":{"status":400,"message":"Invalid id"}}
$ curl -si localhost:8080/api/courses/64b000000000000000000000
HTTP/1.1 404 Not Found
Server: nginx/1.27.5
Date: Fri, 11 Dec 2026 19:57:45 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 53
Connection: keep-alive
X-Powered-By: Express
ETag: W/"35-sQJ23o9CRrkt+ZJbDbP6EWy+SFc"

{"error":{"status":404,"message":"Course not found"}}
$ curl -si -X POST localhost:8080/api/courses -H Content-Type: application/json -d {"name":"X"}
HTTP/1.1 400 Bad Request
Server: nginx/1.27.5
Date: Fri, 11 Dec 2026 19:57:45 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 176
Connection: keep-alive
X-Powered-By: Express
ETag: W/"b0-9gU9kgUM0Mo4Iy4kCk804rBCXfY"

{"error":{"status":400,"message":"Validation failed","details":[{"field":"code","message":"code is required"},{"field":"name","message":"name must be at least 2 characters"}]}}
$ curl -si -X POST localhost:8080/api/courses -H Content-Type: application/json -d {"name":"Duplicate","code":"web101"}
HTTP/1.1 409 Conflict
Server: nginx/1.27.5
Date: Fri, 11 Dec 2026 19:57:45 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 113
Connection: keep-alive
X-Powered-By: Express
ETag: W/"71-otEj8TDdgB9+QvLjfBb1K0W93Wk"

{"error":{"status":409,"message":"Duplicate value","details":[{"field":"code","message":"code already exists"}]}}
$ curl -si -X DELETE localhost:8080/api/courses/6b1c55b2a95be9c9fea006a9
HTTP/1.1 409 Conflict
Server: nginx/1.27.5
Date: Fri, 11 Dec 2026 19:57:45 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 82
Connection: keep-alive
X-Powered-By: Express
ETag: W/"52-FYRUrQ12G6AR4tPsBV3Dul80gis"

{"error":{"status":409,"message":"Course still has 3 task(s); delete them first"}}
$ curl -si localhost:8080/api/unknown
HTTP/1.1 404 Not Found
Server: nginx/1.27.5
Date: Fri, 11 Dec 2026 19:57:45 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 60
Connection: keep-alive
X-Powered-By: Express
ETag: W/"3c-YTE7mybv8PQlA5tZruV21a/hk/0"

{"error":{"status":404,"message":"Cannot GET /api/unknown"}}
```

### 3. Task listing

Status filter, course filter, and page two with `limit=2`.

```text
$ curl -si localhost:8080/api/tasks?status=done&limit=2
HTTP/1.1 200 OK
Server: nginx/1.27.5
Date: Fri, 11 Dec 2026 19:57:45 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 532
Connection: keep-alive
X-Powered-By: Express
ETag: W/"214-IGq+ebpU8SIcI83v2ZT7va+aWss"

{"items":[{"course":{"code":"OS301","name":"Operating Systems","id":"6b1c55b2a95be9c9fea006ab"},"title":"Lab: write a tiny shell","createdAt":"2026-12-11T19:57:38.264Z","status":"done","updatedAt":"2026-12-11T19:57:38.264Z","id":"6b1c55b2a95be9c9fea006b2"},{"title":"Review Express routers","course":{"code":"WEB101","name":"Web Programming","id":"6b1c55b2a95be9c9fea006a9"},"createdAt":"2026-12-11T19:57:38.236Z","status":"done","updatedAt":"2026-12-11T19:57:38.236Z","id":"6b1c55b2a95be9c9fea006ad"}],"page":1,"limit":2,"total":2}
$ curl -si localhost:8080/api/tasks?course=6b1c55b2a95be9c9fea006a9&limit=5
HTTP/1.1 200 OK
Server: nginx/1.27.5
Date: Fri, 11 Dec 2026 19:57:45 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 856
Connection: keep-alive
X-Powered-By: Express
ETag: W/"358-zdxVxA/3kMev/E0S1QO9BmOIe1A"

{"items":[{"course":{"code":"WEB101","name":"Web Programming","id":"6b1c55b2a95be9c9fea006a9"},"title":"Practice Docker Compose","createdAt":"2026-12-11T19:57:38.243Z","dueDate":"2026-12-14T19:57:38.042Z","status":"todo","updatedAt":"2026-12-11T19:57:38.243Z","id":"6b1c55b2a95be9c9fea006ae"},{"title":"Review Express routers","course":{"code":"WEB101","name":"Web Programming","id":"6b1c55b2a95be9c9fea006a9"},"createdAt":"2026-12-11T19:57:38.236Z","status":"done","updatedAt":"2026-12-11T19:57:38.236Z","id":"6b1c55b2a95be9c9fea006ad"},{"course":{"code":"WEB101","name":"Web Programming","id":"6b1c55b2a95be9c9fea006a9"},"title":"Finish the bonus assignment","createdAt":"2026-12-11T19:57:38.227Z","dueDate":"2026-12-17T19:57:38.042Z","status":"doing","updatedAt":"2026-12-11T19:57:38.227Z","id":"6b1c55b2a95be9c9fea006ac"}],"page":1,"limit":5,"total":3}
$ curl -si localhost:8080/api/tasks?limit=2&page=2
HTTP/1.1 200 OK
Server: nginx/1.27.5
Date: Fri, 11 Dec 2026 19:57:45 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 597
Connection: keep-alive
X-Powered-By: Express
ETag: W/"255-XipCAbDbY0dX4uSoiVh43s7KtLY"

{"items":[{"course":{"code":"DBM201","name":"Database Management Systems","id":"6b1c55b2a95be9c9fea006aa"},"title":"ER diagram for the project","createdAt":"2026-12-11T19:57:38.253Z","status":"doing","updatedAt":"2026-12-11T19:57:38.253Z","id":"6b1c55b2a95be9c9fea006b0"},{"title":"Normalisation exercises","course":{"code":"DBM201","name":"Database Management Systems","id":"6b1c55b2a95be9c9fea006aa"},"createdAt":"2026-12-11T19:57:38.247Z","dueDate":"2026-12-21T19:57:38.042Z","status":"todo","updatedAt":"2026-12-11T19:57:38.247Z","id":"6b1c55b2a95be9c9fea006af"}],"page":2,"limit":2,"total":7}
```

### 4. Persistence

A task is created, the stack is stopped with `docker compose down` and started again with `docker compose up -d`, and the task is still there (the `Persistence check` task is listed as the newest).

```text
$ curl -si -X POST localhost:8080/api/tasks -H Content-Type: application/json -d {"title":"Persistence check","course":"6b1c55b2a95be9c9fea006a9"}
HTTP/1.1 201 Created
Server: nginx/1.27.5
Date: Fri, 11 Dec 2026 19:57:45 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 239
Connection: keep-alive
X-Powered-By: Express
ETag: W/"ef-Rc/34qxd+cxoSMRttj5MtIzf9WM"

{"title":"Persistence check","course":{"code":"WEB101","name":"Web Programming","id":"6b1c55b2a95be9c9fea006a9"},"status":"todo","createdAt":"2026-12-11T19:57:45.481Z","updatedAt":"2026-12-11T19:57:45.481Z","id":"6b1c55b99a54e1945505fcb9"}
$ docker compose down
 Container study-tracker-nginx-1 Stopping 
 Container study-tracker-nginx-1 Stopped 
 Container study-tracker-nginx-1 Removing 
 Container study-tracker-nginx-1 Removed 
 Container study-tracker-api-1 Stopping 
 Container study-tracker-api-1 Stopped 
 Container study-tracker-api-1 Removing 
 Container study-tracker-api-1 Removed 
 Container study-tracker-mongo-1 Stopping 
 Container study-tracker-mongo-1 Stopped 
 Container study-tracker-mongo-1 Removing 
 Container study-tracker-mongo-1 Removed 
 Network study-tracker_default Removing 
 Network study-tracker_default Removed 

$ docker compose up -d
 Network study-tracker_default Creating 
 Network study-tracker_default Created 
 Container study-tracker-mongo-1 Creating 
 Container study-tracker-mongo-1 Created 
 Container study-tracker-api-1 Creating 
 Container study-tracker-api-1 Created 
 Container study-tracker-nginx-1 Creating 
 Container study-tracker-nginx-1 Created 
 Container study-tracker-mongo-1 Starting 
 Container study-tracker-mongo-1 Started 
 Container study-tracker-mongo-1 Waiting 
 Container study-tracker-mongo-1 Healthy 
 Container study-tracker-api-1 Starting 
 Container study-tracker-api-1 Started 
 Container study-tracker-nginx-1 Starting 
 Container study-tracker-nginx-1 Started 

$ curl -s localhost:8080/api/tasks?limit=1
{"items":[{"title":"Persistence check","course":{"code":"WEB101","name":"Web Programming","id":"6b1c55b2a95be9c9fea006a9"},"status":"todo","createdAt":"2026-12-11T19:57:45.481Z","updatedAt":"2026-12-11T19:57:45.481Z","id":"6b1c55b99a54e1945505fcb9"}],"page":1,"limit":1,"total":8}
```

`docker compose down -v` would additionally have deleted the named volume `mongo-data`, i.e. **all database data**, so the task would have been gone.

### 5. Client refresh

Opening or refreshing `http://localhost:8080/courses/<id>` in the Compose stack shows the course page: nginx has no such file, so `try_files` serves `index.html` and React Router renders the route. Check from the terminal:

```text
$ curl -si http://localhost:8080/courses/<id> | head -12
HTTP/1.1 200 OK
Server: nginx/1.27.5
Date: Fri, 11 Dec 2026 20:00:10 GMT
Content-Type: text/html
Content-Length: 398
Last-Modified: Fri, 11 Dec 2026 19:57:14 GMT
Connection: keep-alive
ETag: "6b1c559a-18e"
Accept-Ranges: bytes

<!doctype html>
<html lang="en">
```

### 6. Deliberate failure: API container stopped

```text
$ docker compose stop api
 Container study-tracker-api-1 Stopping 
 Container study-tracker-api-1 Stopped 

$ curl -si localhost:8080/api/tasks
HTTP/1.1 504 Gateway Time-out
Server: nginx/1.27.5
Date: Fri, 11 Dec 2026 19:59:27 GMT
Content-Type: text/html
Content-Length: 167
Connection: keep-alive

<html>
<head><title>504 Gateway Time-out</title></head>
<body>
<center><h1>504 Gateway Time-out</h1></center>
<hr><center>nginx/1.27.5</center>
</body>
</html>

$ docker compose start api
 Container study-tracker-mongo-1 Waiting 
 Container study-tracker-mongo-1 Healthy 
 Container study-tracker-api-1 Starting 
 Container study-tracker-api-1 Started 

$ curl -si localhost:8080/api/tasks?limit=1
HTTP/1.1 200 OK
Server: nginx/1.27.5
Date: Fri, 11 Dec 2026 19:59:33 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 280
Connection: keep-alive
X-Powered-By: Express
ETag: W/"118-o4IKNmxnXyyD7pRU67sLVOtTK3M"

{"items":[{"title":"Persistence check","course":{"code":"WEB101","name":"Web Programming","id":"6b1c55b2a95be9c9fea006a9"},"status":"todo","createdAt":"2026-12-11T19:57:45.481Z","updatedAt":"2026-12-11T19:57:45.481Z","id":"6b1c55b99a54e1945505fcb9"}],"page":1,"limit":1,"total":8}
```

With the API stopped, nginx is still up but cannot reach its upstream, so the request times out and nginx answers **504 Gateway Time-out** (a stopped upstream can also show as 502 Bad Gateway when the connection is refused immediately). It is an HTML page produced by nginx, not our JSON, because the API's error handler is not running. After `docker compose start api` the same request works again.

### 7. MongoDB requires authentication

```text
$ docker compose exec mongo mongosh --quiet --eval db.getSiblingDB("studytracker").courses.countDocuments()
MongoServerError: Command aggregate requires authentication

$ docker compose exec mongo mongosh --quiet -u root -p <MONGO_ROOT_PASSWORD> --authenticationDatabase admin --eval db.getSiblingDB("studytracker").courses.countDocuments()
3
```

## Reasoning questions

1. **Why are `app.js` and `server.js` separate?** `app.js` only builds and exports the Express application; `server.js` connects to the database and starts listening. Keeping them apart means the app can be imported (for tests, for example) without opening a port or a database connection, and the "start only after the DB is ready" logic lives in one place.

2. **Why must the error handler be registered last?** Express runs middleware in registration order, and an error is passed forward only to middleware registered *after* the place where it happened. If the handler were registered before the routers, errors thrown in the routes would never reach it and Express would fall back to its default HTML error page, breaking the one-JSON-shape rule.

3. **Why does a refresh on `/courses/:id` return 404, and how does `try_files` fix it?** `/courses/:id` is a route that only exists inside the React app; on disk there is no such file, so a plain file server answers 404 when the browser requests it directly. `try_files $uri $uri/ /index.html` tells nginx to serve the real file if it exists and otherwise `index.html`, after which React Router reads the URL and renders the right page.

4. **Why `mongo:27017` and not `localhost:27017`?** Each container has its own network namespace, so `localhost` inside the API container is the API container itself, where nothing listens on 27017. Compose puts the services on a shared network with DNS, where the service name `mongo` resolves to the database container.

5. **Why no published port for the database, and why is a host firewall unreliable?** A published port exposes MongoDB to every network the host is on; unpublished, it is reachable only by containers on the Compose network. Docker inserts its own iptables/nftables rules for published ports, which are evaluated before or outside the rules tools like `ufw` manage, so a "deny" rule on the host can silently fail to block a published container port.

6. **Express vs nginx for serving the React build.** Serving from Express means one process and one image, no CORS or proxy setup, which suits small projects or when the server already needs to inject data into pages. nginx is built for static files (caching, compression, efficient connections), keeps the Node process free for API work, and doubles as a reverse proxy, so I would use it for anything deployed for real use or where the client and API are scaled separately.

7. **`docker compose down` vs `down -v`.** `down` stops and removes the containers and networks but keeps named volumes, so the database data survives the next `up`. `down -v` also removes the named volumes, which permanently erases the stored data.

## Self-study notes

**Waiting for MongoDB in Compose.** A `healthcheck` on the `mongo` service runs a command (`mongosh ... ping`) periodically and marks the container `healthy` once it succeeds; `depends_on: mongo: condition: service_healthy` makes Compose start the API only after that. Plain `depends_on` only waits for the container to *start*, not for MongoDB to accept connections. I used **both**: the healthcheck/`service_healthy` gate, and a connect-retry loop in `server.js` (up to 30 attempts, 2 s apart), plus `restart: unless-stopped`, so the API recovers even if the database restarts later.

**Pagination with Mongoose.** `Task.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)` returns one page, and `countDocuments(filter)` (with the *same* filter) gives the total so the client can compute the number of pages. Sorting must be deterministic (I add `_id` as a tie-breaker) or pages can overlap. `limit` needs a maximum (50) because otherwise one request like `limit=1000000` could make the server load and serialise the whole collection, which is an easy way to exhaust memory or slow everyone down.

**Compose environment handling.** `environment:` sets variables directly in the container (values written in `compose.yaml`, or taken from the shell). `env_file:` loads a whole file of `KEY=value` lines into the container. `${VARIABLE}` interpolation is different: Compose substitutes the value from the root `.env` (or the shell) into `compose.yaml` itself *before* anything runs, which is how I keep credentials out of the file while still building `MONGODB_URI` for the API. The root `.env` is *not* passed to containers automatically, only used for interpolation.

## Challenges

- Mongoose 9 deprecates the `new: true` option, so updates use `returnDocument: 'after'`.
- Keeping routes free of `try/catch`: Express 5 forwards rejected promises from async handlers to the error handler, so everything (including Mongoose `ValidationError`, `CastError` and the duplicate-key error `11000`) is translated in one place.
- Task creation needs three different outcomes for the `course` field: missing is a `400` validation error, malformed is a `400` invalid id, well-formed but unknown is a `404`.
- Making the seed script idempotent: it uses upserts keyed by course `code` and by `course + title` with `$setOnInsert`, so running it repeatedly never creates duplicates.
- Evidence gathering: the stopped API shows nginx's HTML `504` rather than our JSON, which is expected and is explained above.
