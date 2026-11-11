const nodemailer = require('nodemailer');

require('dotenv').config();

module.exports.sendMail = (to, subject, text) => {
    if (!process.env.SMTP_HOST) {
        console.log(`Email to ${to} skipped: SMTP is not configured`);
        return Promise.resolve();
    }

    const port = Number(process.env.SMTP_PORT) || 587;

    const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: port,
        secure: port === 465,
        auth: process.env.SMTP_USER
            ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
            : undefined,
    });

    return transporter
        .sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text })
        .catch((error) => console.log(`Email to ${to} failed: ${error.message}`));
};
