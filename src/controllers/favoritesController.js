const Favorite = require('../models/Favorite');
const logEvent = require('../utils/logEvent');
const UserActions = require('../utils/UserActions');

const favoritesController = {
    getFavorites: async (req, res) => {
        const userId = req.user.firebase_uid;
        try {
            const favorites = await Favorite.getAllByUser(userId);
            // החזר רק מערך של { item_type, item_id }
            res.json(favorites);
        } catch (err) {
            res.status(500).json({ message: req.t('favorite.fetchError'), error: err.message });
        }
    },

    addFavorite: async (req, res) => {
        const userId = req.user.firebase_uid;
        const { item_type, item_id } = req.body;

        if (!['post', 'location'].includes(item_type)) {
            return res.status(400).json({ message: req.t('favorite.addError') });
        }
        const itemIdNum = Number(item_id);
        if (!Number.isFinite(itemIdNum)) {
            return res.status(400).json({ message: 'item_id must be a valid number' });
        }

        try {
            await Favorite.add(userId, item_type, itemIdNum); // ← שמירה ב-DB
            const afterAdd = await Favorite.getAllByUser(userId);
            console.log('Favorites after add for user:', userId, afterAdd);
            await logEvent('ADD_FAVORITE', `User ${userId} added ${item_type} ${item_id} to favorites`, userId, item_id, item_type);
            await UserActions.trackAction(
                req.user.firebase_uid,
                `favorite_${item_type}`, // post / location
                item_type,
                item_id
            );
            res.json({
                message: req.t('favorite.added'),
                favorites: afterAdd // החזר את המועדפים החדשים
            });
        } catch (err) {
            console.error('Error adding favorite:', err);
            res.status(500).json({ message: req.t('favorite.addError'), error: err });
        }
    },

    removeFavorite: async (req, res) => {
        const userId = req.user.firebase_uid;
        const favoriteIdRaw = req.params.id;
        let itemType = req.query.item_type;

        try {
            const favoriteId = Number(favoriteIdRaw);
            if (!Number.isFinite(favoriteId)) {
                return res.status(400).json({ message: 'favorite id must be a valid number' });
            }

            // אם לא הועבר item_type, נסה להסיק אותו באופן חד-משמעי
            if (!itemType) {
                const allFavorites = await Favorite.getAllByUser(userId);
                const matches = allFavorites.filter(f => String(f.item_id) === String(favoriteId));
                if (matches.length === 1) {
                    itemType = matches[0].item_type;
                } else {
                    return res.status(400).json({
                        message: req.t('favorite.removeError'),
                        details: 'Missing item_type and could not infer uniquely.'
                    });
                }
            }

            if (!['post', 'location'].includes(itemType)) {
                return res.status(400).json({ message: req.t('favorite.removeError') });
            }

            // בדוק אם המועדף קיים לפני מחיקה
            const exists = await Favorite.exists(userId, favoriteId, itemType);
            if (!exists) {
                const allFavorites = await Favorite.getAllByUser(userId);
                console.warn(`Favorite not found for user=${userId}, id=${favoriteId}, type=${itemType}`);
                console.warn('Current favorites:', allFavorites);
                return res.status(404).json({ message: req.t('favorite.notFound'), details: { userId, favoriteId, itemType, allFavorites } });
            }

            const affectedRows = await Favorite.removeById(userId, favoriteId, itemType);
            if (affectedRows === 0) {
                return res.status(404).json({ message: req.t('favorite.notFound') });
            }

            await logEvent('REMOVE_FAVORITE', `User ${userId} removed favorite ${favoriteId} (${itemType})`, userId, favoriteId, itemType);
            const afterRemove = await Favorite.getAllByUser(userId);
            return res.json({
                message: req.t('favorite.removed'),
                favorites: afterRemove
            });
        } catch (err) {
            console.error('Error removing favorite:', err);
            return res.status(500).json({ message: req.t('favorite.removeError'), error: err });
        }
    }
};

module.exports = favoritesController;


