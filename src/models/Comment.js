// src/models/Comment.js
const db = require('../db'); // ודא שקיים קובץ src/db.js שמייצא pool/connection עם .query או .execute

const Comment = {};

/**
 * יוצר/ת תגובה חדשה לפוסט או למיקום.
 */
Comment.create = async ({ location_id = null, post_id = null, user_id = null, content, parent_id = null, rating = 0, user_name = null, user_email = null, created_at = null }) => {
  if (!content) throw new Error('Content is required');
  // המר את התאריך לפורמט MySQL תקני
  let createdAtValue;
  if (created_at) {
    // פורמט: 'YYYY-MM-DD HH:MM:SS'
    const d = new Date(created_at);
    createdAtValue = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;
  } else {
    createdAtValue = null;
  }
  const query = `
    INSERT INTO comments (post_id, location_id, user_id, content, parent_id, rating, user_name, user_email, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  const params = [post_id, location_id, user_id, content, parent_id, rating, user_name, user_email, createdAtValue];
  const [result] = await db.query(query, params);
  // החזר מבנה שמכיל את השדות לצורך Controller/Frontend
  return {
    id: result.insertId,
    post_id,
    location_id,
    user_id,
    content,
    parent_id,
    rating,
    user_name,
    user_email,
    created_at: createdAtValue
  };
};

/**
 * מקבל/ת תגובה לפי ה-ID שלה.
 */
Comment.getById = async (id) => {
  const query = `SELECT * FROM comments WHERE id = ? LIMIT 1`;
  const [rows] = await db.query(query, [id]);
  return rows[0] || null;
};

/**
 * מוחק/ת תגובה לפי ID.
 */
Comment.delete = async (id) => {
  const query = `DELETE FROM comments WHERE id = ?`;
  const [result] = await db.query(query, [id]);
  return result.affectedRows || 0;
};

/**
 * מעדכן/ת תגובה לפי ID ובעלות.
 * ישמש לעריכת תגובה על ידי בעליה.
 */
Comment.update = async (id, user_id, content) => {
  const query = `UPDATE comments SET content = ? WHERE id = ? AND user_id = ?`;
  const [result] = await db.query(query, [content, id, user_id]);
  return result.affectedRows || 0;
};

/**
 * מעדכן/ת רק את תוכן התגובה לפי ה-ID שלה (ללא בדיקת בעלות).
 * מיועד לשימוש על ידי אדמינים או כאשר הבעלות כבר נבדקה בקונטרולר.
 * @param {number} commentId - ה-ID של התגובה לעדכון.
 * @param {string} newContent - התוכן המעודכן של התגובה.
 * @returns {number} מספר השורות שהושפעו (0 או 1).
 */
Comment.updateContentOnly = async (id, content) => {
  const query = `UPDATE comments SET content = ? WHERE id = ?`;
  const [result] = await db.query(query, [content, id]);
  return result.affectedRows || 0;
};

/**
 * מקבל/ת את כל התגובות לפוסט ספציפי.
 */
Comment.getCommentsByPostId = async (postId) => {
  const sql = `
      SELECT
          c.id,
          c.content,
          c.created_at,
          u.name AS user_name,
          c.user_id AS firebase_uid
      FROM
          comments c
      JOIN
          users u ON c.user_id = u.firebase_uid
      WHERE c.post_id = ?
      ORDER BY c.created_at ASC
  `;
  const [rows] = await db.execute(sql, [postId]);
  return rows;
};

/**
 * מקבל/ת את כל התגובות למיקום ספציפי.
 */
Comment.getCommentsByLocationId = async (locationId) => {
  const sql = `
      SELECT
          c.id,
          c.content,
          c.created_at,
          u.name AS user_name,
          c.user_id AS firebase_uid
      FROM
          comments c
      JOIN
          users u ON c.user_id = u.firebase_uid
      WHERE c.location_id = ?
      ORDER BY c.created_at ASC
  `;
  const [rows] = await db.execute(sql, [locationId]);
  return rows;
};

/**
 * שיטה כללית לקבלת תגובות לפי סוג ו-ID של פריט.
 */
Comment.getCommentsByItem = async (item_type, item_id) => {
  let sql;
  let values = [item_id];

  if (item_type === 'post') {
      sql = `
          SELECT c.*, u.name AS user_name, u.firebase_uid
          FROM comments c
          JOIN users u ON c.user_id = u.firebase_uid
          WHERE c.post_id = ?
          ORDER BY c.created_at DESC
      `;
  } else if (item_type === 'location') {
      sql = `
          SELECT c.*, u.name AS user_name, u.firebase_uid
          FROM comments c
          JOIN users u ON c.user_id = u.firebase_uid
          WHERE c.location_id = ?
          ORDER BY c.created_at DESC
      `;
  } else {
      throw new Error('Invalid item_type provided for getCommentsByItem. Must be "post" or "location".');
  }

  const [rows] = await db.execute(sql, values);
  return rows;
};

/**
 * מחזירה תגובות עם כל השדות כולל שדות משתמשים רלוונטיים
 * @param {string} item_type - סוג הפריט (post או location)
 * @param {number} item_id - מזהה הפריט
 * @returns {Promise<Array>} - מערך של תגובות עם כל השדות הנדרשים
 */
Comment.getHierarchicalComments = async (item_type, item_id) => {
  const whereClause = item_type === 'location' ? 'c.location_id = ?' : 'c.post_id = ?';
  const query = `
    SELECT
      c.id,
      c.post_id,
      c.location_id,
      c.parent_id,
      c.user_id,
      c.content,
      c.created_at,
      COALESCE(c.rating, 0) AS rating,
      COALESCE(c.user_name, u.name) AS user_name,
      COALESCE(c.user_email, u.email) AS user_email,
      ? AS item_type
    FROM comments c
    LEFT JOIN users u ON u.firebase_uid = c.user_id
    WHERE ${whereClause}
    ORDER BY c.created_at ASC
  `;
  const params = [item_type, item_id];
  const [rows] = await db.query(query, params);
  return rows;
};

module.exports = Comment;

// ודא שיש שדות: item_id, item_type, user_id, content, parent_id, rating, user_name, user_email, created_at