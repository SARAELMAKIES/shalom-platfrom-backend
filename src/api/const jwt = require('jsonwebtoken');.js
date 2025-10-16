const jwt = require('jsonwebtoken');

const auth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authorization header missing or malformed' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.SECRET_KEY);

    req.user = decoded; // Attach the decoded user to the request
    next();
  } catch (error) {
    console.error('Auth middleware error:', error.message); // Log the error for debugging
    res.status(401).json({ message: 'Invalid or expired token' });
  }
};

module.exports = auth;
