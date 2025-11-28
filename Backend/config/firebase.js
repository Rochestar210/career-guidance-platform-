const admin = require('firebase-admin');

// Load environment variables FIRST
require('dotenv').config();

console.log('🔧 Firebase Config Check:');
console.log('- Project ID:', process.env.FIREBASE_PROJECT_ID ? '✅ Present' : '❌ Missing');
console.log('- Client Email:', process.env.FIREBASE_CLIENT_EMAIL ? '✅ Present' : '❌ Missing');
console.log('- Private Key:', process.env.FIREBASE_PRIVATE_KEY ? '✅ Present' : '❌ Missing');

if (!process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_PRIVATE_KEY || !process.env.FIREBASE_CLIENT_EMAIL) {
  throw new Error(`
    ❌ MISSING FIREBASE ENVIRONMENT VARIABLES!
    
    Please check your backend/.env file contains:
    - FIREBASE_PROJECT_ID
    - FIREBASE_PRIVATE_KEY  
    - FIREBASE_CLIENT_EMAIL
    
    Current .env location: ${__dirname}/../.env
  `);
}

const serviceAccount = {
  type: "service_account",
  project_id: process.env.FIREBASE_PROJECT_ID,
  private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  client_email: process.env.FIREBASE_CLIENT_EMAIL
};

try {
  console.log('🔄 Initializing Firebase Admin...');
  
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: `https://${serviceAccount.project_id}.firebaseio.com`,
    storageBucket: `${serviceAccount.project_id}.appspot.com`
  });
  
  console.log('✅ Firebase Admin initialized successfully!');
  console.log('📧 Service Account:', serviceAccount.client_email);
  
} catch (error) {
  console.error('❌ Firebase Admin initialization failed:');
  console.error('Error:', error.message);
  
  if (error.message.includes('private_key')) {
    console.error('\n🔑 PRIVATE KEY ISSUE DETECTED!');
    console.error('Please check:');
    console.error('1. The private key format in your .env file');
    console.error('2. That \\n characters are preserved');
    console.error('3. No extra quotes around the private key');
  }
  
  throw error;
}

const db = admin.firestore();
const auth = admin.auth();

console.log('🔥 Firestore and Auth services ready');

module.exports = { admin, db, auth };