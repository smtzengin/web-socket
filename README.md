# web-socket (Angular + simple WS server)

This repository is a small demo showing a WebSocket-based chat using an Angular frontend and a minimal Node WebSocket server (for local development). It includes:

- `src/app/websocket.service.ts` — client-side WebSocket service with safe parsing of incoming messages (handles Blob/strings/objects), a history-completion notification observable, and a retry policy.
- `server/ws-server.js` — tiny Node `ws`-based server that stores recent messages in an in-memory history buffer and sends them to newly connected clients. It also sends a special meta message indicating how many history messages were sent.
- `src/app/app.component.*` — a minimal chat UI that subscribes to messages and shows a temporary banner when history messages are loaded.

## Quick start (local development)

Prereqs: Node >= 14, npm

1. Install dependencies (for client + server helper):

```powershell
cd c:\Users\smtzn\OneDrive\Belgeler\Github\web-socket
npm install
npm install ws
```

2. Start the local WebSocket server (development chat server):

```powershell
npm run ws-server
# server will listen on ws://127.0.0.1:8080/chat
```

3. Start the Angular app:

```powershell
npm start
# or: ng serve
```

4. Open multiple browser windows or use `wscat` to connect and test:

```powershell
#wscat -c ws://127.0.0.1:8080/chat
```

When a new client connects, the server sends the recent message history (up to the configured MAX_HISTORY). After the history items, it sends a small meta message: `{ "__meta": "history", "count": <number> }` so clients know history delivery is complete and how many messages were loaded.

## Notes on implementation

- Client-side parsing: browsers may deliver `MessageEvent.data` as a `Blob` or as a `string` depending on transport and environment. The `WebsocketService` avoids synchronous `JSON.parse` on `MessageEvent.data` and instead returns the raw data from the `WebSocketSubject` deserializer. Parsing (and Blob->text conversion) is done inside the subscription so Blob payloads are handled safely.
- History handling: the server keeps an in-memory history and sends all entries on connect, followed by the meta history message. The client exposes `historyLoaded$` which emits the count from the meta message. The UI shows a temporary banner like "X mesaj yüklendi" when history is received.
- Retry policy: the client uses RxJS `retry({ delay })` with an exponential backoff and a maximum retry count to avoid infinite tight retry loops.

## Production considerations

- In-memory history does not persist across restarts or scale across multiple server instances. Use Redis lists, a database (Mongo/Postgres) or another durable store in production. Use Pub/Sub (Redis/Kafka) to distribute messages between multiple WS server instances.
- Authentication & authorization: implement a token-based auth (e.g. JWT) and validate it on connect. Only send history to authenticated users.
- Message size limits, rate-limiting, and sanitization: protect against abuse.

## Files with comments

Inline comments were added to the following files to explain the logic and important gotchas:

- `server/ws-server.js` — history buffer, meta message, canonical message formatting.
- `src/app/websocket.service.ts` — deserializer rationale, Blob handling, `historyLoaded$`, retry config.
- `src/app/app.component.ts` & `src/app/app.component.html` — subscription and temporary history banner.

If you'd like, I can add a small script to start both the server and the Angular app concurrently or convert the server history to Redis in a follow-up.

---
Generated on: 2025-11-17
# WebSocket

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 19.2.7.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Karma](https://karma-runner.github.io) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
