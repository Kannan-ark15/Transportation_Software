const toNumber = (value, label) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
        throw new Error(`${label} must be a valid number`);
    }
    return parsed;
};

const round = (value, decimals = 2) => Number(Number(value).toFixed(decimals));
const roundDown = (value) => Math.floor(Number(value));

const calculateAcknowledgementMetrics = ({
    runKms,
    mileage,
    idealMileage,
    fuelPriceOnVoucherDate,
    fuelAmount,
    driverBata,
    clottedAmount = 0
} = {}) => {
    const safeRunKms = toNumber(runKms, 'Run Kms');
    const safeMileage = toNumber(mileage, 'Mileage');
    const safeIdealMileage = toNumber(idealMileage, 'Ideal Mileage');
    const safeFuelPrice = toNumber(fuelPriceOnVoucherDate, 'Fuel price on voucher date');
    const safeFuelAmount = toNumber(fuelAmount, 'Fuel Amount');
    const safeDriverBata = toNumber(driverBata, 'Driver Bata');
    const safeClottedAmount = toNumber(clottedAmount, 'Clotted Amount');

    if (safeRunKms < 0 || safeMileage < 0 || safeFuelPrice < 0 || safeFuelAmount < 0 || safeDriverBata < 0) {
        throw new Error('Acknowledgement calculation inputs cannot be negative');
    }
    if (safeIdealMileage <= 0) {
        throw new Error('Ideal Mileage must be greater than 0');
    }

    const mileageDifference = round(safeMileage - safeIdealMileage, 3);
    const expectedFuelCost = safeFuelPrice * (safeRunKms / safeIdealMileage);
    const fuelCostDifference = expectedFuelCost - safeFuelAmount;

    let adjustmentType = null;
    let incentiveForDriver = 0;
    let paycut = 0;

    if (mileageDifference > 0) {
        adjustmentType = 'Incentive';
        incentiveForDriver = roundDown(Math.max(0, (fuelCostDifference * 0.75) - safeClottedAmount));
    } else if (mileageDifference < 0) {
        adjustmentType = 'Pay Cut';
        paycut = roundDown(fuelCostDifference - safeClottedAmount);
    }

    const netAdjustment = adjustmentType === 'Incentive' ? incentiveForDriver : paycut;

    return {
        idealMileage: round(safeIdealMileage, 3),
        mileageDifference,
        adjustmentType,
        incentiveForDriver,
        salaryAfterIncentive: round(safeDriverBata + incentiveForDriver),
        paycut,
        salaryAfterPaycut: round(safeDriverBata + paycut),
        netAdjustment: round(netAdjustment)
    };
};

const calculateIncentiveAveragePercentage = ({ totalIncentives, totalDriverBata } = {}) => {
    const incentives = toNumber(totalIncentives, 'Total incentives');
    const driverBata = toNumber(totalDriverBata, 'Total Driver Bata');

    if (driverBata <= 0) return 0;
    return round((incentives / driverBata) * 100, 4);
};

module.exports = { calculateAcknowledgementMetrics, calculateIncentiveAveragePercentage, round };
