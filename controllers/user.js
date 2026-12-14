const User = require('../models/User');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const auth = require('../auth.js');
const { errorHandler } = require('../auth');
const { sendMail } = require('../utils/mailer');

module.exports.checkEmailExists = (req, res) => {
    if (req.body.email.includes('@')) {
        return User.find({ email: req.body.email })
            .then((result) => {
                if (result.length > 0) {
                    return res.status(409).send({ message: 'Duplicate email found' });
                } else {
                    return res.status(200).send({ message: 'No duplicate email found' });
                }
            })
            .catch((error) => errorHandler(error, req, res));
    } else {
        res.status(400).send({ message: 'Invalid email format' });
    }
};

module.exports.registerUser = (req, res) => {
    if (!req.body.email.includes('@')) {
        return res.status(400).send({ message: 'Invalid email format' });
    } else if (req.body.mobileNo.length !== 11) {
        return res.status(400).send({ message: 'Mobile number is invalid' });
    } else if (req.body.password.length < 8) {
        return res.status(400).send({ message: 'Password must be atleast 8 characters long' });
    } else {
        const newUser = new User({
            firstName: req.body.firstName,
            lastName: req.body.lastName,
            email: req.body.email,
            mobileNo: req.body.mobileNo,
            password: bcrypt.hashSync(req.body.password, 10),
        });

        return newUser
            .save()
            .then((result) =>
                sendMail(
                    result.email,
                    'Welcome to our shop',
                    `Hi ${result.firstName}, your account has been registered successfully. You can now log in with ${result.email}.`,
                ).then(() =>
                    res.status(201).send({
                        message: 'User registered successfully',
                        user: result,
                    }),
                ),
            )
            .catch((error) => errorHandler(error, req, res));
    }
};

module.exports.loginUser = (req, res) => {
    if (req.body.email.includes('@')) {
        return User.findOne({ email: req.body.email })
            .then((result) => {
                if (result === null) {
                    return res.status(404).send({ message: 'No email found' });
                } else {
                    const isPasswordCorrect = bcrypt.compareSync(
                        req.body.password,
                        result.password,
                    );

                    if (isPasswordCorrect) {
                        return res.status(200).send({
                            message: 'User logged in successfully',
                            access: auth.createAccessToken(result),
                        });
                    } else {
                        return res.status(401).send({ message: 'Incorrect email or password' });
                    }
                }
            })
            .catch((error) => errorHandler(error, req, res));
    } else {
        return res.status(400).send({ message: 'Invalid email format' });
    }
};

module.exports.getProfile = (req, res) => {
    return User.findById(req.user.id)
        .then((user) => {
            if (!user) {
                return res.status(404).send({ message: 'User not found' });
            } else {
                user.password = '';
                return res.status(200).send(user);
            }
        })
        .catch((error) => errorHandler(error, req, res));
};

module.exports.setUserAsAdmin = (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).send({ message: 'Invalid user ID' });
    }

    return User.findById(req.params.id)
        .then((user) => {
            if (!user) {
                return res.status(404).send({ message: 'User not found' });
            }

            if (user.isAdmin) {
                user.password = '';
                return res.status(200).send({ message: 'User is already an admin', user: user });
            }

            user.isAdmin = true;

            return user.save().then((updatedUser) => {
                updatedUser.password = '';
                return res.status(200).send({
                    message: 'User updated as admin successfully',
                    user: updatedUser,
                });
            });
        })
        .catch((error) => errorHandler(error, req, res));
};

module.exports.updatePassword = (req, res) => {
    const { currentPassword, newPassword } = req.body ?? {};

    return User.findById(req.user.id)
        .then((user) => {
            if (!user) {
                return res.status(404).send({
                    message: 'User not found',
                });
            }

            if (
                typeof currentPassword !== 'string' ||
                currentPassword.length === 0 ||
                !bcrypt.compareSync(currentPassword, user.password)
            ) {
                return res.status(401).send({
                    message: 'Current password is wrong.',
                });
            }

            if (typeof newPassword !== 'string' || newPassword.length < 8) {
                return res.status(400).send({
                    message: 'Password must be at least 8 characters long',
                });
            }

            return User.updateOne({ _id: user._id }, { password: bcrypt.hashSync(newPassword, 10) })
                .then(() =>
                    sendMail(
                        user.email,
                        'Your password was changed',
                        `Hi ${user.firstName}, the password for your account was just changed. If you did not do this, please contact us right away.`,
                    ),
                )
                .then(() =>
                    res.status(200).send({
                        message: 'Password reset successfully',
                    }),
                );
        })
        .catch((error) => errorHandler(error, req, res));
};

module.exports.getAllUsers = (req, res) => {
    return User.find({}, 'firstName lastName email isAdmin')
        .lean()
        .then((users) => res.status(200).send({ users }))
        .catch((error) => errorHandler(error, req, res));
};
