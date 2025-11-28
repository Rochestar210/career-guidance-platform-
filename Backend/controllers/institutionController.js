const { admin, db } = require('../config/firebase');

class InstitutionController {
  // Get institution dashboard data
  static async getDashboardData(institutionId) {
    try {
      const [
        facultiesSnapshot,
        coursesSnapshot,
        applicationsSnapshot,
        institutionDoc
      ] = await Promise.all([
        db.collection('faculties').where('institutionId', '==', institutionId).get(),
        db.collection('courses').where('institutionId', '==', institutionId).get(),
        db.collection('studentApplications').where('institutionId', '==', institutionId).get(),
        db.collection('institutions').doc(institutionId).get()
      ]);

      if (!institutionDoc.exists) {
        throw new Error('Institution not found');
      }

      const stats = {
        totalFaculties: facultiesSnapshot.size,
        totalCourses: coursesSnapshot.size,
        totalApplications: applicationsSnapshot.size,
        pendingApplications: 0,
        admittedStudents: 0,
        openAdmissions: 0
      };

      // Count application statuses
      applicationsSnapshot.forEach(doc => {
        const application = doc.data();
        if (application.status === 'pending') stats.pendingApplications++;
        if (application.status === 'admitted') stats.admittedStudents++;
      });

      // Count courses with open admissions
      coursesSnapshot.forEach(doc => {
        const course = doc.data();
        if (course.admissionOpen) stats.openAdmissions++;
      });

      return {
        institution: institutionDoc.data(),
        stats
      };
    } catch (error) {
      throw error;
    }
  }

  // Validate course creation
  static async validateCourseCreation(institutionId, facultyId) {
    try {
      // Check if faculty belongs to institution
      const facultyDoc = await db.collection('faculties').doc(facultyId).get();
      
      if (!facultyDoc.exists) {
        throw new Error('Faculty not found');
      }

      if (facultyDoc.data().institutionId !== institutionId) {
        throw new Error('Faculty does not belong to your institution');
      }

      return true;
    } catch (error) {
      throw error;
    }
  }

  // Check if student can be admitted (prevent multiple admissions)
  static async canAdmitStudent(studentId, courseId) {
    try {
      // Check if student is already admitted to another course in this institution
      const applicationsSnapshot = await db.collection('studentApplications')
        .where('studentId', '==', studentId)
        .where('status', '==', 'admitted')
        .get();

      if (applicationsSnapshot.size > 0) {
        // Check if any admitted application is from the same institution
        for (const doc of applicationsSnapshot.docs) {
          const application = doc.data();
          const courseDoc = await db.collection('courses').doc(application.courseId).get();
          
          if (courseDoc.exists) {
            const currentCourseDoc = await db.collection('courses').doc(courseId).get();
            
            if (currentCourseDoc.exists && 
                courseDoc.data().institutionId === currentCourseDoc.data().institutionId) {
              throw new Error('Student is already admitted to another course in this institution');
            }
          }
        }
      }

      return true;
    } catch (error) {
      throw error;
    }
  }

  // Get admission statistics by course
  static async getCourseAdmissionStats(institutionId) {
    try {
      const coursesSnapshot = await db.collection('courses')
        .where('institutionId', '==', institutionId)
        .get();

      const courseStats = [];

      for (const doc of coursesSnapshot.docs) {
        const course = doc.data();
        const applicationsSnapshot = await db.collection('studentApplications')
          .where('courseId', '==', doc.id)
          .get();

        const stats = {
          courseId: doc.id,
          courseName: course.name,
          totalApplications: applicationsSnapshot.size,
          admitted: 0,
          pending: 0,
          rejected: 0,
          availableSeats: course.seats,
          admissionOpen: course.admissionOpen
        };

        applicationsSnapshot.forEach(appDoc => {
          const application = appDoc.data();
          stats[application.status]++;
        });

        courseStats.push(stats);
      }

      return courseStats;
    } catch (error) {
      throw error;
    }
  }
}

module.exports = InstitutionController;