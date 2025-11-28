const { admin } = require('../config/firebase');
const db = admin.firestore();
const crypto = require('crypto');

// Generate unique invitation token
const generateInvitationToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

// Invite new admin
const inviteAdmin = async (req, res) => {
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

    // TODO: Send invitation email with token
    const invitationLink = `${process.env.FRONTEND_URL}/admin/accept-invitation?token=${invitationToken}`;
    console.log('Admin invitation link:', invitationLink);

    res.status(201).json({
      success: true,
      message: 'Admin invitation sent successfully',
      data: {
        invitationLink, // For testing - remove in production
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
};

// Get all pending invitations
const getPendingInvitations = async (req, res) => {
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
};

// Cancel invitation
const cancelInvitation = async (req, res) => {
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
};

// Accept invitation and create admin account
const acceptInvitation = async (req, res) => {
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
};

// Get all admins
const getAdmins = async (req, res) => {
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
};

module.exports = {
  inviteAdmin,
  getPendingInvitations,
  cancelInvitation,
  acceptInvitation,
  getAdmins
};