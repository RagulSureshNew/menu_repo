'use strict';
require('dotenv').config();

const express = require('express');
const path = require('path');
const mongoose = require('mongoose');

const app = express();
app.use(express.json({ limit: '50kb' }));
app.use(express.static(path.join(__dirname)));

// ── MongoDB Setup ─────────────────────────────────────────────────────────────

const familySchema = new mongoose.Schema(
    {
        id: { type: String, required: true, unique: true },
        name: { type: String, required: true, minlength: 1, maxlength: 100 },
        counts: {
            tea: { type: Number, default: 0, min: 0, max: 9999 },
            coffee: { type: Number, default: 0, min: 0, max: 9999 },
            samosa: { type: Number, default: 0, min: 0, max: 9999 }
        }
    },
    { collection: 'families' }
);

const Family = mongoose.model('Family', familySchema);

async function connectDB() {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
        throw new Error(
            'MongoDB connection string not configured. ' +
            'Set MONGODB_URI in your .env file. ' +
            'Get a free one at: https://mongodb.com/cloud/atlas'
        );
    }
    try {
        await mongoose.connect(mongoUri, {
            serverSelectionTimeoutMS: 5000
        });
        console.log('✅ Connected to MongoDB');
    } catch (e) {
        console.error('❌ MongoDB connection failed:', e.message);
        throw e;
    }
}

// ── Validation & mapping ──────────────────────────────────────────────────────

function isValidId(id) {
    return typeof id === 'string' && /^\d{1,20}$/.test(id);
}

function validateFamily(body) {
    if (!body || typeof body.name !== 'string') return false;
    if (body.name.trim().length === 0 || body.name.length > 100) return false;
    const c = body.counts;
    if (!c || typeof c !== 'object') return false;
    for (const k of ['tea', 'coffee', 'samosa']) {
        if (!Number.isInteger(c[k]) || c[k] < 0 || c[k] > 9999) return false;
    }
    return true;
}

function familyToJSON(doc) {
    return {
        id: doc.id,
        name: doc.name,
        counts: doc.counts
    };
}

// ── Routes ────────────────────────────────────────────────────────────────────

// GET /api/families — list all families
app.get('/api/families', async (req, res) => {
    try {
        const families = await Family.find().sort({ id: 1 }).lean();
        res.json(families.map(familyToJSON));
    } catch (e) {
        console.error('GET /api/families:', e.message);
        res.status(500).json({ error: 'Failed to load families.' });
    }
});

// POST /api/families — create a new family
app.post('/api/families', async (req, res) => {
    const body = req.body;
    if (!isValidId(body?.id) || !validateFamily(body)) {
        return res.status(400).json({ error: 'Invalid family data.' });
    }
    try {
        const family = new Family({
            id: String(body.id),
            name: String(body.name).trim().slice(0, 100),
            counts: body.counts
        });
        await family.save();
        res.json({ ok: true });
    } catch (e) {
        console.error('POST /api/families:', e.message);
        if (e.code === 11000) {
            return res.status(400).json({ error: 'Family with this ID already exists.' });
        }
        res.status(500).json({ error: 'Failed to save family.' });
    }
});

// PUT /api/families/:id — update name / counts
app.put('/api/families/:id', async (req, res) => {
    const { id } = req.params;
    if (!isValidId(id) || !validateFamily(req.body)) {
        return res.status(400).json({ error: 'Invalid data.' });
    }
    try {
        const family = await Family.findOneAndUpdate(
            { id: String(id) },
            {
                name: String(req.body.name).trim().slice(0, 100),
                counts: req.body.counts
            },
            { new: true }
        );
        if (!family) {
            return res.status(404).json({ error: 'Family not found.' });
        }
        res.json({ ok: true });
    } catch (e) {
        console.error('PUT /api/families/:id:', e.message);
        res.status(500).json({ error: 'Failed to update family.' });
    }
});

// DELETE /api/families/:id — remove a family
app.delete('/api/families/:id', async (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid id.' });
    try {
        const result = await Family.findOneAndDelete({ id: String(id) });
        if (!result) {
            return res.status(404).json({ error: 'Family not found.' });
        }
        res.json({ ok: true });
    } catch (e) {
        console.error('DELETE /api/families/:id:', e.message);
        res.status(500).json({ error: 'Failed to delete family.' });
    }
});

// ── Start ─────────────────────────────────────────────────────────────────────

const PORT = Number(process.env.PORT) || 3000;

connectDB()
    .then(() => app.listen(PORT, () => {
        console.log(`✅  Server running → http://localhost:${PORT}`);
        console.log(`    MongoDB: Connected`);
    }))
    .catch(e => {
        console.error('❌  Startup failed:', e.message);
        process.exit(1);
    });
