const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');

// הגדרת Multer לטפל בהעלאת קבצים
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, path.join(__dirname, '../../uploads'));
    },
    filename: function (req, file, cb) {
        const ext = path.extname(file.originalname);
        cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + ext);
    }
});
const upload = multer({ storage: storage });


// ראוט להעלאת תמונות למוצר
router.post('/upload-images', upload.array('images', 5), async (req, res) => {
    try {
        const filenames = req.files.map(file => file.filename);
        res.json({ filenames });
    } catch (err) {
        res.status(500).json({ error: 'Failed to upload images', details: err.message });
    }
});

module.exports = router;