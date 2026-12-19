const pool = require('../config/database');
const {
    calculateAcknowledgementMetrics,
    calculateIncentiveAveragePercentage,
    round
} = require('../utils/acknowledgementCalculations');

const statuses = new Set(['Acknowledged', 'Clotted', 'Pending']);
const nearlyEqual = (a, b, eps = 0.01) => Math.abs(a - b) < eps;
const buildAcknowledgementNumber = (invoiceNumber = '') =>
    `ACK${String(invoiceNumber).replace(/\s+/g, '')}`;
const today = () => new Date().toISOString().split('T')[0];
const isBlank = (value) => value === null || value === undefined || String(value).trim() === '';
const toDateOnly = (value) => {
    if (!value) return today();
    if (typeof value === 'string') return value.split('T')[0];
    return new Date(value).toISOString().split('T')[0];
};
const parseAcknowledgementExpenses = (input = {}, defaults = {}) => {
    const fields = [
        'tarpaulin',
        'city_tax',
        'maintenance',
        'parking_charges',
        'expenditure_1',
        'expenditure_2',
        'expenditure_3',
        'clotted_deduction'
    ];
    const values = {};

    for (const field of fields) {
        const rawValue = input[field] ?? defaults[field] ?? 0;
        const value = isBlank(rawValue) ? 0 : Number(rawValue);
        const label = field.replace(/_/g, ' ');
        if (!Number.isFinite(value)) return { error: `${label} must be a valid amount` };
        if (field === 'clotted_deduction' ? value > 0 : value < 0) {
            return { error: field === 'clotted_deduction'
                ? 'Clotted Deduction must be zero or a negative amount'
                : `${label} cannot be negative` };
        }
        values[field] = Number(value.toFixed(2));
    }

    return { values };
};

const parseRunMetrics = (source, last_odometer, current_odometer) => {
    const hasLastOdometer = !isBlank(last_odometer);
    const hasCurrentOdometer = !isBlank(current_odometer);
    if (hasLastOdometer !== hasCurrentOdometer) {
        return { error: 'Both last_odometer and current_odometer are required together' };
    }

    let parsedLastOdometer = null;
    let parsedCurrentOdometer = null;
    let runKms = null;
    let mileage = null;

    if (hasLastOdometer && hasCurrentOdometer) {
        parsedLastOdometer = Number(last_odometer);
        parsedCurrentOdometer = Number(current_odometer);
        if (!Number.isFinite(parsedLastOdometer) || !Number.isFinite(parsedCurrentOdometer)) {
            return { error: 'Odometer values must be valid numbers' };
        }
        if (parsedLastOdometer < 0 || parsedCurrentOdometer < 0) {
            return { error: 'Odometer values cannot be negative' };
        }
        if (parsedCurrentOdometer < parsedLastOdometer) {
            return { error: 'Current odometer must be greater than or equal to last odometer' };
        }

        const parsedFuelLitre = Number(source.fuel_litre) || 0;
        runKms = Number((parsedCurrentOdometer - parsedLastOdometer).toFixed(3));
        mileage = Number((parsedFuelLitre > 0 ? (runKms / parsedFuelLitre) : 0).toFixed(3));
    }

    return { parsedLastOdometer, parsedCurrentOdometer, runKms, mileage };
};

const getPreviousNetAdjustment = async (client, vehicleNumber, voucherDate, acknowledgementId = null) => {
    const result = await client.query(
        `SELECT COALESCE(a.net_adjustment, 0)::DECIMAL(12,2) AS net_adjustment
         FROM acknowledgements a
         JOIN loading_advances la ON la.id = a.loading_advance_id
         WHERE la.vehicle_registration_number = $1
           AND la.voucher_datetime < $2
           AND ($3::INTEGER IS NULL OR a.id <> $3)
         ORDER BY la.voucher_datetime DESC, a.id DESC
         LIMIT 1`,
        [vehicleNumber, voucherDate, acknowledgementId]
    );

    return Number(result.rows[0]?.net_adjustment || 0);
};

