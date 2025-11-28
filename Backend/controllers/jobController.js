const { admin } = require('../config/firebase');
const db = admin.firestore();

const createJob = async (req, res) => {
  try {
    const {
      title,
      description,
      requirements,
      qualifications,
      location,
      salary,
      deadline,
      jobType
    } = req.body;

    const jobData = {
      companyId: req.user.uid,
      title,
      description,
      requirements: Array.isArray(requirements) ? requirements : [requirements],
      qualifications: Array.isArray(qualifications) ? qualifications : [qualifications],
      location,
      salary,
      deadline: new Date(deadline),
      jobType,
      status: 'active',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    const jobRef = await db.collection('jobs').add(jobData);

    res.status(201).json({
      success: true,
      message: 'Job created successfully',
      jobId: jobRef.id
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getJobs = async (req, res) => {
  try {
    let query = db.collection('jobs').where('status', '==', 'active');
    
    // If company, get their jobs
    if (req.user.role === 'company') {
      query = db.collection('jobs').where('companyId', '==', req.user.uid);
    }

    const snapshot = await query.get();
    const jobs = [];
    
    snapshot.forEach(doc => {
      jobs.push({ id: doc.id, ...doc.data() });
    });

    res.json({ success: true, data: jobs });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getJobById = async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await db.collection('jobs').doc(id).get();
    
    if (!doc.exists) {
      return res.status(404).json({ error: 'Job not found' });
    }

    res.json({ success: true, data: { id: doc.id, ...doc.data() } });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const updateJob = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = { ...req.body, updatedAt: admin.firestore.FieldValue.serverTimestamp() };

    await db.collection('jobs').doc(id).update(updateData);

    res.json({ success: true, message: 'Job updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const deleteJob = async (req, res) => {
  try {
    const { id } = req.params;
    
    await db.collection('jobs').doc(id).update({
      status: 'inactive',
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({ success: true, message: 'Job deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getJobApplications = async (req, res) => {
  try {
    const { id } = req.params;
    
    const applications = await db.collection('jobApplications')
      .where('jobId', '==', id)
      .get();

    const applicationList = [];
    
    for (const doc of applications.docs) {
      const appData = doc.data();
      const student = await db.collection('students').doc(appData.studentId).get();
      
      applicationList.push({
        id: doc.id,
        ...appData,
        student: student.exists ? student.data() : null
      });
    }

    res.json({ success: true, data: applicationList });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  createJob,
  getJobs,
  getJobById,
  updateJob,
  deleteJob,
  getJobApplications
};