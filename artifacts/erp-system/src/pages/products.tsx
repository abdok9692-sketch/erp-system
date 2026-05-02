import { useState } from "react";
import { useListProducts, useCreateProduct, useUpdateProduct, useDeleteProduct, getListProductsQueryKey } from "@workspace/api-client-react";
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
import { Plus, Pencil, Trash2, Search, AlertTriangle } from "lucide-react";

const CATEGORIES = ["معدات صناعية", "إلكترونيات", "مواد خام", "معدات السلامة", "قطع غيار", "مواد كيميائية", "أدوات", "أخرى"];

const schema = z.object({
  name: z.string().min(1, "مطلوب"),
  sku: z.string().min(1, "مطلوب"),
  category: z.string().min(1, "مطلوب"),
  description: z.string().optional(),
  price: z.number().min(0),
  cost: z.number().min(0),
  stock: z.number().int().min(0),
  minStock: z.number().int().min(0),
  unit: z.string().min(1, "مطلوب"),
});
type FormData = z.infer<typeof schema>;

export default function Products() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: products, isPending } = useListProducts();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct(editId ?? 0);
  const deleteProduct = useDeleteProduct(deleteId ?? 0);

  const form = useForm<FormData>({ resolver: zodResolver(schema), defaultValues: { name: "", sku: "", category: "", description: "", price: 0, cost: 0, stock: 0, minStock: 5, unit: "قطعة" } });

  const filtered = (products ?? []).filter((p) =>
    (!search || `${p.name} ${p.sku}`.toLowerCase().includes(search.toLowerCase())) &&
    (catFilter === "all" || p.category === catFilter) &&
    (!lowStockOnly || p.stock <= p.minStock)
  );

  function openAdd() { setEditId(null); form.reset({ name: "", sku: "", category: "", description: "", price: 0, cost: 0, stock: 0, minStock: 5, unit: "قطعة" }); setDialogOpen(true); }
  function openEdit(p: NonNullable<typeof products>[0]) {
    setEditId(p.id);
    form.reset({ name: p.name, sku: p.sku, category: p.category, description: p.description ?? "", price: Number(p.price), cost: Number(p.cost), stock: p.stock, minStock: p.minStock, unit: p.unit });
    setDialogOpen(true);
  }
  function onSubmit(data: FormData) {
    if (editId) {
      updateProduct.mutate({ data }, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListProductsQueryKey() }); setDialogOpen(false); toast({ title: "تم تحديث المنتج" }); } });
    } else {
      createProduct.mutate({ data }, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListProductsQueryKey() }); setDialogOpen(false); toast({ title: "تمت إضافة المنتج" }); } });
    }
  }
  function onDelete() {
    deleteProduct.mutate(undefined, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListProductsQueryKey() }); setDeleteId(null); toast({ title: "تم حذف المنتج" }); } });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold">المنتجات والمخزون</h1><p className="text-sm text-muted-foreground mt-1">{filtered.length} منتج</p></div>
        <Button onClick={openAdd}><Plus className="h-4 w-4 ml-2" />إضافة منتج</Button>
      </div>

      <Card><CardContent className="p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-48"><Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="بحث في المنتجات..." className="pr-9" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <Select value={catFilter} onValueChange={setCatFilter}><SelectTrigger className="w-48"><SelectValue placeholder="كل الفئات" /></SelectTrigger><SelectContent><SelectItem value="all">كل الفئات</SelectItem>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
          <Button variant={lowStockOnly ? "default" : "outline"} onClick={() => setLowStockOnly(!lowStockOnly)} className="gap-2"><AlertTriangle className="h-4 w-4" />مخزون منخفض</Button>
        </div>
      </CardContent></Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow><TableHead>المنتج</TableHead><TableHead>الرمز</TableHead><TableHead>الفئة</TableHead><TableHead>السعر</TableHead><TableHead>التكلفة</TableHead><TableHead>المخزون</TableHead><TableHead className="text-left">الإجراءات</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? Array.from({ length: 5 }).map((_, i) => <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j}><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>)
              : filtered.length === 0 ? <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">لا توجد منتجات</TableCell></TableRow>
              : filtered.map((p) => {
                const isLow = p.stock <= p.minStock;
                return (
                  <TableRow key={p.id}>
                    <TableCell><div className="font-medium">{p.name}</div>{p.description && <div className="text-xs text-muted-foreground truncate max-w-[200px]">{p.description}</div>}</TableCell>
                    <TableCell className="font-mono text-sm">{p.sku}</TableCell>
                    <TableCell>{p.category}</TableCell>
                    <TableCell>${Number(p.price).toLocaleString()}</TableCell>
                    <TableCell>${Number(p.cost).toLocaleString()}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className={isLow ? "text-red-600 font-semibold" : ""}>{p.stock} {p.unit}</span>
                        {isLow && <Badge className="bg-red-100 text-red-700 text-xs px-1.5">منخفض</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="text-left"><div className="flex justify-end gap-2">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(p)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteId(p.id)}><Trash2 className="h-4 w-4" /></Button>
                    </div></TableCell>
                  </TableRow>
                );
              })}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg" dir="rtl">
          <DialogHeader><DialogTitle>{editId ? "تعديل منتج" : "إضافة منتج"}</DialogTitle></DialogHeader>
          <Form {...form}><form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>الاسم</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="sku" render={({ field }) => (<FormItem><FormLabel>رمز المنتج (SKU)</FormLabel><FormControl><Input {...field} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="category" render={({ field }) => (<FormItem><FormLabel>الفئة</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue placeholder="اختر" /></SelectTrigger></FormControl><SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="unit" render={({ field }) => (<FormItem><FormLabel>وحدة القياس</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="price" render={({ field }) => (<FormItem><FormLabel>السعر ($)</FormLabel><FormControl><Input type="number" step="0.01" {...field} onChange={(e) => field.onChange(Number(e.target.value))} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="cost" render={({ field }) => (<FormItem><FormLabel>التكلفة ($)</FormLabel><FormControl><Input type="number" step="0.01" {...field} onChange={(e) => field.onChange(Number(e.target.value))} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="stock" render={({ field }) => (<FormItem><FormLabel>الكمية في المخزون</FormLabel><FormControl><Input type="number" {...field} onChange={(e) => field.onChange(Number(e.target.value))} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="minStock" render={({ field }) => (<FormItem><FormLabel>الحد الأدنى للمخزون</FormLabel><FormControl><Input type="number" {...field} onChange={(e) => field.onChange(Number(e.target.value))} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <DialogFooter className="flex-row-reverse gap-2">
              <Button type="submit">{editId ? "تحديث" : "إضافة"} المنتج</Button>
              <Button variant="outline" type="button" onClick={() => setDialogOpen(false)}>إلغاء</Button>
            </DialogFooter>
          </form></Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent dir="rtl"><AlertDialogHeader><AlertDialogTitle>حذف المنتج</AlertDialogTitle><AlertDialogDescription>هذا الإجراء لا يمكن التراجع عنه.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse"><AlertDialogAction onClick={onDelete} className="bg-destructive text-destructive-foreground">حذف</AlertDialogAction><AlertDialogCancel>إلغاء</AlertDialogCancel></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
