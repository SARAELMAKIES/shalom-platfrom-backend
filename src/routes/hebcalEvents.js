// src/routes/hebcalEvents.js
const express = require('express');
const router = express.Router();


// נתיב שמחזיר את פרשת השבוע והאירועים הקרובים לפי מיקום וזמן
const axios = require('axios');

router.get('/', async (req, res) => {
  try {
    const { lat = 32.0886, lng = 34.8211, tzid = 'Asia/Jerusalem' } = req.query;
    const today = new Date(); // הגדרה אחת בלבד
    // טווח תאריכים: מהיום ועד חודש קדימה
    const startDate = today.toISOString().slice(0,10);
    const endDateObj = new Date(today);
    endDateObj.setMonth(today.getMonth() + 1);
    const endDate = endDateObj.toISOString().slice(0,10);
    const url = `https://www.hebcal.com/hebcal/?v=1&cfg=json&maj=on&min=on&mod=on&nx=on&ss=on&mf=on&c=on&s=on&geo=pos&latitude=${lat}&longitude=${lng}&tzid=${tzid}&start=${startDate}&end=${endDate}`;
    const { data } = await axios.get(url);
    const items = data.items || [];
    console.log('HEBCAL RAW EVENTS:', items.map(e => ({ category: e.category, title: e.title, date: e.date })));
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    let events = items.filter(item =>
      item.category === 'parashat' || item.category === 'holiday' || item.category === 'candles' || item.category === 'havdalah'
    );
    // --- קריאה נוספת ל-API של shabbat לקבלת זמני היום ---
    try {
      const shabbatUrl = `https://www.hebcal.com/shabbat?cfg=json&latitude=${req.query.lat || 32.0886}&longitude=${req.query.lng || 34.8211}&tzid=${req.query.tzid || 'Asia/Jerusalem'}&b=18&M=on`;
      const shabbatRes = await axios.get(shabbatUrl);
      const shabbatItems = shabbatRes.data.items || [];
      // אירועים של היום (חג, פרשת השבוע, הדלקת נרות, הבדלה)
      const todayEvents = shabbatItems.filter(e => {
        const eventDate = new Date(e.date);
        return eventDate.toDateString() === todayStart.toDateString() &&
          (e.category === 'candles' || e.category === 'havdalah' || e.category === 'holiday' || e.category === 'parashat');
      });
      todayEvents.forEach(ev => {
        events = events.filter(e => !(e.category === ev.category && new Date(e.date).toDateString() === todayStart.toDateString()));
        events.unshift(ev);
      });
    } catch (shErr) {
      console.error('Error fetching shabbat times:', shErr.message);
    }
    res.json({ events });
  } catch (err) {
    console.error('Hebcal error:', err);
    res.status(500).json({ error: 'Failed to fetch Hebcal events', details: err.message });
  }
});

module.exports = router;