const getIncentiveTotals = async (client, acknowledgementId = null) => {
    const result = await client.query(
        `SELECT
            COALESCE(SUM(a.incentive_for_driver), 0)::DECIMAL(12,2) AS total_incentives,
            COALESCE(SUM(la.driver_bata), 0)::DECIMAL(12,2) AS total_driver_bata
         FROM acknowledgements a
         JOIN loading_advances la ON la.id = a.loading_advance_id
         WHERE ($1::INTEGER IS NULL OR a.id <> $1)`,
        [acknowledgementId]
    );

    return {
        totalIncentives: Number(result.rows[0]?.total_incentives || 0),
        totalDriverBata: Number(result.rows[0]?.total_driver_bata || 0)
    };
};

const buildIncentiveMetrics = async (client, source, runMetrics, acknowledgementId = null, clottedAmount = 0) => {
    if (runMetrics.runKms === null || runMetrics.mileage === null) {
        return { error: 'Last and current odometer are required to calculate acknowledgement incentive or pay cut' };
    }

    const fuelLitre = Number(source.fuel_litre);
    const fuelRate = Number(source.fuel_rate);
    const fuelAmount = Number(source.fuel_amount);
    const driverBata = Number(source.driver_bata);
    const idealMileage = Number(source.ideal_mileage);

    if (!Number.isFinite(idealMileage) || idealMileage <= 0) {
        return { error: 'Selected vehicle must have an Ideal Mileage greater than 0' };
    }
    if (!Number.isFinite(fuelLitre) || fuelLitre <= 0 || !Number.isFinite(fuelRate) || fuelRate <= 0 || !Number.isFinite(fuelAmount)) {
        return { error: 'Voucher fuel litre, fuel price, and fuel amount are required to calculate acknowledgement incentive or pay cut' };
    }
    if (!Number.isFinite(driverBata) || driverBata < 0) {
        return { error: 'Voucher Driver Bata must be a valid non-negative amount' };
    }

    let metrics;
    try {
        metrics = calculateAcknowledgementMetrics({
            runKms: runMetrics.runKms,
            mileage: runMetrics.mileage,
            idealMileage,
            fuelPriceOnVoucherDate: fuelRate,
            fuelAmount,
            driverBata,
            clottedAmount
        });
    } catch (error) {
        return { error: error.message };
    }

    const [previousNetAdjustment, totals] = await Promise.all([
        getPreviousNetAdjustment(client, source.vehicle_registration_number, source.voucher_datetime, acknowledgementId),
        getIncentiveTotals(client, acknowledgementId)
    ]);

    return {
        ...metrics,
        previousNetAdjustment: round(previousNetAdjustment),
        incentiveDifference: round(metrics.netAdjustment - previousNetAdjustment),
        incentiveAveragePercentage: calculateIncentiveAveragePercentage({
            totalIncentives: totals.totalIncentives + metrics.incentiveForDriver,
            totalDriverBata: totals.totalDriverBata + driverBata
        })
    };
};

