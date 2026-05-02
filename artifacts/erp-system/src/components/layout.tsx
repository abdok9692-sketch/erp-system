import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Users,
  Building2,
  Package,
  ShoppingCart,
  FileText,
  CreditCard,
  Truck,
  FileUp,
  FolderKanban,
  LogOut,
  Bell,
  Search
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "لوحة التحكم", icon: LayoutDashboard },
    { href: "/employees", label: "الموظفون", icon: Users },
    { href: "/customers", label: "العملاء", icon: Building2 },
    { href: "/products", label: "المنتجات", icon: Package },
    { href: "/orders", label: "طلبات البيع", icon: ShoppingCart },
    { href: "/invoices", label: "الفواتير", icon: FileText },
    { href: "/expenses", label: "المصروفات", icon: CreditCard },
    { href: "/suppliers", label: "الموردون", icon: Truck },
    { href: "/purchase-orders", label: "أوامر الشراء", icon: FileUp },
    { href: "/projects", label: "المشاريع", icon: FolderKanban },
  ];

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden" dir="rtl">
      {/* Sidebar */}
      <aside className="w-64 bg-sidebar text-sidebar-foreground border-l border-sidebar-border flex flex-col shrink-0">
        <div className="h-16 flex items-center px-6 border-b border-sidebar-border">
          <span className="font-bold text-lg tracking-tight">نظام ERP</span>
        </div>
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-sm font-medium ${
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                }`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-sidebar-border">
          <div className="flex items-center gap-3 px-3 py-2 rounded-md text-sidebar-foreground/70 hover:bg-sidebar-accent/50 cursor-pointer text-sm font-medium transition-colors">
            <LogOut className="h-4 w-4 shrink-0" />
            تسجيل الخروج
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-16 bg-card border-b flex items-center justify-between px-8 shrink-0">
          <div className="flex items-center w-full max-w-md relative">
            <Search className="h-4 w-4 absolute right-3 text-muted-foreground" />
            <Input
              type="search"
              placeholder="بحث..."
              className="pr-9 bg-muted/50 border-none focus-visible:ring-1 text-right"
              dir="rtl"
            />
          </div>
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" className="text-muted-foreground rounded-full">
              <Bell className="h-5 w-5" />
            </Button>
            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm border border-primary/20">
              م
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-auto p-8">
          <div className="mx-auto max-w-7xl">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
