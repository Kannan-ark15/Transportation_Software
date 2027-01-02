import React from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const formatMoney = (value) => {
    const number = Number(value);
    if (!Number.isFinite(number)) return '0.00';
    return number.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const SettlementConfirmationDialog = (props) => {
    const [voucherPage, setVoucherPage] = React.useState(0);
    const {
    open,
    onOpenChange,
    partyLabel,
    partyName,
    cashBank,
    onCashBankChange,
    bankDetails,
    selectedVouchers,
    amount,
    amountLabel,
    submitting,
    onConfirm
    } = props;
    const pageSize = 4;
    const pageCount = Math.max(1, Math.ceil(selectedVouchers.length / pageSize));
    const currentPage = Math.min(voucherPage, pageCount - 1);
    const visibleVouchers = selectedVouchers.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

    return (
    <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
            <DialogHeader>
                <DialogTitle>Ready for Settlement</DialogTitle>
                <DialogDescription>
                    Review the selected entries and confirm the settlement details.
                </DialogDescription>
            </DialogHeader>

            <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <Label>{partyLabel}</Label>
                        <div className="rounded-md border bg-slate-50 px-3 py-2 text-sm font-medium">
                            {partyName || '-'}
                        </div>
                    </div>
                    <div className="space-y-1">
                        <Label>Payment Mode</Label>
                        <Select value={cashBank} onValueChange={onCashBankChange}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select payment mode" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Cash">Cash</SelectItem>
                                <SelectItem value="Bank">Bank</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {cashBank === 'Bank' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-md border bg-slate-50 p-4">
                        <div className="space-y-1">
                            <Label>Bank Name</Label>
                            <div className="text-sm font-medium">{bankDetails?.bank_name || '-'}</div>
                        </div>
                        <div className="space-y-1">
                            <Label>Branch</Label>
                            <div className="text-sm font-medium">{bankDetails?.branch || '-'}</div>
                        </div>
                        <div className="space-y-1">
                            <Label>Account Number</Label>
                            <div className="text-sm font-medium">{bankDetails?.account_number || '-'}</div>
                        </div>
                        <div className="space-y-1">
                            <Label>IFSC Code</Label>
                            <div className="text-sm font-medium">{bankDetails?.ifsc_code || '-'}</div>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-md border bg-blue-50 px-4 py-3">
                        <div className="text-xs text-slate-500">Selected Entries</div>
                        <div className="text-lg font-semibold text-slate-900">{selectedVouchers.length}</div>
                    </div>
                    <div className="rounded-md border bg-emerald-50 px-4 py-3">
                        <div className="text-xs text-slate-500">{amountLabel}</div>
                        <div className="text-lg font-semibold text-emerald-700">{formatMoney(amount)}</div>
                    </div>
                </div>

                <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                        <Label>Selected Vouchers</Label>
                        {pageCount > 1 && <span className="text-xs text-slate-500">Page {currentPage + 1} of {pageCount}</span>}
                    </div>
                    <div className="divide-y rounded-md border">
                        {visibleVouchers.map((voucher) => (
                            <div key={voucher.acknowledgement_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                                <span className="font-medium">{voucher.voucher_number || '-'}</span>
                                <span className="text-slate-500">Vehicle: {voucher.vehicle_number || '-'}</span>
                            </div>
                        ))}
                    </div>
                    {pageCount > 1 && (
                        <div className="flex justify-between">
                            <Button type="button" size="sm" variant="outline" disabled={currentPage === 0} onClick={() => setVoucherPage(currentPage - 1)}>Previous vouchers</Button>
                            <Button type="button" size="sm" variant="outline" disabled={currentPage >= pageCount - 1} onClick={() => setVoucherPage(currentPage + 1)}>Next vouchers</Button>
                        </div>
                    )}
                </div>
            </div>

            <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
                    Cancel
                </Button>
                <Button type="button" onClick={onConfirm} disabled={submitting}>
                    {submitting ? 'Processing...' : 'Settle'}
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
    );
};

export default SettlementConfirmationDialog;
