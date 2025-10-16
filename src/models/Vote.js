// src/models/Vote.js
const db = require('../config/db');

const Vote = {
    /**
     * פונקציית UPSERT לדירוג.
     * מטפלת בהוספה, עדכון או מחיקה של הצבעה, בהתאם לדרישות הספציפיות.
     *
     * @param {object} voteData - הנתונים של ההצבעה.
     * @param {string} voteData.user_id - מזהה המשתמש.
     * @param {string} voteData.item_type - 'post' או 'location'.
     * @param {number} voteData.item_id - ה-ID של הפריט.
     * @param {number} voteData.value - ערך ההצבעה (1 ללייק, -1 לדיסלייק, 0 לביטול).
     * @returns {Promise<{action: string, delta_like_count: number}>}
     */
    upsert: async (voteData) => {
        const { user_id, item_type, item_id, value } = voteData;
        let delta_like_count = 0; // השינוי במונה הלייקים של הפריט
        let action = 'no_action'; // ברירת מחדל: אין פעולה

        console.log(`[Vote.upsert] Called with: user_id=${user_id}, item_type=${item_type}, item_id=${item_id}, value=${value}`);

        // 1. ננסה למצוא הצבעה קיימת של המשתמש עבור הפריט
        const existingVote = await Vote.getByUserItem(user_id, item_type, item_id);
        console.log(`[Vote.upsert] Existing vote: ${existingVote ? JSON.stringify(existingVote) : 'None'}`);

        // לייק אחד בלבד לכל משתמש לכל פריט
        if (value === 1) {
            if (existingVote && existingVote.value === 1) {
                // יש כבר לייק, לחיצה נוספת תוריד את הלייק
                const deletedRows = await Vote.delete(user_id, item_type, item_id);
                if (deletedRows > 0) {
                    delta_like_count = -1;
                    action = 'deleted';
                }
            } else if (!existingVote) {
                // אין לייק, מוסיפים לייק
                const [insertResult] = await db.query(
                    'INSERT INTO votes (user_id, item_type, item_id, value) VALUES (?, ?, ?, 1)',
                    [user_id, item_type, item_id, 1]
                );
                if (insertResult.affectedRows > 0) {
                    delta_like_count = 1;
                    action = 'inserted';
                }
            }
            // אם יש הצבעה קיימת מסוג אחר (דיסלייק), לא עושים כלום
        } else if (value === 0) {
            // ביטול לייק (אם קיים)
            if (existingVote && existingVote.value === 1) {
                const deletedRows = await Vote.delete(user_id, item_type, item_id);
                if (deletedRows > 0) {
                    delta_like_count = -1;
                    action = 'deleted';
                }
            }
        }

        console.log(`[Vote.upsert] Finished. Action: ${action}, Delta: ${delta_like_count}`);
        return { action, delta_like_count };
    },

    // פונקציה להסרת דירוג (נקראת מתוך upsert)
    delete: async (user_id, item_type, item_id) => {
        console.log(`[Vote.delete] Attempting to delete vote for user_id: ${user_id}, item_type: ${item_type}, item_id: ${item_id}`);
        const [result] = await db.query(
            'DELETE FROM votes WHERE user_id = ? AND item_type = ? AND item_id = ?',
            [user_id, item_type, item_id]
        );
        console.log(`[Vote.delete] Delete operation affected rows: ${result.affectedRows}`);
        return result.affectedRows;
    },

    getByUserId: async (userId) => {
        const sql = `SELECT * FROM votes WHERE user_id = ?`;
        const [rows] = await db.query(sql, [userId]);
        return rows;
    },


    getLikesByItem: async (item_type, item_id) => {
        const [rows] = await db.query(
            'SELECT * FROM votes WHERE item_type = ? AND item_id = ? AND value = 1',
            [item_type, item_id]
        );
        return rows; // מחזיר מערך של כל הלייקים
    },

    // פונקציה לקבלת דירוג קיים עבור משתמש ופריט ספציפיים
    getByUserItem: async (user_id, item_type, item_id) => {
        const [rows] = await db.query(
            'SELECT * FROM votes WHERE user_id = ? AND item_type = ? AND item_id = ?',
            [user_id, item_type, item_id]
        );
        // console.log(`[Vote.getByUserItem] Result:`, rows[0]); // ניתן להפעיל לדיבוג במידת הצורך
        return rows[0];
    },
    countLikesByItem: async (item_type, item_id) => {
        const [rows] = await db.query(
            'SELECT SUM(CASE WHEN value = 1 THEN 1 ELSE 0 END) AS totalLikes FROM votes WHERE item_type = ? AND item_id = ?',
            [item_type, item_id]
        );
        // אם אין תוצאות, הערך יהיה null, אז נחזיר 0
        return rows[0].totalLikes || 0;
    }

};

module.exports = Vote;