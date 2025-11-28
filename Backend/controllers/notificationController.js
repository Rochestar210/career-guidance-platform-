const { admin } = require('../config/firebase');
const db = admin.firestore();

const getNotifications = async (req, res) => {
  try {
    const notifications = await db.collection('notifications')
      .where('userId', '==', req.user.uid)
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get();

    const notificationList = [];
    notifications.forEach(doc => {
      notificationList.push({ id: doc.id, ...doc.data() });
    });

    res.json({ success: true, data: notificationList });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    
    await db.collection('notifications').doc(id).update({
      read: true,
      readAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({ success: true, message: 'Notification marked as read' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    
    await db.collection('notifications').doc(id).delete();

    res.json({ success: true, message: 'Notification deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Helper function to create notifications
const createNotification = async (userId, title, message, type = 'info', link = '') => {
  try {
    await db.collection('notifications').add({
      userId,
      title,
      message,
      type,
      link,
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
  } catch (error) {
    console.error('Error creating notification:', error);
  }
};

module.exports = {
  getNotifications,
  markAsRead,
  deleteNotification,
  createNotification
};