import { useState } from "react";
import { useListOrders, useUpdateOrder, useDeleteOrder, useGetOrderStatsByStatus, getListOrdersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Trash2 } from "lucide-react";

const statusColors: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800", processing: "bg-blue-100 text-blue-800",
  shipped: "bg-violet-100 text-violet-800", delivered: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-gray-100 text-gray-500",
};
const statusLabels: Record<string, string> = { pending: "معلق", processing: "قيد التنفيذ", shipped: "تم الشحن", delivered: "تم التسليم", cancelled: "ملغى" };
const STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"] as const;
const STATUS_FLOW: Record<string, string> = { pending: "processing", processing: "shipped", shipped: "delivered" };
const STATUS_FLOW_AR: Record<string, string> = { pending: "قيد التنفيذ", processing: "شحن", shipped: "تسليم" };

export default function Orders() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [advanceId, setAdvanceId] = useState<number | null>(null);

  const { data: orders, isPending } = useListOrders();
  const { data: stats } = useGetOrderStatsByStatus();
  const deleteOrder = useDeleteOrder(deleteId ?? 0);
  const updateOrder = useUpdateOrder(advanceId ?? 0);

  const filtered = (orders ?? []).filter((o) => statusFilter === "all" || o.status === statusFilter);

  function advanceStatus(order: NonNullable<typeof orders>[0]) {
    const next = STATUS_FLOW[order.status];
    if (!next) return;
    setAdvanceId(order.id);
    setTimeout(() => {
      updateOrder.mutate(
        { data: { status: next } as Parameters<typeof updateOrder.mutate>[0]["data"] },
        { onSuccess: () => { qc.invalidateQueries({ queryKey: getListOrdersQueryKey() }); setAdvanceId(null); toast({ title: `تم تحديث الطلب إلى: ${statusLabels[next]}` }); }, onError: () => setAdvanceId(null) }
      );
    }, 0);
  }

  function onDelete() {
    deleteOrder.mutate(undefined, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListOrdersQueryKey() }); setDeleteId(null); toast({ title: "تم حذف الطلب" }); } });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">طلبات البيع</h1>
        <p className="text-sm text-muted-foreground mt-1">{filtered.length} طلب</p>
      </div>

      {stats && stats.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setStatusFilter("all")} className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-all ${statusFilter === "all" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"}`}>
            الكل ({orders?.length ?? 0})
          </button>
          {stats.map((s) => (
            <button key={s.status} onClick={() => setStatusFilter(statusFilter === s.status ? "all" : s.status)} className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-all ${statusFilter === s.status ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"}`}>
              {statusLabels[s.status] ?? s.status} ({s.count})
            </button>
          ))}
        </div>
      )}

      <Card><CardContent className="p-4">
        <Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger className="w-44"><SelectValue placeholder="كل الحالات" /></SelectTrigger><SelectContent><SelectItem value="all">كل الحالات</SelectItem>{STATUSES.map((s) => <SelectItem key={s} value={s}>{statusLabels[s]}</SelectItem>)}</SelectContent></Select>
      </CardContent></Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow><TableHead>رقم الطلب</TableHead><TableHead>العميل</TableHead><TableHead>تاريخ الطلب</TableHead><TableHead>تاريخ التسليم</TableHead><TableHead>الإجمالي</TableHead><TableHead>الحالة</TableHead><TableHead className="text-left">الإجراءات</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? Array.from({ length: 5 }).map((_, i) => <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j}><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>)
              : filtered.length === 0 ? <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">لا توجد طلبات</TableCell></TableRow>
              : filtered.map((o) => (
                <TableRow key={o.id}>
                  <TableCell className="font-mono font-semibold">{o.orderNumber}</TableCell>
                  <TableCell>{o.customerName}</TableCell>
                  <TableCell>{o.orderDate}</TableCell>
                  <TableCell>{o.deliveryDate ?? "—"}</TableCell>
                  <TableCell className="font-semibold">${Number(o.total).toLocaleString()}</TableCell>
                  <TableCell><Badge className={statusColors[o.status]}>{statusLabels[o.status]}</Badge></TableCell>
                  <TableCell className="text-left"><div className="flex justify-end gap-2">
                    {STATUS_FLOW[o.status] && (
                      <Button variant="outline" size="sm" onClick={() => advanceStatus(o)} disabled={advanceId === o.id}>
                        → {STATUS_FLOW_AR[o.status]}
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteId(o.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div></TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Card>

      <AlertDialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent dir="rtl"><AlertDialogHeader><AlertDialogTitle>حذف الطلب</AlertDialogTitle><AlertDialogDescription>هذا الإجراء لا يمكن التراجع عنه.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse"><AlertDialogAction onClick={onDelete} className="bg-destructive text-destructive-foreground">حذف</AlertDialogAction><AlertDialogCancel>إلغاء</AlertDialogCancel></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
