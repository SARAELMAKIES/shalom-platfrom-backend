// models/Draft.js
const db = require('../config/db');

class Draft {
    static async create(userId, itemType, content) {
        // שמור את כל התוכן (כולל images) בשדה content בלבד
        const [result] = await db.execute(
            'INSERT INTO drafts (user_id, item_type, content) VALUES (?, ?, ?)',
            [userId, itemType, JSON.stringify(content)]
        );
        return result.insertId;
    }
    static async findById(id) {
        const [rows] = await db.execute('SELECT * FROM drafts WHERE id = ?', [id]);
        if (rows.length > 0) {
            const draft = rows[0];
            // נתח את התוכן לאובייקט
            if (typeof draft.content === 'string') {
                draft.content = JSON.parse(draft.content);
            }
            return draft;
        }
        return null;
    }

    static async findByUserId(userId) {
        const [rows] = await db.execute('SELECT * FROM drafts WHERE user_id = ?', [userId]);
        return rows.map(row => {
            if (typeof row.content === 'string') {
                row.content = JSON.parse(row.content);
            }
            return row;
        });
    }

    static async update(id, content) {
        // שמור את כל התוכן (כולל images) בשדה content בלבד
        const [result] = await db.execute(
            'UPDATE drafts SET content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [JSON.stringify(content), id]
        );
        return result.affectedRows > 0;
    }

    static async delete(id) {
        const [result] = await db.execute('DELETE FROM drafts WHERE id = ?', [id]);
        return { affectedRows: result.affectedRows, imagesToDelete: [] };
    }
}

module.exports = Draft;