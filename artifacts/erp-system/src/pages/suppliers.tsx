import { useState } from "react";
import { useListSuppliers, useCreateSupplier, useUpdateSupplier, useDeleteSupplier, getListSuppliersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Trash2, Search, Star } from "lucide-react";

const CATEGORIES = ["معدات صناعية", "إلكترونيات", "مواد خام", "معدات السلامة", "مواد كيميائية", "لوجستيات", "خدمات", "أخرى"];

const schema = z.object({
  name: z.string().min(1, "مطلوب"),
  contactName: z.string().optional(),
  email: z.string().email("بريد إلكتروني غير صالح"),
  phone: z.string().optional(),
  country: z.string().optional(),
  category: z.string().min(1, "مطلوب"),
  rating: z.number().min(0).max(5).optional(),
});
type FormData = z.infer<typeof schema>;

export default function Suppliers() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: suppliers, isPending } = useListSuppliers();
  const createSupplier = useCreateSupplier();
  const updateSupplier = useUpdateSupplier(editId ?? 0);
  const deleteSupplier = useDeleteSupplier(deleteId ?? 0);

  const form = useForm<FormData>({ resolver: zodResolver(schema), defaultValues: { name: "", contactName: "", email: "", phone: "", country: "", category: "" } });

  const filtered = (suppliers ?? []).filter((s) => !search || `${s.name} ${s.email}`.toLowerCase().includes(search.toLowerCase()));

  function openAdd() { setEditId(null); form.reset({ name: "", contactName: "", email: "", phone: "", country: "", category: "" }); setDialogOpen(true); }
  function openEdit(s: NonNullable<typeof suppliers>[0]) {
    setEditId(s.id);
    form.reset({ name: s.name, contactName: s.contactName ?? "", email: s.email, phone: s.phone ?? "", country: s.country ?? "", category: s.category, rating: s.rating ? Number(s.rating) : undefined });
    setDialogOpen(true);
  }
  function onSubmit(data: FormData) {
    if (editId) {
      updateSupplier.mutate({ data }, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListSuppliersQueryKey() }); setDialogOpen(false); toast({ title: "تم تحديث المورد" }); } });
    } else {
      createSupplier.mutate({ data }, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListSuppliersQueryKey() }); setDialogOpen(false); toast({ title: "تمت إضافة المورد" }); } });
    }
  }
  function onDelete() {
    deleteSupplier.mutate(undefined, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListSuppliersQueryKey() }); setDeleteId(null); toast({ title: "تم حذف المورد" }); } });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold">الموردون</h1><p className="text-sm text-muted-foreground mt-1">{filtered.length} مورد</p></div>
        <Button onClick={openAdd}><Plus className="h-4 w-4 ml-2" />إضافة مورد</Button>
      </div>

      <Card><CardContent className="p-4">
        <div className="relative max-w-sm"><Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="بحث في الموردين..." className="pr-9" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      </CardContent></Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow><TableHead>المورد</TableHead><TableHead>جهة الاتصال</TableHead><TableHead>الفئة</TableHead><TableHead>الدولة</TableHead><TableHead>التقييم</TableHead><TableHead>الطلبات</TableHead><TableHead className="text-left">الإجراءات</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? Array.from({ length: 5 }).map((_, i) => <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j}><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>)
              : filtered.length === 0 ? <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">لا يوجد موردون</TableCell></TableRow>
              : filtered.map((s) => (
                <TableRow key={s.id}>
                  <TableCell><div className="font-medium">{s.name}</div><div className="text-xs text-muted-foreground">{s.email}</div></TableCell>
                  <TableCell>{s.contactName ?? "—"}</TableCell>
                  <TableCell>{s.category}</TableCell>
                  <TableCell>{s.country ?? "—"}</TableCell>
                  <TableCell>
                    {s.rating ? (<div className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /><span className="text-sm font-medium">{Number(s.rating).toFixed(1)}</span></div>) : "—"}
                  </TableCell>
                  <TableCell>{s.totalOrders}</TableCell>
                  <TableCell className="text-left"><div className="flex justify-end gap-2">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(s)}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteId(s.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div></TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader><DialogTitle>{editId ? "تعديل مورد" : "إضافة مورد"}</DialogTitle></DialogHeader>
          <Form {...form}><form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>اسم الشركة</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="contactName" render={({ field }) => (<FormItem><FormLabel>اسم المسؤول</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="email" render={({ field }) => (<FormItem><FormLabel>البريد الإلكتروني</FormLabel><FormControl><Input type="email" {...field} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="phone" render={({ field }) => (<FormItem><FormLabel>الهاتف</FormLabel><FormControl><Input {...field} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="country" render={({ field }) => (<FormItem><FormLabel>الدولة</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="category" render={({ field }) => (<FormItem><FormLabel>الفئة</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue placeholder="اختر" /></SelectTrigger></FormControl><SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="rating" render={({ field }) => (<FormItem><FormLabel>التقييم (0–5)</FormLabel><FormControl><Input type="number" step="0.1" min="0" max="5" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <DialogFooter className="flex-row-reverse gap-2">
              <Button type="submit">{editId ? "تحديث" : "إضافة"} المورد</Button>
              <Button variant="outline" type="button" onClick={() => setDialogOpen(false)}>إلغاء</Button>
            </DialogFooter>
          </form></Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent dir="rtl"><AlertDialogHeader><AlertDialogTitle>حذف المورد</AlertDialogTitle><AlertDialogDescription>هذا الإجراء لا يمكن التراجع عنه.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse"><AlertDialogAction onClick={onDelete} className="bg-destructive text-destructive-foreground">حذف</AlertDialogAction><AlertDialogCancel>إلغاء</AlertDialogCancel></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
