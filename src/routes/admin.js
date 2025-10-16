// src/routes/admin.js
const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const adminAuth = require('../middlewares/adminAuth');

// כל הנתיבים כאן דורשים הרשאת אדמין
router.use(adminAuth);

// סטטיסטיקות ללוח מחוונים
router.get('/stats', adminController.getDashboardStats);

// יומן פעילות
router.get('/activity-log', adminController.getActivityLog);

// רשימת משתמשים
router.get('/users', adminController.getAdminUsers);

module.exports = router;
