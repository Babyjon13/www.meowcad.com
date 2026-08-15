import express from 'express';
import { createClient } from 'redis';
import { v4 as uuidv4 } from 'uuid';
import cookieParser from 'cookie-parser';
import bodyParser from 'body-parser';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration
const PORT = process.env.PORT || 3000;
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const USR_BASE_LOCATION = '/home/meow/usr';
const DEFAULT_DATA_LOCATION = '/var/www';

// Redis client
let redisClient;

async function connectRedis() {
  try {
    redisClient = createClient({ url: REDIS_URL });
    redisClient.on('error', (err) => console.error('Redis Client Error:', err));
    await redisClient.connect();
    console.log('Connected to Redis');
  } catch (err) {
    console.error('Failed to connect to Redis:', err);
    process.exit(1);
  }
}

// Helper functions (ported from meowaux.py)

function safeStr(s) {
  return String(s).replace(/[^a-zA-Z-_%]/g, '');
}

function hashSessionId(userId, sessionId) {
  return crypto.createHash('sha512').update(userId + sessionId).digest('hex');
}

function hashPassword(userId, password) {
  return crypto.createHash('sha512').update(userId + password).digest('hex');
}

async function authenticateSession(userId, sessionId) {
  try {
    const hashSessId = hashSessionId(userId, sessionId);
    const isMember = await redisClient.sIsMember('sesspool', hashSessId);
    
    if (!isMember) return false;
    
    const sessionDat = await redisClient.hGetAll('session:' + hashSessId);
    const userDat = await redisClient.hGetAll('user:' + userId);
    
    if (!userDat.userName) return false;
    if (!sessionDat.userId || sessionDat.userId !== userId) return false;
    if (sessionDat.active !== '1') return false;
    
    return true;
  } catch (err) {
    console.error('authenticateSession error:', err);
    return false;
  }
}

async function getUser(userId) {
  try {
    return await redisClient.hGetAll('user:' + userId);
  } catch (err) {
    console.error('getUser error:', err);
    return {};
  }
}

async function getUserName(userName) {
  try {
    return await redisClient.hGetAll('username:' + userName);
  } catch (err) {
    console.error('getUserName error:', err);
    return null;
  }
}

async function createUser(userName, password, email = '') {
  try {
    const userId = uuidv4();
    const passwordHash = hashPassword(userId, password);
    
    await redisClient.hmSet('username:' + userName, {
      id: userId,
      username: userName
    });
    
    const ts = Date.now() / 1000;
    const user = {
      id: userId,
      passwordHash: passwordHash,
      email: email,
      active: '1',
      userName: userName,
      type: 'user',
      stime: String(ts),
      timestamp: new Date(ts * 1000).toISOString().replace('T', ' ').substring(0, 26)
    };
    
    await redisClient.hmSet('user:' + userId, user);
    await redisClient.sAdd('userpool', userId);
    
    return user;
  } catch (err) {
    console.error('createUser error:', err);
    return null;
  }
}

async function createSession(userId) {
  try {
    const sessionId = uuidv4();
    const hashSessId = hashSessionId(userId, sessionId);
    
    await redisClient.sAdd('sesspool', hashSessId);
    
    await redisClient.hmSet('session:' + hashSessId, {
      id: hashSessId,
      userId: userId,
      active: '1'
    });
    
    return sessionId;
  } catch (err) {
    console.error('createSession error:', err);
    return null;
  }
}

