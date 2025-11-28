const express = require('express');
const { 
  getStudentProfile,
  updateStudentProfile,
  uploadDocuments,
  getAdmissionResults,
  getJobListings,
  applyForJob
} = require('../controllers/studentController');
const { authenticate, authorize } = require('../middleware/auth');
const router = express.Router();

// All routes protected with authentication
router.get('/profile', authenticate, getStudentProfile);
router.put('/profile', authenticate, updateStudentProfile);
router.post('/documents', authenticate, uploadDocuments);
router.get('/admissions', authenticate, getAdmissionResults);
router.get('/jobs', authenticate, getJobListings);
router.post('/jobs/apply', authenticate, applyForJob);

module.exports = router;