// src/middlewares/auth.js
const admin = require('../firebase/fireBaseAdmin');
const User = require('../models/User');

const auth = async (req, res, next) => {
    // 1. קבלת הטוקן מה-header, query או body
    let idToken = null;
    let source = '';
    const authHeader = req.headers.authorization;
    // console.log('--- AUTH MIDDLEWARE START ---');
    // console.log('Raw Authorization header:', authHeader);
    if (authHeader && authHeader.startsWith('Bearer ')) {
        idToken = authHeader.split('Bearer ')[1];
        source = 'header';
    } else if (req.query && req.query.idToken) {
        idToken = req.query.idToken;
        source = 'query';
    } else if (req.body && req.body.idToken) {
        idToken = req.body.idToken;
        source = 'body';
    }
    // אל תדפיס את הטוקן המלא ללוגים
    // console.log('Authorization token source:', source, 'value:', idToken);
    if (!idToken || idToken === 'null' || idToken === 'undefined') {
        console.log('No authorization token provided!');
        return res.status(401).send('No authorization token provided.');
    }

    try {
        // 2. אימות ופיענוק הטוקן באמצעות Firebase Admin SDK
        const decodedToken = await admin.auth().verifyIdToken(idToken);
        // 3. חילוץ הנתונים החשובים מהטוקן המפוענח
        req.user = { firebase_uid: decodedToken.uid };
        // אל תדפיס decoded token מלא בכל בקשה
        // console.log('Decoded token:', decodedToken);
        // console.log('--- AUTH MIDDLEWARE END ---');
        next();
    } catch (error) {
        // 5. טיפול בשגיאות
        console.error('Error verifying Firebase ID token:', error);
        if (error.code === 'auth/id-token-expired') {
            console.log('Token expired!');
            return res.status(401).send('Authorization token expired.');
        }
        console.log('Unauthorized: Invalid token!');
        return res.status(401).send('Unauthorized: Invalid token.');
    }
};

module.exports = auth;




