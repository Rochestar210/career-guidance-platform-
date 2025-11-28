const { admin } = require('../config/firebase');
const db = admin.firestore();
const bucket = admin.storage().bucket();

const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { documentType, description } = req.body;
    const fileName = `students/${req.user.uid}/documents/${Date.now()}_${req.file.originalname}`;

    // Upload file to Firebase Storage
    const file = bucket.file(fileName);
    await file.save(req.file.buffer, {
      metadata: {
        contentType: req.file.mimetype,
        metadata: {
          uploadedBy: req.user.uid,
          documentType: documentType
        }
      }
    });

    // Make the file publicly accessible (or use signed URLs for private access)
    await file.makePublic();

    // Get public URL
    const publicUrl = `https://storage.googleapis.com/${bucket.name}/${fileName}`;

    // Save document metadata to Firestore
    const documentData = {
      studentId: req.user.uid,
      fileName: req.file.originalname,
      fileUrl: publicUrl,
      documentType,
      description,
      uploadedAt: admin.firestore.FieldValue.serverTimestamp(),
      fileSize: req.file.size,
      mimeType: req.file.mimetype
    };

    const docRef = await db.collection('studentDocuments').add(documentData);

    res.json({
      success: true,
      message: 'Document uploaded successfully',
      document: {
        id: docRef.id,
        ...documentData
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getDocuments = async (req, res) => {
  try {
    const documents = await db.collection('studentDocuments')
      .where('studentId', '==', req.user.uid)
      .orderBy('uploadedAt', 'desc')
      .get();

    const documentList = [];
    documents.forEach(doc => {
      documentList.push({ id: doc.id, ...doc.data() });
    });

    res.json({ success: true, data: documentList });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const deleteDocument = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get document data first
    const docSnapshot = await db.collection('studentDocuments').doc(id).get();
    
    if (!docSnapshot.exists) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const documentData = docSnapshot.data();
    
    // Delete from Storage
    const fileName = documentData.fileUrl.split('/').pop();
    const file = bucket.file(`students/${req.user.uid}/documents/${fileName}`);
    await file.delete().catch(console.error); // Ignore if file doesn't exist

    // Delete from Firestore
    await db.collection('studentDocuments').doc(id).delete();

    res.json({ success: true, message: 'Document deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  uploadDocument,
  getDocuments,
  deleteDocument
};