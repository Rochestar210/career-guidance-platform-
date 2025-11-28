const admin = require('firebase-admin');
const db = admin.firestore();

// Student Registration (you already have this)
const registerStudent = async (req, res) => {
  try {
    const { email, password, firstName, lastName, phone, dateOfBirth } = req.body;

    // Validate required fields
    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: email, password, firstName, lastName'
      });
    }

    // Create user in Firebase Auth
    const userRecord = await admin.auth().createUser({
      email,
      password,
      displayName: `${firstName} ${lastName}`,
      emailVerified: false
    });

    // Create student document in Firestore
    const studentData = {
      uid: userRecord.uid,
      email,
      firstName,
      lastName,
      phone: phone || '',
      dateOfBirth: dateOfBirth || '',
      role: 'student',
      emailVerified: false,
      profileCompleted: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    await db.collection('students').doc(userRecord.uid).set(studentData);

    // Generate email verification link
    const verificationLink = await admin.auth().generateEmailVerificationLink(email);
    
    // TODO: Integrate with your email service
    console.log('Email verification link:', verificationLink);

    res.status(201).json({
      success: true,
      message: 'Student registered successfully. Please verify your email.',
      user: {
        uid: userRecord.uid,
        email: userRecord.email,
        displayName: userRecord.displayName
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    
    // Handle specific Firebase auth errors
    if (error.code === 'auth/email-already-exists') {
      return res.status(400).json({
        success: false,
        error: 'Email already registered'
      });
    }
    
    if (error.code === 'auth/invalid-email') {
      return res.status(400).json({
        success: false,
        error: 'Invalid email address'
      });
    }

    res.status(400).json({
      success: false,
      error: error.message
    });
  }
};

// Institution Registration
const registerInstitution = async (req, res) => {
  try {
    const { email, password, institutionName, phone, address, contactPerson } = req.body;

    if (!email || !password || !institutionName) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: email, password, institutionName'
      });
    }

    const userRecord = await admin.auth().createUser({
      email,
      password,
      displayName: institutionName,
      emailVerified: false
    });

    const institutionData = {
      uid: userRecord.uid,
      email,
      institutionName,
      phone: phone || '',
      address: address || '',
      contactPerson: contactPerson || '',
      role: 'institution',
      emailVerified: false,
      approved: false, // Admin needs to approve
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    await db.collection('institutions').doc(userRecord.uid).set(institutionData);

    res.status(201).json({
      success: true,
      message: 'Institution registered successfully. Waiting for admin approval.',
      user: {
        uid: userRecord.uid,
        email: userRecord.email,
        displayName: institutionName
      }
    });
  } catch (error) {
    console.error('Institution registration error:', error);
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
};

// Company Registration
const registerCompany = async (req, res) => {
  try {
    const { email, password, companyName, phone, address, industry, contactPerson } = req.body;

    if (!email || !password || !companyName) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: email, password, companyName'
      });
    }

    const userRecord = await admin.auth().createUser({
      email,
      password,
      displayName: companyName,
      emailVerified: false
    });

    const companyData = {
      uid: userRecord.uid,
      email,
      companyName,
      phone: phone || '',
      address: address || '',
      industry: industry || '',
      contactPerson: contactPerson || '',
      role: 'company',
      emailVerified: false,
      approved: false, // Admin needs to approve
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    await db.collection('companies').doc(userRecord.uid).set(companyData);

    res.status(201).json({
      success: true,
      message: 'Company registered successfully. Waiting for admin approval.',
      user: {
        uid: userRecord.uid,
        email: userRecord.email,
        displayName: companyName
      }
    });
  } catch (error) {
    console.error('Company registration error:', error);
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
};

// Email Verification (you already have this)
const verifyEmail = async (req, res) => {
  try {
    const { uid } = req.body;
    
    if (!uid) {
      return res.status(400).json({
        success: false,
        error: 'User ID is required'
      });
    }

    // Update email verification status in Firestore
    await db.collection('students').doc(uid).update({
      emailVerified: true,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({
      success: true,
      message: 'Email verified successfully'
    });
  } catch (error) {
    console.error('Email verification error:', error);
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
};

// Get User Profile
const getUserProfile = async (req, res) => {
  try {
    const { uid, role } = req.user; // From auth middleware
    
    let userDoc;
    let collectionName;

    switch (role) {
      case 'student':
        collectionName = 'students';
        break;
      case 'institution':
        collectionName = 'institutions';
        break;
      case 'company':
        collectionName = 'companies';
        break;
      case 'admin':
        collectionName = 'admins';
        break;
      default:
        return res.status(400).json({
          success: false,
          error: 'Invalid user role'
        });
    }

    userDoc = await db.collection(collectionName).doc(uid).get();
    
    if (!userDoc.exists) {
      return res.status(404).json({
        success: false,
        error: 'User profile not found'
      });
    }

    res.json({
      success: true,
      data: userDoc.data()
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

// Update User Profile
const updateProfile = async (req, res) => {
  try {
    const { uid, role } = req.user;
    const updateData = req.body;

    let collectionName;

    switch (role) {
      case 'student':
        collectionName = 'students';
        break;
      case 'institution':
        collectionName = 'institutions';
        break;
      case 'company':
        collectionName = 'companies';
        break;
      default:
        return res.status(400).json({
          success: false,
          error: 'Invalid user role'
        });
    }

    // Remove fields that shouldn't be updated
    delete updateData.uid;
    delete updateData.email;
    delete updateData.role;
    delete updateData.createdAt;

    await db.collection(collectionName).doc(uid).update({
      ...updateData,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      profileCompleted: true
    });

    res.json({
      success: true,
      message: 'Profile updated successfully'
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

module.exports = {
  registerStudent,
  registerInstitution,
  registerCompany,
  verifyEmail,
  getUserProfile,
  updateProfile
};