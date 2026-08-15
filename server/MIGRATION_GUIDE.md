# MeowCAD Migration Guide

## Overview

This guide explains how to migrate from the old Python CGI + Go backend to the new Node.js server.

## Architecture Comparison

### Old Architecture
```
Apache2/HAProxy → Python CGI scripts (.py) → Redis
               → Go server (mewgo) → Redis
               → Static files (HTML/CSS/JS)
```

### New Architecture
```
Node.js Express Server → Redis
                      → Static files (HTML/CSS/JS)
                      → REST API
```

## Key Changes

### 1. Backend Technology
- **Before**: Python 2/3 CGI scripts, Go server
- **After**: Node.js with Express.js

### 2. Request Handling
- **Before**: CGI form submissions, direct file access
- **After**: REST API with JSON requests/responses

### 3. Session Management
- **Before**: Cookie-based sessions stored in Redis
- **After**: Same Redis structure, accessed via API

### 4. File Serving
- **Before**: Apache static file serving
- **After**: Express static middleware

## Migration Steps

### Phase 1: Setup New Server

1. Install dependencies:
```bash
cd server
npm install
```

2. Start Redis (if not running):
```bash
redis-server
```

3. Start the new server:
```bash
npm start
```

### Phase 2: Test API Endpoints

Test basic functionality:
```bash
# Health check
curl http://localhost:3000/api/health

# Register user
curl -X POST http://localhost:3000/api/register \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"TestPass123","email":"test@example.com"}'

# Login
curl -X POST http://localhost:3000/api/login \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"TestPass123"}'
```

### Phase 3: Update Frontend

The existing HTML templates can be kept, but JavaScript needs updating.

#### Example: Login Form

**Old (form submission):**
```html
<form action="/login" method="POST">
  <input name="username" type="text">
  <input name="password" type="password">
  <button type="submit">Login</button>
</form>
```

**New (AJAX):**
```javascript
async function login(username, password) {
  const response = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  
  const data = await response.json();
  
  if (data.success) {
    localStorage.setItem('userId', data.userId);
    localStorage.setItem('sessionId', data.sessionId);
    window.location.href = '/portfolio';
  } else {
    alert(data.message);
  }
}
```

### Phase 4: Data Migration

The new server uses the same Redis data structures, so no data migration is needed. Existing users and projects will work immediately.

Redis keys used:
- `user:<userId>` - User data
- `username:<userName>` - Username to ID mapping
- `session:<hashSessionId>` - Session data
- `sesspool` - Session pool set
- `project:<projectId>` - Project data
- `projectpool` - Project pool set
- `olio:<userId>` - User's project list
- `projectsnapshot:<projectId>` - Project snapshots

## API Endpoint Mapping

| Old CGI Script | New API Endpoint | Method |
|---------------|------------------|--------|
| register.py | /api/register | POST |
| login.py | /api/login | POST |
| logout.py | /api/logout | POST |
| portfolio.py | /api/portfolio/:userId | GET |
| createproject.py | /api/project | POST |
| manageproject.py | /api/project/:projectId | GET/PUT |
| deleteproject.py | /api/project/:projectId | DELETE |

## Configuration

### Environment Variables

Create a `.env` file:
```bash
PORT=3000
REDIS_URL=redis://localhost:6379
```

### Reverse Proxy Setup

If using nginx or Apache as reverse proxy:

**nginx example:**
```nginx
location / {
    proxy_pass http://localhost:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_cache_bypass $http_upgrade;
}
```

## Troubleshooting

### Server won't start
- Check if Redis is running: `redis-cli ping`
- Check port availability: `netstat -tlnp | grep 3000`
- Check Node.js version: `node --version` (needs 18+)

### API calls fail
- Verify Redis connection
- Check server logs for errors
- Ensure CORS is configured if calling from different origin

### Session issues
- Verify Redis is persisting session data
- Check cookie configuration in frontend
- Ensure userId and sessionId are included in API requests

## Next Development Steps

1. Add remaining API endpoints:
   - File upload/download
   - Project snapshot management
   - Component/library management
   - Search functionality
   - Feedback system

2. Update frontend JavaScript modules to use new API

3. Add authentication middleware for protected routes

4. Implement rate limiting and security hardening

5. Add comprehensive logging and monitoring

6. Create automated tests

## Support

For issues or questions:
1. Check server logs
2. Review API documentation in README.md
3. Test with provided test-api.js script
