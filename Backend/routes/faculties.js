const express = require('express');
const router = express.Router();
const { db } = require('../config/firebase');
const { authenticate, authorize } = require('../middleware/auth');

// Add faculty
router.post('/', authenticate, authorize(['institute']), async (req, res) => {
  try {
    const { name, description } = req.body;
    
    const facultyRef = await db.collection('faculties').add({
      name,
      description,
      institutionId: req.user.uid,
      createdAt: new Date()
    });

    res.status(201).json({ 
      message: 'Faculty created successfully',
      facultyId: facultyRef.id 
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get all faculties for institute
router.get('/', authenticate, authorize(['institute']), async (req, res) => {
  try {
    const facultiesSnapshot = await db.collection('faculties')
      .where('institutionId', '==', req.user.uid)
      .get();

    const faculties = [];
    facultiesSnapshot.forEach(doc => {
      faculties.push({ id: doc.id, ...doc.data() });
    });

    res.json(faculties);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Update faculty
router.put('/:facultyId', authenticate, authorize(['institute']), async (req, res) => {
  try {
    const { name, description } = req.body;
    
    await db.collection('faculties').doc(req.params.facultyId).update({
      name,
      description,
      updatedAt: new Date()
    });

    res.json({ message: 'Faculty updated successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Delete faculty
router.delete('/:facultyId', authenticate, authorize(['institute']), async (req, res) => {
  try {
    await db.collection('faculties').doc(req.params.facultyId).delete();
    res.json({ message: 'Faculty deleted successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

module.exports = router;