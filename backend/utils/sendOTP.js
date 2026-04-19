const nodemailer = require('nodemailer');
require('dotenv').config();

const EMAIL_USER = process.env.EMAIL_USER || process.env.SENDER_EMAIL;
const EMAIL_APP_PASSWORD = process.env.EMAIL_APP_PASSWORD;
const SENDER_EMAIL = process.env.SENDER_EMAIL || EMAIL_USER;

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: EMAIL_USER,
    pass: EMAIL_APP_PASSWORD
  }
});

async function sendOTPEmail(email, otp, username) {
  if (!EMAIL_USER || !EMAIL_APP_PASSWORD || !SENDER_EMAIL) {
    throw new Error('Email configuration missing: set EMAIL_USER, EMAIL_APP_PASSWORD, and SENDER_EMAIL in .env');
  }

  const msg = {
    from: SENDER_EMAIL,
    to: email,
    subject: 'E-Voting System - OTP Verification',
    text: `Your OTP for E-Voting System is: ${otp}. Valid for 10 minutes.`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; background-color: #f4f4f4; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 40px auto; background-color: #ffffff; border-radius: 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); overflow: hidden; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; }
          .content { padding: 40px 30px; text-align: center; }
          .otp-box { background-color: #f8f9fa; border: 2px dashed #667eea; border-radius: 8px; padding: 20px; margin: 30px 0; font-size: 32px; font-weight: bold; color: #667eea; letter-spacing: 8px; }
          .footer { background-color: #f8f9fa; padding: 20px; text-align: center; font-size: 12px; color: #6c757d; }
          .warning { color: #dc3545; font-size: 14px; margin-top: 20px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>E-Voting System</h1>
            <p>Secure & Transparent Blockchain Voting</p>
          </div>
          <div class="content">
            <h2>Hello, ${username}!</h2>
            <p>Your One-Time Password (OTP) for authentication is:</p>
            <div class="otp-box">${otp}</div>
            <p>This OTP is valid for <strong>10 minutes</strong>.</p>
            <p>Please enter this code to complete your login and cast your vote.</p>
            <div class="warning">
              Do not share this OTP with anyone. Our team will never ask for your OTP.
            </div>
          </div>
          <div class="footer">
            <p>&copy; ${new Date().getFullYear()} E-Voting System. All rights reserved.</p>
            <p>This is an automated email. Please do not reply.</p>
          </div>
        </div>
      </body>
      </html>
    `
  };

  try {
    await transporter.sendMail(msg);
    console.log(`OTP sent successfully to ${email}`);
    return { success: true, message: 'OTP sent successfully' };
  } catch (error) {
    console.error('Gmail SMTP Error:', error.message);
    throw new Error('Failed to send OTP email');
  }
}

module.exports = { sendOTPEmail };

