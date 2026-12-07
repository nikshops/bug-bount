const customerService = require('../services/customerService');
const { sendSuccess } = require('../utils/response');

async function getProfile(req, res, next) {
  try {
    const profile = await customerService.getProfile(req.user.id);
    return sendSuccess(res, profile, 'Profile retrieved');
  } catch (err) {
    return next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const profile = await customerService.updateProfile(req.user.id, req.body, req);
    return sendSuccess(res, profile, 'Profile updated');
  } catch (err) {
    return next(err);
  }
}

async function listAddresses(req, res, next) {
  try {
    const addresses = await customerService.listAddresses(req.user.id);
    return sendSuccess(res, addresses, 'Addresses retrieved');
  } catch (err) {
    return next(err);
  }
}

async function createAddress(req, res, next) {
  try {
    const address = await customerService.createAddress(req.user.id, req.body, req);
    return sendSuccess(res, address, 'Address created', 201);
  } catch (err) {
    return next(err);
  }
}

async function updateAddress(req, res, next) {
  try {
    const address = await customerService.updateAddress(req.params.id, req.user.id, req.body, req);
    return sendSuccess(res, address, 'Address updated');
  } catch (err) {
    return next(err);
  }
}

async function deleteAddress(req, res, next) {
  try {
    const result = await customerService.deleteAddress(req.params.id, req.user.id, req);
    return sendSuccess(res, result, 'Address deleted');
  } catch (err) {
    return next(err);
  }
}

async function listMyReviews(req, res, next) {
  try {
    const reviews = await customerService.listUserReviews(req.user.id);
    return sendSuccess(res, reviews, 'Customer reviews retrieved');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getProfile,
  updateProfile,
  listAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
  listMyReviews,
};