async function createProject(userId, projectName, permission) {
  try {
    const userData = await redisClient.hGetAll('user:' + userId);
    if (!userData || userData.type === 'anonymous') return null;
    
    const projId = uuidv4();
    const ts = Date.now() / 1000;
    
    await redisClient.rPush('olio:' + userId, projId);
    
    const proj = {
      id: projId,
      userId: userId,
      name: projectName,
      active: '1',
      stime: String(ts),
      timestamp: new Date(ts * 1000).toISOString().replace('T', ' ').substring(0, 26),
      permission: (permission === 'world-read') ? 'world-read' : 'user'
    };
    
    await redisClient.hmSet('project:' + projId, proj);
    await redisClient.sAdd('projectpool', projId);
    
    // Create default net class and project snapshot
    const defNetClass = {
      name: 'Default',
      description: 'This is the default net class.',
      unit: 'deci-thou',
      track_width: '100',
      clearance: '100',
      via_diameter: '472',
      via_drill_diameter: '250',
      uvia_diameter: '200',
      uvia_drill_diameter: '50',
      net: []
    };
    
    const schData = { element: [], component_lib: {}, net_pin_id_map: {} };
    const brdData = { 
      element: [], 
      component_lib: {}, 
      net_pin_id_map: {}, 
      netclass: { Default: defNetClass },
      grid: { units: 'deci-thou', grid_sch: '100', grid_pcb': '100' }
    };
    
    await redisClient.hmSet('projectsnapshot:' + projId, {
      json_sch: JSON.stringify(schData),
      json_brd: JSON.stringify(brdData)
    });
    
    return proj;
  } catch (err) {
    console.error('createProject error:', err);
    return null;
  }
}

async function getProject(projectId) {
  try {
    const proj = await redisClient.hGetAll('project:' + projectId);
    if (!proj.shortDescription) proj.shortDescription = '';
    return proj;
  } catch (err) {
    console.error('getProject error:', err);
    return null;
  }
}

async function getPortfolios(userId, includePrivateProjects = false) {
  try {
    const olioList = await redisClient.lRange('olio:' + userId, 0, -1);
    const olios = [];
    
    for (const projectId of olioList) {
      const proj = await getProject(projectId);
      const snap = await redisClient.hGetAll('projectsnapshot:' + projectId);
      
      proj.json_sch = snap.json_sch || '';
      proj.json_brd = snap.json_brd || '';
      
      if (!includePrivateProjects && proj.permission !== 'world-read') {
        continue;
      }
      
      const u = await getUser(proj.userId);
      proj.userName = u.userName || '';
      
      if (proj.active === '1') {
        olios.push(proj);
      }
    }
    
    return olios;
  } catch (err) {
    console.error('getPortfolios error:', err);
    return [];
  }
}

async function deleteProject(userId, projectId) {
  try {
    const proj = await getProject(projectId);
    if (!proj || proj.userId !== String(userId)) return null;
    
    await redisClient.hSet('project:' + projectId, 'active', '0');
    return true;
  } catch (err) {
    console.error('deleteProject error:', err);
    return null;
  }
}

async function updateProjectPermission(userId, projectId, perm) {
  try {
    const proj = await getProject(projectId);
    if (!proj || proj.userId !== String(userId)) return null;
    
    const p = (perm === 'world-read') ? 'world-read' : 'user';
    await redisClient.hSet('project:' + projectId, 'permission', p);
    return true;
  } catch (err) {
    console.error('updateProjectPermission error:', err);
    return null;
  }
}

async function passwordTest(password) {
  if (password.length < 8) return false;
  if (password.length > 20) return true;
  if (!/[0-9]/.test(password)) return false;
  if (!/[A-Z]/.test(password)) return false;
  if (!/[a-z]/.test(password)) return false;
  return true;
}

// Serve static files
const app = express();

app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(cookieParser());

// Serve static files from html directory
app.use(express.static(path.join(__dirname, '../html')));
app.use('/js', express.static(path.join(__dirname, '../js')));
app.use('/css', express.static(path.join(__dirname, '../html/css')));
app.use('/img', express.static(path.join(__dirname, '../html/img')));
app.use('/fonts', express.static(path.join(__dirname, '../html/fonts')));
app.use('/bootstrap', express.static(path.join(__dirname, '../html/bootstrap')));

// API Routes

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Auth routes
app.post('/api/register', async (req, res) => {
  try {
    const { username, password, email } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'badrequest', message: 'Username and password required' });
    }
    
    if (username.length === 0) {
      return res.status(400).json({ success: false, error: 'badusername', message: 'The username field is empty' });
    }
    
    if (password.length === 0) {
      return res.status(400).json({ success: false, error: 'badpassword', message: 'The password field is empty' });
    }
    
    const existingUser = await getUserName(username);
    if (existingUser && existingUser.id) {
      return res.status(400).json({ success: false, error: 'badusername', message: `We're sorry, but the username '${username}' is already taken!` });
    }
    
    if (!await passwordTest(password)) {
      return res.status(400).json({ success: false, error: 'badpassword', message: 'Passwords must be at least 7 characters long with numerals and mixed case or be longer than 20 characters.' });
    }
    
    const user = await createUser(username, password, email || '');
    if (!user) {
      return res.status(500).json({ success: false, error: 'creationfailed', message: 'Failed to create user' });
    }
    
    // Create initial project
    await createProject(user.id, 'My-New-Project', 'user');
    
    // Create session
    const sessionId = await createSession(user.id);
    
    res.json({
      success: true,
      type: 'newuser',
      userId: user.id,
      sessionId: sessionId,
      userName: username,
      message: 'Welcome to MeowCAD! A new project has been created to get you started!'
    });
  } catch (err) {
    console.error('register error:', err);
    res.status(500).json({ success: false, error: 'servererror', message: 'Internal server error' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username and password required' });
    }
    
    const userByName = await getUserName(username);
    if (!userByName || !userByName.id) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }
    
    const user = await getUser(userByName.id);
    if (!user || !user.passwordHash) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }
    
    const testHash = hashPassword(user.id, password);
    if (user.passwordHash !== testHash) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }
    
    const sessionId = await createSession(user.id);
    
    res.json({
      success: true,
      userId: user.id,
      sessionId: sessionId,
      userName: user.userName,
      userType: user.type,
      message: 'Welcome back!'
    });
  } catch (err) {
    console.error('login error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

app.post('/api/logout', async (req, res) => {
  try {
    const { userId, sessionId } = req.body;
    
    if (userId && sessionId) {
      const hashSessId = hashSessionId(userId, sessionId);
      await redisClient.sRem('sesspool', hashSessId);
      await redisClient.hSet('session:' + hashSessId, 'active', '0');
    }
    
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    console.error('logout error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// User routes
app.get('/api/user/:userId', async (req, res) => {
  try {
    const user = await getUser(req.params.userId);
    if (!user || !user.userName) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, user });
  } catch (err) {
    console.error('get user error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// Portfolio routes
app.get('/api/portfolio/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const viewPrivate = req.query.private === 'true';
    
    const portfolios = await getPortfolios(userId, viewPrivate);
    res.json({ success: true, portfolios });
  } catch (err) {
    console.error('get portfolio error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// Project routes
app.post('/api/project', async (req, res) => {
  try {
    const { userId, sessionId, name, permission } = req.body;
    
    if (!userId || !sessionId) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    
    const valid = await authenticateSession(userId, sessionId);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Session expired' });
    }
    
    if (!name) {
      return res.status(400).json({ success: false, message: 'Provide a project name' });
    }
    
    const perm = (permission === 'public') ? 'world-read' : 'user';
    const project = await createProject(userId, name, perm);
    
    if (!project) {
      return res.status(500).json({ success: false, message: 'Error occurred' });
    }
    
    res.json({ success: true, project, message: 'Project created' });
  } catch (err) {
    console.error('create project error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

app.delete('/api/project/:projectId', async (req, res) => {
  try {
    const { userId, sessionId } = req.body;
    const { projectId } = req.params;
    
    if (!userId || !sessionId) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    
    const valid = await authenticateSession(userId, sessionId);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Session expired' });
    }
    
    const result = await deleteProject(userId, projectId);
    if (!result) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this project' });
    }
    
    res.json({ success: true, message: 'Project deleted' });
  } catch (err) {
    console.error('delete project error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

app.put('/api/project/:projectId/permission', async (req, res) => {
  try {
    const { userId, sessionId } = req.body;
    const { projectId } = req.params;
    const { permission } = req.body;
    
    if (!userId || !sessionId) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    
    const valid = await authenticateSession(userId, sessionId);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Session expired' });
    }
    
    const perm = (permission === 'world-read') ? 'world-read' : 'user';
    const result = await updateProjectPermission(userId, projectId, perm);
    
    if (!result) {
      return res.status(403).json({ success: false, message: 'Not authorized to update this project' });
    }
    
    res.json({ success: true, message: 'Project permission updated' });
  } catch (err) {
    console.error('update project permission error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

app.get('/api/project/:projectId', async (req, res) => {
  try {
    const project = await getProject(req.params.projectId);
    if (!project || !project.name) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }
    res.json({ success: true, project });
  } catch (err) {
    console.error('get project error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// Template routes for serving HTML pages
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../template/landing.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, '../template/login.html'));
});

app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, '../template/register.html'));
});

app.get('/portfolio', (req, res) => {
  res.sendFile(path.join(__dirname, '../template/portfolio.html'));
});

app.get('/manageproject', (req, res) => {
  res.sendFile(path.join(__dirname, '../template/manageproject.html'));
});

app.get('/about', (req, res) => {
  res.sendFile(path.join(__dirname, '../template/about.html'));
});

app.get('/blog', (req, res) => {
  res.sendFile(path.join(__dirname, '../template/blog.html'));
});

app.get('/explore', (req, res) => {
  res.sendFile(path.join(__dirname, '../template/explore.html'));
});

app.get('/feedback', (req, res) => {
  res.sendFile(path.join(__dirname, '../template/feedback.html'));
});

app.get('/libraries', (req, res) => {
  res.sendFile(path.join(__dirname, '../template/libraries.html'));
});

app.get('/modules', (req, res) => {
  res.sendFile(path.join(__dirname, '../template/modules.html'));
});

// Start server
async function startServer() {
  await connectRedis();
  
  app.listen(PORT, () => {
    console.log(`MeowCAD Server running on http://localhost:${PORT}`);
    console.log('API endpoints available at /api/*');
  });
}

startServer();
