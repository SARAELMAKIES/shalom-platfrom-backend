const Location = require('../models/Location');
const Comment = require('../models/Comment');
const db = require('../config/db');
const User = require('../models/User');
const { validationResult } = require('express-validator');
const logEvent = require('../utils/logEvent');
const UserActions = require('../utils/UserActions');
const fs = require('fs/promises');
const path = require('path');


const locationsController = {
   searchLocations: async (req, res) => {
    try {
        // תמיכה בפרמטר q לחיפוש חופשי
        let { q, name, category, category_id, lat, lng, radius, country, area, city, page = 1, limit = 6 } = req.query;

        // אם יש q, נשתמש בו גם ל-name וגם ל-city
        if (q) {
            name = q;
            city = q;
        }

        // המרה בטוחה למספרים
        const parsedPage = Number.isFinite(Number(page)) ? parseInt(page, 10) : 1;
        const parsedLimit = Number.isFinite(Number(limit)) ? parseInt(limit, 10) : 6;

        if (radius && (!lat || !lng)) {
            return res.status(400).json({ message: req.t('locations.validation.lat_lng_required_for_radius') });
        }
        if (radius && (isNaN(parseFloat(radius)) || parseFloat(radius) <= 0)) {
            return res.status(400).json({ message: req.t('locations.validation.radius_must_be_positive') });
        }
        if ((lat || lng) && (isNaN(parseFloat(lat)) || isNaN(parseFloat(lng)))) {
            return res.status(400).json({ message: req.t('locations.validation.lat_lng_must_be_valid') });
        }

        // תמיכה בקטגוריה לפי id מה-frontend
        if (category_id) {
            category = category_id;
        }

        const { items, totalCount } = await Location.findLocations({
            name, category, lat, lng, radius, country, area, city,
            page: parsedPage,
            limit: parsedLimit,
        });

        const hasMore = (parsedPage * parsedLimit) < totalCount;

        res.status(200).json({
            items,
            hasMore
        });
    } catch (error) {
        console.error('Error fetching or searching locations:', error);
        res.status(500).json({ message: req.t('locations.fetch_error'), error: error.message });
    }
},

    createLocation: async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                // If validation fails, delete any uploaded files
                if (req.files) {
                    req.files.forEach(file => {
                        fs.unlink(file.path).catch(err => console.error('Failed to delete file:', err));
                    });
                }
                return res.status(400).json({ errors: errors.array() });
            }

            const images = req.files ? req.files.map(file => file.filename) : []; // שמור רק את שם הקובץ
            console.log('Processed images paths:', images);

            let locationData = {
                ...req.body,
                user_id: req.user.firebase_uid,
                address: req.body.address || null // ← הוסף address
            };
            locationData = normalizeData(locationData); // <-- fix undefined to null
            console.log('Incoming location data:', locationData);

            const newLocation = await Location.create(locationData, images);
            console.log('Result from Location.create:', newLocation);

            if (!newLocation) {
                return res.status(500).json({ message: req.t('locations.create_error'), error: 'Failed to create location (model returned falsy).' });
            }

            await logEvent('CREATE', `User ${req.user.firebase_uid} created location "${locationData.name}"`, req.user.firebase_uid);
            await UserActions.trackAction(req.user.firebase_uid, 'create_location', 'location', newLocation.id);

            res.status(201).json(newLocation);
        } catch (error) {
            console.error('Error creating location:', error);
            if (req.files) {
                req.files.forEach(file => {
                    fs.unlink(file.path).catch(err => console.error('Failed to delete file:', err));
                });
            }
            res.status(500).json({ message: req.t('locations.create_error'), error: error.message });
        }
    },

    getLocationById: async (req, res) => {
        try {
            const location = await Location.getById(req.params.id);
            if (!location) {
                return res.status(404).json({ message: req.t('locations.not_found') });
            }
            // הסר את הקריאה לעדכון צפיות כאן
            // await Location.incrementViewCount(location.id);
            // בדיקה בטוחה ל-user
            const userId = req.user && req.user.firebase_uid ? req.user.firebase_uid : null;
            if (userId) {
                await UserActions.trackAction(
                    userId,
                    'view_location',
                    'location',
                    location.id
                );
            }
            res.status(200).json(location);
        } catch (error) {
            console.error('Error fetching location by ID:', error);
            res.status(500).json({ message: req.t('locations.fetch_error'), error: error.message });
        }
    },

    getLocationsByDate: async (req, res) => {
        const { start, end } = req.query;
        if (!start || !end) {
            return res.status(400).json({ message: req.t('locations.missing_dates') });
        }
        try {
            const locations = await Location.getLocationsByDate(start, end);
            res.status(200).json(locations);
        } catch (error) {
            console.error('Error fetching locations by date:', error);
            res.status(500).json({ message: req.t('locations.server_error') });
        }
    },

    updateLocation: async (req, res) => {
        try {
            const locationId = req.params.id;
            const userId = req.user ? req.user.firebase_uid : null;
            if (!userId) {
                return res.status(401).json({ message: req.t('locations.unauthorized') });
            }
            const user = await User.getById(userId);
            const isAdmin = user && user.role === 'admin';
            const isOwner = await Location.isOwner(locationId, userId);

            if (!isOwner && !isAdmin) {
                return res.status(403).json({ message: req.t('locations.forbidden') });
            }

            let updateData = {};
            if (req.is('multipart/form-data')) {
                console.log('req.body:', req.body); // הוסף לוג כאן
                updateData = {
                    name: req.body?.name ?? '',
                    description: req.body?.description ?? '',
                    lat: req.body?.lat ? Number(req.body.lat) : null,
                    lng: req.body?.lng ? Number(req.body.lng) : null,
                    category_id: req.body?.category_id ? Number(req.body.category_id) : null,
                    country: req.body?.country ?? '',
                    area: req.body?.area ?? '',
                    city: req.body?.city ?? '',
                    address: req.body?.address ?? '', // ← הוסף address
                    images: []
                };
                if (req.body?.existing_images) {
                    try {
                        updateData.images = JSON.parse(req.body.existing_images);
                    } catch {
                        updateData.images = [];
                    }
                }
                if (req.files && req.files.length > 0) {
                    const newImages = req.files.map(file => file.filename); // שמור רק את שם הקובץ
                    updateData.images = [...updateData.images, ...newImages];
                }
            } else {
                updateData = {
                    name: req.body?.name ?? '',
                    description: req.body?.description ?? '',
                    lat: req.body?.lat ? Number(req.body.lat) : null,
                    lng: req.body?.lng ? Number(req.body.lng) : null,
                    category_id: req.body?.category_id ? Number(req.body.category_id) : null,
                    country: req.body?.country ?? '',
                    area: req.body?.area ?? '',
                    city: req.body?.city ?? '',
                    address: req.body?.address ?? '', // ← הוסף address
                    images: req.body?.images ?? []
                };
            }
            console.log('updateData:', updateData); // לוג נוסף

            if (!updateData.name) {
                return res.status(400).json({ message: 'Missing required field: name' });
            }

            const affectedRows = await Location.update(locationId, updateData);
            if (affectedRows === 0) {
                return res.status(404).json({ message: req.t('locations.not_found') });
            }
            res.status(200).json({ message: req.t('locations.update_success') });
            await logEvent(
                'UPDATE',
                `User ${userId} updated location ${locationId}`,
                userId
            );
        } catch (error) {
            console.error('Error updating location:', error);
            res.status(500).json({ message: req.t('locations.update_error'), error: error.message });
        }
    },

    deleteLocation: async (req, res) => {
        try {
            const locationId = req.params.id;
            const userId = req.user ? req.user.firebase_uid : null;
            if (!userId) {
                return res.status(401).json({ message: req.t('locations.unauthorized') });
            }
            const user = await User.getById(userId);
            const isAdmin = user && user.role === 'admin';
            const isOwner = await Location.isOwner(locationId, userId);

            // מנהל יכול למחוק הכל, יוזר רק את שלו
            if (!isOwner && !isAdmin) {
                return res.status(403).json({ message: req.t('locations.forbidden') });
            }
            let affectedRows;
            if (isAdmin) {
                affectedRows = await Location.softDelete ? await Location.softDelete(locationId) : await Location.delete(locationId);
            } else {
                affectedRows = await Location.delete(locationId);
            }
            if (affectedRows === 0) {
                return res.status(404).json({ message: req.t('locations.not_found') });
            }
            await logEvent(
                'DELETE',
                `User ${userId} deleted location ${locationId} ${isAdmin ? '(admin soft delete)' : ''}`,
                userId
            );
            res.status(200).json({ message: req.t('locations.delete_success') });
        } catch (error) {
            console.error('Error deleting location:', error);
            res.status(500).json({ message: req.t('locations.delete_error'), error: error.message });
        }
    },

    getUserLocationsPaginated: async (req, res) => {
        try {
            const { userId } = req.params;
            const page = parseInt(req.query.page) || 1;
            const limit = parseInt(req.query.limit) || 6;
            const user = await User.getById(userId);
            if (!user) {
                return res.status(404).json({ message: req.t('users.not_found') });
            }
            const { items, totalCount } = await Location.getByUserIdPaginated({ userId, page, limit });
            const hasMore = (page * limit) < totalCount;
            res.status(200).json({
                items,
                page,
                hasMore
            });
        } catch (error) {
            console.error('Error fetching user locations paginated:', error);
            res.status(500).json({ message: req.t('locations.fetch_error'), error: error.message });
        }
    },

    incrementViews: async (req, res) => {
        try {
            const locationId = req.params.id;
            // העלה את view_count ב-1
            const updated = await Location.incrementViewCount(locationId);
            if (updated === null || updated === undefined) {
                return res.status(404).json({ error: 'Location not found' });
            }
            // החזר את הערך כמספר
            res.json({ views: updated });
        } catch (error) {
            console.error('Error incrementing location views:', error);
            res.status(500).json({ error: 'Failed to increment views' });
        }
    },


