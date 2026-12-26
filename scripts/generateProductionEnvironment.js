const fs = require('fs');
const path = require('path');

const requiredVariables = [
  'FIREBASE_PROJECT_NAME',
  'FIREBASE_WEB_API_KEY',
  'FIREBASE_AUTH_DOMAIN',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_STORAGE_BUCKET',
  'FIREBASE_MESSAGING_SENDER_ID',
  'FIREBASE_APP_ID',
  'FIREBASE_MEASUREMENT_ID',
  'GOOGLE_CLIENT_ID'
];

const missingVariables = requiredVariables.filter(name => !process.env[name]);
if (missingVariables.length) {
  throw new Error(`Missing production client configuration: ${missingVariables.join(', ')}`);
}

const environment = {
  production: true,
  loginEnabled: false,
  settingsEnabled: false,
  enableFirebase: false,
  adminFirebaseConfig: {
    projectName: process.env.FIREBASE_PROJECT_NAME,
    apiKey: process.env.FIREBASE_WEB_API_KEY,
    authDomain: process.env.FIREBASE_AUTH_DOMAIN,
    projectId: process.env.FIREBASE_PROJECT_ID,
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.FIREBASE_APP_ID,
    measurementId: process.env.FIREBASE_MEASUREMENT_ID
  },
  appVersion: '1.0.0',
  apiUrl: 'https://intelliplanner.github.io/Angular17JavaTotorial/#/login',
  authApiUrl: 'https://intelliplanner-google-auth.onrender.com',
  learningApiUrl: 'http://localhost:8000',
  googleClientId: process.env.GOOGLE_CLIENT_ID
};

const environmentPath = path.join(__dirname, '..', 'src', 'environments', 'environment.prod.ts');
fs.writeFileSync(environmentPath, `export const environment = ${JSON.stringify(environment, null, 2)};\n`, 'utf8');
console.log('Generated production Angular configuration.');
