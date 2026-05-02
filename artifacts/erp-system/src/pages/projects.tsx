import { useState } from "react";
import { useListProjects, useCreateProject, useUpdateProject, useDeleteProject, getListProjectsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Pencil, Trash2 } from "lucide-react";

const statusColors: Record<string, string> = {
  planning: "bg-blue-100 text-blue-800", active: "bg-emerald-100 text-emerald-800",
  on_hold: "bg-amber-100 text-amber-800", completed: "bg-gray-100 text-gray-700",
  cancelled: "bg-red-100 text-red-700",
};
const STATUSES = ["planning", "active", "on_hold", "completed", "cancelled"] as const;
const statusLabels: Record<string, string> = { planning: "تخطيط", active: "نشط", on_hold: "متوقف مؤقتاً", completed: "مكتمل", cancelled: "ملغى" };

const schema = z.object({
  name: z.string().min(1, "مطلوب"),
  description: z.string().optional(),
  status: z.enum(STATUSES),
  budget: z.number().min(0),
  spent: z.number().min(0),
  progress: z.number().int().min(0).max(100),
  startDate: z.string().min(1, "مطلوب"),
  endDate: z.string().optional(),
  managerName: z.string().optional(),
  customerName: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

export default function Projects() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: projects, isPending } = useListProjects();
  const createProject = useCreateProject();
  const updateProject = useUpdateProject(editId ?? 0);
  const deleteProject = useDeleteProject(deleteId ?? 0);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", description: "", status: "planning", budget: 0, spent: 0, progress: 0, startDate: "", endDate: "", managerName: "", customerName: "" },
  });

  const filtered = (projects ?? []).filter((p) => statusFilter === "all" || p.status === statusFilter);

  function openAdd() { setEditId(null); form.reset({ name: "", description: "", status: "planning", budget: 0, spent: 0, progress: 0, startDate: "", endDate: "", managerName: "", customerName: "" }); setDialogOpen(true); }
  function openEdit(p: NonNullable<typeof projects>[0]) {
    setEditId(p.id);
    form.reset({ name: p.name, description: p.description ?? "", status: p.status as typeof STATUSES[number], budget: Number(p.budget), spent: Number(p.spent), progress: p.progress, startDate: p.startDate, endDate: p.endDate ?? "", managerName: p.managerName ?? "", customerName: p.customerName ?? "" });
    setDialogOpen(true);
  }
  function onSubmit(data: FormData) {
    if (editId) {
      updateProject.mutate({ data }, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListProjectsQueryKey() }); setDialogOpen(false); toast({ title: "تم تحديث المشروع" }); } });
    } else {
      createProject.mutate({ data }, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListProjectsQueryKey() }); setDialogOpen(false); toast({ title: "تم إنشاء المشروع" }); } });
    }
  }
  function onDelete() {
    deleteProject.mutate(undefined, { onSuccess: () => { qc.invalidateQueries({ queryKey: getListProjectsQueryKey() }); setDeleteId(null); toast({ title: "تم حذف المشروع" }); } });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold">المشاريع</h1><p className="text-sm text-muted-foreground mt-1">{filtered.length} مشروع</p></div>
        <Button onClick={openAdd}><Plus className="h-4 w-4 ml-2" />مشروع جديد</Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {["all", ...STATUSES].map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)} className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-all ${statusFilter === s ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"}`}>
            {s === "all" ? "الكل" : statusLabels[s]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {isPending ? Array.from({ length: 4 }).map((_, i) => <Card key={i}><CardContent className="p-6"><Skeleton className="h-36 w-full" /></CardContent></Card>)
          : filtered.length === 0 ? <div className="col-span-2 text-center py-16 text-muted-foreground">لا توجد مشاريع</div>
          : filtered.map((p) => {
            const budgetUsed = Number(p.budget) > 0 ? (Number(p.spent) / Number(p.budget)) * 100 : 0;
            return (
              <Card key={p.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base font-semibold">{p.name}</CardTitle>
                      {p.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{p.description}</p>}
                    </div>
                    <Badge className={statusColors[p.status]}>{statusLabels[p.status]}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div><span className="text-muted-foreground block">الميزانية</span><span className="font-semibold">${Number(p.budget).toLocaleString()}</span></div>
                    <div><span className="text-muted-foreground block">المنصرف</span><span className={`font-semibold ${budgetUsed > 90 ? "text-red-600" : ""}`}>${Number(p.spent).toLocaleString()}</span></div>
                    {p.customerName && <div><span className="text-muted-foreground block">العميل</span><span className="font-medium truncate block">{p.customerName}</span></div>}
                    {p.managerName && <div><span className="text-muted-foreground block">مدير المشروع</span><span className="font-medium truncate block">{p.managerName}</span></div>}
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                      <span>نسبة الإنجاز</span>
                      <span className="font-semibold text-foreground">{p.progress}%</span>
                    </div>
                    <Progress value={p.progress} className="h-2" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">{p.startDate} ← {p.endDate ?? "مستمر"}</span>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(p)}><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(p.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg" dir="rtl">
          <DialogHeader><DialogTitle>{editId ? "تعديل مشروع" : "مشروع جديد"}</DialogTitle></DialogHeader>
          <Form {...form}><form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>اسم المشروع</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="description" render={({ field }) => (<FormItem><FormLabel>الوصف</FormLabel><FormControl><Textarea {...field} rows={2} /></FormControl><FormMessage /></FormItem>)} />
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="status" render={({ field }) => (<FormItem><FormLabel>الحالة</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{statusLabels[s]}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="progress" render={({ field }) => (<FormItem><FormLabel>نسبة الإنجاز (%)</FormLabel><FormControl><Input type="number" min="0" max="100" {...field} onChange={(e) => field.onChange(Number(e.target.value))} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="budget" render={({ field }) => (<FormItem><FormLabel>الميزانية ($)</FormLabel><FormControl><Input type="number" {...field} onChange={(e) => field.onChange(Number(e.target.value))} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="spent" render={({ field }) => (<FormItem><FormLabel>المنصرف ($)</FormLabel><FormControl><Input type="number" {...field} onChange={(e) => field.onChange(Number(e.target.value))} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="startDate" render={({ field }) => (<FormItem><FormLabel>تاريخ البدء</FormLabel><FormControl><Input type="date" {...field} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="endDate" render={({ field }) => (<FormItem><FormLabel>تاريخ الانتهاء</FormLabel><FormControl><Input type="date" {...field} dir="ltr" /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="customerName" render={({ field }) => (<FormItem><FormLabel>العميل</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="managerName" render={({ field }) => (<FormItem><FormLabel>مدير المشروع</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
            </div>
            <DialogFooter className="flex-row-reverse gap-2">
              <Button type="submit">{editId ? "تحديث" : "إنشاء"} المشروع</Button>
              <Button variant="outline" type="button" onClick={() => setDialogOpen(false)}>إلغاء</Button>
            </DialogFooter>
          </form></Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent dir="rtl"><AlertDialogHeader><AlertDialogTitle>حذف المشروع</AlertDialogTitle><AlertDialogDescription>هذا الإجراء لا يمكن التراجع عنه.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse"><AlertDialogAction onClick={onDelete} className="bg-destructive text-destructive-foreground">حذف</AlertDialogAction><AlertDialogCancel>إلغاء</AlertDialogCancel></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
