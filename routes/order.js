const express = require('express');
const orderController = require('../controllers/order');
const { verify, verifyNonAdmin } = require('../auth');

const router = express.Router();

router.get('/my-orders', verify, verifyNonAdmin, orderController.getUserOrders);

module.exports = router;
