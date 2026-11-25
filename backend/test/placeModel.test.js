const assert = require('node:assert/strict');
const test = require('node:test');
const PlaceModel = require('../models/placeModel');

test('Place Master derives KT Freight by subtracting one and rounding paise down', () => {
    const normalized = PlaceModel.normalizeRateCard({ rcl_freight: '1200.70' });

    assert.equal(normalized.rcl_freight, 1200.7);
    assert.equal(normalized.kt_freight, 1199);
});

test('Place Master keeps an explicitly entered KT Freight unchanged', () => {
    const normalized = PlaceModel.normalizeRateCard({
        rcl_freight: '1200.70',
        kt_freight: '1198.50'
    });

    assert.equal(normalized.kt_freight, 1198.5);
});
