// Simple test script for the MeowCAD API
import fetch from 'node-fetch';

const BASE_URL = 'http://localhost:3000/api';

async function testHealth() {
  console.log('\n=== Testing Health Check ===');
  const res = await fetch(`${BASE_URL}/health`);
  const data = await res.json();
  console.log('Health:', data);
  return data.status === 'ok';
}

async function testRegister() {
  console.log('\n=== Testing User Registration ===');
  const username = 'testuser_' + Date.now();
  const res = await fetch(`${BASE_URL}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: username,
      password: 'TestPass123',
      email: 'test@example.com'
    })
  });
  const data = await res.json();
  console.log('Register response:', data);
  return data;
}

async function testLogin(username, password) {
  console.log('\n=== Testing User Login ===');
  const res = await fetch(`${BASE_URL}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json();
  console.log('Login response:', data);
  return data;
}

async function testCreateProject(userId, sessionId, projectName) {
  console.log('\n=== Testing Project Creation ===');
  const res = await fetch(`${BASE_URL}/project`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId,
      sessionId,
      name: projectName,
      permission: 'private'
    })
  });
  const data = await res.json();
  console.log('Create project response:', data);
  return data;
}

async function testGetPortfolio(userId) {
  console.log('\n=== Testing Portfolio Retrieval ===');
  const res = await fetch(`${BASE_URL}/portfolio/${userId}`);
  const data = await res.json();
  console.log('Portfolio response:', data);
  return data;
}

async function runTests() {
  try {
    // Test health check
    if (!await testHealth()) {
      console.error('Health check failed!');
      return;
    }
    
    // Test registration
    const regData = await testRegister();
    if (!regData.success) {
      console.error('Registration failed!');
      return;
    }
    
    const { userId, sessionId, userName } = regData;
    
    // Test login
    const loginData = await testLogin(userName, 'TestPass123');
    if (!loginData.success) {
      console.error('Login failed!');
      return;
    }
    
    // Test project creation
    const projData = await testCreateProject(userId, sessionId, 'Test Project');
    if (!projData.success) {
      console.error('Project creation failed!');
      return;
    }
    
    // Test portfolio retrieval
    const portfolioData = await testGetPortfolio(userId);
    if (!portfolioData.success) {
      console.error('Portfolio retrieval failed!');
      return;
    }
    
    console.log('\n=== All Tests Passed! ===\n');
    
  } catch (err) {
    console.error('Test error:', err.message);
  }
}

runTests();
