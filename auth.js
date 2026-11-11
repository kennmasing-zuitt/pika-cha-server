const jwt = require('jsonwebtoken');

require('dotenv').config();

module.exports.createAccessToken = (user) => {
    const data = {
        id: user._id,
        email: user.email,
        isAdmin: user.isAdmin,
    };

    return jwt.sign(data, process.env.JWT_SECRET_KEY, {});
};

module.exports.verify = (req, res, next) => {
    let token = req.headers.authorization;

    if (typeof token === 'undefined') {
        return res.status(401).send({ auth: 'Failed', message: 'No Token' });
    } else {
        token = token.slice(7, token.length);

        jwt.verify(token, process.env.JWT_SECRET_KEY, function (err, decodedToken) {
            if (err) {
                return res.status(403).send({
                    auth: 'Failed',
                    message: err.message,
                });
            } else {
                req.user = decodedToken;
                next();
            }
        });
    }
};

module.exports.verifyAdmin = (req, res, next) => {
    if (req.user.isAdmin) {
        next();
    } else {
        return res.status(403).send({
            auth: 'Failed',
            message: 'Action Forbidden',
        });
    }
};

module.exports.errorHandler = (err, req, res, _next) => {
    console.log(err);

    const statusCode = err.status || 500;

    const errorMessage = err.message || 'Internal Server Error';

    res.status(statusCode).json({
        error: {
            message: errorMessage,
            errorCode: err.code || 'SERVER_ERROR',
            details: err.details || null,
        },
    });
};

module.exports.isLoggedIn = (req, res, next) => {
    if (req.user) {
        next();
    } else {
        res.status(401).send(false);
    }
};

module.exports.isGoogleConfigured = (req, res, next) => {
    if (process.env.clientID && process.env.clientSecret) {
        next();
    } else {
        return res.status(503).send({ message: 'Google login is not configured' });
    }
};

module.exports.verifyNonAdmin = (req, res, next) => {
    if (!req.user.isAdmin) {
        next();
    } else {
        return res.status(403).send({
            auth: 'Failed',
            message: 'Action Forbidden',
        });
    }
};
