const express = require('express');
const router = express.Router();
const { admin, db } = require('../config/firebase');
const { authenticate, authorize } = require('../middleware/auth');
const crypto = require('crypto');

// Generate unique invitation token
const generateInvitationToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

// ✅ KEEP YOUR EXISTING ROUTES AND ADD INVITATION SYSTEM

// Admin login (keep your existing login)
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // For demo purposes - in production, use proper admin authentication
    if (email === 'admin@university.com' && password === 'admin123') {
      // Create admin user in Firebase
      try {
        const userRecord = await admin.auth().getUserByEmail(email);
        
        // Create admin role if not exists
        await db.collection('users').doc(userRecord.uid).set({
          email,
          role: 'admin',
          profileCompleted: true,
          createdAt: new Date()
        }, { merge: true });

        res.json({ message: 'Admin login successful', adminId: userRecord.uid });
      } catch (error) {
        res.status(400).json({ error: 'Admin user not found in Firebase' });
      }
    } else {
      res.status(401).json({ error: 'Invalid admin credentials' });
    }
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ✅ NEW: Invite new admin
router.post('/invite', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const { email, name, permissions } = req.body;
    const invitedBy = req.user.uid; // Current admin

    // Validate permissions
    const validPermissions = ['users', 'institutions', 'companies', 'reports', 'system'];
    const userPermissions = permissions || validPermissions;

    // Check if user already exists
    try {
      const existingUser = await admin.auth().getUserByEmail(email);
      return res.status(400).json({ 
        success: false,
        error: 'User with this email already exists' 
      });
    } catch (error) {
      // User doesn't exist, which is what we want
    }

    // Create invitation
    const invitationToken = generateInvitationToken();
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24); // 24-hour expiry

    const invitationData = {
      email,
      name,
      permissions: userPermissions,
      invitedBy,
      token: invitationToken,
      expiresAt,
      status: 'pending',
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    };

    await db.collection('adminInvitations').doc(invitationToken).set(invitationData);

    // For testing - in production, send actual email
    const invitationLink = `${process.env.FRONTEND_URL}/admin/accept-invitation?token=${invitationToken}`;
    console.log('Admin invitation link:', invitationLink);

    res.status(201).json({
      success: true,
      message: 'Admin invitation sent successfully',
      data: {
        invitationLink, // Remove this in production
        expiresAt
      }
    });

  } catch (error) {
    console.error('Invite admin error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ✅ NEW: Get all pending invitations
router.get('/invitations', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const invitations = await db.collection('adminInvitations')
      .where('status', '==', 'pending')
      .orderBy('createdAt', 'desc')
      .get();

    const invitationList = [];
    invitations.forEach(doc => {
      invitationList.push({ id: doc.id, ...doc.data() });
    });

    res.json({
      success: true,
      data: invitationList
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ✅ NEW: Cancel invitation
router.delete('/invitations/:token', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const { token } = req.params;

    const invitationDoc = await db.collection('adminInvitations').doc(token).get();
    if (!invitationDoc.exists) {
      return res.status(404).json({
        success: false,
        error: 'Invitation not found'
      });
    }

    await db.collection('adminInvitations').doc(token).update({
      status: 'cancelled',
      cancelledAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({
      success: true,
      message: 'Invitation cancelled successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ✅ NEW: Accept invitation (Public route - no auth required)
router.post('/accept-invitation', async (req, res) => {
  try {
    const { token, password, name } = req.body;

    // Validate invitation
    const invitationDoc = await db.collection('adminInvitations').doc(token).get();
    if (!invitationDoc.exists) {
      return res.status(404).json({
        success: false,
        error: 'Invalid or expired invitation'
      });
    }

    const invitation = invitationDoc.data();

    if (invitation.status !== 'pending') {
      return res.status(400).json({
        success: false,
        error: 'Invitation already used or cancelled'
      });
    }

    if (new Date() > invitation.expiresAt.toDate()) {
      return res.status(400).json({
        success: false,
        error: 'Invitation has expired'
      });
    }

    // Create admin user
    const userRecord = await admin.auth().createUser({
      email: invitation.email,
      password,
      displayName: name || invitation.name,
      emailVerified: true
    });

    // Create admin document
    const adminData = {
      uid: userRecord.uid,
      email: invitation.email,
      name: name || invitation.name,
      role: 'admin',
      permissions: invitation.permissions,
      invitedBy: invitation.invitedBy,
      profileCompleted: true,
      emailVerified: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    await db.collection('admins').doc(userRecord.uid).set(adminData);
    await db.collection('users').doc(userRecord.uid).set(adminData);

    // Mark invitation as used
    await db.collection('adminInvitations').doc(token).update({
      status: 'accepted',
      acceptedAt: admin.firestore.FieldValue.serverTimestamp(),
      acceptedBy: userRecord.uid
    });

    res.status(201).json({
      success: true,
      message: 'Admin account created successfully',
      data: {
        uid: userRecord.uid,
        email: userRecord.email
      }
    });

  } catch (error) {
    console.error('Accept invitation error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ✅ NEW: Get all admins
router.get('/admins', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const admins = await db.collection('admins').get();
    const adminList = [];
    
    admins.forEach(doc => {
      adminList.push({ id: doc.id, ...doc.data() });
    });

    res.json({
      success: true,
      data: adminList
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ✅ KEEP ALL YOUR EXISTING ROUTES BELOW (they're all great!)

// Get all institutions
router.get('/institutions', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const institutionsSnapshot = await db.collection('institutions').get();
    
    const institutions = [];
    institutionsSnapshot.forEach(doc => {
      institutions.push({ id: doc.id, ...doc.data() });
    });

    res.json(institutions);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Approve/Suspend institution
router.patch('/institutions/:institutionId/status', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const { status } = req.body;
    
    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    await db.collection('institutions').doc(req.params.institutionId).update({
      status,
      updatedAt: new Date()
    });

    res.json({ message: `Institution ${status} successfully` });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get all companies
router.get('/companies', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const companiesSnapshot = await db.collection('companies').get();
    
    const companies = [];
    companiesSnapshot.forEach(doc => {
      companies.push({ id: doc.id, ...doc.data() });
    });

    res.json(companies);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Manage company status
router.patch('/companies/:companyId/status', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const { status } = req.body;
    
    if (!['approved', 'suspended', 'pending'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    await db.collection('companies').doc(req.params.companyId).update({
      status,
      updatedAt: new Date()
    });

    res.json({ message: `Company ${status} successfully` });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get system reports
router.get('/reports', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const [
      institutionsSnapshot,
      studentsSnapshot,
      companiesSnapshot,
      applicationsSnapshot
    ] = await Promise.all([
      db.collection('institutions').get(),
      db.collection('students').get(),
      db.collection('companies').get(),
      db.collection('studentApplications').get()
    ]);

    const reports = {
      totalInstitutions: institutionsSnapshot.size,
      totalStudents: studentsSnapshot.size,
      totalCompanies: companiesSnapshot.size,
      totalApplications: applicationsSnapshot.size,
      institutions: [],
      recentActivity: []
    };

    // Get institution stats
    institutionsSnapshot.forEach(doc => {
      reports.institutions.push({
        name: doc.data().name,
        status: doc.data().status,
        createdAt: doc.data().createdAt
      });
    });

    res.json(reports);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Delete institution
router.delete('/institutions/:institutionId', authenticate, authorize(['admin']), async (req, res) => {
  try {
    await db.collection('institutions').doc(req.params.institutionId).delete();
    
    // Also delete associated user record
    await db.collection('users').doc(req.params.institutionId).delete();

    res.json({ message: 'Institution deleted successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

module.exports = router;