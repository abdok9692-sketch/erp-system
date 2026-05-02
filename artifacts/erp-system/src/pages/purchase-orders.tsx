import { useState } from "react";
import { useListPurchaseOrders, useUpdatePurchaseOrder, useDeletePurchaseOrder, getListPurchaseOrdersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Trash2, CheckCircle } from "lucide-react";

const statusColors: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600", sent: "bg-blue-100 text-blue-800",
  received: "bg-emerald-100 text-emerald-800", cancelled: "bg-red-100 text-red-700",
};
const statusLabels: Record<string, string> = { draft: "مسودة", sent: "مرسل", received: "مستلم", cancelled: "ملغى" };
const STATUSES = ["draft", "sent", "received", "cancelled"] as const;

export default function PurchaseOrders() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [receiveId, setReceiveId] = useState<number | null>(null);

  const { data: pos, isPending } = useListPurchaseOrders();
  const deletePO = useDeletePurchaseOrder(deleteId ?? 0);
  const updatePO = useUpdatePurchaseOrder(receiveId ?? 0);

  const filtered = (pos ?? []).filter((p) => statusFilter === "all" || p.status === statusFilter);

  function markReceived(id: number) {
    setReceiveId(id);
    setTimeout(() => {
      updatePO.mutate(
        { data: { status: "received" } as Parameters<typeof updatePO.mutate>[0]["data"] },
        { onSuccess: () => { qc.invalidateQueries({ queryKey: getListPurchaseOrdersQueryKey() }); setReceiveId(null); toast({ title: "تم تحديد أمر الشراء كمستلم" }); }, onError: () => setReceiveId(null) }
      );
    }, 0);
  }

  function onDelete() {
    deletePO.mutate(undefined, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListPurchaseOrdersQueryKey() }); setDeleteId(null); toast({ title: "تم حذف أمر الشراء" }); } });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">أوامر الشراء</h1>
        <p className="text-sm text-muted-foreground mt-1">{filtered.length} أمر شراء</p>
      </div>

      <Card><CardContent className="p-4">
        <Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger className="w-44"><SelectValue placeholder="كل الحالات" /></SelectTrigger><SelectContent><SelectItem value="all">كل الحالات</SelectItem>{STATUSES.map((s) => <SelectItem key={s} value={s}>{statusLabels[s]}</SelectItem>)}</SelectContent></Select>
      </CardContent></Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow><TableHead>رقم الأمر</TableHead><TableHead>المورد</TableHead><TableHead>تاريخ الطلب</TableHead><TableHead>تاريخ الاستلام المتوقع</TableHead><TableHead>الإجمالي</TableHead><TableHead>الحالة</TableHead><TableHead className="text-left">الإجراءات</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? Array.from({ length: 5 }).map((_, i) => <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j}><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>)
              : filtered.length === 0 ? <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">لا توجد أوامر شراء</TableCell></TableRow>
              : filtered.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono font-semibold">{p.poNumber}</TableCell>
                  <TableCell>{p.supplierName}</TableCell>
                  <TableCell>{p.orderDate}</TableCell>
                  <TableCell>{p.expectedDate ?? "—"}</TableCell>
                  <TableCell className="font-semibold">${Number(p.total).toLocaleString()}</TableCell>
                  <TableCell><Badge className={statusColors[p.status]}>{statusLabels[p.status]}</Badge></TableCell>
                  <TableCell className="text-left"><div className="flex justify-end gap-2">
                    {p.status === "sent" && (
                      <Button variant="outline" size="sm" onClick={() => markReceived(p.id)} disabled={receiveId === p.id}>
                        <CheckCircle className="h-3.5 w-3.5 ml-1" />استلام
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteId(p.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div></TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Card>

      <AlertDialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent dir="rtl"><AlertDialogHeader><AlertDialogTitle>حذف أمر الشراء</AlertDialogTitle><AlertDialogDescription>هذا الإجراء لا يمكن التراجع عنه.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse"><AlertDialogAction onClick={onDelete} className="bg-destructive text-destructive-foreground">حذف</AlertDialogAction><AlertDialogCancel>إلغاء</AlertDialogCancel></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
