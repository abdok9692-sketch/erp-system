import { useState } from "react";
import { useListCustomers, useCreateCustomer, useUpdateCustomer, useDeleteCustomer, getListCustomersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Trash2, Search } from "lucide-react";

const statusColors: Record<string, string> = { active: "bg-emerald-100 text-emerald-800", inactive: "bg-gray-100 text-gray-600", lead: "bg-blue-100 text-blue-800" };
const statusLabels: Record<string, string> = { active: "نشط", inactive: "غير نشط", lead: "عميل محتمل" };
const STATUSES = ["active", "inactive", "lead"] as const;

const schema = z.object({
  name: z.string().min(1, "مطلوب"),
  email: z.string().email("بريد إلكتروني غير صالح"),
  phone: z.string().optional(),
  company: z.string().optional(),
  country: z.string().optional(),
  status: z.enum(STATUSES),
});
type FormData = z.infer<typeof schema>;

export default function Customers() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: customers, isPending } = useListCustomers();
  const createCustomer = useCreateCustomer();
  const updateCustomer = useUpdateCustomer(editId ?? 0);
  const deleteCustomer = useDeleteCustomer(deleteId ?? 0);

  const form = useForm<FormData>({ resolver: zodResolver(schema), defaultValues: { name: "", email: "", phone: "", company: "", country: "", status: "active" } });

  const filtered = (customers ?? []).filter((c) =>
    (!search || `${c.name} ${c.email} ${c.company ?? ""}`.toLowerCase().includes(search.toLowerCase())) &&
    (statusFilter === "all" || c.status === statusFilter)
  );

  function openAdd() { setEditId(null); form.reset({ name: "", email: "", phone: "", company: "", country: "", status: "active" }); setDialogOpen(true); }
  function openEdit(c: NonNullable<typeof customers>[0]) {
    setEditId(c.id);
    form.reset({ name: c.name, email: c.email, phone: c.phone ?? "", company: c.company ?? "", country: c.country ?? "", status: c.status as typeof STATUSES[number] });
    setDialogOpen(true);
  }
  function onSubmit(data: FormData) {
    if (editId) {
      updateCustomer.mutate({ data }, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListCustomersQueryKey() }); setDialogOpen(false); toast({ title: "تم تحديث العميل" }); } });
    } else {
      createCustomer.mutate({ data }, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListCustomersQueryKey() }); setDialogOpen(false); toast({ title: "تمت إضافة العميل" }); } });
    }
  }
  function onDelete() {
    deleteCustomer.mutate(undefined, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListCustomersQueryKey() }); setDeleteId(null); toast({ title: "تم حذف العميل" }); } });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold">العملاء</h1><p className="text-sm text-muted-foreground mt-1">{filtered.length} عميل</p></div>
        <Button onClick={openAdd}><Plus className="h-4 w-4 ml-2" />إضافة عميل</Button>
      </div>

      <Card><CardContent className="p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-48"><Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="بحث في العملاء..." className="pr-9" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger className="w-40"><SelectValue placeholder="كل الحالات" /></SelectTrigger><SelectContent><SelectItem value="all">كل الحالات</SelectItem>{STATUSES.map((s) => <SelectItem key={s} value={s}>{statusLabels[s]}</SelectItem>)}</SelectContent></Select>
        </div>
      </CardContent></Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow><TableHead>الاسم</TableHead><TableHead>الشركة</TableHead><TableHead>الدولة</TableHead><TableHead>الطلبات</TableHead><TableHead>إجمالي الإنفاق</TableHead><TableHead>الحالة</TableHead><TableHead className="text-left">الإجراءات</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? Array.from({ length: 5 }).map((_, i) => <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j}><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>)
              : filtered.length === 0 ? <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">لا يوجد عملاء</TableCell></TableRow>
              : filtered.map((c) => (
                <TableRow key={c.id}>
                  <TableCell><div className="font-medium">{c.name}</div><div className="text-xs text-muted-foreground">{c.email}</div></TableCell>
                  <TableCell>{c.company ?? "—"}</TableCell><TableCell>{c.country ?? "—"}</TableCell>
                  <TableCell>{c.totalOrders}</TableCell><TableCell>${Number(c.totalSpent).toLocaleString()}</TableCell>
                  <TableCell><Badge className={statusColors[c.status]}>{statusLabels[c.status]}</Badge></TableCell>
                  <TableCell className="text-left"><div className="flex justify-end gap-2">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(c)}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteId(c.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div></TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader><DialogTitle>{editId ? "تعديل عميل" : "إضافة عميل"}</DialogTitle></DialogHeader>
          <Form {...form}><form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>الاسم</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="email" render={({ field }) => (<FormItem><FormLabel>البريد الإلكتروني</FormLabel><FormControl><Input type="email" {...field} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="phone" render={({ field }) => (<FormItem><FormLabel>الهاتف</FormLabel><FormControl><Input {...field} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="country" render={({ field }) => (<FormItem><FormLabel>الدولة</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <FormField control={form.control} name="company" render={({ field }) => (<FormItem><FormLabel>الشركة</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="status" render={({ field }) => (<FormItem><FormLabel>الحالة</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{statusLabels[s]}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>)} />
            <DialogFooter className="flex-row-reverse gap-2">
              <Button type="submit">{editId ? "تحديث" : "إضافة"} العميل</Button>
              <Button variant="outline" type="button" onClick={() => setDialogOpen(false)}>إلغاء</Button>
            </DialogFooter>
          </form></Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent dir="rtl"><AlertDialogHeader><AlertDialogTitle>حذف العميل</AlertDialogTitle><AlertDialogDescription>هذا الإجراء لا يمكن التراجع عنه.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse"><AlertDialogAction onClick={onDelete} className="bg-destructive text-destructive-foreground">حذف</AlertDialogAction><AlertDialogCancel>إلغاء</AlertDialogCancel></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
