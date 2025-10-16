/**
 * מודל Location - טיפול במיקומים במסד הנתונים.
 * כולל יצירה, עדכון, מחיקה, שליפה לפי מזהה, פגינציה, וסינון לפי קריטריונים.
 */
const db = require('../config/db');

// פונקציות עזר לטיפול ב-JSON של תמונות
function safeJsonParseArray(value) {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === 'object') return [value];
    if (typeof value !== 'string') return [];
    try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}


class Location {
    /**
     * שיטה ליצירת מיקום חדש ב-DB.
     * @param {object} locationData - הנתונים של המיקום.
     * @returns {Promise<object>} - אובייקט עם מזהה המיקום החדש והנתונים שלו.
     */
    static async create(locationData, images) {
        const {
            name,
            description,
            category_id,
            user_id,
            country,
            area,
            city,
            address // ← הוסף address
        } = locationData;

        const imagesJson = images && images.length ? JSON.stringify(images) : JSON.stringify([]);

        const [result] = await db.query(
            `INSERT INTO locations (name, description, images, category_id, user_id, country, area, city, address)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                name || '',
                description || '',
                imagesJson,
                category_id ? parseInt(category_id) : null,
                user_id || null,
                country || null,
                area || null,
                city || null,
                address || null // ← הוסף address
            ]
        );
        return { id: result.insertId, name, description, images: imagesJson, category_id, user_id, country, area, city, address };
    }

    /**
     * מאחזר מיקום לפי ID.
     * @param {number} id - מזהה המיקום.
     * @returns {Promise<object|null>} - אובייקט המיקום או null אם לא נמצא.
     */
    static async getById(id) {
        const sql = `
        SELECT
            l.*,
            c.name AS category_name,
            u.name AS user_name,
            u.firebase_uid AS user_id
        FROM locations l
        LEFT JOIN categories c ON l.category_id = c.id
        LEFT JOIN users u ON l.user_id = u.firebase_uid
        WHERE l.id = ? AND l.is_deleted = false
    `;
        const [rows] = await db.execute(sql, [id]);
        if (rows.length === 0) {
            return null;
        }

        const location = rows[0];
        location.images = safeJsonParseArray(location.images);
        // address כבר נשלף אוטומטית מה-SELECT *
        return location;
    }

    /**
     * מאחזר את כל המיקומים עם סינון ופגינציה.
     * @param {object} options - אובייקט האפשרויות.
     * @param {string} [options.name] - שם המקום לחיפוש.
     * @param {string} [options.category] - שם הקטגוריה לסינון.
     * @param {string} [options.country] - שם המדינה לסינון.
     * @param {string} [options.area] - שם האזור לסינון.
     * @param {string} [options.city] - שם העיר לסינון.
     * @param {number} [options.lat] - קו רוחב עבור חיפוש לפי רדיוס.
     * @param {number} [options.lng] - קו אורך עבור חיפוש לפי רדיוס.
     * @param {number} [options.radius] - רדיוס בחיפוש.
     * @param {number} [options.page=1] - מספר העמוד.
     * @param {number} [options.limit=6] - מספר הפריטים לעמוד.
     * @param {string} [options.orderBy='created_at'] - העמודה שלפיה למיין.
     * @param {string} [options.order='DESC'] - סדר המיון ('ASC' או 'DESC').
     * @returns {Promise<object>} - אובייקט המכיל את המיקומים ואת מספרם הכולל.
     */
    static async findAndCountAll({ name, category, country, area, city, lat, lng, radius, page, limit, orderBy = 'created_at', order = 'DESC' }) {
        const offset = (page - 1) * limit;

        let whereClause = 'WHERE l.is_deleted = false';
        const params = [];
        if (name) {
            whereClause += ' AND l.name LIKE ?';
            params.push(`%${name}%`);
        }
        if (category) {
            whereClause += ' AND c.name = ?';
            params.push(category);
        }
        if (country) {
            whereClause += ' AND l.country = ?';
            params.push(country);
        }
        if (area) {
            whereClause += ' AND l.area = ?';
            params.push(area);
        }
        if (city) {
            whereClause += ' AND l.city = ?';
            params.push(city);
        }

        // Add radius search logic
        if (lat && lng && radius) {
            // Using a simple haversine formula approximation for radius search
            whereClause += ' AND (6371 * acos(cos(radians(?)) * cos(radians(l.lat)) * cos(radians(l.lng) - radians(?)) + sin(radians(?)) * sin(radians(l.lat)))) < ?';
            params.push(lat, lng, lat, radius);
        }
        const orderByClause = `ORDER BY l.${orderBy} ${order}`;

        const sql = `
      SELECT
          l.*,
          c.name AS category_name,
          u.name AS user_name
      FROM
          locations l
      LEFT JOIN
          categories c ON l.category_id = c.id
      LEFT JOIN
          users u ON l.user_id = u.firebase_uid
      ${whereClause}
      ${orderByClause}
      LIMIT ? OFFSET ?
    `;

        const [rows] = await db.execute(sql, [...params, limit, offset]);

        // Count all rows matching the criteria for pagination
        const countSql = `SELECT COUNT(*) AS totalCount FROM locations l LEFT JOIN categories c ON l.category_id = c.id LEFT JOIN users u ON l.user_id = u.firebase_uid ${whereClause}`;
        const [countRows] = await db.execute(countSql, params);
        const totalCount = countRows[0].totalCount;

        const locations = rows.map(row => ({
            ...row,
            images: safeJsonParseArray(row.images),
            created_at: row.created_at ? new Date(row.created_at).toISOString() : null
        }));

        return { items: locations, totalCount };
    }

    /**
     * מעלה את מונה הצפיות של מיקום.
     * @param {number} id - מזהה המיקום.
     * @returns {Promise<number|null>} - מונה הצפיות החדש או null אם לא נמצא.
     */
    static async incrementViewCount(id) {
        const sql = `UPDATE locations SET view_count = view_count + 1 WHERE id = ?`;
        const [result] = await db.execute(sql, [id]);

        if (result.affectedRows === 0) {
            return null;
        }

        // לאחר העדכון, נקבל את הערך החדש של המונה
        const [rows] = await db.execute(`SELECT view_count FROM locations WHERE id = ?`, [id]);
        return rows[0].view_count;
    }

    /**
     * עדכון מיקום קיים.
     * @param {number} id - מזהה המיקום לעדכון.
     * @param {object} updateData - הנתונים לעדכון.
     * @returns {Promise<boolean>} - האם העדכון הצליח.
     */
    static async update(id, updateData) {
        const { name, description, lat, lng, category_id, country, area, city, images, address } = updateData;
        const sql = `UPDATE locations SET name = ?, description = ?, lat = ?, lng = ?, category_id = ?, country = ?, area = ?, city = ?, images = ?, address = ? WHERE id = ?`;
        const values = [name, description, lat, lng, category_id, country, area, city, JSON.stringify(images), address, id];
        const [result] = await db.execute(sql, values);
        return result.affectedRows > 0;
    }

    /**
     * מחיקת מיקום (סימון כמחוק).
     * @param {number} id - מזהה המיקום.
     * @returns {Promise<number>} - מספר השורות שהושפעו.
     */
    static async delete(id) {
        const sql = `UPDATE locations SET is_deleted = TRUE WHERE id = ?;`;
        const [result] = await db.execute(sql, [id]);
        return result.affectedRows;
    }

    /**
     * בדיקה האם משתמש הוא הבעלים של מיקום.
     * @param {number} locationId - מזהה המיקום.
     * @param {string} userId - מזהה המשתמש.
     * @returns {Promise<boolean>} - האם המשתמש הוא הבעלים.
     */
    static async isOwner(locationId, userId) {
        const sql = `SELECT COUNT(*) AS count FROM locations WHERE id = ? AND user_id = ?;`;
        const [rows] = await db.execute(sql, [locationId, userId]);
        return rows[0].count > 0;
    }

    /**
     * מאחזר מיקומים לפי מזהה משתמש עם פגינציה.
     * @param {object} params - פרמטרים לבקשה.
     * @param {string} params.userId - ה-ID של המשתמש.
     * @param {number} [params.page=1] - מספר העמוד.
     * @param {number} [params.limit=6] - מספר המיקומים לעמוד.
     * @returns {Promise<object>} - אובייקט המכיל את המיקומים ואת מספרם הכולל.
     */
    static async getByUserIdPaginated({ userId, page, limit }) {
        const safePage = Number.isFinite(Number(page)) ? parseInt(page, 10) : 1;
        const safeLimit = Number.isFinite(Number(limit)) ? parseInt(limit, 10) : 6;
        const offset = (safePage - 1) * safeLimit;

        const sql = `
            SELECT
                l.*,
                c.name AS category_name,
                u.name AS user_name
            FROM
                locations l
            LEFT JOIN
                categories c ON l.category_id = c.id
            LEFT JOIN
                users u ON l.user_id = u.firebase_uid
            WHERE l.user_id = ? AND l.is_deleted = false
            ORDER BY l.created_at DESC
            LIMIT ? OFFSET ?
        `;

        // השתמש ב-db.query במקום db.execute
        const [rows] = await db.query(sql, [userId, safeLimit, offset]);

        const countSql = `SELECT COUNT(*) AS totalCount FROM locations WHERE user_id = ? AND is_deleted = false`;
        const [countRows] = await db.query(countSql, [userId]);
        const totalCount = countRows[0].totalCount;

        const locations = rows.map(row => ({
            ...row,
            images: safeJsonParseArray(row.images),
            created_at: row.created_at ? new Date(row.created_at).toISOString() : null,
            views: row.view_count // הוסף שדה views
        }));

        return { items: locations, totalCount };
    }

    /**
     * מאחזר מיקומים לפי קריטריונים שונים.
     * @param {object} params - פרמטרים לחיפוש.
     * @param {string} [params.name] - שם המקום.
     * @param {string} [params.category] - קטגוריה.
     * @param {number} [params.lat] - קו רוחב.
     * @param {number} [params.lng] - קו אורך.
     * @param {number} [params.radius] - רדיוס חיפוש.
     * @param {string} [params.country] - מדינה.
     * @param {string} [params.area] - אזור.
     * @param {string} [params.city] - עיר.
     * @param {number} [params.page=1] - מספר העמוד.
     * @param {number} [params.limit=6] - מספר התוצאות לעמוד.
     * @returns {Promise<object>} - אובייקט עם התוצאות ומספר התוצאות הכולל.
     */
    static async findLocations({ name, category, lat, lng, radius, country, area, city, page = 1, limit = 6 }) {
        const offset = (page - 1) * limit;
        let query = `SELECT l.*, c.name AS category_name FROM locations l LEFT JOIN categories c ON l.category_id = c.id WHERE l.is_deleted = false`;
        let params = [];

        // חיפוש חופשי: אם יש גם name וגם city, חפש ב-OR
        if (name && city) {
            query += ' AND (l.name LIKE ? OR l.city LIKE ?)';
            params.push(`%${name}%`, `%${city}%`);
        } else if (name) {
            query += ' AND l.name LIKE ?';
            params.push(`%${name}%`);
        } else if (city) {
            query += ' AND l.city LIKE ?';
            params.push(`%${city}%`);
        }
        if (category) {
            query += ' AND l.category_id = ?';
            params.push(category);
        }
        if (country) {
            query += ' AND l.country = ?';
            params.push(country);
        }
        if (area) {
            query += ' AND l.area = ?';
            params.push(area);
        }
        // אפשר להוסיף חיפוש לפי מרחק (radius) אם יש לך lat/lng

        query += ' LIMIT ? OFFSET ?';
        params.push(limit, offset);

        const [items] = await db.query(query, params);

        // סופר את כל התוצאות (בלי limit/offset)
        let countQuery = 'SELECT COUNT(*) as count FROM locations l LEFT JOIN categories c ON l.category_id = c.id WHERE l.is_deleted = false';
        let countParams = [];
        if (name && city) {
            countQuery += ' AND (l.name LIKE ? OR l.city LIKE ?)';
            countParams.push(`%${name}%`, `%${city}%`);
        } else if (name) {
            countQuery += ' AND l.name LIKE ?';
            countParams.push(`%${name}%`);
        } else if (city) {
            countQuery += ' AND l.city LIKE ?';
            countParams.push(`%${city}%`);
        }
        if (category) {
            countQuery += ' AND l.category_id = ?';
            countParams.push(category);
        }
        if (country) {
            countQuery += ' AND l.country = ?';
            countParams.push(country);
        }
        if (area) {
            countQuery += ' AND l.area = ?';
            countParams.push(area);
        }
        const [countRows] = await db.query(countQuery, countParams);
        const totalCount = countRows[0].count;

        return { items, totalCount };
    }

    /**
     * מאחזר מיקומים לפי מספר מזהים.
     * @param {Array<number>} ids - מערך של מזהי מיקום.
     * @returns {Promise<Array<object>>} - מערך של אובייקטי מיקום.
     */
    static async getManyByIds(ids) {
        if (!ids || ids.length === 0) return [];
        const placeholders = ids.map(() => '?').join(',');
        const sql = `
            SELECT l.*, c.name AS category_name
            FROM locations l
            LEFT JOIN categories c ON l.category_id = c.id
            WHERE l.id IN (${placeholders}) AND l.is_deleted = false
        `;
        const [rows] = await db.query(sql, ids);
        return rows.map(row => ({
            ...row,
            images: safeJsonParseArray(row.images),
            created_at: row.created_at ? new Date(row.created_at).toISOString() : null
        }));
    }
}

module.exports = Location;
