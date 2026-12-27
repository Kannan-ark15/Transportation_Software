import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import { Search, Bell, Settings, Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";

const LayoutContent = ({ children }) => {
    return (
        <SidebarInset
            className="min-w-0 w-full flex flex-col min-h-screen bg-transparent"
        >
            <header className="sticky top-2 z-40 mx-3 mt-3 flex h-14 max-w-full items-center justify-between rounded-full border border-border/60 bg-white/70 px-3 shadow-soft backdrop-blur-md sm:top-4 sm:mx-6 sm:mt-5 sm:px-5 lg:mx-8 lg:mt-6 lg:px-6">
                <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
                    <SidebarTrigger className="text-muted-foreground hover:text-foreground" />

                    <div className="relative max-w-md w-full hidden sm:block">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                            type="text"
                            placeholder="Search..."
                            className="pl-10 bg-white/80 border-border/60 focus:bg-white transition-all rounded-full h-9 shadow-soft-inset placeholder:text-muted-foreground"
                        />
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <div className="h-6 w-px bg-border/80 mx-2"></div>

                    <Button variant="ghost" className="flex items-center gap-2 px-2 hover:bg-muted/60 rounded-full">
                        <div className="w-8 h-8 rounded-full bg-foreground text-background flex items-center justify-center text-sm font-semibold shadow-soft-inset">
                            A
                        </div>
                        <div className="text-left hidden md:block">
                            <p className="text-sm font-medium text-foreground leading-none">Admin User</p>
                            <p className="text-xs text-muted-foreground mt-1">Administrator</p>
                        </div>
                    </Button>
                </div>
            </header>

            <main className="min-w-0 w-full flex-1 overflow-x-hidden p-3 pt-4 sm:p-5 sm:pt-5 lg:p-8 lg:pt-6">
                {children}
            </main>
        </SidebarInset>
    );
};

const Layout = ({ children }) => {
    const content = children ?? <Outlet />;

    return (
        <SidebarProvider>
            <Sidebar />
            <LayoutContent>
                {content}
            </LayoutContent>
        </SidebarProvider>
    );
};

export default Layout;
