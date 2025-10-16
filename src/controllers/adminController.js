// src/controllers/adminController.js
const db = require('../config/db');
const User = require('../models/User');

const adminController = {
  // סטטיסטיקות ללוח מחוונים
  getDashboardStats: async (req, res) => {
    try {
      // דוגמה: סופרים פוסטים, מיקומים, דיווחים, משתמשים
      const [[{ posts }]] = await db.execute('SELECT COUNT(*) AS posts FROM posts');
      const [[{ locations }]] = await db.execute('SELECT COUNT(*) AS locations FROM locations');
      const [[{ reports }]] = await db.execute('SELECT COUNT(*) AS reports FROM reports');
      const [[{ users }]] = await db.execute('SELECT COUNT(*) AS users FROM users');
      // פוסטים לפי קטגוריה (מביא שם קטגוריה מהטבלה categories)
      const [postsByCategory] = await db.execute(`
        SELECT c.name AS category, COUNT(p.id) AS count
        FROM posts p
        LEFT JOIN categories c ON p.category_id = c.id
        GROUP BY c.name
      `);
      res.json({
        stats: { posts, locations, reports, users },
        postsByCategory
      });
    } catch (err) {
      res.status(500).json({ error: 'Failed to fetch dashboard stats', details: err.message });
    }
  },

  // יומן פעילות
  getActivityLog: async (req, res) => {
    try {
      // דוגמה: שליפת 50 פעולות אחרונות מהטבלה user_actions
      const [rows] = await db.execute('SELECT * FROM user_actions ORDER BY timestamp DESC LIMIT 50');
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: 'Failed to fetch activity log', details: err.message });
    }
  },

  // רשימת משתמשים
  getAdminUsers: async (req, res) => {
    try {
      // אפשר להוסיף סינון לפי userId אם צריך, כרגע מחזיר את כל המשתמשים
      const [rows] = await db.execute('SELECT * FROM users ORDER BY created_at DESC');
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: 'Failed to fetch admin users', details: err.message });
    }
  }
};

module.exports = adminController;
