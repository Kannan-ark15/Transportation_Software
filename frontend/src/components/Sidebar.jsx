import React, { useCallback, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    LayoutDashboard,
    Settings,
    ChevronRight,
    Database,
    FileText,
    ClipboardList,
    Landmark,
    Wallet,
    BarChart3,
    Truck,
    ReceiptText,
    Fuel,
    LogOut
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
    Sidebar as ShadcnSidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarGroupContent,
    useSidebar,
} from "@/components/ui/sidebar";
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";

const Sidebar = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { isMobile, state, setOpen, setOpenMobile } = useSidebar();
    const isSidebarHoveredRef = useRef(false);
    const hoverExpandedRef = useRef(false);
    const hoverCloseTimerRef = useRef(null);
    const authUser = (() => { try { return JSON.parse(localStorage.getItem('auth_user') || '{}'); } catch { return {}; } })();
    const displayName = authUser.full_name || authUser.email || 'Admin User';
    const initials = displayName.split(' ').filter(Boolean).slice(0, 2).map(s => s[0].toUpperCase()).join('') || 'A';

    useEffect(() => () => {
        if (hoverCloseTimerRef.current) clearTimeout(hoverCloseTimerRef.current);
    }, []);

    const closeSidebarAfterNavigation = useCallback(() => {
        if (isMobile) {
            setOpenMobile(false);
            return;
        }
        setOpen(false);
    }, [isMobile, setOpen, setOpenMobile]);

    const navigateAndCloseSidebar = useCallback((path, options = {}) => {
        if (!path || path === '#') return;
        navigate(path, options);
        closeSidebarAfterNavigation();
    }, [navigate, closeSidebarAfterNavigation]);

    const handleSidebarMouseEnter = useCallback(() => {
        if (isMobile) return;
        isSidebarHoveredRef.current = true;
        if (hoverCloseTimerRef.current) {
            clearTimeout(hoverCloseTimerRef.current);
            hoverCloseTimerRef.current = null;
        }
        if (state === 'collapsed') {
            hoverExpandedRef.current = true;
            setOpen(true);
        }
    }, [isMobile, state, setOpen]);

    const handleSidebarMouseLeave = useCallback(() => {
        if (isMobile) return;
        isSidebarHoveredRef.current = false;
        if (hoverExpandedRef.current) {
            if (hoverCloseTimerRef.current) clearTimeout(hoverCloseTimerRef.current);
            hoverCloseTimerRef.current = setTimeout(() => {
                if (isSidebarHoveredRef.current) return;
                hoverExpandedRef.current = false;
                setOpen(false);
                hoverCloseTimerRef.current = null;
            }, 180);
        }
    }, [isMobile, setOpen]);

    const menuItems = [
        {
            id: 'dashboard',
            label: 'Dashboard',
            icon: <LayoutDashboard className="w-5 h-5" />,
            path: '/'
        },
        {
            id: 'masters',
            label: 'Masters',
            icon: <Database className="w-5 h-5" />,
            hasSubmenu: true,
            submenu: [
                { label: 'Company Master', path: '/masters/company' },
                { label: 'Owner Master', path: '/masters/owners' },
                { label: 'Vehicle Master', path: '/masters/vehicles' },
                { label: 'Driver Master', path: '/masters/drivers' },
                { label: 'Pump Master', path: '/masters/pumps' },
                { label: 'Product Master', path: '/masters/products' },
                { label: 'Place Master', path: '/masters/places' },
                { label: 'Dealer Master', path: '/masters/dealers' },
                { label: 'Bank Master', path: '/masters/banks' },
                { label: 'User', path: '/masters/users' },
                { label: 'Rate Card Master', path: '/masters/rate-cards' }
            ]
        },
        {
            id: 'transactions',
            label: 'Transactions',
            icon: <ClipboardList className="w-5 h-5" />,
            hasSubmenu: true,
            submenu: [
                { label: 'Loading Advance', path: '/transactions/loading-advance' },
                { label: 'Driver Advance', path: '/transactions/driver-advance' },
                { label: 'Acknowledgement', path: '/transactions/acknowledgement' },
                { label: 'Balance Settlement', path: '/transactions/balance-settlement' },
                { label: 'Driver Settlement', path: '/transactions/own-vehicle-settlement' }
            ]
        },
        {
            id: 'compliance-reminder',
            label: 'Compliance',
            icon: <FileText className="w-5 h-5" />,
            path: '/compliance-payment-reminder'
        },
        {
            id: 'advances-loans',
            label: 'Advances and Loans',
            icon: <Landmark className="w-5 h-5" />,
            hasSubmenu: true,
            submenu: [
                { label: 'Loan Master', path: '/advances-loans/loan-master' },
                { label: 'Loan Repayment', path: '/advances-loans/loan-repayment' }
            ]
        },
        {
            id: 'cashbook',
            label: 'Cashbook',
            icon: <Wallet className="w-5 h-5" />,
            hasSubmenu: true,
            submenu: [
                { label: 'Payments', path: '/cashbook/payments' }
            ]
        },
        {
            id: 'gst',
            label: 'GST',
            icon: <ReceiptText className="w-5 h-5" />,
            hasSubmenu: true,
            submenu: [
                { label: 'Sales GST (Output)', path: '/gst/invoices' },
                { label: 'Purchase GST (Input)', path: '/gst/purchase-tracker' },
                { label: 'ITC Ledger (Import)', path: '/gst/itc-ledger' },
                { label: 'GST Filing', path: '/gst/filing' }
            ]
        },
        {
            id: 'station',
            label: 'Station',
            icon: <Fuel className="w-5 h-5" />,
            hasSubmenu: true,
            submenu: [
                { label: 'Product Set-up', path: '/station/products' },
                { label: 'Tank Set-up', path: '/station/tanks' },
                { label: 'Dispenser Set-up', path: '/station/dispensers' },
                { label: 'Nozzle Set-up', path: '/station/nozzles' },
                { label: 'Rate Set-up', path: '/station/rates' }
            ]
        },
        {
            id: 'templates',
            label: 'Templates',
            icon: <FileText className="w-5 h-5" />,
            path: '/templates'
        },
        {
            id: 'reports',
            label: 'Reports',
            icon: <BarChart3 className="w-5 h-5" />,
            path: '#'
        },
        {
            id: 'settings',
            label: 'Settings',
            icon: <Settings className="w-5 h-5" />,
            path: '#'
        }
    ];

    const isActive = (path) => {
        return location.pathname === path;
    };

    const isSubmenuActive = (submenu) => {
        return submenu.some(item => location.pathname === item.path);
    };

    return (
        <ShadcnSidebar
            collapsible="icon"
            className="border border-white/10 bg-[#2f343d] text-white shadow-soft rounded-3xl m-6 overflow-hidden transition-[width,left,right] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            onMouseEnter={handleSidebarMouseEnter}
            onMouseLeave={handleSidebarMouseLeave}
        >
            <SidebarHeader className="p-6 border-b border-white/10">
                <div className="flex items-center gap-3">
                    <Truck className="w-8 h-8 text-accent" />
                    <span className="text-xl font-bold text-white tracking-tight group-data-[collapsible=icon]:hidden">
                        Transport
                    </span>
                </div>
            </SidebarHeader>

            <SidebarContent className="py-6">
                <SidebarGroup>
                    <SidebarGroupLabel className="text-white/60 px-4 group-data-[collapsible=icon]:hidden">
                        Main Menu
                    </SidebarGroupLabel>
                    <SidebarGroupContent>
                        <SidebarMenu>
                            {menuItems.map((item) => (
                                <SidebarMenuItem key={item.id}>
                                    {item.hasSubmenu ? (
                                        <Collapsible
                                            defaultOpen={isSubmenuActive(item.submenu)}
                                            className="group/collapsible w-full"
                                        >
                                            <CollapsibleTrigger asChild>
                                                <SidebarMenuButton
                                                    tooltip={item.label}
                                                    className={cn(
                                                        "w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-200 text-sm font-medium",
                                                        isSubmenuActive(item.submenu)
                                                            ? "text-white bg-white/10 shadow-soft-inset"
                                                            : "text-white/70 hover:bg-white/10 hover:text-white"
                                                    )}
                                                >
                                                    {item.icon}
                                                    <span>{item.label}</span>
                                                    <ChevronRight className="ml-auto h-4 w-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                                                </SidebarMenuButton>
                                            </CollapsibleTrigger>
                                            <CollapsibleContent>
                                                <SidebarMenuSub className="border-l border-white/10 ml-6 mt-1">
                                                    {item.submenu.map((subItem) => (
                                                        <SidebarMenuSubItem key={subItem.path}>
                                                            <SidebarMenuSubButton
                                                                asChild
                                                                isActive={isActive(subItem.path)}
                                                            >
                                                                <a
                                                                    href={subItem.path}
                                                                    onClick={(e) => {
                                                                        e.preventDefault();
                                                                        navigateAndCloseSidebar(subItem.path);
                                                                    }}
                                                                    className={cn(
                                                                        "w-full text-sm py-2 px-3 rounded-lg transition-colors",
                                                                        isActive(subItem.path)
                                                                            ? "text-accent font-semibold bg-accent/15"
                                                                            : "text-white/60 hover:text-white hover:bg-white/10"
                                                                    )}
                                                                >
                                                                    {subItem.label}
                                                                </a>
                                                            </SidebarMenuSubButton>
                                                        </SidebarMenuSubItem>
                                                    ))}
                                                </SidebarMenuSub>
                                            </CollapsibleContent>
                                        </Collapsible>
                                    ) : (
                                        <SidebarMenuButton
                                            asChild
                                            isActive={isActive(item.path)}
                                            tooltip={item.label}
                                            className={cn(
                                                "w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-200 text-sm font-medium",
                                                isActive(item.path)
                                                    ? "bg-white/10 text-white shadow-soft"
                                                    : "text-white/70 hover:bg-white/10 hover:text-white"
                                            )}
                                        >
                                            <a
                                                href={item.path}
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    navigateAndCloseSidebar(item.path);
                                                }}
                                            >
                                                {item.icon}
                                                <span>{item.label}</span>
                                            </a>
                                        </SidebarMenuButton>
                                    )}
                                </SidebarMenuItem>
                            ))}
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>
            </SidebarContent>

            <SidebarFooter className="p-4 border-t border-white/10">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button className="w-full flex items-center gap-3 group-data-[collapsible=icon]:justify-center">
                            <div className="w-8 h-8 rounded-full bg-white text-[#2f343d] flex items-center justify-center text-sm font-semibold shadow-soft-inset">
                                {initials}
                            </div>
                            <div className="text-left group-data-[collapsible=icon]:hidden">
                                <p className="text-sm font-medium text-white leading-none">{displayName}</p>
                                <p className="text-xs text-white/60 mt-1">Administrator</p>
                            </div>
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-48">
                        <DropdownMenuLabel>Account</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            className="cursor-pointer"
                            onClick={() => {
                                localStorage.removeItem('auth_user');
                                navigateAndCloseSidebar('/login', { replace: true });
                            }}
                        >
                            <LogOut className="w-4 h-4 mr-2" /> Logout
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarFooter>
        </ShadcnSidebar>
    );
};

export default Sidebar;

