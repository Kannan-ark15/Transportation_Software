import React, { useEffect, useMemo, useState } from 'react';
import { acknowledgementAPI, loadingAdvanceAPI, pumpAPI, productAPI } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DialogStepControls } from '@/components/ui/dialog-steps';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import AcknowledgementTable from './AcknowledgementTable';
import { calculateAcknowledgementMetrics } from '../lib/acknowledgementCalculations';

const buildAcknowledgementNumber = (invoiceNumber = '') =>
    `ACK${String(invoiceNumber).replace(/\s+/g, '')}`;
const getSystemDate = () => new Date().toISOString().split('T')[0];
const isBlank = (value) => value === null || value === undefined || String(value).trim() === '';
const toDateInput = (value) => {
    if (!value) return getSystemDate();
    return String(value).split('T')[0];
};
const formatDecimal = (value, decimals = 2) => value === null || value === undefined || value === ''
    ? ''
    : Number(value).toFixed(decimals);

const emptyRunMetrics = { last_odometer: '', current_odometer: '' };
const emptyAcknowledgementExpenses = {
    tarpaulin: '0',
    city_tax: '0',
    maintenance: '0',
    parking_charges: '0',
    expenditure_1: '0',
    expenditure_2: '0',
    expenditure_3: '0',
    clotted_deduction: '0'
};

