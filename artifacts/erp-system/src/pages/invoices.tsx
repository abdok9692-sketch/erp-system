import { useState } from "react";
import { useListInvoices, useUpdateInvoice, useDeleteInvoice, useGetInvoiceStatsSummary, getListInvoicesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Trash2, CheckCircle, Clock, AlertCircle, FileText } from "lucide-react";

const statusColors: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600", sent: "bg-blue-100 text-blue-800",
  paid: "bg-emerald-100 text-emerald-800", overdue: "bg-red-100 text-red-800",
  cancelled: "bg-gray-100 text-gray-500",
};
const statusLabels: Record<string, string> = { draft: "مسودة", sent: "مرسلة", paid: "مدفوعة", overdue: "متأخرة", cancelled: "ملغاة" };
const STATUSES = ["draft", "sent", "paid", "overdue", "cancelled"] as const;

export default function Invoices() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [paidId, setPaidId] = useState<number | null>(null);

  const { data: invoices, isPending } = useListInvoices();
  const { data: summary } = useGetInvoiceStatsSummary();
  const deleteInvoice = useDeleteInvoice(deleteId ?? 0);
  const updateInvoice = useUpdateInvoice(paidId ?? 0);

  const filtered = (invoices ?? []).filter((i) => statusFilter === "all" || i.status === statusFilter);

  function markAsPaid(id: number) {
    setPaidId(id);
    setTimeout(() => {
      updateInvoice.mutate(
        { data: { status: "paid", paidDate: new Date().toISOString().split("T")[0] } as Parameters<typeof updateInvoice.mutate>[0]["data"] },
        { onSuccess: () => { qc.invalidateQueries({ queryKey: getListInvoicesQueryKey() }); toast({ title: "تم تحديد الفاتورة كمدفوعة" }); setPaidId(null); } }
      );
    }, 0);
  }

  function onDelete() {
    deleteInvoice.mutate(undefined, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListInvoicesQueryKey() }); setDeleteId(null); toast({ title: "تم حذف الفاتورة" }); } });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">الفواتير</h1>
        <p className="text-sm text-muted-foreground mt-1">{filtered.length} فاتورة</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "المدفوعة", value: summary?.totalPaid, count: summary?.countPaid, icon: CheckCircle, color: "text-emerald-600" },
          { label: "المرسلة", value: summary?.totalSent, count: summary?.countSent, icon: Clock, color: "text-blue-600" },
          { label: "المتأخرة", value: summary?.totalOverdue, count: summary?.countOverdue, icon: AlertCircle, color: "text-red-600" },
          { label: "المسودات", value: summary?.totalDraft, count: summary?.countDraft, icon: FileText, color: "text-gray-500" },
        ].map(({ label, value, count, icon: Icon, color }) => (
          <Card key={label}><CardContent className="p-5">
            <div className="flex items-center justify-between mb-2"><span className="text-sm text-muted-foreground">{label}</span><Icon className={`h-4 w-4 ${color}`} /></div>
            {value === undefined ? <Skeleton className="h-6 w-24" /> : <div className="text-xl font-bold">${value.toLocaleString()}</div>}
            {count !== undefined && <p className="text-xs text-muted-foreground mt-1">{count} فواتير</p>}
          </CardContent></Card>
        ))}
      </div>

      <Card><CardContent className="p-4">
        <Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger className="w-44"><SelectValue placeholder="كل الحالات" /></SelectTrigger><SelectContent><SelectItem value="all">كل الحالات</SelectItem>{STATUSES.map((s) => <SelectItem key={s} value={s}>{statusLabels[s]}</SelectItem>)}</SelectContent></Select>
      </CardContent></Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow><TableHead>رقم الفاتورة</TableHead><TableHead>العميل</TableHead><TableHead>تاريخ الإصدار</TableHead><TableHead>تاريخ الاستحقاق</TableHead><TableHead>الإجمالي</TableHead><TableHead>الحالة</TableHead><TableHead className="text-left">الإجراءات</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? Array.from({ length: 5 }).map((_, i) => <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j}><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>)
              : filtered.length === 0 ? <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">لا توجد فواتير</TableCell></TableRow>
              : filtered.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-mono font-semibold">{inv.invoiceNumber}</TableCell>
                  <TableCell>{inv.customerName}</TableCell>
                  <TableCell>{inv.issueDate}</TableCell>
                  <TableCell>{inv.dueDate}</TableCell>
                  <TableCell className="font-semibold">${Number(inv.total).toLocaleString()}</TableCell>
                  <TableCell><Badge className={statusColors[inv.status]}>{statusLabels[inv.status]}</Badge></TableCell>
                  <TableCell className="text-left"><div className="flex justify-end gap-2">
                    {(inv.status === "sent" || inv.status === "overdue") && (
                      <Button variant="outline" size="sm" onClick={() => markAsPaid(inv.id)} disabled={paidId === inv.id}>
                        <CheckCircle className="h-3.5 w-3.5 ml-1" />تحديد كمدفوعة
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteId(inv.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div></TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Card>

      <AlertDialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent dir="rtl"><AlertDialogHeader><AlertDialogTitle>حذف الفاتورة</AlertDialogTitle><AlertDialogDescription>هذا الإجراء لا يمكن التراجع عنه.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse"><AlertDialogAction onClick={onDelete} className="bg-destructive text-destructive-foreground">حذف</AlertDialogAction><AlertDialogCancel>إلغاء</AlertDialogCancel></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
