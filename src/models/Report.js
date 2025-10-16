const db = require('../config/db');


const Report = {
  create: async ({ item_type, item_id, user_id, reason , category_id }) => {
      // Convert undefined category_id to null for SQL
      const safeCategoryId = typeof category_id === 'undefined' ? null : category_id;
      const sql = `
        INSERT INTO reports (item_type, item_id, user_id, reason, category_id, status, created_at)
        VALUES (?, ?, ?, ?, ?, 'open', NOW())
      `;
      const [result] = await db.execute(sql, [item_type, item_id, user_id, reason, safeCategoryId]);
      return result.insertId; // מחזיר את מזהה הדיווח החדש
  },

  getAll: async () => {
    const sql = `
      SELECT r.*, u.name as user_name, u.email as user_email
      FROM reports r
      JOIN users u ON r.user_id = u.firebase_uid
      ORDER BY r.created_at DESC
    `;
    const [rows] = await db.execute(sql);
    return rows;
  },

  // עדכון סטטוס דיווח
  updateStatus: async (reportId, newStatus) => {
    const sql = `UPDATE reports SET status = ? WHERE id = ?`;
    const [result] = await db.execute(sql, [newStatus, reportId]);
    return result.affectedRows > 0;
  },
};

module.exports = Report;
