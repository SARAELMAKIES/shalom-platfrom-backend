const mysql = require('mysql2/promise');

const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_USER = process.env.DB_USER || 'root';
const DB_PASSWORD = process.env.DB_PASSWORD || '';
const DB_NAME = process.env.DB_NAME || 'shalom_platform';
const DB_PORT = process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306;

let pool;

async function initPool() {
  if (pool) return pool;
  pool = mysql.createPool({
    host: DB_HOST,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    port: DB_PORT,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });
  // בדיקה קצרה של החיבור
  try {
    const [rows] = await pool.query('SELECT 1 + 1 AS result');
    console.log('DB pool initialized, test query result:', rows[0].result);
  } catch (err) {
    console.error('Failed to run test query on DB pool:', err.message);
  }
  return pool;
}

// Wrapper שמדמה ממשק .query כמו שהמודלים משתמשים בו
const db = {
  query: async (...args) => {
    const p = await initPool();
    return p.query(...args);
  },
  // למקרה שמישהו משתמש ב-getConnection/execute
  execute: async (...args) => {
    const p = await initPool();
    return p.execute(...args);
  },
  pool: async () => {
    return await initPool();
  }
};

// שליפת מיקום לפי מזהה
async function getLocationById(id) {
  console.log('db.getLocationById called with id:', id);
  const [rows] = await db.query(
    `SELECT l.id, l.name, l.description, l.images, l.category_id, l.city, l.area, l.address, l.user_name, l.user_id, l.created_at, l.views
     FROM locations l
     WHERE l.id = ? LIMIT 1`,
    [id]
  );
  if (!rows || rows.length === 0) {
    console.warn('db.getLocationById: No location found for id', id);
    return null;
  }
  const row = rows[0];
  // עיבוד images אם צריך
  let imagesArr = [];
  if (row.images) {
    try {
      imagesArr = JSON.parse(row.images);
    } catch {
      imagesArr = [row.images];
    }
  }
  return {
    id: row.id,
    name: row.name,
    // עדכן כאן: שלח את השדה short_description לכרטיסיה, לא description
    description: row.short_description || '', // ← זה התיאור הקצר!
    long_description: row.description || '', // ← זה התיאור הארוך (לדף פרטים)
    images: imagesArr,
    category_id: row.category_id,
    city: row.city,
    area: row.area,
    address: row.address,
    user_name: row.user_name,
    user_id: row.user_id,
    created_at: row.created_at,
    views: row.views
  };
}

// שליפת פוסט לפי מזהה
async function getPostById(id) {
  console.log('db.getPostById called with id:', id);
  const [rows] = await db.query(
    `SELECT p.id, p.title, p.content, p.images, p.category_id, p.user_name, p.user_id, p.created_at, p.views
     FROM posts p
     WHERE p.id = ? LIMIT 1`,
    [id]
  );
  if (!rows || rows.length === 0) {
    console.warn('db.getPostById: No post found for id', id);
    return null;
  }
  const row = rows[0];
  let imagesArr = [];
  if (row.images) {
    try {
      imagesArr = JSON.parse(row.images);
    } catch {
      imagesArr = [row.images];
    }
  }
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    images: imagesArr,
    category_id: row.category_id,
    user_name: row.user_name,
    user_id: row.user_id,
    created_at: row.created_at,
    views: row.views
  };
}

db.getLocationById = getLocationById;
db.getPostById = getPostById;

module.exports = db;
