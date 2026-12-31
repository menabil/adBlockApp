const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const listRoutes = require('./routes/lists');

const app = express();

app.use(cors());
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/lists', listRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((error, req, res, next) => {
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body too large' });
  }
  return res.status(error?.status || 500).json({
    error: error?.status && error.status < 500 ? error.message : 'Internal server error',
  });
});

const PORT = Number(process.env.PORT) || 4000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/adblocker';

async function start() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required');
  }
  await mongoose.connect(MONGO_URI);
  return new Promise(resolve => {
    const server = app.listen(PORT, () => {
      console.log(`AdBlocker backend listening on port ${PORT}`);
      resolve(server);
    });
  });
}

if (require.main === module) {
  start().catch(error => {
    console.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { app, start };
