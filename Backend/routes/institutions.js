const express = require('express');
const router = express.Router();
const { admin, db } = require('../config/firebase');
const { authenticate, authorize } = require('../middleware/auth');

// Institute registration
router.post('/register', async (req, res) => {
  try {
    const { email, password, name, address, phone, description } = req.body;
    
    // Create Firebase auth user
    const userRecord = await admin.auth().createUser({
      email,
      password,
      emailVerified: false
    });

    // Create institution document
    await db.collection('institutions').doc(userRecord.uid).set({
      name,
      email,
      address,
      phone,
      description,
      status: 'pending',
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    // Create user role document
    await db.collection('users').doc(userRecord.uid).set({
      email,
      role: 'institute',
      profileCompleted: false,
      emailVerified: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.status(201).json({ 
      message: 'Institute registered successfully',
      instituteId: userRecord.uid 
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get institute profile
router.get('/profile', authenticate, authorize(['institute']), async (req, res) => {
  try {
    const instituteDoc = await db.collection('institutions').doc(req.user.uid).get();
    
    if (!instituteDoc.exists) {
      return res.status(404).json({ error: 'Institute not found' });
    }

    res.json(instituteDoc.data());
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Update institute profile
router.put('/profile', authenticate, authorize(['institute']), async (req, res) => {
  try {
    const { name, address, phone, description } = req.body;
    
    await db.collection('institutions').doc(req.user.uid).update({
      name,
      address,
      phone,
      description,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

module.exports = router;