const resolveOwnVehicleSummary = async (client, source, input = {}) => {
    if (String(source.owner_type || '').trim().toLowerCase() !== 'own') {
        return {
            source,
            details: {
                pump_name: null, fuel_litre: null, fuel_rate: null, fuel_amount: null,
                driver_name: null, driver_id: null, driver_loading_advance: null, tds: null
            }
        };
    }

    const pumpName = String(isBlank(input.pump_name) ? source.pump_name || '' : input.pump_name).trim();
    if (!pumpName) return { error: 'Pump Name is required for own vehicles' };

    const pumpRes = await client.query('SELECT rate FROM pumps WHERE pump_name = $1', [pumpName]);
    if (pumpRes.rows.length === 0) return { error: 'Invalid pump selection' };

    const fuelLitreValue = isBlank(input.fuel_litre) ? source.fuel_litre : input.fuel_litre;
    const fuelLitre = Number(fuelLitreValue);
    if (!Number.isFinite(fuelLitre) || fuelLitre <= 0) return { error: 'Fuel Litre must be greater than 0 for own vehicles' };

    const requestedRate = isBlank(input.fuel_rate) ? Number(source.fuel_rate) : Number(input.fuel_rate);
    const fuelRate = Number.isFinite(requestedRate) && requestedRate > 0
        ? requestedRate
        : Number(pumpRes.rows[0].rate);
    if (!Number.isFinite(fuelRate) || fuelRate <= 0) return { error: 'Fuel Rate must be greater than 0 for own vehicles' };

    const driverIdValue = source.driver_id;
    let driverRes;
    if (!isBlank(driverIdValue)) {
        const driverId = Number(driverIdValue);
        if (!Number.isInteger(driverId) || driverId <= 0) return { error: 'Invalid active driver selection' };
        driverRes = await client.query(
            'SELECT id, driver_name FROM drivers WHERE id = $1 AND driver_status = TRUE',
            [driverId]
        );
    } else {
        const driverName = String(source.driver_name || '').trim();
        if (!driverName) return { error: 'Driver Name is required for own vehicles' };
        driverRes = await client.query(
            'SELECT id, driver_name FROM drivers WHERE driver_name = $1 AND driver_status = TRUE ORDER BY id',
            [driverName]
        );
        if (driverRes.rows.length > 1) return { error: 'Driver name is ambiguous; select a unique driver' };
    }
    if (driverRes.rows.length === 0) return { error: 'Invalid active driver selection' };

    if (isBlank(source.driver_loading_advance)) {
        return { error: 'Driver Loading Advance must be entered in Loading Advance' };
    }
    const driverLoadingAdvance = Number(source.driver_loading_advance);
    if (!Number.isFinite(driverLoadingAdvance) || driverLoadingAdvance < 0) {
        return { error: 'Driver Loading Advance must be a valid non-negative amount' };
    }

    const tds = isBlank(source.tds) ? 0 : Number(source.tds);
    if (!Number.isFinite(tds) || tds < 0) return { error: 'TDS must be a valid non-negative amount' };

    const details = {
        pump_name: pumpName,
        fuel_litre: fuelLitre,
        fuel_rate: fuelRate,
        fuel_amount: fuelLitre * fuelRate,
        driver_id: driverRes.rows[0].id,
        driver_name: driverRes.rows[0].driver_name,
        driver_loading_advance: driverLoadingAdvance,
        tds
    };

    return {
        source: { ...source, ...details },
        details
    };
};

const loadAcknowledgementDetail = async (db, id) => {
    const ackRes = await db.query(
        `SELECT a.id, a.loading_advance_id, a.voucher_number, a.voucher_status, a.voucher_pending_amount,
                a.last_odometer, a.current_odometer, a.run_kms, a.mileage,
                COALESCE(a.ideal_mileage, v.ideal_mileage) AS ideal_mileage,
                a.mileage_difference, a.adjustment_type, a.incentive_for_driver,
                a.salary_after_incentive, a.paycut, a.salary_after_paycut, a.net_adjustment,
                a.previous_net_adjustment, a.incentive_difference, a.incentive_average_percentage,
                a.tarpaulin, a.city_tax, a.maintenance, a.parking_charges,
                a.expenditure_1, a.expenditure_2, a.expenditure_3, a.clotted_deduction,
                a.created_at, a.updated_at, la.vehicle_registration_number, la.voucher_datetime,
                la.invoice_date, la.owner_type, la.product_name,
                COALESCE(a.pump_name, la.pump_name) AS pump_name,
                COALESCE(a.fuel_litre, la.fuel_litre) AS fuel_litre,
                COALESCE(a.fuel_rate, la.fuel_rate) AS fuel_rate,
                COALESCE(a.fuel_amount, la.fuel_amount) AS fuel_amount,
                la.driver_bata, la.unloading
         FROM acknowledgements a
         JOIN loading_advances la ON la.id = a.loading_advance_id
         LEFT JOIN vehicles v ON v.vehicle_no = la.vehicle_registration_number
         WHERE a.id = $1`,
        [id]
    );
    if (ackRes.rows.length === 0) return null;

    const invoiceRes = await db.query(
        `SELECT id, loading_advance_invoice_id, invoice_number, dealer_name, to_place, quantity, ifa_amount,
                status, returned_amount, clotted_nos, acknowledgement_number, acknowledgement_date
         FROM acknowledgement_invoices
         WHERE acknowledgement_id = $1
         ORDER BY id`,
        [id]
    );

    return { ...ackRes.rows[0], invoices: invoiceRes.rows };
};

