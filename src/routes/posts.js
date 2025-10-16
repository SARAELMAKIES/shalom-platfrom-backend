// src/routes/posts.js
const multer = require('multer');
const path = require('path');
// תיקון: הגדרת storage עם סיומת מקורית ונתיב נכון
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
const express = require('express');
const router = express.Router();
const postsController = require('../controllers/postsController');
const commentsController = require('../controllers/commentsController'); // לטיפול בתגובות של פוסטים
const auth = require('../middlewares/auth');

// GET all posts (דורש אימות)
// גם לקטגוריה וגם למשתמש
router.get('/', postsController.getPosts);
// router.get('/', postsController.getAllPosts);
// GET posts sorted by date (לא דורש אימות)
router.get('/by-date', postsController.getPostsByDate);
// GET posts by category (לא דורש אימות)
// router.get('/byCategory', postsController.getPostsByCategory);
// POST new post (דורש אימות)
router.post('/', auth, upload.array('images'), postsController.createPost);

// הוסף ראוט לשליפת פוסטים לפי מזהים (ללא auth!)
router.get('/by-ids', async (req, res) => {
  const ids = req.query.ids ? req.query.ids.split(',') : [];
  if (!ids.length) return res.status(400).json({ message: 'Missing ids' });
  try {
    const cleanIds = ids.map(id => Number(id)).filter(id => !isNaN(id));
    if (!cleanIds.length) return res.status(400).json({ message: 'Invalid ids' });
    const [rows] = await require('../config/db').query(
      'SELECT * FROM posts WHERE id IN (?)',
      [cleanIds]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch posts by ids', error: err.message });
  }
});

// GET post by ID (דורש אימות)
router.get('/:id', auth, postsController.getPostById);
// PUT update post by ID (דורש אימות)
router.put('/:id', auth, upload.array('images'), postsController.updatePost); // שינוי כאן
// DELETE post by ID (דורש אימות)
router.delete('/:id', auth, postsController.deletePost); // שינוי כאן

// // POST add like to post (דורש אימות)
// router.post('/:postId/like', auth, postsController.addLikeToPost); // שינוי כאן
// // DELETE remove like from post (דורש אימות)
// router.delete('/:postId/like', auth, postsController.removeLikeFromPost); // שינוי כאן


//router.post('/:postId/comments', auth, commentsController.addCommentToPost); // שינוי כאן
// GET all comments for a specific post (לא דורש אימות)
//router.get('/:postId/comments', commentsController.getCommentsForPost);
// DELETE a specific comment (דורש אימות)
router.post('/:id/view', postsController.incrementViews);
router.delete('/comments/:commentId', auth, commentsController.deleteComment); // שינוי כאן

// הוסף ראוט לשליפת פוסטים לפי מזהים (ללא auth!)
router.get('/by-ids', async (req, res) => {
  const ids = req.query.ids ? req.query.ids.split(',') : [];
  if (!ids.length) return res.status(400).json({ message: 'Missing ids' });
  try {
    const cleanIds = ids.map(id => Number(id)).filter(id => !isNaN(id));
    if (!cleanIds.length) return res.status(400).json({ message: 'Invalid ids' });
    const [rows] = await require('../config/db').query(
      'SELECT * FROM posts WHERE id IN (?)',
      [cleanIds]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch posts by ids', error: err.message });
  }
});

// Add this route - make sure to secure it appropriately in production
router.get('/admin/cleanup-image-paths', auth, postsController.cleanupPostImagePaths);

// ראוט לפוסטים פופולריים (לפי צפיות או לייקים)
router.get('/popular', async (req, res) => {
  const limit = parseInt(req.query.limit) || 5;
  try {
    const [rows] = await require('../config/db').query(
      `SELECT p.*, u.name AS author_name
       FROM posts p
       LEFT JOIN users u ON p.user_id = u.firebase_uid
       WHERE p.is_deleted = FALSE
       ORDER BY p.view_count DESC, p.like_count DESC
       LIMIT ?`, [limit]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch popular posts', error: err.message });
  }
});

module.exports = router;