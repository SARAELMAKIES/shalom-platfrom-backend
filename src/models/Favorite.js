const db = require('../db');

const Favorite = {
  getAllByUser: async (userId) => {
    const [rows] = await db.query(
      'SELECT item_type, item_id FROM favorites WHERE user_id = ?',
      [userId]
    );
    return rows;
  },

  add: async (userId, itemType, itemId) => {
    await db.execute(
      'INSERT IGNORE INTO favorites (user_id, item_type, item_id) VALUES (?, ?, ?)',
      [userId, itemType, itemId]
    );
  },

  remove: async (userId, itemType, itemId) => {
    const [result] = await db.execute(
      'DELETE FROM favorites WHERE user_id = ? AND item_type = ? AND item_id = ?',
      [userId, itemType, itemId]
    );
    return result.affectedRows;
  },

  /**
   * מוחק מועדף לפי מזהה מועדף (item_id), סוג (item_type) ומשתמש.
   * @param {string} userId
   * @param {string|number} favoriteId
   * @param {string} itemType
   * @returns {Promise<number>} מספר השורות שנמחקו
   */
  removeById: async (userId, favoriteId, itemType) => {
    const [result] = await db.execute(
      'DELETE FROM favorites WHERE user_id = ? AND item_id = ? AND item_type = ?',
      [userId, favoriteId, itemType]
    );
    return result.affectedRows;
  },

  /**
   * בדוק אם מועדף קיים עבור משתמש, מזהה וסוג.
   * @param {string} userId
   * @param {string|number} favoriteId
   * @param {string} itemType
   * @returns {Promise<boolean>}
   */
  exists: async (userId, favoriteId, itemType) => {
    const [rows] = await db.execute(
      'SELECT 1 FROM favorites WHERE user_id = ? AND item_id = ? AND item_type = ? LIMIT 1',
      [userId, favoriteId, itemType]
    );
    return rows.length > 0;
  }
};

module.exports = Favorite;