//מיקום פייק

    // Utility for debugging: insert a fake location and a fake post
    insertFakeLocationAndPost: async () => {
        try {
            // Insert fake location
            const fakeLocationData = {
                name: 'Fake Park',
                category: 'park',
                country: 'Israel',
                area: 'Tel Aviv',
                city: 'Tel Aviv',
                lat: 32.0853,
                lng: 34.7818,
                description: 'A fake park for testing',
                user_id: 'test_user_123'
            };
            const fakeImages = [];
            const newLocation = await Location.create(fakeLocationData, fakeImages);

            // Insert fake post (comment) for the location
            const fakeCommentData = {
                location_id: newLocation.id,
                user_id: 'test_user_123',
                text: 'This is a fake comment for testing',
                created_at: new Date()
            };
            await Comment.create(fakeCommentData);

            console.log('Inserted fake location and post:', newLocation);
        } catch (error) {
            console.error('Error inserting fake location/post:', error);
        }
    },

    // Uncomment to run directly for testing
    // insertFakeLocationAndPost();

    getLocationsByIds: async (req, res) => {
        try {
            const idsParam = req.query.ids;
            if (!idsParam) {
                return res.status(400).json({ error: 'Missing ids parameter' });
            }
            const ids = idsParam.split(',').map(id => id.trim()).filter(Boolean);
            const locations = await Location.getManyByIds(ids);
            res.json(locations);
        } catch (err) {
            res.status(500).json({ error: 'Failed to fetch locations', details: err.message });
        }
    }
};

// Utility: convert undefined values to null
function normalizeData(obj) {
    return Object.fromEntries(
        Object.entries(obj).map(([key, value]) => [key, value === undefined ? null : value])
    );
}

    

module.exports = locationsController;
