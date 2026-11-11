const express = require('express');
const userController = require('../controllers/user');
const router = express.Router();
const { verify, verifyAdmin, isLoggedIn, isGoogleConfigured } = require('../auth');
const passport = require('passport');

router.post('/register', userController.registerUser);

router.post('/login', userController.loginUser);

router.get('/details', verify, userController.getProfile);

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
        failureRedirect: '/users/failed',
    }),
    function (req, res) {
        res.redirect('/users/success');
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

router.get('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.log('Error while destroying session: ', err);
        } else {
            req.logout(() => {
                console.log('You are logged out');
                res.redirect('/');
            });
        }
    });
});

module.exports = router;