const Acknowledgement = () => {
    const [loading, setLoading] = useState(true), [advances, setAdvances] = useState([]), [pumps, setPumps] = useState([]), [products, setProducts] = useState([]);
    const [voucherId, setVoucherId] = useState(''), [voucherInfo, setVoucherInfo] = useState(null), [invoices, setInvoices] = useState([]);
    const [runMetrics, setRunMetrics] = useState(emptyRunMetrics);
    const [ownFuelDetails, setOwnFuelDetails] = useState({ pump_name: '', fuel_litre: '', fuel_rate: '' });
    const [acknowledgementExpenses, setAcknowledgementExpenses] = useState(emptyAcknowledgementExpenses);
    const [modalOpen, setModalOpen] = useState(false), [modalMode, setModalMode] = useState('add'), [editingAckId, setEditingAckId] = useState(null);
    const [modalStep, setModalStep] = useState(0), [invoicePage, setInvoicePage] = useState(0);
    const [detailLoading, setDetailLoading] = useState(false), [submitting, setSubmitting] = useState(false), [error, setError] = useState(''), [loadError, setLoadError] = useState(''), [success, setSuccess] = useState(''), [refreshKey, setRefreshKey] = useState(0);

    useEffect(() => {
        const load = async () => {
            try {
                setLoading(true);
                const advancesRes = await loadingAdvanceAPI.getAll();
                if (advancesRes.success) setAdvances(advancesRes.data);
                const pumpsRes = await pumpAPI.getAll();
                if (pumpsRes.success) setPumps(pumpsRes.data);
                const productsRes = await productAPI.getAll();
                if (productsRes.success) setProducts(productsRes.data);
            } catch (err) {
                setLoadError(err.response?.data?.message || 'Failed to load acknowledgement data');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);
    const totalIfa = useMemo(() => invoices.reduce((s, i) => s + (Number(i.ifa_amount) || 0), 0), [invoices]);
    const voucherStatus = invoices.length && invoices.every(i => i.status === 'Acknowledged')
        ? 'Ready for Settlement'
        : 'Pending';
    const isOwnVehicle = String(voucherInfo?.owner_type || '').trim().toLowerCase() === 'own';
    const fuelLitre = Number((isOwnVehicle ? ownFuelDetails.fuel_litre : voucherInfo?.fuel_litre) || 0);
    const hasLastOdometer = !isBlank(runMetrics.last_odometer);
    const hasCurrentOdometer = !isBlank(runMetrics.current_odometer);
    const parsedLastOdometer = hasLastOdometer ? Number(runMetrics.last_odometer) : null;
    const parsedCurrentOdometer = hasCurrentOdometer ? Number(runMetrics.current_odometer) : null;
    const runKms = hasLastOdometer && hasCurrentOdometer && Number.isFinite(parsedLastOdometer) && Number.isFinite(parsedCurrentOdometer)
        ? parsedCurrentOdometer - parsedLastOdometer
        : null;
    const mileage = runKms === null ? null : (fuelLitre > 0 ? runKms / fuelLitre : 0);
    const idealMileage = Number(voucherInfo?.ideal_mileage);
    const fuelRate = Number((isOwnVehicle ? ownFuelDetails.fuel_rate : voucherInfo?.fuel_rate) || 0);
    const fuelAmount = isOwnVehicle
        ? fuelLitre * fuelRate
        : Number(voucherInfo?.fuel_amount);
    const driverBata = Number(voucherInfo?.driver_bata);
    const clottedPrice = useMemo(() => {
        const productName = String(voucherInfo?.product_name || '').trim().toLowerCase();
        const product = products.find(p => String(p.product_name || '').trim().toLowerCase() === productName);
        return Number(product?.clotted_price || 0);
    }, [products, voucherInfo?.product_name]);
    const clottedAmount = useMemo(() => invoices.reduce((sum, inv) => {
        return inv.status === 'Clotted'
            ? sum + ((Number(inv.clotted_nos) || 0) * clottedPrice)
            : sum;
    }, 0), [invoices, clottedPrice]);
    const pendingAmount = totalIfa - invoices.reduce((sum, inv) => {
        if (inv.status === 'Acknowledged') return sum + (Number(inv.returned_amount) || 0);
        if (inv.status === 'Clotted') return sum + ((Number(inv.clotted_nos) || 0) * clottedPrice);
        return sum;
    }, 0);
    const acknowledgementMetrics = useMemo(() => calculateAcknowledgementMetrics({
        runKms,
        mileage,
        idealMileage,
        fuelPriceOnVoucherDate: fuelRate,
        fuelAmount,
        driverBata,
        clottedAmount
    }), [runKms, mileage, idealMileage, fuelRate, fuelAmount, driverBata, clottedAmount]);

    const resetForm = () => {
        setModalStep(0);
        setInvoicePage(0);
        setVoucherId('');
        setVoucherInfo(null);
        setInvoices([]);
        setRunMetrics(emptyRunMetrics);
        setOwnFuelDetails({ pump_name: '', fuel_litre: '', fuel_rate: '' });
        setAcknowledgementExpenses(emptyAcknowledgementExpenses);
        setModalMode('add');
        setEditingAckId(null);
        setError('');
        setSuccess('');
    };

    const openAddModal = () => {
        resetForm();
        setModalOpen(true);
    };

    const hydrateDetail = (detail) => {
        setVoucherId(String(detail.loading_advance_id || ''));
        setVoucherInfo(detail || null);
        setRunMetrics({
            last_odometer: detail.last_odometer ?? '',
            current_odometer: detail.current_odometer ?? ''
        });
        setOwnFuelDetails({
            pump_name: detail.pump_name ?? '',
            fuel_litre: detail.fuel_litre ?? '',
            fuel_rate: detail.fuel_rate ?? ''
        });
        setAcknowledgementExpenses({
            tarpaulin: String(detail.tarpaulin ?? '0'),
            city_tax: String(detail.city_tax ?? '0'),
            maintenance: String(detail.maintenance ?? '0'),
            parking_charges: String(detail.parking_charges ?? '0'),
            expenditure_1: String(detail.expenditure_1 ?? '0'),
            expenditure_2: String(detail.expenditure_2 ?? '0'),
            expenditure_3: String(detail.expenditure_3 ?? '0'),
            clotted_deduction: String(detail.clotted_deduction ?? '0')
        });
        setInvoices((detail.invoices || []).map(inv => ({
            ...inv,
            acknowledgement_date: toDateInput(inv.acknowledgement_date),
            acknowledgement_number: inv.acknowledgement_number || buildAcknowledgementNumber(inv.invoice_number),
            returned_amount: inv.returned_amount ?? 0,
            clotted_nos: inv.clotted_nos ?? 0
        })));
    };

    const openEditModal = async (row) => {
        resetForm();
        setModalMode('edit');
        setEditingAckId(row.id);
        setModalOpen(true);
        try {
            setDetailLoading(true);
            const res = await acknowledgementAPI.getById(row.id);
            if (res.success) hydrateDetail(res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load acknowledgement details');
        } finally {
            setDetailLoading(false);
        }
    };

    const updateInvoice = (idx, patch) => setInvoices(list => list.map((inv, i) => i === idx ? { ...inv, ...patch } : inv));
    const updateAcknowledgementExpense = (field, value) => {
        setAcknowledgementExpenses(current => ({ ...current, [field]: value }));
    };
    const setStatus = (idx, status) => {
        const ifa = Number(invoices[idx]?.ifa_amount || 0);
        const returned_amount = status === 'Acknowledged' ? ifa : 0;
        updateInvoice(idx, {
            status,
            returned_amount,
            ...(status === 'Clotted' ? { clotted_nos: invoices[idx]?.clotted_nos ?? '' } : { clotted_nos: 0 })
        });
    };
    const onSelectVoucher = async (id) => {
        if (modalMode !== 'add') return;
        setInvoicePage(0);
        setVoucherId(id);
        setError('');
        setSuccess('');
        setRunMetrics(emptyRunMetrics);
        const v = advances.find(a => String(a.id) === String(id));
        setVoucherInfo(v || null);
        setOwnFuelDetails({
            pump_name: v?.pump_name || '',
            fuel_litre: Number(v?.fuel_litre) > 0 ? v.fuel_litre : '',
            fuel_rate: Number(v?.fuel_rate) > 0 ? v.fuel_rate : ''
        });
        setAcknowledgementExpenses({
            tarpaulin: String(v?.tarpaulin ?? '0'),
            city_tax: String(v?.city_tax ?? '0'),
            maintenance: String(v?.maintenance ?? '0'),
            parking_charges: '0',
            expenditure_1: '0',
            expenditure_2: '0',
            expenditure_3: '0',
            clotted_deduction: '0'
        });
        if (!id) return setInvoices([]);
        try {
            const res = await loadingAdvanceAPI.getInvoices(id);
            if (res.success) {
                const systemDate = getSystemDate();
                setInvoices(res.data.map(inv => ({
                    ...inv,
                    loading_advance_invoice_id: inv.id,
                    status: 'Pending',
                    returned_amount: 0,
                    acknowledgement_number: buildAcknowledgementNumber(inv.invoice_number),
                    acknowledgement_date: systemDate
                })));
            }
        } catch {
            setError('Failed to load invoices for the selected voucher');
            setInvoices([]);
        }
    };
    const onOwnPumpChange = (pumpName) => {
        const pump = pumps.find(p => p.pump_name === pumpName);
        setOwnFuelDetails(details => ({
            ...details,
            pump_name: pumpName,
            fuel_rate: pump?.rate ?? ''
        }));
    };
    const validate = () => {
        if (!voucherInfo) return 'Please select a voucher';
        if (!invoices.length) return 'No invoices found';
        for (const inv of invoices) {
            const ifa = Number(inv.ifa_amount || 0);
            const ret = Number(inv.returned_amount || 0);
            if (inv.status === 'Acknowledged' && Math.abs(ret - ifa) > 0.01) return `Returned amount must equal IFA for ${inv.invoice_number}`;
            if (inv.status === 'Clotted') {
                const nos = Number(inv.clotted_nos || 0);
                const clotted = nos * clottedPrice;
                if (!Number.isFinite(nos) || nos <= 0) return `Clotted nos must be greater than 0 for ${inv.invoice_number}`;
                if (clotted >= ifa) return `Clotted amount must be less than IFA for ${inv.invoice_number}`;
            }
            if (inv.status === 'Pending' && ret !== 0) return `Returned amount must be 0 for ${inv.invoice_number}`;
        }
        if (pendingAmount < 0) return 'Total returned exceeds total IFA';
        if (!hasLastOdometer || !hasCurrentOdometer) return 'Last Odometer and Current Odometer are required for incentive calculations';
        if (!Number.isFinite(parsedLastOdometer) || !Number.isFinite(parsedCurrentOdometer)) return 'Odometer values must be valid numbers';
        if (parsedLastOdometer < 0 || parsedCurrentOdometer < 0) return 'Odometer values cannot be negative';
        if (parsedCurrentOdometer < parsedLastOdometer) return 'Current Odometer must be greater than or equal to Last Odometer';
        if (!Number.isFinite(idealMileage) || idealMileage <= 0) return 'Selected vehicle must have an Ideal Mileage greater than 0';
        for (const [field, value] of Object.entries(acknowledgementExpenses)) {
            if (isBlank(value)) continue;
            const amount = Number(value);
            if (!Number.isFinite(amount)) return `${field.replace(/_/g, ' ')} must be a valid amount`;
            if (field === 'clotted_deduction' ? amount > 0 : amount < 0) {
                return field === 'clotted_deduction'
                    ? 'Clotted Deduction must be zero or a negative amount'
                    : `${field.replace(/_/g, ' ')} cannot be negative`;
            }
        }
        if (isOwnVehicle && isBlank(ownFuelDetails.pump_name)) return 'Pump Name is required for own vehicles';
        if (!Number.isFinite(fuelLitre) || fuelLitre <= 0 || !Number.isFinite(fuelRate) || fuelRate <= 0 || !Number.isFinite(fuelAmount)) {
            return 'Voucher fuel litre, fuel price, and fuel amount are required for incentive calculations';
        }
        if (!Number.isFinite(driverBata) || driverBata < 0) return 'Voucher Driver Bata must be a valid non-negative amount';
        if (!acknowledgementMetrics) return 'Unable to calculate acknowledgement incentive or pay cut';
        return '';
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const v = validate();
        if (v) {
            setError(v);
            if (/returned amount|clotted nos|clotted amount|total returned/i.test(v)) {
                setModalStep(3);
                const invoiceIndex = invoices.findIndex((invoice) => v.includes(invoice.invoice_number));
                if (invoiceIndex >= 0) setInvoicePage(invoiceIndex);
            } else if (/odometer|mileage/i.test(v)) {
                setModalStep(5);
            } else if (/fuel|pump|ideal mileage|driver bata|incentive/i.test(v)) {
                setModalStep(4);
            } else if (/parking|expenditure|deduction/i.test(v)) {
                setModalStep(2);
            } else if (/tarpaulin|city tax|maintenance/i.test(v)) {
                setModalStep(1);
            } else {
                setModalStep(0);
            }
            return;
        }
        try {
            setSubmitting(true);
            const payload = {
                loading_advance_id: voucherInfo.loading_advance_id || voucherInfo.id,
                last_odometer: hasLastOdometer ? parsedLastOdometer : null,
                current_odometer: hasCurrentOdometer ? parsedCurrentOdometer : null,
                ...acknowledgementExpenses,
                ...(isOwnVehicle ? {
                    pump_name: ownFuelDetails.pump_name,
                    fuel_litre: ownFuelDetails.fuel_litre,
                    fuel_rate: ownFuelDetails.fuel_rate
                } : {}),
                items: invoices.map(i => ({
                    loading_advance_invoice_id: i.loading_advance_invoice_id || i.id,
                    status: i.status,
                    returned_amount: i.status === 'Clotted' ? (Number(i.clotted_nos) || 0) * clottedPrice : i.returned_amount,
                    clotted_nos: i.clotted_nos
                }))
            };
            const res = modalMode === 'edit'
                ? await acknowledgementAPI.update(editingAckId, payload)
                : await acknowledgementAPI.create(payload);
            if (res.success) {
                setSuccess(`Acknowledgement ${modalMode === 'edit' ? 'updated' : 'saved'}`);
                setModalOpen(false);
                resetForm();
                setRefreshKey(k => k + 1);
            }
        } catch (err) { setError(err.response?.data?.message || 'Save failed'); }
        finally { setSubmitting(false); }
    };

    if (loading) return (<div className="flex flex-col items-center justify-center min-h-[300px] text-slate-500"><Loader2 className="h-10 w-10 animate-spin text-blue-600 mb-3" /><p className="text-base font-medium">Loading vouchers...</p></div>);
    return (
        <div className="space-y-6">
            <div className="flex justify-end"><Button onClick={openAddModal} className="bg-blue-600 hover:bg-blue-700">Add Acknowledgement</Button></div>
            {loadError && <div className="p-3 bg-red-50 text-red-600 rounded-md text-sm">{loadError}</div>}
            <Dialog open={modalOpen} onOpenChange={(open) => { setModalOpen(open); if (!open) resetForm(); }}>
                <DialogContent className="max-w-[1100px]">
                    <DialogHeader><DialogTitle>{modalMode === 'edit' ? 'Edit Acknowledgement' : 'Acknowledgement'}</DialogTitle></DialogHeader>
                    {error && <div className="p-3 bg-red-50 text-red-600 rounded-md text-sm">{error}</div>}
                    {success && <div className="p-3 bg-green-50 text-green-600 rounded-md text-sm">{success}</div>}
                    {detailLoading ? (
                        <div className="flex items-center justify-center gap-2 py-10 text-slate-500"><Loader2 className="h-5 w-5 animate-spin text-blue-600" /> Loading acknowledgement...</div>
                    ) : (
                    <form onSubmit={handleSubmit} className="space-y-3 pr-1">
                        {modalStep === 0 && <>
                        <Card className="border border-slate-100 shadow-none"><CardHeader className="pb-2 bg-accent/10 border-b border-accent/20 rounded-t-lg"><CardTitle className="text-lg text-accent">Voucher & Vehicle Information</CardTitle></CardHeader>
                            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1"><Label className="required">Voucher Number</Label><Select value={voucherId} onValueChange={onSelectVoucher} disabled={modalMode === 'edit'}><SelectTrigger><SelectValue placeholder="Select voucher" /></SelectTrigger><SelectContent>{advances.map(v => <SelectItem key={v.id} value={String(v.id)}>{v.voucher_number}</SelectItem>)}</SelectContent></Select></div>
                                <div className="space-y-1"><Label>Voucher Date</Label><Input disabled value={voucherInfo?.voucher_datetime ? new Date(voucherInfo.voucher_datetime).toLocaleString() : ''} /></div>
                                <div className="space-y-1"><Label>Vehicle Number</Label><Input disabled value={voucherInfo?.vehicle_registration_number || ''} /></div>
                                <div className="space-y-1"><Label>Invoice Date</Label><Input disabled value={voucherInfo?.invoice_date || ''} /></div>
                            </CardContent>
                        </Card>
                        </>}
                        {(modalStep === 1 || modalStep === 2) && <Card className="border border-slate-100 shadow-none">
                            <CardHeader className="pb-2 bg-accent/10 border-b border-accent/20 rounded-t-lg">
                                <CardTitle className="text-lg text-accent">{modalStep === 1 ? 'Trip Expenses' : 'Additional Deductions'}</CardTitle>
                            </CardHeader>
                            <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {modalStep === 1 && <>
                                <div className="space-y-1"><Label>Driver Bata</Label><Input disabled value={formatDecimal(voucherInfo?.driver_bata)} /></div>
                                <div className="space-y-1"><Label>Unloading</Label><Input disabled value={formatDecimal(voucherInfo?.unloading)} /></div>
                                {[
                                    ['Tarpaulin', 'tarpaulin'],
                                    ['City Tax', 'city_tax'],
                                    ['Maintenance', 'maintenance']
                                ].map(([label, field]) => (
                                    <div key={field} className="space-y-1">
                                        <Label>{label}</Label>
                                        <Input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            disabled={!voucherInfo}
                                            value={acknowledgementExpenses[field]}
                                            onChange={e => updateAcknowledgementExpense(field, e.target.value)}
                                        />
                                    </div>
                                ))}
                                </>}
                                {modalStep === 2 && <>
                                {[
                                    ['Parking Charges', 'parking_charges'],
                                    ['Expenditure 1', 'expenditure_1'],
                                    ['Expenditure 2', 'expenditure_2'],
                                    ['Expenditure 3', 'expenditure_3']
                                ].map(([label, field]) => (
                                    <div key={field} className="space-y-1">
                                        <Label>{label}</Label>
                                        <Input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            disabled={!voucherInfo}
                                            value={acknowledgementExpenses[field]}
                                            onChange={e => updateAcknowledgementExpense(field, e.target.value)}
                                        />
                                    </div>
                                ))}
                                <div className="space-y-1">
                                    <Label>Clotted Deduction</Label>
                                    <Input
                                        type="number"
                                        max="0"
                                        step="0.01"
                                        disabled={!voucherInfo}
                                        value={acknowledgementExpenses.clotted_deduction}
                                        onChange={e => updateAcknowledgementExpense('clotted_deduction', e.target.value)}
                                    />
                                    <p className="text-[10px] text-slate-500">Enter zero or a negative amount.</p>
                                </div>
                                </>}
                            </CardContent>
                        </Card>}
                        {modalStep === 4 && isOwnVehicle && <Card className="border border-slate-100 shadow-none">
                            <CardHeader className="pb-2 bg-accent/10 border-b border-accent/20 rounded-t-lg"><CardTitle className="text-lg text-accent">Fuel Details</CardTitle></CardHeader>
                            <CardContent className="space-y-3">
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Manual Entry</p>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                <div className="space-y-1">
                                    <Label className="required">Pump Name</Label>
                                    <Select value={ownFuelDetails.pump_name} onValueChange={onOwnPumpChange}>
                                        <SelectTrigger><SelectValue placeholder="Select pump" /></SelectTrigger>
                                        <SelectContent>{pumps.map(pump => <SelectItem key={pump.id} value={pump.pump_name}>{pump.pump_name}</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1"><Label className="required">Fuel Litre</Label><Input type="number" min="0" step="0.01" value={ownFuelDetails.fuel_litre} onChange={e => setOwnFuelDetails(details => ({ ...details, fuel_litre: e.target.value }))} /></div>
                                <div className="space-y-1"><Label className="required">Fuel Rate</Label><Input type="number" min="0" step="0.01" value={ownFuelDetails.fuel_rate} onChange={e => setOwnFuelDetails(details => ({ ...details, fuel_rate: e.target.value }))} /></div>
                                </div>
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Loaded Details</p>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 border-t pt-3">
                                    <div className="space-y-1"><Label>Fuel Amount</Label><Input disabled value={Number.isFinite(fuelAmount) ? fuelAmount.toFixed(2) : ''} /></div>
                                    <div className="space-y-1"><Label>Owner Type</Label><Input disabled value={voucherInfo?.owner_type || ''} /></div>
                                </div>
                            </CardContent>
                        </Card>}
                        {modalStep === 3 && <Card className="border border-slate-100 shadow-none"><CardHeader className="pb-2 bg-accent/10 border-b border-accent/20 rounded-t-lg"><CardTitle className="text-lg text-accent">Invoice List & Acknowledgement</CardTitle></CardHeader>
                            <CardContent className="space-y-3">
                                {invoices.length === 0 ? (
                                    <div className="rounded-md border border-slate-100 py-6 text-center text-sm text-slate-400">
                                        Select a voucher to load invoice rows.
                                    </div>
                                ) : (
                                    <>
                                        {(() => {
                                            const inv = invoices[invoicePage];
                                            return (
                                                <div className="space-y-3 rounded-md border border-slate-100 p-3">
                                                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                                        <div><Label>Invoice Number</Label><p className="mt-1 text-sm font-semibold">{inv.invoice_number}</p></div>
                                                        <div><Label>Dealer Name</Label><p className="mt-1 text-sm">{inv.dealer_name || '-'}</p></div>
                                                        <div><Label>Quantity</Label><p className="mt-1 text-sm">{Number(inv.quantity || 0).toFixed(3)}</p></div>
                                                        <div><Label>IFA</Label><p className="mt-1 text-sm">{Number(inv.ifa_amount || 0).toFixed(2)}</p></div>
                                                    </div>
                                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                        <fieldset className="space-y-2">
                                                            <legend className="text-sm font-medium">Acknowledgement Status</legend>
                                                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                                                                {['Acknowledged', 'Clotted', 'Pending'].map(status => (
                                                                    <label key={status} className="flex items-center gap-1">
                                                                        <input type="radio" name={`status-${invoicePage}`} checked={inv.status === status} onChange={() => setStatus(invoicePage, status)} />
                                                                        {status}
                                                                    </label>
                                                                ))}
                                                            </div>
                                                        </fieldset>
                                                        <div className="space-y-1">
                                                            <Label>{inv.status === 'Clotted' ? 'Clotted Nos' : 'Returned Amount'}</Label>
                                                            {inv.status === 'Clotted' ? (
                                                                <>
                                                                    <Input
                                                                        type="number"
                                                                        min="0"
                                                                        step="0.001"
                                                                        value={inv.clotted_nos ?? ''}
                                                                        onChange={e => updateInvoice(invoicePage, { clotted_nos: e.target.value })}
                                                                        placeholder="Clotted nos"
                                                                    />
                                                                    <p className="text-[10px] text-slate-500">Clotted amount: {(((Number(inv.clotted_nos) || 0) * clottedPrice)).toFixed(2)}</p>
                                                                </>
                                                            ) : (
                                                                <Input
                                                                    type="number"
                                                                    step="0.01"
                                                                    value={inv.returned_amount}
                                                                    onChange={e => updateInvoice(invoicePage, { returned_amount: e.target.value })}
                                                                />
                                                            )}
                                                        </div>
                                                        <div className="space-y-1"><Label>Acknowledgement Number</Label><Input disabled value={inv.acknowledgement_number || buildAcknowledgementNumber(inv.invoice_number)} /></div>
                                                        <div className="space-y-1"><Label>Acknowledgement Date</Label><Input disabled value={inv.acknowledgement_date || getSystemDate()} /></div>
                                                    </div>
                                                </div>
                                            );
                                        })()}
                                        {invoices.length > 1 && (
                                            <div className="flex items-center justify-between text-xs text-slate-600">
                                                <Button type="button" size="sm" variant="outline" disabled={invoicePage === 0} onClick={() => setInvoicePage(page => page - 1)}>Previous invoice</Button>
                                                <span>Invoice {invoicePage + 1} of {invoices.length}</span>
                                                <Button type="button" size="sm" variant="outline" disabled={invoicePage >= invoices.length - 1} onClick={() => setInvoicePage(page => page + 1)}>Next invoice</Button>
                                            </div>
                                        )}
                                    </>
                                )}
                            </CardContent>
                        </Card>}
                        {modalStep === 4 && <>
                        <Card className="border border-slate-100 shadow-none"><CardHeader className="pb-2 bg-accent/10 border-b border-accent/20 rounded-t-lg"><CardTitle className="text-lg text-accent">Fuel Metrics</CardTitle></CardHeader>
                            <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="space-y-1"><Label>Fuel Litres</Label><Input disabled value={Number.isFinite(fuelLitre) ? fuelLitre.toFixed(3) : ''} /></div>
                                <div className="space-y-1"><Label>Fuel Rate</Label><Input disabled value={Number.isFinite(fuelRate) ? fuelRate.toFixed(2) : ''} /></div>
                                <div className="space-y-1"><Label>Fuel Amount</Label><Input disabled value={Number.isFinite(fuelAmount) ? fuelAmount.toFixed(2) : ''} /></div>
                            </CardContent>
                        </Card>
                        </>}
                        {modalStep === 5 && <>
                        <Card className="border border-slate-100 shadow-none"><CardHeader className="pb-2 bg-accent/10 border-b border-accent/20 rounded-t-lg"><CardTitle className="text-lg text-accent">Run Metrics</CardTitle></CardHeader>
                            <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                <div className="space-y-1"><Label>Last Odometer</Label><Input type="number" step="0.001" value={runMetrics.last_odometer} onChange={e => setRunMetrics(m => ({ ...m, last_odometer: e.target.value }))} /></div>
                                <div className="space-y-1"><Label>Current Odometer</Label><Input type="number" step="0.001" value={runMetrics.current_odometer} onChange={e => setRunMetrics(m => ({ ...m, current_odometer: e.target.value }))} /></div>
                                <div className="space-y-1"><Label>Run Kms</Label><Input disabled value={runKms === null ? '' : runKms.toFixed(3)} /></div>
                                <div className="space-y-1"><Label>Mileage</Label><Input disabled value={mileage === null ? '' : mileage.toFixed(3)} /></div>
                                <div className="space-y-1"><Label>Ideal Mileage</Label><Input disabled value={Number.isFinite(idealMileage) ? idealMileage.toFixed(3) : ''} /></div>
                                <div className="space-y-1"><Label>Mileage Difference</Label><Input disabled className={acknowledgementMetrics?.mileageDifference > 0 ? 'font-semibold text-emerald-600' : acknowledgementMetrics?.mileageDifference < 0 ? 'font-semibold text-red-600' : ''} value={acknowledgementMetrics ? formatDecimal(acknowledgementMetrics.mileageDifference, 3) : ''} /></div>
                            </CardContent>
                        </Card>
                        </>}
                        {modalStep === 6 && <>
                        <Card className="border border-slate-100 shadow-none"><CardHeader className="pb-2 bg-accent/10 border-b border-accent/20 rounded-t-lg"><CardTitle className="text-lg text-accent">Incentive / Pay Cut</CardTitle></CardHeader>
                            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1"><Label>Incentive or Pay Cut</Label><Input disabled className={acknowledgementMetrics?.adjustmentType === 'Incentive' ? 'font-semibold text-emerald-600' : acknowledgementMetrics?.adjustmentType === 'Pay Cut' ? 'font-semibold text-red-600' : ''} value={acknowledgementMetrics?.adjustmentType || ''} /></div>
                                <div className="space-y-1"><Label>Clotted Amount</Label><Input disabled value={clottedAmount.toFixed(2)} /></div>
                                {acknowledgementMetrics?.adjustmentType === 'Incentive' && <>
                                    <div className="space-y-1"><Label>Incentive for Driver</Label><Input disabled className="font-semibold text-emerald-600" value={formatDecimal(acknowledgementMetrics.incentiveForDriver)} /></div>
                                    <div className="space-y-1"><Label>Salary after Incentive</Label><Input disabled value={formatDecimal(acknowledgementMetrics.salaryAfterIncentive)} /></div>
                                </>}
                                {acknowledgementMetrics?.adjustmentType === 'Pay Cut' && <>
                                    <div className="space-y-1"><Label>Pay Cut</Label><Input disabled className="font-semibold text-red-600" value={formatDecimal(acknowledgementMetrics.paycut)} /></div>
                                    <div className="space-y-1"><Label>Salary after Pay Cut</Label><Input disabled value={formatDecimal(acknowledgementMetrics.salaryAfterPaycut)} /></div>
                                </>}
                            </CardContent>
                        </Card>
                        <Card className="border border-slate-100 shadow-none"><CardHeader className="pb-2 bg-accent/10 border-b border-accent/20 rounded-t-lg"><CardTitle className="text-lg text-accent">Incentive Analysis</CardTitle></CardHeader>
                            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1"><Label>Difference between Previous and Current Incentive</Label><Input disabled className={Number(voucherInfo?.incentive_difference) > 0 ? 'font-semibold text-emerald-600' : Number(voucherInfo?.incentive_difference) < 0 ? 'font-semibold text-red-600' : ''} value={voucherInfo?.incentive_difference === null || voucherInfo?.incentive_difference === undefined ? 'Calculated on save' : formatDecimal(voucherInfo.incentive_difference)} /></div>
                                <div className="space-y-1"><Label>Incentive Average Percentage</Label><Input disabled value={voucherInfo?.incentive_average_percentage === null || voucherInfo?.incentive_average_percentage === undefined ? 'Calculated on save' : `${formatDecimal(voucherInfo.incentive_average_percentage, 4)}%`} /></div>
                            </CardContent>
                        </Card>
                        <Card className="border border-slate-100 shadow-none"><CardHeader className="pb-2 bg-accent/10 border-b border-accent/20 rounded-t-lg"><CardTitle className="text-lg text-accent">Voucher Summary</CardTitle></CardHeader>
                            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1"><Label>Voucher Pending Amount</Label><Input disabled value={pendingAmount.toFixed(2)} /></div>
                                <div className="space-y-1"><Label>Voucher Status</Label>
                                    <div className="flex items-center gap-3 text-xs pt-1">
                                        {['Pending', 'Ready for Settlement'].map(s => (<label key={s} className="flex items-center gap-1"><input type="radio" disabled checked={voucherStatus === s} readOnly />{s}</label>))}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                        </>}
                        <DialogStepControls
                            step={modalStep}
                            steps={['Voucher', 'Trip expenses', 'Additional deductions', 'Invoices', 'Fuel details', 'Mileage', 'Review']}
                            onStepChange={setModalStep}
                        >
                            <Button type="button" variant="outline" onClick={resetForm} disabled={submitting || modalMode === 'edit'}>Clear</Button>
                            <Button type="submit" disabled={submitting || !voucherId}>{submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}{modalMode === 'edit' ? 'Update' : 'Save'}</Button>
                        </DialogStepControls>
                    </form>
                    )}
                </DialogContent>
            </Dialog>
            <AcknowledgementTable refreshKey={refreshKey} onEdit={openEditModal} />
        </div>
    );
};

export default Acknowledgement;
