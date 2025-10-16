const db = require('../config/db');

const Log = {
  async create(type, description, userId, itemType = null, itemId = null) {
    // הוסף item_type ו-item_id אם יש
    const [result] = await db.execute(
      'INSERT INTO logs (type, description, user_id, item_type, item_id) VALUES (?, ?, ?, ?, ?)',
      [type, description, userId, itemType, itemId]
    );
    return result.insertId;
  },

  async findAll() {
    const [rows] = await db.execute('SELECT * FROM logs ORDER BY timestamp DESC');
    return rows;
  },

  async findByUser(userId, limit = 30) {
    try {
      const [rows] = await db.query(
        `SELECT 
           id,
           type AS action_type,
           description AS details,
           timestamp AS created_at
         FROM logs
         WHERE user_id = ?
         ORDER BY timestamp DESC
         LIMIT ?`,
        [userId, limit]
      );
      return rows;
    } catch (err) {
      console.error('Error in findByUser logs model:', err);
      throw err;
    }
  },

  /**
   * לוג כללי לאירוע (type, description, userId, itemId).
   * @param {string} type
   * @param {string} description
   * @param {string|number} userId
   * @param {string|number} itemId
   * @returns {Promise<number>} מזהה הלוג החדש
   */
  async logEvent(type, description, userId, itemId) {
    // שים לב: לא שולח item_type כי הוא לא קיים בטבלה
    const [result] = await db.execute(
      'INSERT INTO logs (type, description, user_id, item_id) VALUES (?, ?, ?, ?)',
      [type, description, userId, itemId]
    );
    return result.insertId;
  }
};

module.exports = Log;


