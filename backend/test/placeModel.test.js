const assert = require('node:assert/strict');
const test = require('node:test');
const PlaceModel = require('../models/placeModel');

test('Place Master derives KT Freight by rounding RCL down without subtracting one', () => {
    const normalized = PlaceModel.normalizeRateCard({ rcl_freight: '1200.70' });

    assert.equal(normalized.rcl_freight, 1200.7);
    assert.equal(normalized.kt_freight, 1200);
});

test('Place Master keeps an explicitly entered KT Freight unchanged', () => {
    const normalized = PlaceModel.normalizeRateCard({
        rcl_freight: '1200.70',
        kt_freight: '1198.50'
    });

    assert.equal(normalized.kt_freight, 1198.5);
});

test('Place Master preserves tarpaulin for Open Body while retaining legacy Open Container support', () => {
    const openBody = PlaceModel.normalizeRateCard({
        vehicle_body_type: 'Open Body',
        tarpaulin: '125'
    });
    const legacyOpenContainer = PlaceModel.normalizeRateCard({
        vehicle_body_type: 'Open Container',
        tarpaulin: '75'
    });

    assert.equal(openBody.tarpaulin, 125);
    assert.equal(legacyOpenContainer.tarpaulin, 75);
});
