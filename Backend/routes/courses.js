const express = require('express');
const router = express.Router();
const { db } = require('../config/firebase');
const { authenticate, authorize } = require('../middleware/auth');

// Add course
router.post('/', authenticate, authorize(['institute']), async (req, res) => {
  try {
    const { 
      name, 
      description, 
      facultyId, 
      requirements, 
      duration, 
      seats 
    } = req.body;
    
    const courseRef = await db.collection('courses').add({
      name,
      description,
      facultyId,
      institutionId: req.user.uid,
      requirements: requirements || {},
      duration: parseInt(duration),
      seats: parseInt(seats),
      admissionOpen: false,
      createdAt: new Date()
    });

    res.status(201).json({ 
      message: 'Course created successfully',
      courseId: courseRef.id 
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get all courses for institute
router.get('/', authenticate, authorize(['institute']), async (req, res) => {
  try {
    const coursesSnapshot = await db.collection('courses')
      .where('institutionId', '==', req.user.uid)
      .get();

    const courses = [];
    
    for (const doc of coursesSnapshot.docs) {
      const course = { id: doc.id, ...doc.data() };
      
      // Get faculty name
      if (course.facultyId) {
        const facultyDoc = await db.collection('faculties').doc(course.facultyId).get();
        course.facultyName = facultyDoc.exists ? facultyDoc.data().name : 'Unknown';
      }
      
      courses.push(course);
    }

    res.json(courses);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Update course
router.put('/:courseId', authenticate, authorize(['institute']), async (req, res) => {
  try {
    const { name, description, requirements, duration, seats } = req.body;
    
    await db.collection('courses').doc(req.params.courseId).update({
      name,
      description,
      requirements,
      duration: parseInt(duration),
      seats: parseInt(seats),
      updatedAt: new Date()
    });

    res.json({ message: 'Course updated successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Toggle admission status
router.patch('/:courseId/admission', authenticate, authorize(['institute']), async (req, res) => {
  try {
    const { admissionOpen } = req.body;
    
    await db.collection('courses').doc(req.params.courseId).update({
      admissionOpen: admissionOpen,
      updatedAt: new Date()
    });

    res.json({ 
      message: `Admission ${admissionOpen ? 'opened' : 'closed'} successfully` 
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Delete course
router.delete('/:courseId', authenticate, authorize(['institute']), async (req, res) => {
  try {
    await db.collection('courses').doc(req.params.courseId).delete();
    res.json({ message: 'Course deleted successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

module.exports = router;