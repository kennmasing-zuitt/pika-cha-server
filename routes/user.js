const express = require('express');
const userController = require('../controllers/user');
const router = express.Router();
const { verify, verifyAdmin, isLoggedIn, isGoogleConfigured } = require('../auth');
const passport = require('passport');

router.post('/register', userController.registerUser);

router.post('/login', userController.loginUser);

router.get('/details', verify, userController.getProfile);

router.get('/all', verify, verifyAdmin, userController.getAllUsers);

router.post('/check-email', userController.checkEmailExists);

router.patch('/:id/set-as-admin', verify, verifyAdmin, userController.setUserAsAdmin);

router.patch('/update-password', verify, userController.updatePassword);

router.get(
    '/google',
    isGoogleConfigured,
    passport.authenticate('google', {
        scope: ['email', 'profile'],
        prompt: 'select_account',
    }),
);

router.get(
    '/google/callback',
    isGoogleConfigured,
    passport.authenticate('google', {
        failureRedirect: '../failed',
    }),
    function (req, res) {
        res.redirect('../success');
    },
);

router.get('/failed', (req, res) => {
    console.log('User is not authenticated');
    res.send('Failed');
});

router.get('/success', isLoggedIn, (req, res) => {
    console.log('You are logged in');
    res.send(`Welcome ${req.user.displayName}`);
});

router.get('/logout', (req, res, next) => {
    req.logout((err) => {
        if (err) {
            return next(err);
        }

        req.session.destroy((err) => {
            if (err) {
                return next(err);
            }

            res.clearCookie('connect.sid');
            return res.status(200).send({ message: 'Logged out successfully' });
        });
    });
});

module.exports = router;
