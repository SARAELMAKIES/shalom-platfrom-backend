
const express = require('express');
const router = express.Router();
const { getHebcalEventsForLocation } = require('../controllers/hebcalController');

/**
 * @swagger
 * /api/hebcal-events:
 * get:
 * summary: Get a list of Jewish events for a given location.
 * tags: [Hebcal]
 * parameters:
 * - in: query
 * name: lat
 * required: true
 * schema:
 * type: number
 * description: The latitude of the location.
 * - in: query
 * name: lng
 * required: true
 * schema:
 * type: number
 * description: The longitude of the location.
 * - in: query
 * name: tzid
 * required: true
 * schema:
 * type: string
 * description: The time zone ID (e.g., "Asia/Jerusalem").
 * responses:
 * 200:
 * description: A list of Jewish events.
 * content:
 * application/json:
 * schema:
 * type: object
 * properties:
 * items:
 * type: array
 * items:
 * type: object
 * properties:
 * title:
 * type: string
 * date:
 * type: string
 * format: date
 * 400:
 * description: Missing required query parameters.
 * 500:
 * description: Server error.
 */
router.get('/', getHebcalEventsForLocation);
// --- Improved event filtering for today's candles/havdalah ---
const axios = require('axios');
router.get('/raw', async (req, res) => {
	try {
		const { lat = 32.0886, lng = 34.8211, tzid = 'Asia/Jerusalem' } = req.query;
		const url = `https://www.hebcal.com/hebcal/?v=1&cfg=json&maj=on&min=on&mod=on&nx=on&ss=on&mf=on&c=on&s=on&geo=pos&latitude=${lat}&longitude=${lng}&tzid=${tzid}`;
		const { data } = await axios.get(url);
		const items = data.items || [];
		const today = new Date();
		const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
		let events = items.filter(item =>
			item.category === 'parashat' || item.category === 'holiday' || item.category === 'candles' || item.category === 'havdalah'
		);
		// Candles for today (Friday)
		if (today.getDay() === 5) {
			const candlesToday = events.find(e => e.category === 'candles' && new Date(e.date).toDateString() === todayStart.toDateString());
			if (candlesToday) {
				events = events.filter(e => e.category !== 'candles');
				events.unshift(candlesToday);
			}
		}
		// Havdalah for today (Saturday)
		if (today.getDay() === 6) {
			const havdalahToday = events.find(e => e.category === 'havdalah' && new Date(e.date).toDateString() === todayStart.toDateString());
			if (havdalahToday) {
				events = events.filter(e => e.category !== 'havdalah');
				events.unshift(havdalahToday);
			}
		}
		res.json({ events });
	} catch (err) {
		res.status(500).json({ error: 'Failed to fetch Hebcal events', details: err.message });
	}
});

module.exports = router;
hebcalEvents.jsx
