const express = require('express');
const router = express.Router();
const usersController = require('../controllers/usersController');
const auth = require('../middlewares/auth');
const User = require('../models/User');

// Public routes (do not require authentication)
// מסלולים ציבוריים (אינם דורשים אימות)
router.post('/', usersController.createUser);
router.post('/login', usersController.loginUser);
router.get('/profile/:firebaseUid', usersController.getUserProfile); // Public profile route
// Public route to get user by firebase UID (does not require auth)
router.get('/by-id/:firebaseUid', usersController.getUserById);
// Public route: get public activity summary for any user
router.get('/:firebaseUid/public-summary', usersController.getUserPublicSummary);

// Authenticated routes (require the 'auth' middleware)
// מסלולים שדורשים אימות (דורשים את המידלוור 'auth')
router.use(auth); // Apply auth middleware to all routes below this line

router.get('/all', usersController.getAllUsers);
router.get('/search', usersController.searchUsers);
router.get('/recent-views', usersController.getRecentViews);
router.post('/import-firebase-users', usersController.importFirebaseUsersToSQL);
router.get('/:firebaseUid/history', usersController.getUserHistory);
router.put('/:firebaseUid', usersController.updateUserProfile);
router.delete('/:firebaseUid', usersController.deleteUser);
router.get('/:firebaseUid/actions', usersController.getUserActions);
router.get('/top', async (req, res) => {
  const limit = parseInt(req.query.limit) || 5;
  try {
    const db = require('../config/db');
    // משתמשים עם הכי הרבה פוסטים, מיקומים, תגובות
    const [rows] = await db.query(
      `SELECT u.firebase_uid, u.name, u.city, u.created_at,
              COUNT(DISTINCT p.id) AS posts_count,
              (SELECT COUNT(DISTINCT l.id) FROM locations l WHERE l.user_id = u.firebase_uid AND l.is_deleted = FALSE) AS locations_count,
              (SELECT COUNT(DISTINCT c.id) FROM comments c WHERE c.user_id = u.firebase_uid) AS comments_count
       FROM users u
       LEFT JOIN posts p ON p.user_id = u.firebase_uid AND p.is_deleted = FALSE
       GROUP BY u.firebase_uid
       ORDER BY posts_count DESC, locations_count DESC, comments_count DESC
       LIMIT ?`, [limit]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch top users', error: err.message });
  }
});

// Private route: fetch user details by firebase_uid (for self or admin)
// שליפת פרטי משתמש לפי firebase_uid (עבור המשתמש עצמו או מנהל מערכת)

// Export the router for use in the main server file
// ייצוא הראוטר לשימוש בקובץ הראשי של השרת
module.exports = router;