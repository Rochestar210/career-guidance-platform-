const express = require('express');
const { 
  uploadDocument,
  getDocuments,
  deleteDocument
} = require('../controllers/uploadController');
const { authenticate } = require('../middleware/auth');
const upload = require('../middleware/upload');
const router = express.Router();

router.post('/documents', authenticate, upload.single('document'), uploadDocument);
router.get('/documents', authenticate, getDocuments);
router.delete('/documents/:id', authenticate, deleteDocument);

module.exports = router;