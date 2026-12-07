const authService = require('../services/authService');
const env = require('../config/env');
const { sendSuccess } = require('../utils/response');

async function register(req, res, next) {
  try {
    const result = await authService.registerUser(req.body, req);
    return sendSuccess(res, result, 'Registration successful', 201);
  } catch (err) {
    return next(err);
  }
}

async function activateAccount(req, res, next) {
  try {
    const token = req.body.token || req.query.token;
    const user = await authService.activateAccount(token, req);
    return sendSuccess(res, { user }, 'Account activated successfully');
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const cartSessionKey = req.headers['x-cart-session'] || req.cookies?.novacart_cart_sid || null;
    const result = await authService.loginUser(
      { ...req.body, cartSessionKey },
      req
    );

    const maxAge = result.rememberMe ? 14 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    res.cookie('novacart_session', result.token, {
      httpOnly: false,
      secure: env.cookieSecure,
      sameSite: 'lax',
      maxAge,
      path: '/',
    });

    return sendSuccess(res, result, 'Login successful');
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    await authService.logoutUser(req.user, req);
    res.clearCookie('novacart_session', { path: '/' });
    return sendSuccess(res, null, 'Logged out successfully');
  } catch (err) {
    return next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const result = await authService.requestPasswordReset(req.body.email, req);
    return sendSuccess(res, result, result.message);
  } catch (err) {
    return next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const result = await authService.resetPassword(req.body, req);
    return sendSuccess(res, result, result.message);
  } catch (err) {
    return next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const result = await authService.changePassword(req.user.id, req.body, req);
    return sendSuccess(res, result, result.message);
  } catch (err) {
    return next(err);
  }
}

async function me(req, res, next) {
  try {
    const profile = await authService.getCurrentUserProfile(req.user.id);
    return sendSuccess(res, profile, 'Authenticated user profile');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  activateAccount,
  login,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  me,
};
