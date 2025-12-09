import { NavLink, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
import axios from 'axios';
import { getAuthToken } from '@/lib/auth';
import {
  Home,
  Star,
  BookOpen,
  Users as UsersIcon,
  Flag,
  Shield,
  ChevronDown,
  Edit,
  Calendar,
  AlertOctagon,
  Megaphone,
  Info,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

const navigationItems = [
  { title: 'Home', url: '/dashboard', icon: Home },
  {
    title: 'Books',
    icon: BookOpen,
    items: [
      { title: 'Add/Edit Books', url: '/dashboard/books', icon: Edit },
      { title: 'Featured Books', url: '/dashboard/books/featured', icon: Star },
    ],
  },
  {
    title: 'Concerts',
    icon: Calendar,
    items: [
      { title: 'Add/Edit Concerts', url: '/dashboard/concerts', icon: Edit },
      { title: 'Featured Concerts', url: '/dashboard/concerts/featured', icon: Star },
    ],
  },
  {
    title: 'Users',
    icon: UsersIcon,
    items: [
      { title: 'Add/Edit Users', url: '/dashboard/users', icon: Edit },
    ],
  },
  { title: 'Influencers', url: '/dashboard/influencers', icon: Megaphone },
  { title: 'Whitelist', url: '/dashboard/whitelist', icon: Shield },
  { title: 'Prayer Reports', url: '/dashboard/prayer-reports', icon: Flag },
  { title: 'Review Station', url: '/dashboard/review-station', icon: AlertOctagon, showBadge: true },
  { title: 'Moderation History', url: '/dashboard/moderation-logs', icon: Shield },
  {
    title: 'App Content',
    icon: Megaphone,
    items: [
      { title: 'App News', url: '/dashboard/app-news', icon: Megaphone },
      { title: 'Attributions', url: '/dashboard/app-attributions', icon: Info },
    ],
  },
];

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

export function AppSidebar() {
  const { state } = useSidebar();
  const location = useLocation();
  const currentPath = location.pathname;
  const [reviewCount, setReviewCount] = useState(0);

  const isCollapsed = state === 'collapsed';

  // Fetch review count on mount and every 30 seconds
  useEffect(() => {
    const fetchReviewCount = async () => {
      try {
        const token = await getAuthToken();
        if (!token) return;

        const response = await axios.get(`${API_URL}/admin/moderation-logs/unreviewed`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          params: {
            limit: 1, // We only need the count
          },
        });

        setReviewCount(response.data.total || 0);
      } catch (error) {
        console.error('Error fetching review count:', error);
      }
    };

    fetchReviewCount();
    const interval = setInterval(fetchReviewCount, 30000); // Refresh every 30 seconds

    return () => clearInterval(interval);
  }, []);

  return (
    <Sidebar collapsible="icon">
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigationItems.map((item) => {
                if (item.items) {
                  const isActive = item.items.some((subItem) => currentPath === subItem.url);
                  return (
                    <Collapsible
                      key={item.title}
                      defaultOpen={isActive}
                      className="group/collapsible"
                    >
                      <SidebarMenuItem>
                        <CollapsibleTrigger asChild>
                          <SidebarMenuButton>
                            <item.icon className="h-4 w-4" />
                            <span>{item.title}</span>
                            <ChevronDown className="ml-auto h-4 w-4 transition-transform group-data-[state=open]/collapsible:rotate-180" />
                          </SidebarMenuButton>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <SidebarMenuSub>
                            {item.items.map((subItem) => (
                              <SidebarMenuSubItem key={subItem.title}>
                                <SidebarMenuSubButton asChild>
                                  <NavLink
                                    to={subItem.url}
                                    className={({ isActive }) =>
                                      isActive
                                        ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                                        : ''
                                    }
                                  >
                                    <subItem.icon className="h-4 w-4" />
                                    <span>{subItem.title}</span>
                                  </NavLink>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            ))}
                          </SidebarMenuSub>
                        </CollapsibleContent>
                      </SidebarMenuItem>
                    </Collapsible>
                  );
                }

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <NavLink
                        to={item.url}
                        className={({ isActive }) =>
                          isActive
                            ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                            : ''
                        }
                      >
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                        {item.showBadge && reviewCount > 0 && (
                          <Badge variant="destructive" className="ml-auto">
                            {reviewCount}
                          </Badge>
                        )}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
