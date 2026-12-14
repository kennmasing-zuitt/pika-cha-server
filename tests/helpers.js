process.env.JWT_SECRET_KEY = 'test-jwt-secret-not-a-secret';

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { app } = require('../index');
const { createAccessToken } = require('../auth');
const User = require('../models/User');
const Product = require('../models/Product');
const Cart = require('../models/Cart');
const Order = require('../models/Order');

let mongod;

const startDb = async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri('pikacha_test'));
};

const stopDb = async () => {
    await mongoose.disconnect();
    await mongod.stop();
};

const clearDb = async () => {
    await Promise.all([User, Product, Cart, Order].map((model) => model.deleteMany({})));
};

let userCount = 0;

const makeUser = async ({ isAdmin = false, password } = {}) => {
    userCount += 1;
    const user = await User.create({
        firstName: 'Test',
        lastName: isAdmin ? 'Admin' : 'Shopper',
        email: `user${userCount}@example.com`,
        password: password === undefined ? 'not-a-real-hash' : bcrypt.hashSync(password, 10),
        isAdmin,
        mobileNo: '09170000000',
    });

    return { user, token: createAccessToken(user) };
};

const makeProduct = (overrides = {}) =>
    Product.create({
        name: 'Matcha A',
        description: 'Ceremonial grade',
        price: 12.5,
        ...overrides,
    });

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

const addLine = (token, product, quantity = 1) =>
    request(app)
        .post('/cart/add-to-cart')
        .set(bearer(token))
        .send({ productId: String(product._id), quantity, subtotal: quantity * product.price });

module.exports = {
    app,
    request,
    mongoose,
    startDb,
    stopDb,
    clearDb,
    makeUser,
    makeProduct,
    bearer,
    addLine,
    models: { User, Product, Cart, Order },
};
