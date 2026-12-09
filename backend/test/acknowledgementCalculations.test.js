const assert = require('node:assert/strict');
const test = require('node:test');
const {
    calculateAcknowledgementMetrics,
    calculateIncentiveAveragePercentage
} = require('../utils/acknowledgementCalculations');

test('calculates a positive mileage incentive as 75 percent of fuel savings', () => {
    assert.deepEqual(calculateAcknowledgementMetrics({
        runKms: 100,
        mileage: 10,
        idealMileage: 8,
        fuelPriceOnVoucherDate: 100,
        fuelAmount: 1000,
        driverBata: 1000
    }), {
        idealMileage: 8,
        mileageDifference: 2,
        adjustmentType: 'Incentive',
        incentiveForDriver: 187,
        salaryAfterIncentive: 1187,
        paycut: 0,
        salaryAfterPaycut: 1000,
        netAdjustment: 187
    });
});

test('calculates a negative mileage pay cut as expected fuel cost minus actual fuel amount', () => {
    assert.deepEqual(calculateAcknowledgementMetrics({
        runKms: 100,
        mileage: 6.667,
        idealMileage: 8,
        fuelPriceOnVoucherDate: 100,
        fuelAmount: 1500,
        driverBata: 1000
    }), {
        idealMileage: 8,
        mileageDifference: -1.333,
        adjustmentType: 'Pay Cut',
        incentiveForDriver: 0,
        salaryAfterIncentive: 1000,
        paycut: -250,
        salaryAfterPaycut: 750,
        netAdjustment: -250
    });
});

test('returns no incentive or pay cut when actual and ideal mileage are equal', () => {
    const result = calculateAcknowledgementMetrics({
        runKms: 80,
        mileage: 8,
        idealMileage: 8,
        fuelPriceOnVoucherDate: 100,
        fuelAmount: 1000,
        driverBata: 1000
    });

    assert.equal(result.adjustmentType, null);
    assert.equal(result.netAdjustment, 0);
});

test('calculates incentive average percentage from all incentive and bata totals', () => {
    assert.equal(calculateIncentiveAveragePercentage({ totalIncentives: 375, totalDriverBata: 2500 }), 15);
});

test('subtracts clotted amount and floors the incentive to a whole rupee', () => {
    assert.equal(calculateAcknowledgementMetrics({
        runKms: 100,
        mileage: 10,
        idealMileage: 8,
        fuelPriceOnVoucherDate: 100,
        fuelAmount: 1000,
        driverBata: 1000,
        clottedAmount: 50.75
    }).incentiveForDriver, 136);
});
