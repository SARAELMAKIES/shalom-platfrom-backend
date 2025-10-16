const express = require('express');
const router = express.Router();
const favoritesController = require('../controllers/favoritesController');
const auth = require('../middlewares/auth'); 
const db = require('../db'); // ← use same db module as models


router.use(auth); // All routes below require authentication

router.get('/', favoritesController.getFavorites);
router.post('/', favoritesController.addFavorite);
router.delete('/:id', favoritesController.removeFavorite); // מחיקה לפי מזהה

// ראוט חדש: קבלת פרטי כל המועדפים (פוסטים ומיקומים) לפי מזהים
router.get('/details', async (req, res) => {
  try {
    const idsParam = req.query.ids;
    if (!idsParam) {
      return res.status(400).json({ error: 'Missing ids parameter' });
    }

    const keys = idsParam.split(',').map(s => s.trim()).filter(Boolean);
    const postIds = [];
    const locationIds = [];

    for (const key of keys) {
      const [type, idStr] = key.split('-');
      const id = Number(idStr);
      if (!Number.isFinite(id)) continue;
      if (type === 'post') postIds.push(id);
      else if (type === 'location') locationIds.push(id);
    }

    const results = [];

    if (locationIds.length > 0) {
      const placeholders = locationIds.map(() => '?').join(',');
      const [rows] = await db.query(
        `SELECT id, name, description, images, user_id, category_id, city, created_at
         FROM locations
         WHERE id IN (${placeholders})`,
        locationIds
      );
      rows.forEach(row => results.push({ ...row, item_type: 'location' }));
    }

    if (postIds.length > 0) {
      const placeholders = postIds.map(() => '?').join(',');
      const [rows] = await db.query(
        `SELECT id, title, content, images, user_id, category_id, created_at
         FROM posts
         WHERE id IN (${placeholders})`,
        postIds
      );
      rows.forEach(row => results.push({ ...row, item_type: 'post' }));
    }

    // Optional: keep the same order as requested keys
    const byKey = new Map(
      results.map(item => {
        const k = `${item.item_type}-${item.id}`;
        return [k, item];
      })
    );
    const ordered = keys.map(k => byKey.get(k)).filter(Boolean);

    res.json(ordered);
  } catch (err) {
    console.error('Favorites /details error:', err);
    res.status(500).json({ error: 'Failed to load favorite details' });
  }
});

module.exports = router;