const buildAcknowledgementRows = async (client, loadingAdvanceId, items, existingRowsByInvoiceId = new Map()) => {
    if (!Array.isArray(items) || items.length === 0) {
        return { error: 'At least one invoice is required' };
    }

    const invRes = await client.query(
        `SELECT lai.id, lai.invoice_number, lai.dealer_name, lai.to_place, lai.quantity, lai.ifa_amount,
                COALESCE(p.clotted_price, 0) AS clotted_price
         FROM loading_advance_invoices lai
         JOIN loading_advances la ON la.id = lai.loading_advance_id
         LEFT JOIN products p ON LOWER(TRIM(p.product_name)) = LOWER(TRIM(la.product_name))
         WHERE lai.loading_advance_id = $1
         ORDER BY lai.id`,
        [loadingAdvanceId]
    );
    if (invRes.rows.length === 0) return { error: 'No invoices found for this voucher' };

    const invMap = new Map(invRes.rows.map(r => [String(r.id), r]));
    const seen = new Set();
    const rows = [];

    for (const item of items) {
        const invId = String(item.loading_advance_invoice_id || item.invoice_id || '');
        const status = item.status;
        const clottedNos = status === 'Clotted' ? Number(item.clotted_nos || 0) : 0;
        const returned = status === 'Clotted'
            ? clottedNos * Number(invRes.rows.find(r => String(r.id) === invId)?.clotted_price || 0)
            : Number(item.returned_amount || 0);
        if (!invMap.has(invId)) return { error: 'Invalid invoice selection' };
        if (seen.has(invId)) return { error: 'Duplicate invoice selection' };
        if (!statuses.has(status)) return { error: 'Invalid acknowledgement status' };

        const inv = invMap.get(invId);
        const ifa = Number(inv.ifa_amount || 0);
        if (status === 'Acknowledged' && !nearlyEqual(returned, ifa)) {
            return { error: `Returned amount must equal IFA for invoice ${inv.invoice_number}` };
        }
        if (status === 'Clotted') {
            if (!Number.isFinite(clottedNos) || clottedNos <= 0) {
                return { error: `Clotted nos must be greater than 0 for invoice ${inv.invoice_number}` };
            }
            if (returned < 0 || returned >= ifa) {
                return { error: `Clotted amount must be less than IFA for invoice ${inv.invoice_number}` };
            }
        }
        if (status === 'Pending' && returned !== 0) {
            return { error: `Returned amount must be 0 for invoice ${inv.invoice_number}` };
        }

        const existing = existingRowsByInvoiceId.get(invId);
        const existingReturned = Number(existing?.returned_amount || 0);
        const existingClottedNos = Number(existing?.clotted_nos || 0);
        const changed = !existing || existing.status !== status || !nearlyEqual(existingReturned, returned)
            || (status === 'Clotted' && !nearlyEqual(existingClottedNos, clottedNos, 0.001));

        rows.push({
            ...inv,
            status,
            returned_amount: returned,
            clotted_nos: clottedNos,
            acknowledgement_number: existing?.acknowledgement_number || buildAcknowledgementNumber(inv.invoice_number),
            acknowledgement_date: changed ? today() : toDateOnly(existing.acknowledgement_date)
        });
        seen.add(invId);
    }

    if (seen.size !== invMap.size) return { error: 'All invoices must be acknowledged' };

    const totalIfa = rows.reduce((sum, row) => sum + (Number(row.ifa_amount) || 0), 0);
    const totalReturned = rows.reduce((sum, row) => sum + (Number(row.returned_amount) || 0), 0);
    const clottedAmount = rows.reduce((sum, row) => sum + (row.status === 'Clotted' ? Number(row.returned_amount) : 0), 0);
    const voucherPendingAmount = Number((totalIfa - totalReturned).toFixed(2));
    if (voucherPendingAmount < 0) return { error: 'Total returned exceeds total IFA' };
    const isVoucherAcknowledged = rows.every(row => row.status === 'Acknowledged');

    return {
        rows,
        voucherPendingAmount,
        clottedAmount,
        voucherStatus: isVoucherAcknowledged ? 'Ready for Settlement' : 'Pending'
    };
};

