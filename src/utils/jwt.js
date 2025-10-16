const jwt = require('jsonwebtoken');

function generateToken(user) {
  if (!process.env.SECRET_KEY) {
    throw new Error('SECRET_KEY is not defined in the environment variables');
  }

  return jwt.sign(
    { userId: user.firebase_uid, role: user.role, username: user.name }, // Ensure correct fields
    process.env.SECRET_KEY,
    { expiresIn: '24h' }
  );
}

module.exports = { generateToken };
