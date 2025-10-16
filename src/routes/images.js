const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();

router.get('/', (req, res) => {
  const uploadsDir = path.join(__dirname, '../../uploads');
  fs.readdir(uploadsDir, (err, files) => {
    if (err) return res.status(500).json({ error: 'Failed to read uploads directory' });
    const urls = files.map(name => `http://localhost:3000/uploads/${name}`);
    res.json(urls);
  });
});

module.exports = router;
module.exports = router;
