const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const env = require('../config/env');

function signAccessToken(user, tokenId, rememberMe = false) {
  const expiresIn = rememberMe ? env.rememberMeExpiresIn : env.jwtExpiresIn;
  return jwt.sign(
    {
      sub: user.id,
      username: user.username,
      email: user.email,
      role: user.role?.name || user.roleName || 'CUSTOMER',
      jti: tokenId,
    },
    env.jwtSecret,
    { expiresIn }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

function generateTokenId() {
  return uuidv4();
}

function generateResetCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function generateActivationCode() {
  return uuidv4().replace(/-/g, '').slice(0, 24);
}

function computeExpiryDate(rememberMe = false) {
  const days = rememberMe ? 14 : 1;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
  generateTokenId,
  generateResetCode,
  generateActivationCode,
  computeExpiryDate,
};
