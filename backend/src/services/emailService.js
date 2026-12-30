// src/services/emailService.js
// Sends mail through Brevo's HTTPS API (free hosts often block SMTP ports)
const axios = require('axios');

const isConfigured = () => Boolean(process.env.BREVO_API_KEY && process.env.MAIL_FROM);

const sendMail = (to, subject, textContent) =>
  axios.post(
    'https://api.brevo.com/v3/smtp/email',
    { sender: { name: 'AetherOS', email: process.env.MAIL_FROM }, to: [{ email: to }], subject, textContent },
    { headers: { 'api-key': process.env.BREVO_API_KEY }, timeout: 15000 }
  );

module.exports = { isConfigured, sendMail };
