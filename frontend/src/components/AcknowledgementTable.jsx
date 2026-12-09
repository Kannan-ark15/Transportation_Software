import React, { useEffect, useMemo, useState } from 'react';
import { acknowledgementAPI } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Edit, Loader2, SearchX } from 'lucide-react';

const AcknowledgementTable = ({ refreshKey = 0, onEdit }) => {
    const [rows, setRows] = useState([]), [loading, setLoading] = useState(true);
    const [voucher, setVoucher] = useState(''), [vehicle, setVehicle] = useState(''), [status, setStatus] = useState('All');
    useEffect(() => {
        const load = async () => {
            try { setLoading(true); const res = await acknowledgementAPI.getAll(); if (res.success) setRows(res.data); }
            finally { setLoading(false); }
        };
        load();
    }, [refreshKey]);
    const filtered = useMemo(() => {
        const v = voucher.trim().toLowerCase();
        const ve = vehicle.trim().toLowerCase();
        return rows.filter(r => {
            const okVoucher = !v || String(r.voucher_number || '').toLowerCase().includes(v);
            const okVehicle = !ve || String(r.vehicle_registration_number || '').toLowerCase().includes(ve);
            const okStatus = status === 'All' || r.voucher_status === status;
            return okVoucher && okVehicle && okStatus;
        });
    }, [rows, voucher, vehicle, status]);
    if (loading) {
        return (<div className="flex flex-col items-center justify-center min-h-[200px] text-slate-500"><Loader2 className="h-8 w-8 animate-spin text-blue-600 mb-2" /><p className="text-sm font-medium">Loading acknowledgements...</p></div>);
    }
    return (
        <Card className="border-none shadow-md">
            <CardHeader className="border-b border-slate-100"><CardTitle className="text-xl font-bold text-slate-900">Acknowledgement Records</CardTitle></CardHeader>
            <CardContent className="pt-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1"><Label>Voucher No</Label><Input list="ack_voucher_list" value={voucher} onChange={e => setVoucher(e.target.value)} placeholder="Select voucher" /></div>
                    <div className="space-y-1"><Label>Vehicle Number</Label><Input list="ack_vehicle_list" value={vehicle} onChange={e => setVehicle(e.target.value)} placeholder="Select vehicle" /></div>
                    <div className="space-y-1"><Label>Status</Label><Select value={status} onValueChange={setStatus}><SelectTrigger><SelectValue placeholder="All" /></SelectTrigger><SelectContent>{['All', 'Pending', 'Ready for Settlement'].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div>
                </div>
                <datalist id="ack_voucher_list">{rows.map(r => <option key={r.id} value={r.voucher_number} />)}</datalist>
                <datalist id="ack_vehicle_list">{rows.map(r => <option key={r.id} value={r.vehicle_registration_number} />)}</datalist>
                {filtered.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 text-slate-400"><SearchX className="w-10 h-10 mb-3" /><p className="text-sm">No data found</p></div>
                ) : (
                    <div className="rounded-md border border-slate-100 overflow-hidden">
                        <Table>
                            <TableHeader className="bg-slate-50/60">
                                <TableRow>
                                    <TableHead className="w-[70px]">Sl.No</TableHead>
                                    <TableHead>Voucher No</TableHead>
                                    <TableHead>Vehicle No</TableHead>
                                    <TableHead>Voucher Status</TableHead>
                                    <TableHead>Pending Amount</TableHead>
                                    <TableHead>Run Kms</TableHead>
                                    <TableHead>Mileage</TableHead>
                                    <TableHead>Pending/Clotted Invoices</TableHead>
                                    <TableHead>Date</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filtered.map((r, i) => (
                                    <TableRow key={r.id} className="hover:bg-slate-50/40">
                                        <TableCell className="text-xs text-slate-500">{i + 1}</TableCell>
                                        <TableCell className="font-medium">{r.voucher_number}</TableCell>
                                        <TableCell>{r.vehicle_registration_number || '-'}</TableCell>
                                        <TableCell>{r.voucher_status}</TableCell>
                                        <TableCell>{Number(r.voucher_pending_amount || 0).toFixed(2)}</TableCell>
                                        <TableCell>{r.run_kms === null || r.run_kms === undefined ? '-' : Number(r.run_kms).toFixed(3)}</TableCell>
                                        <TableCell>{r.mileage === null || r.mileage === undefined ? '-' : Number(r.mileage).toFixed(3)}</TableCell>
                                        <TableCell>{r.pending_clotted_invoice_numbers || '-'}</TableCell>
                                        <TableCell className="text-xs">{r.created_at ? new Date(r.created_at).toLocaleDateString() : '-'}</TableCell>
                                        <TableCell className="text-right">
                                            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-blue-600 hover:bg-blue-50" onClick={() => onEdit?.(r)}>
                                                <Edit className="h-4 w-4" />
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                )}
            </CardContent>
        </Card>
    );
};

export default AcknowledgementTable;