const isAcknowledgementLinkedToSettlement = async (client, id) => {
    const result = await client.query(
        `SELECT EXISTS (
            SELECT 1 FROM dedicated_market_settlement_vouchers WHERE acknowledgement_id = $1
            UNION ALL
            SELECT 1 FROM own_vehicle_settlement_vouchers WHERE acknowledgement_id = $1
        ) AS linked`,
        [id]
    );
    return !!result.rows[0]?.linked;
};

const getAllAcknowledgements = async (req, res, next) => {
    try {
        const result = await pool.query(
            `SELECT a.id, a.loading_advance_id, a.voucher_number, a.voucher_status, a.voucher_pending_amount,
                    a.last_odometer, a.current_odometer, a.run_kms, a.mileage, a.created_at,
                    la.vehicle_registration_number, la.voucher_datetime, la.invoice_date,
                    COALESCE(
                        (
                            SELECT string_agg(ai.invoice_number, ', ' ORDER BY ai.invoice_number)
                            FROM acknowledgement_invoices ai
                            WHERE ai.acknowledgement_id = a.id
                                AND ai.status IN ('Pending', 'Clotted')
                        ),
                        ''
                    ) AS pending_clotted_invoice_numbers
             FROM acknowledgements a
             JOIN loading_advances la ON la.id = a.loading_advance_id
             ORDER BY a.created_at DESC`
        );
        res.status(200).json({ success: true, data: result.rows });
    } catch (error) { next(error); }
};

const getAcknowledgementById = async (req, res, next) => {
    try {
        const detail = await loadAcknowledgementDetail(pool, req.params.id);
        if (!detail) return res.status(404).json({ success: false, message: 'Acknowledgement not found' });
        res.status(200).json({ success: true, data: detail });
    } catch (error) { next(error); }
};

