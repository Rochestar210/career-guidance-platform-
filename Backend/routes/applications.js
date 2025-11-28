const express = require('express');
const router = express.Router();
const { db } = require('../config/firebase');
const { authenticate, authorize } = require('../middleware/auth');

// Get all student applications for institute
router.get('/', authenticate, authorize(['institute']), async (req, res) => {
  try {
    const applicationsSnapshot = await db.collection('studentApplications')
      .where('institutionId', '==', req.user.uid)
      .get();

    const applications = [];
    
    for (const doc of applicationsSnapshot.docs) {
      const application = { id: doc.id, ...doc.data() };
      
      // Get student details
      const studentDoc = await db.collection('students').doc(application.studentId).get();
      application.student = studentDoc.exists ? studentDoc.data() : null;
      
      // Get course details
      const courseDoc = await db.collection('courses').doc(application.courseId).get();
      application.course = courseDoc.exists ? courseDoc.data() : null;
      
      applications.push(application);
    }

    res.json(applications);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Update application status
router.put('/:applicationId/status', authenticate, authorize(['institute']), async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['pending', 'admitted', 'rejected', 'waiting'];
    
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const applicationRef = db.collection('studentApplications').doc(req.params.applicationId);
    const applicationDoc = await applicationRef.get();
    
    if (!applicationDoc.exists) {
      return res.status(404).json({ error: 'Application not found' });
    }

    await applicationRef.update({
      status,
      updatedAt: new Date()
    });

    // If admitted, check for multiple admissions
    if (status === 'admitted') {
      await checkMultipleAdmissions(applicationDoc.data().studentId);
    }

    res.json({ message: 'Application status updated successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Check for multiple admissions
async function checkMultipleAdmissions(studentId) {
  try {
    // Get all admitted applications for this student
    const admittedApplications = await db.collection('studentApplications')
      .where('studentId', '==', studentId)
      .where('status', '==', 'admitted')
      .get();

    if (admittedApplications.size > 1) {
      // Set all to waiting for student selection
      const batch = db.batch();
      admittedApplications.forEach(doc => {
        batch.update(doc.ref, { status: 'waiting' });
      });
      await batch.commit();
      
      // Notify student to select one institution
      // This would typically send an email or notification
      console.log(`Student ${studentId} has multiple admissions and needs to select one`);
    }
  } catch (error) {
    console.error('Error checking multiple admissions:', error);
  }
}

// Get application statistics
router.get('/stats', authenticate, authorize(['institute']), async (req, res) => {
  try {
    const applicationsSnapshot = await db.collection('studentApplications')
      .where('institutionId', '==', req.user.uid)
      .get();

    const stats = {
      total: 0,
      pending: 0,
      admitted: 0,
      rejected: 0,
      waiting: 0
    };

    applicationsSnapshot.forEach(doc => {
      const application = doc.data();
      stats.total++;
      stats[application.status]++;
    });

    res.json(stats);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

module.exports = router;