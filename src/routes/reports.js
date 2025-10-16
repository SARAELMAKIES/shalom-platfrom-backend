const express = require('express');
const router = express.Router();
const reportsController = require('../controllers/reportsController');
const auth = require('../middlewares/auth');
const adminAuth = require('../middlewares/adminAuth');

// רוטה להוספת דיווח (משתמש מחובר)
router.post('/report', auth, reportsController.createReport);

// רוטה לקבלת כל הדיווחים (רק אדמין)
router.get('/reports', auth, adminAuth, reportsController.getReports);

// רוטה לעדכון סטטוס דיווח (PUT)
router.put('/reports/:id/status', auth, adminAuth, reportsController.updateReportStatus);

module.exports = router;
