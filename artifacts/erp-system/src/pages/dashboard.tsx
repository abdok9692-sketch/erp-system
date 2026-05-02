import { useGetDashboardSummary, useGetDashboardRecentActivity, useGetDashboardRevenueChart, useGetDashboardTopProducts } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, Users, Building2, ShoppingCart, FileText, AlertTriangle, FolderKanban, Clock } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

function StatCard({ title, value, icon: Icon, change, prefix = "", loading = false }: {
  title: string; value?: number; icon: React.FC<{ className?: string }>;
  change?: number; prefix?: string; loading?: boolean;
}) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm font-medium text-muted-foreground">{title}</span>
          <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center">
            <Icon className="h-4 w-4 text-primary" />
          </div>
        </div>
        {loading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <div className="text-2xl font-bold text-foreground">
            {prefix}{typeof value === "number" && value > 999 ? value.toLocaleString("ar-SA") : value}
          </div>
        )}
        {!loading && change !== undefined && (
          <div className={`flex items-center gap-1 mt-2 text-xs font-medium ${change >= 0 ? "text-emerald-600" : "text-red-500"}`}>
            {change >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {Math.abs(change)}% مقارنة بالشهر الماضي
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function activityColor(type: string) {
  const map: Record<string, string> = {
    order: "bg-blue-500", invoice: "bg-emerald-500", employee: "bg-violet-500",
    customer: "bg-orange-500", expense: "bg-red-500", project: "bg-cyan-500",
  };
  return map[type] ?? "bg-gray-400";
}

const MONTH_AR: Record<string, string> = {
  Jan: "يناير", Feb: "فبراير", Mar: "مارس", Apr: "أبريل",
  May: "مايو", Jun: "يونيو", Jul: "يوليو", Aug: "أغسطس",
  Sep: "سبتمبر", Oct: "أكتوبر", Nov: "نوفمبر", Dec: "ديسمبر",
};

export default function Dashboard() {
  const { data: summary, isPending: summaryLoading } = useGetDashboardSummary();
  const { data: activity, isPending: activityLoading } = useGetDashboardRecentActivity();
  const { data: revenueChart, isPending: chartLoading } = useGetDashboardRevenueChart();
  const { data: topProducts, isPending: topLoading } = useGetDashboardTopProducts();

  const chartData = (revenueChart ?? []).map((d) => ({ ...d, month: MONTH_AR[d.month] ?? d.month }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">لوحة التحكم</h1>
        <p className="text-sm text-muted-foreground mt-1">نظرة عامة على أداء الأعمال</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="إجمالي الإيرادات" value={summary?.totalRevenue} icon={TrendingUp} change={summary?.revenueGrowth} prefix="$" loading={summaryLoading} />
        <StatCard title="إجمالي المصروفات" value={summary?.totalExpenses} icon={TrendingDown} change={summary?.expensesGrowth} prefix="$" loading={summaryLoading} />
        <StatCard title="الموظفون" value={summary?.totalEmployees} icon={Users} loading={summaryLoading} />
        <StatCard title="العملاء" value={summary?.totalCustomers} icon={Building2} loading={summaryLoading} />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="إجمالي الطلبات" value={summary?.totalOrders} icon={ShoppingCart} loading={summaryLoading} />
        <StatCard title="الفواتير المعلقة" value={summary?.pendingInvoices} icon={FileText} loading={summaryLoading} />
        <StatCard title="منتجات منخفضة المخزون" value={summary?.lowStockProducts} icon={AlertTriangle} loading={summaryLoading} />
        <StatCard title="المشاريع النشطة" value={summary?.activeProjects} icon={FolderKanban} loading={summaryLoading} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base font-semibold">الإيرادات مقابل المصروفات</CardTitle>
          </CardHeader>
          <CardContent>
            {chartLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(222,47%,11%)" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="hsl(222,47%,11%)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(0,84%,60%)" stopOpacity={0.12} />
                      <stop offset="95%" stopColor="hsl(0,84%,60%)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,32%,91%)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: number) => [`$${v.toLocaleString()}`, ""]} />
                  <Legend />
                  <Area type="monotone" dataKey="revenue" name="الإيرادات" stroke="hsl(222,47%,11%)" fill="url(#colorRevenue)" strokeWidth={2} />
                  <Area type="monotone" dataKey="expenses" name="المصروفات" stroke="hsl(0,84%,60%)" fill="url(#colorExpenses)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">أفضل المنتجات مبيعاً</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {topLoading ? (
              Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)
            ) : (
              (topProducts ?? []).map((p, i) => (
                <div key={p.id} className="flex items-center justify-between py-1.5 border-b last:border-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-muted-foreground w-4">{i + 1}</span>
                    <div>
                      <p className="text-sm font-medium leading-none truncate max-w-[140px]">{p.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{p.totalSold} وحدة مباعة</p>
                    </div>
                  </div>
                  <span className="text-sm font-semibold">${p.totalRevenue.toLocaleString()}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Clock className="h-4 w-4" /> آخر النشاطات
          </CardTitle>
        </CardHeader>
        <CardContent>
          {activityLoading ? (
            <div className="space-y-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
          ) : !activity?.length ? (
            <p className="text-sm text-muted-foreground text-center py-6">لا توجد نشاطات حديثة</p>
          ) : (
            <div className="space-y-1">
              {activity.map((a) => (
                <div key={a.id} className="flex items-center gap-3 py-2.5 border-b last:border-0">
                  <div className={`h-2 w-2 rounded-full shrink-0 ${activityColor(a.type)}`} />
                  <p className="text-sm text-foreground flex-1">{a.description}</p>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {new Date(a.createdAt).toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
