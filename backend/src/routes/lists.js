const express = require('express');
const auth = require('../middleware/auth');
const User = require('../models/User');

const router = express.Router();
router.use(auth);

function sanitizeList(value) {
  if (!Array.isArray(value)) return null;
  const result = [];
  const seen = new Set();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const domain = item.trim().toLowerCase();
    if (!domain || seen.has(domain)) continue;
    seen.add(domain);
    result.push(domain);
  }
  return result;
}

router.get('/', async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .select('blocklist whitelist')
      .lean();
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({
      blocklist: user.blocklist || [],
      whitelist: user.whitelist || [],
    });
  } catch (error) {
    return res.status(500).json({ error: 'Unable to load lists' });
  }
});

router.put('/', async (req, res) => {
  try {
    const blocklist = sanitizeList(req.body?.blocklist ?? []);
    const whitelist = sanitizeList(req.body?.whitelist ?? []);
    if (!blocklist || !whitelist) {
      return res.status(400).json({ error: 'blocklist and whitelist must be arrays' });
    }

    const user = await User.findByIdAndUpdate(
      req.userId,
      { $set: { blocklist, whitelist } },
      { new: true, runValidators: true }
    )
      .select('blocklist whitelist')
      .lean();
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({
      blocklist: user.blocklist || [],
      whitelist: user.whitelist || [],
    });
  } catch (error) {
    return res.status(500).json({ error: 'Unable to save lists' });
  }
});

module.exports = router;
