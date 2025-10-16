const Comment = require('../models/Comment');
const Location = require('../models/Location');
const Post = require('../models/Post');
const logEvent = require('../utils/logEvent');
const UserActions = require('../utils/UserActions');

const commentsController = {
    addComment: async (req, res) => {
        try {
            console.log("Incoming comment payload:", req.body); // בדיקת הנתונים שמגיעים

            const {
                item_id,
                item_type,
                user_id, // יכול להיות null/undefined
                content,
                parent_id = null,
                rating = 0,
                user_name = '',
                user_email = '',
                created_at = new Date().toISOString()
            } = req.body;

            if (!item_id || !item_type || !content) {
                return res.status(400).json({ error: 'Missing required fields' });
            }

            if (!['post', 'location'].includes(item_type)) {
                return res.status(400).json({ error: 'Invalid item_type. Must be "post" or "location".' });
            }

            // המרה ל-location_id או post_id לפי סוג
            let location_id = null;
            let post_id = null;
            if (item_type === 'location') {
                location_id = item_id;
            } else if (item_type === 'post') {
                post_id = item_id;
            }

            // צור תגובה חדשה
            const comment = await Comment.create({
                location_id,
                post_id,
                user_id,
                content,
                parent_id,
                rating,
                user_name,
                user_email,
                created_at
            });

            console.log("Comment created successfully:", comment); // לוג הצלחה

            res.status(201).json(comment);
        } catch (err) {
            console.error('addComment error:', err); // בדיקת שגיאות
            res.status(500).json({ error: 'Failed to add comment', details: err.message });
        }
    },

    getCommentsByItem: async (req, res) => {
        try {
            const { item_type, item_id } = req.params;

            if (!item_type || !item_id || !['post', 'location'].includes(item_type)) {
                return res.status(400).json({ message: req.t('comments.invalid_input') });
            }

            // שלוף מה-DB מערך שטוח של תגובות
            const commentsFlat = await Comment.getHierarchicalComments(item_type, item_id);
            // החזר את המערך השטוח (לא roots!)
            res.status(200).json(commentsFlat);
        } catch (error) {
            console.error('Error fetching hierarchical comments:', error);
            res.status(500).json({ message: 'Failed to fetch comments', error: error.message });
        }
    },

    deleteComment: async (req, res) => {
        try {
            const { id } = req.params;
            const user_id = req.user ? req.user.firebase_uid : 'test_uid_deleter';

            const comment = await Comment.getById(id);
            if (!comment) {
                return res.status(404).json({ message: req.t('comments.not_found') });
            }

            if (comment.user_id !== user_id && req.user.role !== 'admin') {
                return res.status(403).json({ message: req.t('comments.unauthorized_delete') });
            }

            const affectedRows = await Comment.delete(id);
            if (affectedRows === 0) {
                return res.status(404).json({ message: req.t('comments.not_found') });
            }

            if (comment.location_id) {
                await Location.decrementCommentCount(comment.location_id);
            } else if (comment.post_id) {
                await Post.decrementCommentCount(comment.post_id);
            }

            await logEvent('DELETE_COMMENT', `User ${user_id} deleted comment ${id} from ${comment.post_id ? 'post' : 'location'}`, user_id);
            res.status(200).json({ message: req.t('comments.delete_success') });
        } catch (error) {
            console.error('Error deleting comment:', error);
            res.status(500).json({ message: req.t('comments.delete_error'), error: error.message });
        }
    },

    editComment: async (req, res) => {
        try {
            const { id } = req.params;
            const { content } = req.body;
            const user_id = req.user ? req.user.firebase_uid : 'test_uid_editor';
            const user_role = req.user ? req.user.role : 'guest';

            if (!content || content.trim() === '') {
                return res.status(400).json({ message: req.t('comments.content_missing') });
            }

            const comment = await Comment.getById(id);
            if (!comment) {
                return res.status(404).json({ message: req.t('comments.not_found') });
            }

            let canEdit = false;
            if (comment.user_id === user_id) {
                canEdit = true;
            } else if (user_role === 'admin') {
                canEdit = true;
            }

            if (!canEdit) {
                return res.status(403).json({ message: req.t('comments.unauthorized_edit') });
            }

            let affectedRows;
            if (user_role === 'admin') {
                affectedRows = await Comment.updateContentOnly(id, content);
            } else {
                affectedRows = await Comment.update(id, user_id, content);
            }

            if (affectedRows === 0) {
                return res.status(200).json({ message: req.t('comments.update_no_actual_change') });
            }

            await logEvent('EDIT_COMMENT', `User ${user_id} updated comment ${id}`, user_id);
            res.status(200).json({ message: req.t('comments.edit_success'), updatedCommentId: id });

        } catch (error) {
            console.error('Error editing comment:', error);
            res.status(500).json({ message: req.t('comments.edit_error'), error: error.message });
        }
    }
};

module.exports = commentsController;