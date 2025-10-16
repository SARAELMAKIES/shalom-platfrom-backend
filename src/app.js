// src/app.js
const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('./config');
const { connectToDatabase } = require('./utils/db');
const i18n = require('./utils/i18n');
const i18nextMiddleware = require('i18next-http-middleware');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors({
    origin: 'http://localhost:5173',
    credentials: true
}));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));
app.use('/user-avatars', express.static(path.join(__dirname, 'user-avatars')));

const auth = require('./middlewares/auth');
const adminAuthMiddleware = require('./middlewares/adminAuth');

// ייבוא ראוטרים
const locationsRouter = require('./routes/locations');
const usersRouter = require('./routes/users');
const postsRouter = require('./routes/posts');
const commentsRouter = require('./routes/comments');
const categoriesRouter = require('./routes/categories');
const logsRouter = require('./routes/logs');
const reportsRouter = require('./routes/reports');
const favoritesRouter = require('./routes/favoritesRouter');
const votesRoutes = require('./routes/votes');
const draftsRouter = require('./routes/drafts');
const shabbatTimesRouter = require('./routes/shabbatTimes');
const statsRouter = require('./routes/stats');
const reportReasonsRoutes = require('./routes/reportReasons');
const hebcalEventsRouter = require('./routes/hebcalEvents'); // ✅ ייבוא ראוטר Hebcal
const itemsRouter = require('./routes/items'); // ייבוא ראוטר items
const imagesRouter = require('./routes/images'); // ייבוא ראוטר images
// ראוט Hebcal events
app.use('/api/hebcal-events', hebcalEventsRouter);


app.get('/', (req, res) => {
    res.send('Shalom Platform Backend is running!');
});

app.use(i18nextMiddleware.handle(i18n));

// ראוטים שלא דורשים אימות
app.use('/api/categories', categoriesRouter);
app.use('/api/shabbat-times', shabbatTimesRouter);

// ראוטים שדורשים אימות כללי (user או admin)
app.use('/api/locations', locationsRouter);
app.use('/api/users', usersRouter);
app.use('/api/posts', postsRouter);
app.use('/api/comments', commentsRouter);
app.use('/api/favorites', favoritesRouter);
app.use('/api/votes', votesRoutes);
app.use('/api/likes', votesRoutes);
app.use('/api/drafts', draftsRouter);
app.use('/api/logs', auth, logsRouter);
app.use('/api/reports', auth, reportsRouter);
app.use('/api/report-reasons', auth, reportReasonsRoutes);
app.use('/api/items', itemsRouter); // הוספת ראוטר items
app.use('/api/images', imagesRouter); // ← שינוי מנתיב /api/src/images ל-/api/images

// ראוטים שדורשים הרשאות אדמין ספציפיות:
const adminRouter = require('./routes/admin');
app.use('/api/admin', auth, adminAuthMiddleware, adminRouter);

app.use('/api/protected-route', auth, (req, res) => {
  res.send(`Hello, ${req.user.firebase_uid}`);
});

connectToDatabase();

const port = process.env.PORT || 3000;
app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});

const fs = require('fs');
const uploadsPath = path.join(__dirname, '..', 'uploads');
try {
    fs.accessSync(uploadsPath, fs.constants.W_OK);
    console.log('Uploads folder is writable!');
} catch (err) {
    console.error('Uploads folder is NOT writable!', err);
}

module.exports = app;