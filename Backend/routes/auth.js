const express = require('express');
const { 
  registerStudent, 
  registerInstitution,
  registerCompany,
  verifyEmail,
  getUserProfile,
  updateProfile
} = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Public routes
router.post('/student/register', registerStudent);
router.post('/institution/register', registerInstitution);
router.post('/company/register', registerCompany);
router.post('/verify-email', verifyEmail);

// Protected routes
router.get('/profile', authenticate, getUserProfile);
router.put('/profile', authenticate, updateProfile);

module.exports = router;