const createAcknowledgement = async (req, res, next) => {
    const client = await pool.connect();
    let inTx = false;
    try {
        const {
            loading_advance_id, items = [], last_odometer, current_odometer,
            pump_name, fuel_litre, fuel_rate,
            tarpaulin, city_tax, maintenance, parking_charges,
            expenditure_1, expenditure_2, expenditure_3, clotted_deduction
        } = req.body;
        if (!loading_advance_id) return res.status(400).json({ success: false, message: 'loading_advance_id is required' });

        const laRes = await client.query(
            `SELECT la.id, la.voucher_number, la.vehicle_registration_number, la.voucher_datetime,
                    la.owner_type, la.pump_name, la.fuel_litre, la.fuel_rate, la.fuel_amount,
                    la.driver_name, la.driver_id, la.driver_loading_advance, la.tds,
                    la.driver_bata, la.unloading, la.tarpaulin, la.city_tax, la.maintenance, v.ideal_mileage
             FROM loading_advances la
             LEFT JOIN vehicles v ON v.vehicle_no = la.vehicle_registration_number
             WHERE la.id = $1`,
            [loading_advance_id]
        );
        if (laRes.rows.length === 0) return res.status(400).json({ success: false, message: 'Invalid voucher selection' });
        const expenses = parseAcknowledgementExpenses({
            tarpaulin, city_tax, maintenance, parking_charges,
            expenditure_1, expenditure_2, expenditure_3, clotted_deduction
        }, laRes.rows[0]);
        if (expenses.error) return res.status(400).json({ success: false, message: expenses.error });
        const exists = await client.query('SELECT 1 FROM acknowledgements WHERE loading_advance_id = $1', [loading_advance_id]);
        if (exists.rows.length) return res.status(400).json({ success: false, message: 'Acknowledgement already exists for this voucher' });
        const vehicleSummary = await resolveOwnVehicleSummary(client, laRes.rows[0], {
            pump_name, fuel_litre, fuel_rate
        });
        if (vehicleSummary.error) return res.status(400).json({ success: false, message: vehicleSummary.error });

        const metrics = parseRunMetrics(vehicleSummary.source, last_odometer, current_odometer);
        if (metrics.error) return res.status(400).json({ success: false, message: metrics.error });

        const built = await buildAcknowledgementRows(client, loading_advance_id, items);
        if (built.error) return res.status(400).json({ success: false, message: built.error });
        const incentiveMetrics = await buildIncentiveMetrics(client, vehicleSummary.source, metrics, null, built.clottedAmount);
        if (incentiveMetrics.error) return res.status(400).json({ success: false, message: incentiveMetrics.error });

        await client.query('BEGIN');
        inTx = true;
        const ackRes = await client.query(
            `INSERT INTO acknowledgements
                (loading_advance_id, voucher_number, voucher_status, voucher_pending_amount, last_odometer, current_odometer,
                 run_kms, mileage, ideal_mileage, mileage_difference, adjustment_type, incentive_for_driver,
                 salary_after_incentive, paycut, salary_after_paycut, net_adjustment, previous_net_adjustment,
                 incentive_difference, incentive_average_percentage, pump_name, fuel_litre, fuel_rate, fuel_amount,
                 tarpaulin, city_tax, maintenance,
                 parking_charges, expenditure_1, expenditure_2, expenditure_3, clotted_deduction)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31) RETURNING *`,
            [
                loading_advance_id,
                laRes.rows[0].voucher_number,
                built.voucherStatus,
                built.voucherPendingAmount,
                metrics.parsedLastOdometer,
                metrics.parsedCurrentOdometer,
                metrics.runKms,
                metrics.mileage,
                incentiveMetrics.idealMileage,
                incentiveMetrics.mileageDifference,
                incentiveMetrics.adjustmentType,
                incentiveMetrics.incentiveForDriver,
                incentiveMetrics.salaryAfterIncentive,
                incentiveMetrics.paycut,
                incentiveMetrics.salaryAfterPaycut,
                incentiveMetrics.netAdjustment,
                incentiveMetrics.previousNetAdjustment,
                incentiveMetrics.incentiveDifference,
                incentiveMetrics.incentiveAveragePercentage,
                vehicleSummary.details.pump_name,
                vehicleSummary.details.fuel_litre,
                vehicleSummary.details.fuel_rate,
                vehicleSummary.details.fuel_amount,
                expenses.values.tarpaulin,
                expenses.values.city_tax,
                expenses.values.maintenance,
                expenses.values.parking_charges,
                expenses.values.expenditure_1,
                expenses.values.expenditure_2,
                expenses.values.expenditure_3,
                expenses.values.clotted_deduction
            ]
        );
        const ackId = ackRes.rows[0].id;
        const insert = `INSERT INTO acknowledgement_invoices
            (acknowledgement_id, loading_advance_invoice_id, invoice_number, dealer_name, to_place, quantity, ifa_amount, status, returned_amount, clotted_nos, acknowledgement_number, acknowledgement_date)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`;
        for (const row of built.rows) {
            await client.query(insert, [
                ackId, row.id, row.invoice_number, row.dealer_name, row.to_place, row.quantity, row.ifa_amount,
                row.status, row.returned_amount, row.clotted_nos, row.acknowledgement_number, row.acknowledgement_date
            ]);
        }
        await client.query('COMMIT');
        res.status(201).json({ success: true, data: ackRes.rows[0] });
    } catch (error) {
        if (inTx) await client.query('ROLLBACK');
        next(error);
    } finally { client.release(); }
};

