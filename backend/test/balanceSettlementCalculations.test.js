const assert = require('node:assert/strict');
const test = require('node:test');
const {
    calculateDedicatedSettlement,
    calculateOwnVehicleDriverBalance
} = require('../utils/balanceSettlementCalculations');

test('Dedicated/Market deducts commission, driver advance, and fuel amount', () => {
    assert.deepEqual(calculateDedicatedSettlement({ sumIfas: 1000 }), {
        sumIfas: 1000,
        commissionAmount: 60,
        driverLoadingAdvance: 0,
        fuelAmount: 0,
        totalDeductions: 60,
        settlementBalance: 940,
        commissionPercent: 6
    });
});

test('Dedicated/Market rounds Dedicated Owner Payable down to the lower rupee', () => {
    assert.deepEqual(calculateDedicatedSettlement({
        sumIfas: 1234.56,
        commissionAmount: 74.07,
        driverLoadingAdvance: 100,
        fuelAmount: 50.5
    }), {
        sumIfas: 1234.56,
        commissionAmount: 74.07,
        driverLoadingAdvance: 100,
        fuelAmount: 50.5,
        totalDeductions: 224.57,
        settlementBalance: 1009,
        commissionPercent: 5.9997
    });
});

test('Dedicated/Market rejects invalid or excessive commission', () => {
    assert.throws(() => calculateDedicatedSettlement({ sumIfas: 100, commissionAmount: -1 }), /cannot be negative/);
    assert.throws(() => calculateDedicatedSettlement({ sumIfas: 100, commissionAmount: 101 }), /cannot exceed/);
});

test('Own vehicle Driver Balance starts with bata plus incentive and subtracts advance and other expenses', () => {
    assert.equal(calculateOwnVehicleDriverBalance({
        driverLoadingAdvance: 3000,
        driverBata: 1000,
        unloading: 200,
        tarpaulin: 50,
        cityTax: 30,
        maintenance: 20,
        parkingCharges: 100,
        expenditure1: 0,
        expenditure2: 0,
        expenditure3: 0,
        deduction: 0,
        incentiveForDriver: 187.5
    }), -2212.5);
});
