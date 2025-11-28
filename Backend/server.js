// server.js - UPDATED VERSION

// Load environment variables FIRST - this is crucial!
require('dotenv').config();

console.log('🚀 Starting Server...');
console.log('📁 Current directory:', __dirname);
console.log('🔧 Node environment:', process.env.NODE_ENV || 'development');

const express = require('express');
const cors = require('cors');

// Now import Firebase config (after environment variables are loaded)
console.log('🔄 Loading Firebase configuration...');
const { admin, db } = require('./config/firebase');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Test route to verify Firebase is working
app.get('/api/test-firebase', async (req, res) => {
  try {
    // Try to list users to test Firebase Auth
    const listUsersResult = await admin.auth().listUsers(1);
    res.json({ 
      success: true, 
      message: 'Firebase is working!',
      firebase: {
        projectId: process.env.FIREBASE_PROJECT_ID,
        serviceAccount: process.env.FIREBASE_CLIENT_EMAIL,
        usersCount: listUsersResult.users.length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Firebase test failed: ' + error.message
    });
  }
});

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/institutions', require('./routes/institutions'));
app.use('/api/faculties', require('./routes/faculties'));
app.use('/api/courses', require('./routes/courses'));
app.use('/api/applications', require('./routes/applications'));

// Basic route
app.get('/', (req, res) => {
  res.json({ 
    message: 'University Management System API',
    status: 'Running',
    firebase: 'Connected to: ' + process.env.FIREBASE_PROJECT_ID
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log('✅ Server started successfully!');
  console.log(`📍 Local: http://localhost:${PORT}`);
  console.log(`🔥 Firebase Project: ${process.env.FIREBASE_PROJECT_ID}`);
  console.log('📚 Available routes:');
  console.log('   - GET  /api/test-firebase (Firebase connection test)');
  console.log('   - GET  / (API status)');
  console.log('   - POST /api/auth/student/register');
  console.log('   - POST /api/admin/invite');
});