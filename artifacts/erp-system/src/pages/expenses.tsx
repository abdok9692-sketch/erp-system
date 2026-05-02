import { useState } from "react";
import { useListExpenses, useCreateExpense, useUpdateExpense, useDeleteExpense, getListExpensesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Trash2, CheckCircle, XCircle } from "lucide-react";

const statusColors: Record<string, string> = { pending: "bg-amber-100 text-amber-800", approved: "bg-emerald-100 text-emerald-800", rejected: "bg-red-100 text-red-800" };
const statusLabels: Record<string, string> = { pending: "معلق", approved: "معتمد", rejected: "مرفوض" };
const CATEGORIES = ["مكتب", "سفر", "تقنية", "موارد بشرية", "تسويق", "عمليات", "قانوني", "مرافق", "أخرى"];
const STATUSES = ["pending", "approved", "rejected"] as const;

const schema = z.object({
  title: z.string().min(1, "مطلوب"),
  category: z.string().min(1, "مطلوب"),
  amount: z.number().min(0),
  currency: z.string().min(1),
  status: z.enum(STATUSES),
  employeeName: z.string().optional(),
  expenseDate: z.string().min(1, "مطلوب"),
  description: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

export default function Expenses() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [catFilter, setCatFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [quickId, setQuickId] = useState<number | null>(null);

  const { data: expenses, isPending } = useListExpenses();
  const createExpense = useCreateExpense();
  const editMutation = useUpdateExpense(editId ?? 0);
  const quickMutation = useUpdateExpense(quickId ?? 0);
  const deleteExpense = useDeleteExpense(deleteId ?? 0);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { title: "", category: "", amount: 0, currency: "USD", status: "pending", employeeName: "", expenseDate: "", description: "" },
  });

  const filtered = (expenses ?? []).filter((e) =>
    (catFilter === "all" || e.category === catFilter) && (statusFilter === "all" || e.status === statusFilter)
  );
  const total = filtered.reduce((s, e) => s + Number(e.amount), 0);

  function openAdd() { setEditId(null); form.reset({ title: "", category: "", amount: 0, currency: "USD", status: "pending", employeeName: "", expenseDate: "", description: "" }); setDialogOpen(true); }
  function openEdit(e: NonNullable<typeof expenses>[0]) {
    setEditId(e.id);
    form.reset({ title: e.title, category: e.category, amount: Number(e.amount), currency: e.currency, status: e.status as typeof STATUSES[number], employeeName: e.employeeName ?? "", expenseDate: e.expenseDate, description: e.description ?? "" });
    setDialogOpen(true);
  }

  function quickUpdate(id: number, status: "approved" | "rejected") {
    setQuickId(id);
    quickMutation.mutate(
      { data: { status } as Parameters<typeof quickMutation.mutate>[0]["data"] },
      { onSuccess: () => { qc.invalidateQueries({ queryKey: getListExpensesQueryKey() }); setQuickId(null); toast({ title: status === "approved" ? "تمت الموافقة على المصروف" : "تم رفض المصروف" }); }, onError: () => setQuickId(null) }
    );
  }

  function onSubmit(data: FormData) {
    if (editId) {
      editMutation.mutate({ data }, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListExpensesQueryKey() }); setDialogOpen(false); toast({ title: "تم تحديث المصروف" }); } });
    } else {
      createExpense.mutate({ data }, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListExpensesQueryKey() }); setDialogOpen(false); toast({ title: "تمت إضافة المصروف" }); } });
    }
  }

  function onDelete() {
    deleteExpense.mutate(undefined, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListExpensesQueryKey() }); setDeleteId(null); toast({ title: "تم حذف المصروف" }); } });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold">المصروفات</h1><p className="text-sm text-muted-foreground mt-1">{filtered.length} مصروف · الإجمالي: ${total.toLocaleString()}</p></div>
        <Button onClick={openAdd}><Plus className="h-4 w-4 ml-2" />إضافة مصروف</Button>
      </div>

      <Card><CardContent className="p-4">
        <div className="flex flex-wrap gap-3">
          <Select value={catFilter} onValueChange={setCatFilter}><SelectTrigger className="w-44"><SelectValue placeholder="كل الفئات" /></SelectTrigger><SelectContent><SelectItem value="all">كل الفئات</SelectItem>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger className="w-36"><SelectValue placeholder="كل الحالات" /></SelectTrigger><SelectContent><SelectItem value="all">كل الحالات</SelectItem>{STATUSES.map((s) => <SelectItem key={s} value={s}>{statusLabels[s]}</SelectItem>)}</SelectContent></Select>
        </div>
      </CardContent></Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow><TableHead>العنوان</TableHead><TableHead>الفئة</TableHead><TableHead>الموظف</TableHead><TableHead>التاريخ</TableHead><TableHead>المبلغ</TableHead><TableHead>الحالة</TableHead><TableHead className="text-left">الإجراءات</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? Array.from({ length: 5 }).map((_, i) => <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j}><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>)
              : filtered.length === 0 ? <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">لا توجد مصروفات</TableCell></TableRow>
              : filtered.map((e) => (
                <TableRow key={e.id}>
                  <TableCell><div className="font-medium">{e.title}</div>{e.description && <div className="text-xs text-muted-foreground truncate max-w-[180px]">{e.description}</div>}</TableCell>
                  <TableCell>{e.category}</TableCell>
                  <TableCell>{e.employeeName ?? "—"}</TableCell>
                  <TableCell>{e.expenseDate}</TableCell>
                  <TableCell className="font-semibold">{e.currency} {Number(e.amount).toLocaleString()}</TableCell>
                  <TableCell><Badge className={statusColors[e.status]}>{statusLabels[e.status]}</Badge></TableCell>
                  <TableCell className="text-left"><div className="flex justify-end gap-1">
                    {e.status === "pending" && (<>
                      <Button variant="ghost" size="icon" className="text-emerald-600 h-8 w-8" onClick={() => quickUpdate(e.id, "approved")} disabled={quickId === e.id} title="موافقة"><CheckCircle className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="text-red-500 h-8 w-8" onClick={() => quickUpdate(e.id, "rejected")} disabled={quickId === e.id} title="رفض"><XCircle className="h-4 w-4" /></Button>
                    </>)}
                    <Button variant="ghost" size="icon" onClick={() => openEdit(e)}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteId(e.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div></TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader><DialogTitle>{editId ? "تعديل مصروف" : "إضافة مصروف"}</DialogTitle></DialogHeader>
          <Form {...form}><form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField control={form.control} name="title" render={({ field }) => (<FormItem><FormLabel>العنوان</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="category" render={({ field }) => (<FormItem><FormLabel>الفئة</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue placeholder="اختر" /></SelectTrigger></FormControl><SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="status" render={({ field }) => (<FormItem><FormLabel>الحالة</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{statusLabels[s]}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="amount" render={({ field }) => (<FormItem><FormLabel>المبلغ</FormLabel><FormControl><Input type="number" step="0.01" {...field} onChange={(e) => field.onChange(Number(e.target.value))} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="currency" render={({ field }) => (<FormItem><FormLabel>العملة</FormLabel><FormControl><Input {...field} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <FormField control={form.control} name="employeeName" render={({ field }) => (<FormItem><FormLabel>اسم الموظف</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="expenseDate" render={({ field }) => (<FormItem><FormLabel>التاريخ</FormLabel><FormControl><Input type="date" {...field} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="description" render={({ field }) => (<FormItem><FormLabel>الوصف</FormLabel><FormControl><Textarea {...field} rows={2} /></FormControl><FormMessage /></FormItem>)} />
            <DialogFooter className="flex-row-reverse gap-2">
              <Button type="submit" disabled={editMutation.isPending || createExpense.isPending}>{editId ? "تحديث" : "إضافة"} المصروف</Button>
              <Button variant="outline" type="button" onClick={() => setDialogOpen(false)}>إلغاء</Button>
            </DialogFooter>
          </form></Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent dir="rtl"><AlertDialogHeader><AlertDialogTitle>حذف المصروف</AlertDialogTitle><AlertDialogDescription>هذا الإجراء لا يمكن التراجع عنه.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse"><AlertDialogAction onClick={onDelete} className="bg-destructive text-destructive-foreground">حذف</AlertDialogAction><AlertDialogCancel>إلغاء</AlertDialogCancel></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
