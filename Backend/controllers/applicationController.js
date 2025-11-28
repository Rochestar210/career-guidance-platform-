const { db } = require('../config/firebase');

class ApplicationController {
  // Validate student application
  static async validateApplication(studentId, courseId, institutionId) {
    try {
      // Check if student has already applied to 2 courses in this institution
      const existingApplications = await db.collection('studentApplications')
        .where('studentId', '==', studentId)
        .where('institutionId', '==', institutionId)
        .get();

      if (existingApplications.size >= 2) {
        throw new Error('Student can only apply to maximum 2 courses per institution');
      }

      // Check if student is already admitted in this institution
      for (const doc of existingApplications.docs) {
        const application = doc.data();
        if (application.status === 'admitted') {
          throw new Error('Student is already admitted to a course in this institution');
        }
      }

      // Check course requirements (basic implementation)
      const courseDoc = await db.collection('courses').doc(courseId).get();
      if (!courseDoc.exists) {
        throw new Error('Course not found');
      }

      const course = courseDoc.data();
      if (!course.admissionOpen) {
        throw new Error('Admissions are closed for this course');
      }

      return true;
    } catch (error) {
      throw error;
    }
  }

  // Process application status change
  static async processStatusChange(applicationId, newStatus) {
    try {
      const applicationRef = db.collection('studentApplications').doc(applicationId);
      const applicationDoc = await applicationRef.get();
      
      if (!applicationDoc.exists) {
        throw new Error('Application not found');
      }

      const application = applicationDoc.data();

      // Additional validation based on new status
      if (newStatus === 'admitted') {
        await this.handleAdmission(application);
      }

      return true;
    } catch (error) {
      throw error;
    }
  }

  // Handle student admission
  static async handleAdmission(application) {
    try {
      // Check course capacity
      const courseDoc = await db.collection('courses').doc(application.courseId).get();
      const course = courseDoc.data();

      const admittedStudents = await db.collection('studentApplications')
        .where('courseId', '==', application.courseId)
        .where('status', '==', 'admitted')
        .get();

      if (admittedStudents.size >= course.seats) {
        throw new Error('Course has reached maximum capacity');
      }

      // Check for multiple admissions across institutions
      const otherAdmissions = await db.collection('studentApplications')
        .where('studentId', '==', application.studentId)
        .where('status', '==', 'admitted')
        .get();

      if (otherAdmissions.size > 0) {
        // Student has multiple admissions - set all to waiting
        const batch = db.batch();
        otherAdmissions.forEach(doc => {
          batch.update(doc.ref, { status: 'waiting' });
        });
        await batch.commit();
        
        console.log(`Student ${application.studentId} has multiple admissions and needs to select one`);
      }

      return true;
    } catch (error) {
      throw error;
    }
  }

  // Get application analytics
  static async getApplicationAnalytics(institutionId) {
    try {
      const applicationsSnapshot = await db.collection('studentApplications')
        .where('institutionId', '==', institutionId)
        .get();

      const analytics = {
        byStatus: {
          pending: 0,
          admitted: 0,
          rejected: 0,
          waiting: 0
        },
        byCourse: {},
        timeline: {}
      };

      applicationsSnapshot.forEach(doc => {
        const application = doc.data();
        
        // Count by status
        analytics.byStatus[application.status]++;
        
        // Count by course
        if (!analytics.byCourse[application.courseId]) {
          analytics.byCourse[application.courseId] = 0;
        }
        analytics.byCourse[application.courseId]++;
        
        // Timeline data (by month)
        const applicationDate = application.applicationDate?.toDate();
        if (applicationDate) {
          const monthYear = `${applicationDate.getMonth() + 1}-${applicationDate.getFullYear()}`;
          if (!analytics.timeline[monthYear]) {
            analytics.timeline[monthYear] = 0;
          }
          analytics.timeline[monthYear]++;
        }
      });

      return analytics;
    } catch (error) {
      throw error;
    }
  }
}

module.exports = ApplicationController;