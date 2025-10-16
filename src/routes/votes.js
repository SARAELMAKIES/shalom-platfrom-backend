const express = require('express');
const router = express.Router();
const votesController = require('../controllers/votesController');
const auth = require('../middlewares/auth');
const Vote = require('../models/Vote');
const db = require('../config/db');

// סדר נכון: קודם ראוטים סטטיים
router.get('/public-counts', async (req, res) => {
    const { itemIds, itemType } = req.query;
    if (!itemIds || !itemType) return res.status(400).json({ error: 'Missing params' });
    const idsArr = itemIds.split(',').map(id => parseInt(id));
    try {
        const [rows] = await db.query(
            `SELECT item_id, COUNT(*) AS count FROM votes WHERE item_type = ? AND item_id IN (?) AND value = 1 GROUP BY item_id`,
            [itemType, idsArr]
        );
        const result = {};
        rows.forEach(row => { result[row.item_id] = row.count; });
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch like counts' });
    }
});

// שאר הראוטים הדינמיים
router.get('/my-votes', auth, votesController.getUserVotes);
router.get('/:itemType/:itemId', votesController.getLikes);
router.get('/:itemType/:itemId/count', async (req, res) => {
    const { itemType, itemId } = req.params;
    try {
        const [rows] = await db.query(
            'SELECT COUNT(*) AS count FROM votes WHERE item_type = ? AND item_id = ? AND value = 1',
            [itemType, itemId]
        );
        res.json({ count: rows[0].count });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch like count' });
    }
});
router.post('/', auth, votesController.addOrUpdateVote);
router.delete('/:itemType/:itemId', auth, votesController.deleteVote);

module.exports = router;