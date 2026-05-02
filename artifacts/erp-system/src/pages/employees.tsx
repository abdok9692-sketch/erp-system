import { useState } from "react";
import { useListEmployees, useCreateEmployee, useUpdateEmployee, useDeleteEmployee, getListEmployeesQueryKey } from "@workspace/api-client-react";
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

const statusColors: Record<string, string> = { active: "bg-emerald-100 text-emerald-800", inactive: "bg-gray-100 text-gray-600", on_leave: "bg-amber-100 text-amber-800" };
const statusLabels: Record<string, string> = { active: "نشط", inactive: "غير نشط", on_leave: "إجازة" };
const DEPARTMENTS = ["الهندسة", "الموارد البشرية", "المبيعات", "المالية", "العمليات", "التسويق", "تقنية المعلومات", "الشؤون القانونية"];
const STATUSES = ["active", "inactive", "on_leave"] as const;

const schema = z.object({
  firstName: z.string().min(1, "مطلوب"),
  lastName: z.string().min(1, "مطلوب"),
  email: z.string().email("بريد إلكتروني غير صالح"),
  phone: z.string().optional(),
  department: z.string().min(1, "مطلوب"),
  position: z.string().min(1, "مطلوب"),
  salary: z.number().min(0),
  status: z.enum(STATUSES),
  hireDate: z.string().min(1, "مطلوب"),
});
type FormData = z.infer<typeof schema>;

export default function Employees() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: employees, isPending } = useListEmployees();
  const createEmployee = useCreateEmployee();
  const updateEmployee = useUpdateEmployee(editId ?? 0);
  const deleteEmployee = useDeleteEmployee(deleteId ?? 0);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { firstName: "", lastName: "", email: "", phone: "", department: "", position: "", salary: 0, status: "active", hireDate: "" },
  });

  const filtered = (employees ?? []).filter((e) => {
    const q = search.toLowerCase();
    return (!q || `${e.firstName} ${e.lastName} ${e.email}`.toLowerCase().includes(q)) &&
      (deptFilter === "all" || e.department === deptFilter) &&
      (statusFilter === "all" || e.status === statusFilter);
  });

  function openAdd() { setEditId(null); form.reset({ firstName: "", lastName: "", email: "", phone: "", department: "", position: "", salary: 0, status: "active", hireDate: "" }); setDialogOpen(true); }
  function openEdit(e: NonNullable<typeof employees>[0]) {
    setEditId(e.id);
    form.reset({ firstName: e.firstName, lastName: e.lastName, email: e.email, phone: e.phone ?? "", department: e.department, position: e.position, salary: Number(e.salary), status: e.status as typeof STATUSES[number], hireDate: e.hireDate });
    setDialogOpen(true);
  }

  function onSubmit(data: FormData) {
    if (editId) {
      updateEmployee.mutate({ data }, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListEmployeesQueryKey() }); setDialogOpen(false); toast({ title: "تم تحديث الموظف" }); } });
    } else {
      createEmployee.mutate({ data }, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListEmployeesQueryKey() }); setDialogOpen(false); toast({ title: "تمت إضافة الموظف" }); } });
    }
  }

  function onDelete() {
    deleteEmployee.mutate(undefined, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListEmployeesQueryKey() }); setDeleteId(null); toast({ title: "تم حذف الموظف" }); } });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">الموظفون</h1>
          <p className="text-sm text-muted-foreground mt-1">{filtered.length} موظف</p>
        </div>
        <Button onClick={openAdd}><Plus className="h-4 w-4 ml-2" />إضافة موظف</Button>
      </div>

      <Card><CardContent className="p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="بحث في الموظفين..." className="pr-9" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select value={deptFilter} onValueChange={setDeptFilter}>
            <SelectTrigger className="w-44"><SelectValue placeholder="كل الأقسام" /></SelectTrigger>
            <SelectContent><SelectItem value="all">كل الأقسام</SelectItem>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36"><SelectValue placeholder="كل الحالات" /></SelectTrigger>
            <SelectContent><SelectItem value="all">كل الحالات</SelectItem>{STATUSES.map((s) => <SelectItem key={s} value={s}>{statusLabels[s]}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </CardContent></Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الاسم</TableHead><TableHead>القسم</TableHead><TableHead>المنصب</TableHead><TableHead>الراتب</TableHead><TableHead>الحالة</TableHead><TableHead>تاريخ التعيين</TableHead><TableHead className="text-left">الإجراءات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              Array.from({ length: 5 }).map((_, i) => <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j}><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>)
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">لا يوجد موظفون</TableCell></TableRow>
            ) : (
              filtered.map((e) => (
                <TableRow key={e.id}>
                  <TableCell><div className="font-medium">{e.firstName} {e.lastName}</div><div className="text-xs text-muted-foreground">{e.email}</div></TableCell>
                  <TableCell>{e.department}</TableCell>
                  <TableCell>{e.position}</TableCell>
                  <TableCell>${Number(e.salary).toLocaleString()}</TableCell>
                  <TableCell><Badge className={statusColors[e.status]}>{statusLabels[e.status]}</Badge></TableCell>
                  <TableCell>{e.hireDate}</TableCell>
                  <TableCell className="text-left"><div className="flex justify-end gap-2">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(e)}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteId(e.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div></TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg" dir="rtl">
          <DialogHeader><DialogTitle>{editId ? "تعديل موظف" : "إضافة موظف"}</DialogTitle></DialogHeader>
          <Form {...form}><form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="firstName" render={({ field }) => (<FormItem><FormLabel>الاسم الأول</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="lastName" render={({ field }) => (<FormItem><FormLabel>اسم العائلة</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <FormField control={form.control} name="email" render={({ field }) => (<FormItem><FormLabel>البريد الإلكتروني</FormLabel><FormControl><Input type="email" {...field} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="phone" render={({ field }) => (<FormItem><FormLabel>رقم الهاتف</FormLabel><FormControl><Input {...field} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="department" render={({ field }) => (<FormItem><FormLabel>القسم</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue placeholder="اختر" /></SelectTrigger></FormControl><SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="status" render={({ field }) => (<FormItem><FormLabel>الحالة</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{statusLabels[s]}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>)} />
            </div>
            <FormField control={form.control} name="position" render={({ field }) => (<FormItem><FormLabel>المنصب الوظيفي</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="salary" render={({ field }) => (<FormItem><FormLabel>الراتب ($)</FormLabel><FormControl><Input type="number" {...field} onChange={(e) => field.onChange(Number(e.target.value))} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="hireDate" render={({ field }) => (<FormItem><FormLabel>تاريخ التعيين</FormLabel><FormControl><Input type="date" {...field} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <DialogFooter className="flex-row-reverse gap-2">
              <Button type="submit" disabled={createEmployee.isPending || updateEmployee.isPending}>{editId ? "تحديث" : "إضافة"} الموظف</Button>
              <Button variant="outline" type="button" onClick={() => setDialogOpen(false)}>إلغاء</Button>
            </DialogFooter>
          </form></Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader><AlertDialogTitle>حذف الموظف</AlertDialogTitle><AlertDialogDescription>هذا الإجراء لا يمكن التراجع عنه.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse">
            <AlertDialogAction onClick={onDelete} className="bg-destructive text-destructive-foreground">حذف</AlertDialogAction>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