const updateAcknowledgement = async (req, res, next) => {
    const client = await pool.connect();
    let inTx = false;
    try {
        const id = Number(req.params.id);
        const {
            items = [], last_odometer, current_odometer, loading_advance_id,
            pump_name, fuel_litre, fuel_rate,
            tarpaulin, city_tax, maintenance, parking_charges,
            expenditure_1, expenditure_2, expenditure_3, clotted_deduction
        } = req.body;
        if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ success: false, message: 'Invalid acknowledgement id' });

        const ackRes = await client.query(
            `SELECT a.*, la.vehicle_registration_number, la.voucher_datetime, la.owner_type,
                    la.pump_name AS loading_pump_name, la.fuel_litre AS loading_fuel_litre,
                    la.fuel_rate AS loading_fuel_rate, la.fuel_amount AS loading_fuel_amount,
                    la.driver_name AS loading_driver_name, la.driver_id AS loading_driver_id,
                    la.driver_loading_advance AS loading_driver_loading_advance, la.tds AS loading_tds,
                    la.driver_bata, la.unloading,
                    la.tarpaulin AS loading_tarpaulin, la.city_tax AS loading_city_tax,
                    la.maintenance AS loading_maintenance, v.ideal_mileage
             FROM acknowledgements a
             JOIN loading_advances la ON la.id = a.loading_advance_id
             LEFT JOIN vehicles v ON v.vehicle_no = la.vehicle_registration_number
             WHERE a.id = $1`,
            [id]
        );
        if (ackRes.rows.length === 0) return res.status(404).json({ success: false, message: 'Acknowledgement not found' });
        const acknowledgement = ackRes.rows[0];
        const expenses = parseAcknowledgementExpenses({
            tarpaulin, city_tax, maintenance, parking_charges,
            expenditure_1, expenditure_2, expenditure_3, clotted_deduction
        }, {
            tarpaulin: acknowledgement.tarpaulin ?? acknowledgement.loading_tarpaulin,
            city_tax: acknowledgement.city_tax ?? acknowledgement.loading_city_tax,
            maintenance: acknowledgement.maintenance ?? acknowledgement.loading_maintenance,
            parking_charges: acknowledgement.parking_charges,
            expenditure_1: acknowledgement.expenditure_1,
            expenditure_2: acknowledgement.expenditure_2,
            expenditure_3: acknowledgement.expenditure_3,
            clotted_deduction: acknowledgement.clotted_deduction
        });
        if (expenses.error) return res.status(400).json({ success: false, message: expenses.error });
        const source = {
            ...acknowledgement,
            pump_name: acknowledgement.pump_name ?? acknowledgement.loading_pump_name,
            fuel_litre: acknowledgement.fuel_litre ?? acknowledgement.loading_fuel_litre,
            fuel_rate: acknowledgement.fuel_rate ?? acknowledgement.loading_fuel_rate,
            fuel_amount: acknowledgement.fuel_amount ?? acknowledgement.loading_fuel_amount,
            driver_name: acknowledgement.loading_driver_name,
            driver_id: acknowledgement.loading_driver_id,
            driver_loading_advance: acknowledgement.loading_driver_loading_advance,
            tds: acknowledgement.loading_tds
        };

        if (loading_advance_id && Number(loading_advance_id) !== Number(acknowledgement.loading_advance_id)) {
            return res.status(400).json({ success: false, message: 'Voucher cannot be changed while editing acknowledgement' });
        }
        if (await isAcknowledgementLinkedToSettlement(client, id)) {
            return res.status(400).json({ success: false, message: 'Cannot edit acknowledgement after it is linked to a settlement' });
        }

        const vehicleSummary = await resolveOwnVehicleSummary(client, source, {
            pump_name, fuel_litre, fuel_rate
        });
        if (vehicleSummary.error) return res.status(400).json({ success: false, message: vehicleSummary.error });

        const metrics = parseRunMetrics(vehicleSummary.source, last_odometer, current_odometer);
        if (metrics.error) return res.status(400).json({ success: false, message: metrics.error });

        const existingRows = await client.query(
            'SELECT loading_advance_invoice_id, status, returned_amount, clotted_nos, acknowledgement_number, acknowledgement_date FROM acknowledgement_invoices WHERE acknowledgement_id = $1',
            [id]
        );
        const existingRowsByInvoiceId = new Map(existingRows.rows.map(row => [String(row.loading_advance_invoice_id), row]));

        const built = await buildAcknowledgementRows(client, acknowledgement.loading_advance_id, items, existingRowsByInvoiceId);
        if (built.error) return res.status(400).json({ success: false, message: built.error });
        const incentiveMetrics = await buildIncentiveMetrics(client, vehicleSummary.source, metrics, id, built.clottedAmount);
        if (incentiveMetrics.error) return res.status(400).json({ success: false, message: incentiveMetrics.error });

        await client.query('BEGIN');
        inTx = true;
        const updatedAck = await client.query(
            `UPDATE acknowledgements
             SET voucher_status = $2,
                 voucher_pending_amount = $3,
                 last_odometer = $4,
                 current_odometer = $5,
                 run_kms = $6,
                 mileage = $7,
                 ideal_mileage = $8,
                 mileage_difference = $9,
                 adjustment_type = $10,
                 incentive_for_driver = $11,
                 salary_after_incentive = $12,
                 paycut = $13,
                 salary_after_paycut = $14,
                 net_adjustment = $15,
                 previous_net_adjustment = $16,
                 incentive_difference = $17,
                 incentive_average_percentage = $18,
                 pump_name = $19,
                 fuel_litre = $20,
                 fuel_rate = $21,
                 fuel_amount = $22,
                 tarpaulin = $23,
                 city_tax = $24,
                 maintenance = $25,
                 parking_charges = $26,
                 expenditure_1 = $27,
                 expenditure_2 = $28,
                 expenditure_3 = $29,
                 clotted_deduction = $30,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1
             RETURNING *`,
            [
                id,
                built.voucherStatus,
                built.voucherPendingAmount,
                metrics.parsedLastOdometer,
                metrics.parsedCurrentOdometer,
                metrics.runKms,
                metrics.mileage,
                incentiveMetrics.idealMileage,
                incentiveMetrics.mileageDifference,
                incentiveMetrics.adjustmentType,
                incentiveMetrics.incentiveForDriver,
                incentiveMetrics.salaryAfterIncentive,
                incentiveMetrics.paycut,
                incentiveMetrics.salaryAfterPaycut,
                incentiveMetrics.netAdjustment,
                incentiveMetrics.previousNetAdjustment,
                incentiveMetrics.incentiveDifference,
                incentiveMetrics.incentiveAveragePercentage,
                vehicleSummary.details.pump_name,
                vehicleSummary.details.fuel_litre,
                vehicleSummary.details.fuel_rate,
                vehicleSummary.details.fuel_amount,
                expenses.values.tarpaulin,
                expenses.values.city_tax,
                expenses.values.maintenance,
                expenses.values.parking_charges,
                expenses.values.expenditure_1,
                expenses.values.expenditure_2,
                expenses.values.expenditure_3,
                expenses.values.clotted_deduction
            ]
        );

        const updateInvoice = `UPDATE acknowledgement_invoices
            SET status = $3,
                returned_amount = $4,
                clotted_nos = $5,
                acknowledgement_number = $6,
                acknowledgement_date = $7
            WHERE acknowledgement_id = $1
              AND loading_advance_invoice_id = $2`;
        const insertInvoice = `INSERT INTO acknowledgement_invoices
            (acknowledgement_id, loading_advance_invoice_id, invoice_number, dealer_name, to_place, quantity, ifa_amount, status, returned_amount, clotted_nos, acknowledgement_number, acknowledgement_date)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`;

        for (const row of built.rows) {
            const result = await client.query(updateInvoice, [
                id,
                row.id,
                row.status,
                row.returned_amount,
                row.clotted_nos,
                row.acknowledgement_number,
                row.acknowledgement_date
            ]);
            if (result.rowCount === 0) {
                await client.query(insertInvoice, [
                    id, row.id, row.invoice_number, row.dealer_name, row.to_place, row.quantity, row.ifa_amount,
                    row.status, row.returned_amount, row.clotted_nos, row.acknowledgement_number, row.acknowledgement_date
                ]);
            }
        }

        await client.query('COMMIT');
        res.status(200).json({ success: true, data: updatedAck.rows[0] });
    } catch (error) {
        if (inTx) await client.query('ROLLBACK');
        next(error);
    } finally { client.release(); }
};

module.exports = { getAllAcknowledgements, getAcknowledgementById, createAcknowledgement, updateAcknowledgement };
