const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const connectDB = require('./config/db');
const authRoutes = require('./routes/auth');
const votingRoutes = require('./routes/voting');
const adminRoutes = require('./routes/admin');

// Initialize Express app
const app = express();

// Connect to MongoDB
connectDB();

// Middleware
app.use(cors({
  origin: '*',
  credentials: true
}));
app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({ extended: true, limit: '8mb' }));

// Serve static files
app.use('/uploads', express.static(path.join(__dirname, '../frontend/uploads')));
app.use(express.static(path.join(__dirname, '../frontend')));

// Create uploads directory if not exists
const uploadsDir = path.join(__dirname, '../frontend/uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Create contract config directory if not exists
const configDir = path.join(__dirname, 'config');
if (!fs.existsSync(configDir)) {
  fs.mkdirSync(configDir, { recursive: true });
}

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/voting', votingRoutes);
app.use('/api/admin', adminRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    success: true, 
    message: 'Server is running',
    timestamp: new Date().toISOString()
  });
});

// Serve frontend pages
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/user/login.html'));
});

app.get('/user/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/user/dashboard.html'));
});

app.get('/user/receipt', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/user/receipt.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/admin/login.html'));
});

app.get('/admin/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/admin/dashboard.html'));
});

app.get('/results', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/results.html'));
});

app.get('/live-results', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/live-results.html'));
});

app.get('/candidates', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/candidates.html'));
});

app.get('/demo', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/demo.html'));
});

app.get('/help', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/help.html'));
});

app.get('/contact', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/contact.html'));
});

app.get('/rules', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/rules.html'));
});

app.get('/compliance', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/compliance.html'));
});

app.get('/zkp', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/zkp.html'));
});

app.get('/verify', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/verify.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server Error:', err);
  
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ 
      success: false, 
      message: 'File upload error',
      error: err.message 
    });
  }
  
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ 
    success: false, 
    message: 'Route not found' 
  });
});

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, async () => {
  console.log(`\n${'='.repeat(50)}`);
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🗳️  E-Voting System Active`);
  console.log(`${'='.repeat(50)}\n`);
  
  // Create default admin if not exists
  const Admin = require('./models/Admin');
  const adminExists = await Admin.findOne({ username: process.env.DEFAULT_ADMIN_USERNAME });
  
  if (!adminExists) {
    const defaultAdmin = new Admin({
      username: process.env.DEFAULT_ADMIN_USERNAME || 'admin',
      password: process.env.DEFAULT_ADMIN_PASSWORD || 'Admin@123',
      role: 'super_admin'
    });
    await defaultAdmin.save();
    console.log('✅ Default admin created');
    console.log(`   Username: ${defaultAdmin.username}`);
    console.log(`   Password: ${process.env.DEFAULT_ADMIN_PASSWORD || 'Admin@123'}\n`);
  }
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err);
  process.exit(1);
});
