
// controllers/hebcalController.js
const hebcalService = require('../utils/hebcalService');

/**
 * מחזיר אירועים יהודיים עבור מיקום נתון (חגים, פרשת שבוע, זמני היום ועוד).
 * פרמטרים נדרשים ב-query: lat, lng, tzid.
 */
async function getHebcalEventsForLocation(req, res) {
    const { lat, lng, tzid } = req.query;

    if (!lat || !lng || !tzid) {
        return res.status(400).json({ error: 'חסרים פרמטרים נדרשים: lat, lng, tzid.' });
    }

    try {
        // קורא לפונקציה החדשה שיצרנו בקובץ השירות
        const events = await hebcalService.getHebcalEvents(lat, lng, tzid);
        return res.status(200).json(events);
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
}

module.exports = {
    getHebcalEventsForLocation
};
hebcalController.jsx
