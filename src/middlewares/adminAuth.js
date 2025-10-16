
// src/middlewares/adminAuth.js
const User = require('../models/User');

const adminAuth = async (req, res, next) => {
    try {
        // לוג: מה יש ב-req.user?
        console.log('adminAuth: req.user:', req.user);
        if (!req.user || !req.user.firebase_uid) {
            console.log('adminAuth: missing req.user or firebase_uid');
            return res.status(401).json({ error: 'Unauthorized: User authentication missing or incomplete.' });
        }

        // שלוף את המשתמש מה-DB כדי לבדוק את התפקיד
        let user = req.user;
        if (!user.role) {
            const dbUser = await User.getById(req.user.firebase_uid);
            console.log('adminAuth: dbUser:', dbUser);
            if (!dbUser) {
                console.log('adminAuth: user not found in DB');
                return res.status(401).json({ error: 'Unauthorized: User not found in database.' });
            }
            user.role = dbUser.role;
            req.user.role = dbUser.role;
        }

        console.log('adminAuth: user.role:', user.role);
        if (user.role !== 'admin') {
            console.log('adminAuth: forbidden, user.role:', user.role);
            return res.status(403).json({ error: 'Forbidden: Requires administrator privileges.' });
        }
        console.log('adminAuth: user is admin, access granted');
        next();
    } catch (err) {
        console.error('adminAuth error:', err);
        return res.status(500).json({ error: 'Internal server error in adminAuth.' });
    }
};

module.exports = adminAuth;


// // src/middlewares/adminAuth.js
// const adminAuth = (req, res, next) => {
//     // 1. ודא שאובייקט המשתמש קיים ב-req:
//     // זה מצביע על כך שמידלוואר אימות (auth.js או fakeAuth.js) פעל לפני כן.
//     // אם req.user לא קיים, זה אומר שהמשתמש לא מאומת כלל או שיש בעיה כלשהי.
//     if (!req.user || !req.user.role) {
//         // נותן הודעה מפורטת יותר עבור דיבוג
//         console.error('adminAuth: req.user or req.user.role is missing.', { reqUser: req.user });
//         return res.status(401).json({ error: 'Unauthorized: User authentication missing or incomplete.' });
//     }

//     // 2. בדוק את תפקיד המשתמש:
//     // אם תפקיד המשתמש אינו 'admin', הוא אינו מורשה לגשת למשאב זה.
//     if (req.user.role !== 'admin') {
//         console.warn(`adminAuth: User ${req.user.firebase_uid} (Role: ${req.user.role}) attempted to access admin route.`);
//         return res.status(403).json({ error: 'Forbidden: Requires administrator privileges.' });
//     }

//     // 3. אם המשתמש הוא אדמין, אפשר לו להמשיך:
//     // קריאה ל-next() מעבירה את הבקשה למידלוואר או לפונקציית הראוט הבאה בשרשרת.
//     next();
// };

// module.exports = adminAuth;