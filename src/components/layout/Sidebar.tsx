import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Building2,
  Home,
  Users,
  UserPlus,
  MessageSquare,
  Search,
  X,
  Shield,
  FileText,
  CreditCard,
  User,
  ClipboardList,
  ClipboardCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth, type UserRole } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useUnreadMessages } from "@/hooks/useUnreadMessages";
import { usePendingLeases } from "@/hooks/usePendingLeases";

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

interface NavItem {
  labelKey: string;
  label?: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

// FIXED: Agents now see the same items as landlords
// Agent sidebar is IDENTICAL to landlord sidebar
const navItems: NavItem[] = [
  // Dashboard - landlord, agent, admin
  {
    labelKey: "nav.dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    roles: ["landlord", "agent", "admin"],
  },
  // Admin Dashboard - admin only
  {
    labelKey: "nav.adminDashboard",
    href: "/admin",
    icon: Shield,
    roles: ["admin"],
  },
  // Properties - landlord, agent, admin
  {
    labelKey: "nav.properties",
    href: "/properties",
    icon: Building2,
    roles: ["landlord", "agent", "admin"],
  },
  // Units - landlord, agent, admin
  {
    labelKey: "nav.units",
    href: "/units",
    icon: Home,
    roles: ["landlord", "agent", "admin"],
  },
  // Tenants - landlord, agent, admin
  {
    labelKey: "nav.tenants",
    href: "/tenants",
    icon: Users,
    roles: ["landlord", "agent", "admin"],
  },
  // Agents - landlord, agent (agents can see other agents from same landlord)
  {
    labelKey: "nav.agents",
    href: "/agents",
    icon: UserPlus,
    roles: ["landlord", "agent"],
  },
  // Applications - landlord, agent, admin
  {
    labelKey: "nav.applications",
    label: "Applications",
    href: "/applications-manage",
    icon: ClipboardList,
    roles: ["landlord", "agent", "admin"],
  },
  // Leases - landlord, agent, admin
  {
    labelKey: "nav.leases",
    label: "Leases",
    href: "/leases",
    icon: FileText,
    roles: ["landlord", "agent", "admin"],
  },
  // Payments - landlord, agent, admin
  {
    labelKey: "nav.payments",
    label: "Payments",
    href: "/payments-manage",
    icon: CreditCard,
    roles: ["landlord", "agent", "admin"],
  },
  // Inspections - landlord, agent, tenant (all roles except admin)
  {
    labelKey: "nav.inspections",
    label: "Inspections",
    href: "/inspections",
    icon: ClipboardCheck,
    roles: ["landlord", "agent", "tenant"],
  },
  // Inbox - all roles
  {
    labelKey: "nav.inbox",
    label: "Inbox",
    href: "/messages",
    icon: MessageSquare,
    roles: ["landlord", "tenant", "admin", "agent"],
  },
  // Tenant-specific items below
  {
    labelKey: "nav.listings",
    label: "Listings",
    href: "/listings",
    icon: Search,
    roles: ["tenant"],
  },
  {
    labelKey: "nav.application",
    label: "Application",
    href: "/application",
    icon: ClipboardList,
    roles: ["tenant"],
  },
  {
    labelKey: "nav.lease",
    label: "Lease",
    href: "/lease",
    icon: FileText,
    roles: ["tenant"],
  },
  {
    labelKey: "nav.payments",
    label: "Payments",
    href: "/payments",
    icon: CreditCard,
    roles: ["tenant"],
  },
  {
    labelKey: "nav.account",
    label: "Account",
    href: "/account",
    icon: User,
    roles: ["tenant"],
  },
];

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const { unreadCount } = useUnreadMessages();
  const { hasPendingLease } = usePendingLeases();

  if (!user) return null;

  // Safely filter nav items - default to tenant if role is undefined
  const userRole = user.role || "tenant";
  const filteredNavItems = navItems.filter((item) =>
    item.roles.includes(userRole)
  );

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-16 z-40 h-[calc(100vh-4rem)] w-64 bg-background border-r transition-transform duration-300 lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Mobile close button */}
        <div className="flex items-center justify-end p-4 lg:hidden">
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Navigation */}
        <nav className="flex flex-col gap-1 p-4">
          {filteredNavItems.map((item) => {
            const isActive = location.pathname === item.href;
            const isMessagesLink = item.href === "/messages";
            const isLeaseLink = item.href === "/lease";
            const showMessagesBadge = isMessagesLink && unreadCount > 0;
            const showLeaseBadge = isLeaseLink && hasPendingLease;

            return (
              <NavLink
                key={item.href}
                to={item.href}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.icon className="h-5 w-5" />
                <span className="flex-1">
                  {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation keys */}
                  {item.label || t(item.labelKey as any)}
                </span>
                {showMessagesBadge && (
                  <Badge
                    variant="destructive"
                    className={cn(
                      "h-5 min-w-[20px] px-1.5 text-xs font-bold",
                      isActive && "bg-white text-primary"
                    )}
                  >
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </Badge>
                )}
                {showLeaseBadge && (
                  <Badge
                    className={cn(
                      "h-5 min-w-[20px] px-1.5 text-xs font-bold bg-yellow-500 hover:bg-yellow-600 text-white",
                      isActive && "bg-white text-yellow-600"
                    )}
                  >
                    !
                  </Badge>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t">
          <div className="text-xs text-muted-foreground text-center">
            RentsNova v1.0
          </div>
        </div>
      </aside>
    </>
  );
}
