const round = (value, decimals = 2) => Number(Number(value).toFixed(decimals));
const roundDown = (value) => Math.floor(Number(value));

export const calculateAcknowledgementMetrics = ({
    runKms,
    mileage,
    idealMileage,
    fuelPriceOnVoucherDate,
    fuelAmount,
    driverBata,
    clottedAmount = 0
} = {}) => {
    const values = [runKms, mileage, idealMileage, fuelPriceOnVoucherDate, fuelAmount, driverBata, clottedAmount].map(Number);
    if (values.some(value => !Number.isFinite(value))) return null;

    const [safeRunKms, safeMileage, safeIdealMileage, safeFuelPrice, safeFuelAmount, safeDriverBata, safeClottedAmount] = values;
    if (safeRunKms < 0 || safeMileage < 0 || safeIdealMileage <= 0 || safeFuelPrice < 0 || safeFuelAmount < 0 || safeDriverBata < 0) {
        return null;
    }

    const mileageDifference = round(safeMileage - safeIdealMileage, 3);
    const fuelCostDifference = (safeFuelPrice * (safeRunKms / safeIdealMileage)) - safeFuelAmount;

    if (mileageDifference > 0) {
        const incentiveForDriver = roundDown(Math.max(0, (fuelCostDifference * 0.75) - safeClottedAmount));
        return {
            idealMileage: round(safeIdealMileage, 3),
            mileageDifference,
            adjustmentType: 'Incentive',
            incentiveForDriver,
            salaryAfterIncentive: round(safeDriverBata + incentiveForDriver),
            paycut: 0,
            salaryAfterPaycut: round(safeDriverBata),
            netAdjustment: incentiveForDriver
        };
    }

    if (mileageDifference < 0) {
        const paycut = roundDown(fuelCostDifference - safeClottedAmount);
        return {
            idealMileage: round(safeIdealMileage, 3),
            mileageDifference,
            adjustmentType: 'Pay Cut',
            incentiveForDriver: 0,
            salaryAfterIncentive: round(safeDriverBata),
            paycut,
            salaryAfterPaycut: round(safeDriverBata + paycut),
            netAdjustment: paycut
        };
    }

    return {
        idealMileage: round(safeIdealMileage, 3),
        mileageDifference,
        adjustmentType: null,
        incentiveForDriver: 0,
        salaryAfterIncentive: round(safeDriverBata),
        paycut: 0,
        salaryAfterPaycut: round(safeDriverBata),
        netAdjustment: 0
    };
};
