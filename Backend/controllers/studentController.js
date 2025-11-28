const { admin } = require('../config/firebase');
const db = admin.firestore();

const getStudentProfile = async (req, res) => {
  try {
    const studentDoc = await db.collection('students').doc(req.user.uid).get();
    
    if (!studentDoc.exists) {
      return res.status(404).json({ error: 'Student profile not found' });
    }

    res.json({ success: true, data: studentDoc.data() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const updateStudentProfile = async (req, res) => {
  try {
    const { firstName, lastName, phone, dateOfBirth, address } = req.body;
    
    await db.collection('students').doc(req.user.uid).update({
      firstName,
      lastName,
      phone,
      dateOfBirth,
      address,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      profileCompleted: true
    });

    res.json({ success: true, message: 'Profile updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getAdmissionResults = async (req, res) => {
  try {
    const applications = await db.collection('applications')
      .where('studentId', '==', req.user.uid)
      .where('status', 'in', ['admitted', 'rejected'])
      .get();

    const results = [];
    applications.forEach(doc => {
      results.push({ id: doc.id, ...doc.data() });
    });

    res.json({ success: true, data: results });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getJobListings = async (req, res) => {
  try {
    const jobs = await db.collection('jobs')
      .where('status', '==', 'active')
      .get();

    const jobListings = [];
    jobs.forEach(doc => {
      jobListings.push({ id: doc.id, ...doc.data() });
    });

    res.json({ success: true, data: jobListings });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const applyForJob = async (req, res) => {
  try {
    const { jobId, coverLetter } = req.body;
    
    // Check if already applied
    const existingApplication = await db.collection('jobApplications')
      .where('studentId', '==', req.user.uid)
      .where('jobId', '==', jobId)
      .get();

    if (!existingApplication.empty) {
      return res.status(400).json({ error: 'Already applied for this job' });
    }

    // Create job application
    await db.collection('jobApplications').add({
      studentId: req.user.uid,
      jobId,
      coverLetter,
      status: 'pending',
      appliedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({ success: true, message: 'Job application submitted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  getStudentProfile,
  updateStudentProfile,
  getAdmissionResults,
  getJobListings,
  applyForJob
};