# MeowCAD Server - Modern Backend Rewrite

This is a modern rewrite of the MeowCAD backend, replacing the old Python CGI scripts and Go server with a Node.js + Express application.

## Features

- **Modern Stack**: Node.js with Express.js framework
- **Redis Integration**: Full compatibility with existing Redis data structures
- **REST API**: Clean RESTful API endpoints for all operations
- **Session Management**: Compatible with existing session handling
- **User Authentication**: Login, registration, and session management
- **Project Management**: Create, delete, and manage projects
- **Static File Serving**: Serves existing HTML/CSS/JS frontend

## Installation

### Prerequisites

- Node.js 18+ 
- Redis server running on localhost:6379 (or configure REDIS_URL)

### Setup

```bash
cd server
npm install
```

### Configuration

Environment variables:
- `PORT` - Server port (default: 3000)
- `REDIS_URL` - Redis connection URL (default: redis://localhost:6379)

## Running

```bash
# Production
npm start

# Development (with auto-reload)
npm run dev
```

## API Endpoints

### Authentication
- `POST /api/register` - Register new user
- `POST /api/login` - User login
- `POST /api/logout` - User logout

### Users
- `GET /api/user/:userId` - Get user information

### Portfolio
- `GET /api/portfolio/:userId` - Get user's projects

### Projects
- `POST /api/project` - Create new project
- `GET /api/project/:projectId` - Get project details
- `DELETE /api/project/:projectId` - Delete project
- `PUT /api/project/:projectId/permission` - Update project permission

### Health Check
- `GET /api/health` - Server health check

## API Request/Response Examples

### Register
```json
POST /api/register
{
  "username": "testuser",
  "password": "SecurePass123",
  "email": "test@example.com"
}

Response:
{
  "success": true,
  "type": "newuser",
  "userId": "uuid...",
  "sessionId": "uuid...",
  "userName": "testuser",
  "message": "Welcome to MeowCAD!..."
}
```

### Login
```json
POST /api/login
{
  "username": "testuser",
  "password": "SecurePass123"
}

Response:
{
  "success": true,
  "userId": "uuid...",
  "sessionId": "uuid...",
  "userName": "testuser",
  "userType": "user"
}
```

### Create Project
```json
POST /api/project
{
  "userId": "uuid...",
  "sessionId": "uuid...",
  "name": "My Project",
  "permission": "private"
}
```

## Migration Notes

This server maintains compatibility with the existing Redis data structures:
- User data: `user:<userId>`, `username:<userName>`
- Session data: `session:<hashSessionId>`, `sesspool`
- Project data: `project:<projectId>`, `projectpool`, `olio:<userId>`
- Project snapshots: `projectsnapshot:<projectId>`

## Frontend Integration

The existing HTML/JavaScript frontend can be updated to use the new API endpoints by:
1. Replacing form submissions with AJAX/fetch calls to `/api/*` endpoints
2. Storing userId and sessionId in localStorage or cookies
3. Including authentication in API requests

## Next Steps

1. Add more API endpoints for remaining CGI functionality
2. Update frontend JavaScript to use new API
3. Add file upload/download handlers
4. Implement WebSocket support for real-time features
5. Add comprehensive error handling and logging
