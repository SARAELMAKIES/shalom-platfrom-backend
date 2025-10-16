const Post = require('../models/Post');
const Location = require('../models/Location');

const itemsController = {
  getItemsByIds: async (req, res) => {
    try {
      const idsParam = req.query.ids;
      if (!idsParam) {
        return res.status(400).json({ error: 'Missing ids parameter' });
      }
      const ids = idsParam.split(',').map(id => id.trim()).filter(Boolean);

      const posts = await Post.getManyByIds(ids);
      const locations = await Location.getManyByIds(ids);

      const items = [
        ...posts.map(post => ({ ...post, type: 'post' })),
        ...locations.map(loc => ({ ...loc, type: 'location' }))
      ];

      res.json(items);
    } catch (err) {
      res.status(500).json({ error: 'Failed to fetch items', details: err.message });
    }
  }
};

module.exports = itemsController;
