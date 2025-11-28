const express = require('express');
const { 
  createJob,
  getJobs,
  getJobById,
  updateJob,
  deleteJob,
  getJobApplications
} = require('../controllers/jobController');
const { authenticate, authorize } = require('../middleware/auth');
const router = express.Router();

// Company routes (protected and authorized for companies only)
router.post('/', authenticate, authorize(['company']), createJob);
router.get('/company', authenticate, authorize(['company']), getJobs);
router.get('/:id', authenticate, getJobById);
router.put('/:id', authenticate, authorize(['company']), updateJob);
router.delete('/:id', authenticate, authorize(['company']), deleteJob);
router.get('/:id/applications', authenticate, authorize(['company']), getJobApplications);

// Public route for students to browse jobs (authenticated only)
router.get('/', authenticate, getJobs);

module.exports = router;