// routes/logs.js
const express = require('express');
const router = express.Router();
const Logs = require('../models/logs');
const auth = require('../middlewares/auth');

// החזר רק את הפעולות של המשתמש המחובר
router.get('/', auth, async (req, res) => {
  try {
    const userId = req.user.firebase_uid;
    const logs = await Logs.findByUser(userId, 30); // עד 30 פעולות אחרונות
    res.status(200).json(logs);
  } catch (error) {
    console.error('❌ שגיאה בעת שליפת הלוגים:', error.message);
    res.status(500).json({ error: req.t('logs.fetch_error'), details: error.message });
  }
});

module.exports = router;
