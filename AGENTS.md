# Project Guidelines

## Overview

DevAnswers — a Stack Overflow-style Q&A REST API built with **Express 5**, **MongoDB/Mongoose**, and **JWT** authentication. ES modules (`"type": "module"`).

## Build and Test

| Task | Command | Purpose |
|------|---------|---------|
| Start (prod) | `npm start` | Production start (`node main.js`) |
| Start (dev) | `npm run dev` | Dev with nodemon |
| Run tests | `npm test` | Run Vitest suite (uses in-memory MongoDB) |
| Seed database | `npm run populate` | Seed database with sample data |

## Architecture

**3-layer pattern**: `Routes → Controllers → Services → Models`

- **Routes** (`src/routes/`): Define endpoints, wire to controllers. No business logic.
- **Controllers** (`src/controllers/`): Extract request data, call services, return responses.
- **Services** (`src/services/`): All business logic and DB operations. Throw errors via `createAppError()`.
- **Models** (`src/models/`): Mongoose schemas.
- **Startup**: `main.js` → loads env (`dotenv`), connects to MongoDB (`db.js`), starts HTTP server (`server.js`) serving the Express app (`src/app.js`).

All routes are mounted under `/api` via `src/routes/index.js`.

## Conventions

### Response Format

All endpoints return a consistent JSON envelope:
```json
{ "success": true, "message": "...", "data": { ... } }
```

### Error Handling

1. Services throw errors using `createAppError(message, statusCode)` from `src/utils/createAppError.js`.
2. Controllers do **not** use try/catch — Express 5 handles async errors natively.
3. The global `errorHandler` middleware (`src/middleware/errorHandler.js`) catches all errors and returns `{ success: false, message }`.

### File Naming

- Models: PascalCase (`Question.js`, `User.js`)
- Everything else: camelCase (`questionController.js`, `userService.js`)

### Authentication

- JWT-based via `src/middleware/authHandler.js` (`authenticate` middleware)
- Extracts `Bearer` token from `Authorization` header, verifies it, and sets `req.user = { id, isAdmin }`
- Apply `authenticate` middleware to protected routes

### Vote System

Generic `handleVote(Model, id, userId, voteType)` in `src/services/voteService.js` works for both Questions and Answers.

### Adding a New Feature (e.g., a new resource)

1. Create model in `src/models/` (Mongoose schema with `timestamps: true`)
2. Create service in `src/services/` — all DB logic here, throw `createAppError()` on failures
3. Create controller in `src/controllers/` — call service, respond with `{ success, message, data }`
4. Create route file in `src/routes/`, import controller, use `authenticate` middleware for protected routes
5. Mount the route in `src/routes/index.js`

## Testing

- **Framework**: Vitest (config in `vitest.config.js`)
- **HTTP testing**: `supertest`
- **Database**: `mongodb-memory-server` (in-memory MongoDB, setup in `tests/setup.js`)
- **Test pattern**: `tests/**/*.test.js`
- Tests run sequentially (`fileParallelism: false`) with 60s timeout

## Environment Variables

Configured in `.env`: `PORT`, `NODE_ENV`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRATION`. Loaded via `dotenv` in `main.js`.

## Current State

- **Implemented**: Auth (register/login), Tags (list, get questions by tag)
- **Stubs**: `questionController.js`, `answerController.js`, `questionService.js`, and their routes contain `// Your Code Here` placeholders
- `src/routes/index.js` only mounts `/auth` and `/tags` — question and answer routes need to be added
