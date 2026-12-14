const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const {
    app,
    request,
    startDb,
    stopDb,
    clearDb,
    makeUser,
    bearer,
    models: { User },
} = require('./helpers');

const OLD = 'old-password-1';
const NEW = 'new-password-2';
const WRONG_BODY = { message: 'Current password is wrong.' };
const SHORT_BODY = { message: 'Password must be at least 8 characters long' };

const change = (token, body) =>
    request(app).patch('/users/update-password').set(bearer(token)).send(body);

const login = (user, password) =>
    request(app).post('/users/login').send({ email: user.email, password });

const storedHash = async (user) => (await User.findById(user._id)).password;

describe('users: update password', () => {
    let shopper;

    before(startDb);
    after(stopDb);
    beforeEach(async () => {
        await clearDb();
        shopper = await makeUser({ password: OLD });
    });

    it('P1 correct currentPassword + valid newPassword answers 200 and the new password logs in', async () => {
        const before = await storedHash(shopper.user);
        const res = await change(shopper.token, { currentPassword: OLD, newPassword: NEW });
        assert.equal(res.status, 200);
        assert.deepEqual(res.body, { message: 'Password reset successfully' });

        const after = await storedHash(shopper.user);
        assert.notEqual(after, before);
        assert.equal(bcrypt.compareSync(NEW, after), true);
        assert.equal(bcrypt.compareSync(OLD, after), false);
        assert.equal((await login(shopper.user, NEW)).status, 200);
        assert.equal((await login(shopper.user, OLD)).status, 401);
    });

    it('P2 wrong currentPassword answers 401 and changes nothing', async () => {
        const before = await storedHash(shopper.user);
        const res = await change(shopper.token, {
            currentPassword: 'not-the-password',
            newPassword: NEW,
        });
        assert.equal(res.status, 401);
        assert.deepEqual(res.body, WRONG_BODY);
        assert.equal(await storedHash(shopper.user), before);
        assert.equal((await login(shopper.user, OLD)).status, 200);
        assert.equal((await login(shopper.user, NEW)).status, 401);
    });

    it('P3 missing, empty or null currentPassword answers 401 and changes nothing', async () => {
        const before = await storedHash(shopper.user);
        const bodies = [
            { newPassword: NEW },
            { currentPassword: '', newPassword: NEW },
            { currentPassword: null, newPassword: NEW },
            {},
        ];
        for (const body of bodies) {
            const res = await change(shopper.token, body);
            assert.equal(res.status, 401, JSON.stringify(body));
            assert.deepEqual(res.body, WRONG_BODY);
        }
        assert.equal(await storedHash(shopper.user), before);
    });

    it('P4 non-string currentPassword answers 401, not 500, and changes nothing', async () => {
        const before = await storedHash(shopper.user);
        const values = [12345678, { $ne: '' }, [OLD], true];
        for (const currentPassword of values) {
            const res = await change(shopper.token, { currentPassword, newPassword: NEW });
            assert.equal(res.status, 401, JSON.stringify(currentPassword));
            assert.deepEqual(res.body, WRONG_BODY);
        }
        assert.equal(await storedHash(shopper.user), before);
    });

    it('P5 correct currentPassword with a short or missing newPassword answers 400 and changes nothing', async () => {
        const before = await storedHash(shopper.user);
        const bodies = [
            { currentPassword: OLD, newPassword: 'short' },
            { currentPassword: OLD },
            { currentPassword: OLD, newPassword: 12345678 },
        ];
        for (const body of bodies) {
            const res = await change(shopper.token, body);
            assert.equal(res.status, 400, JSON.stringify(body));
            assert.deepEqual(res.body, SHORT_BODY);
        }
        assert.equal(await storedHash(shopper.user), before);
    });

    it('P6 wrong currentPassword with a short newPassword still answers 401', async () => {
        const before = await storedHash(shopper.user);
        const res = await change(shopper.token, { currentPassword: 'nope', newPassword: 'short' });
        assert.equal(res.status, 401);
        assert.deepEqual(res.body, WRONG_BODY);
        assert.equal(await storedHash(shopper.user), before);
    });

    it('P7 guest without a token answers 401 and changes nothing', async () => {
        const before = await storedHash(shopper.user);
        const res = await request(app)
            .patch('/users/update-password')
            .send({ currentPassword: OLD, newPassword: NEW });
        assert.equal(res.status, 401);
        assert.equal(await storedHash(shopper.user), before);
    });

    it('P8 user deleted after the token was issued answers 404 { message }', async () => {
        await User.deleteOne({ _id: shopper.user._id });
        const res = await change(shopper.token, { currentPassword: OLD, newPassword: NEW });
        assert.equal(res.status, 404);
        assert.deepEqual(res.body, { message: 'User not found' });
    });

    it("P9 a wrong attempt by user A does not touch user B's password", async () => {
        const other = await makeUser({ password: 'other-password-9' });
        const beforeA = await storedHash(shopper.user);
        const beforeB = await storedHash(other.user);

        const res = await change(shopper.token, {
            currentPassword: 'other-password-9',
            newPassword: NEW,
        });
        assert.equal(res.status, 401);
        assert.equal(await storedHash(shopper.user), beforeA);
        assert.equal(await storedHash(other.user), beforeB);
    });
});
