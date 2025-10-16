const express = require('express');
const router = express.Router();
const locationsController = require('../controllers/locationsController');
const auth = require('../middlewares/auth');
const multer = require('multer');
const path = require('path');

// הגדרת Multer לטפל בהעלאת קבצים
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        // תיקון: שמור בתיקיית uploads הראשית (לא תחת src)
        cb(null, path.join(__dirname, '../../uploads'));
    },
    filename: function (req, file, cb) {
        // תיקון: שמור את הסיומת המקורית
        const ext = path.extname(file.originalname);
        cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + ext);
    }
});
const upload = multer({ storage: storage });


// ראוטים למיקומים
// GET all locations and search locations
router.get('/', locationsController.searchLocations);

// GET locations search (חיפוש לפי שם/עיר)
router.get('/search', locationsController.searchLocations);

// POST new location - דורש אימות משתמש
// השתמשנו ב-upload.array כדי לטפל במספר קבצים
router.post(
    '/',
    auth,
    upload.array('images', 3),
    (req, res, next) => {
        console.log('Uploaded files:', req.files);
        if (!req.files || req.files.length === 0) {
            console.log('No files uploaded! Check your frontend form and FormData.');
        }
        next();
    },
    locationsController.createLocation
);

// GET locations sorted by date
router.get('/by-date', locationsController.getLocationsByDate);

// GET locations by user ID with pagination
router.get('/user/:userId', locationsController.getUserLocationsPaginated);

// PUT update location by ID - דורש אימות משתמש
router.put('/:id', auth, upload.array('images', 3), locationsController.updateLocation);

// DELETE location by ID - דורש אימות משתמש
router.delete('/:id', auth, locationsController.deleteLocation);

router.post('/:id/view', locationsController.incrementViews);

// הוסף ראוטר לשליפת מיקומים לפי מזהים (לפני /:id)
router.get('/by-ids', locationsController.getLocationsByIds);

// GET location by ID
router.get('/:id', async (req, res) => {
    try {
        const location = await require('../models/Location').getById(req.params.id);
        if (!location) {
            return res.status(404).json({ error: 'Location not found' });
        }
        res.json(location);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch location', details: err.message });
    }
});

// ראוט להעלאת תמונות זמניות לטיוטות מיקום
router.post('/upload-temp-images', auth, upload.array('images', 5), async (req, res) => {
    try {
        const filenames = req.files.map(file => file.filename);
        res.json({ filenames });
    } catch (err) {
        res.status(500).json({ error: 'Failed to upload images', details: err.message });
    }
});

module.exports = router;