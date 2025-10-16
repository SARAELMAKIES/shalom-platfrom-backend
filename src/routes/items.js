const express = require('express');
const router = express.Router();
const itemsController = require('../controllers/itemsController');

router.get('/by-ids', itemsController.getItemsByIds);

module.exports = router;
module.exports = router;
