const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { errorHandler } = require('./auth');

const exampleRoutes = require('./routes/_example');
const userRoutes = require('./routes/user');
const productRoutes = require('./routes/product');
const cartRoutes = require('./routes/cart');
const orderRoutes = require('./routes/order');

const passport = require('passport');
const session = require('express-session');
require('./passport');

require('dotenv').config();

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const corsOptions = {
    origin: ['http://localhost:8000', 'http://localhost:5173'],
    credentials: true,
    optionsSuccessStatus: 200,
};

app.use(cors(corsOptions));

app.use(
    session({
        secret: process.env.clientSecret || process.env.JWT_SECRET_KEY,
        resave: false,
        saveUninitialized: false,
    }),
);

app.use(passport.initialize());
app.use(passport.session());

mongoose.connect(process.env.MONGODB_STRING);

mongoose.connection.on('error', console.error.bind(console, 'connection error'));
mongoose.connection.once('open', () => console.log('Now connected to MongoDB Atlas'));

app.use('/examples', exampleRoutes);
app.use('/users', userRoutes);
app.use('/products', productRoutes);
app.use('/cart', cartRoutes);
app.use('/orders', orderRoutes);

app.use((_req, res) => {
    res.status(404).send({ message: 'Page not found' });
});

app.use(errorHandler);

// if (require.main === module) {
//     app.listen(process.env.PORT || 3000, () => {
//         console.log(`API is now online on port ${process.env.PORT || 3000}`);
//     });
// }

module.exports = { app, mongoose };
