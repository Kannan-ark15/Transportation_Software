const roundCurrency = (value) => Number(Number(value || 0).toFixed(2));

const calculateOwnVehicleDriverBalance = ({
    driverLoadingAdvance,
    driverBata,
    unloading,
    tarpaulin,
    cityTax,
    maintenance,
    parkingCharges,
    expenditure1,
    expenditure2,
    expenditure3,
    deduction,
    incentiveForDriver
} = {}) => {
    const totalExpenses = [
        unloading,
        tarpaulin,
        cityTax,
        maintenance,
        parkingCharges,
        expenditure1,
        expenditure2,
        expenditure3,
        deduction
    ].reduce((total, value) => total + Number(value || 0), 0);

    return roundCurrency(
        Number(driverBata || 0)
        + Number(incentiveForDriver || 0)
        - Number(driverLoadingAdvance || 0)
        - totalExpenses
    );
};

const calculateDedicatedSettlement = ({
    sumIfas,
    commissionAmount,
    driverLoadingAdvance = 0,
    fuelAmount = 0
} = {}) => {
    const normalizedSumIfas = roundCurrency(sumIfas);
    const normalizedDriverLoadingAdvance = roundCurrency(driverLoadingAdvance);
    const normalizedFuelAmount = roundCurrency(fuelAmount);
    const defaultCommissionAmount = roundCurrency((normalizedSumIfas * 6) / 100);
    const hasRequestedCommission = commissionAmount !== undefined
        && commissionAmount !== null
        && String(commissionAmount).trim() !== '';
    const requestedCommissionAmount = hasRequestedCommission
        ? Number(commissionAmount)
        : defaultCommissionAmount;

    if (!Number.isFinite(requestedCommissionAmount)) {
        throw new Error('Commission amount must be a valid number');
    }

    const safeCommissionAmount = roundCurrency(requestedCommissionAmount);
    if (safeCommissionAmount < 0) {
        throw new Error('Commission amount cannot be negative');
    }
    if (safeCommissionAmount > normalizedSumIfas) {
        throw new Error('Commission amount cannot exceed sum of IFAs');
    }

    if (!Number.isFinite(normalizedDriverLoadingAdvance) || normalizedDriverLoadingAdvance < 0) {
        throw new Error('Driver Loading Advance must be a valid non-negative amount');
    }
    if (!Number.isFinite(normalizedFuelAmount) || normalizedFuelAmount < 0) {
        throw new Error('Fuel Amount must be a valid non-negative amount');
    }

    const totalDeductions = roundCurrency(
        safeCommissionAmount + normalizedDriverLoadingAdvance + normalizedFuelAmount
    );

    return {
        sumIfas: normalizedSumIfas,
        commissionAmount: safeCommissionAmount,
        driverLoadingAdvance: normalizedDriverLoadingAdvance,
        fuelAmount: normalizedFuelAmount,
        totalDeductions,
        // Dedicated Owner Payable is always rounded down to the lower rupee.
        settlementBalance: Math.floor(normalizedSumIfas - totalDeductions),
        commissionPercent: normalizedSumIfas > 0
            ? Number(((safeCommissionAmount / normalizedSumIfas) * 100).toFixed(4))
            : 6
    };
};

module.exports = { calculateDedicatedSettlement, calculateOwnVehicleDriverBalance, roundCurrency };
