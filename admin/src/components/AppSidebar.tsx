import { NavLink, useLocation } from 'react-router-dom';
import {
  Home,
  Newspaper,
  Star,
  Church,
  Music,
  BookOpen,
  Mic,
  Users as UsersIcon,
  User,
  Flag,
  ChevronDown,
  Plus,
  Edit,
} from 'lucide-react';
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
  { title: 'News', url: '/dashboard/news', icon: Newspaper },
  { title: 'Features', url: '/dashboard/features', icon: Star },
  {
    title: 'Churches',
    icon: Church,
    items: [
      { title: 'Add/Edit Sermons', url: '/dashboard/sermons', icon: Edit },
      { title: 'Featured Sermons', url: '/dashboard/sermons/featured', icon: Star },
    ],
  },
  {
    title: 'Music',
    icon: Music,
    items: [
      { title: 'Add/Edit Music', url: '/dashboard/music', icon: Edit },
      { title: 'Featured Music', url: '/dashboard/music/featured', icon: Star },
    ],
  },
  {
    title: 'Books',
    icon: BookOpen,
    items: [
      { title: 'Add/Edit Books', url: '/dashboard/books', icon: Edit },
      { title: 'Featured Books', url: '/dashboard/books/featured', icon: Star },
    ],
  },
  // COMMENTED OUT FOR MVP - Will be added post-launch
  // {
  //   title: 'Podcasts',
  //   icon: Mic,
  //   items: [
  //     { title: 'Add/Edit Podcasts', url: '/dashboard/podcasts', icon: Edit },
  //     { title: 'Featured Podcasts', url: '/dashboard/podcasts/featured', icon: Star },
  //   ],
  // },
  // {
  //   title: 'People',
  //   icon: User,
  //   items: [
  //     { title: 'Add/Edit People', url: '/dashboard/people', icon: Edit },
  //   ],
  // },
  {
    title: 'Users',
    icon: UsersIcon,
    items: [
      { title: 'Add/Edit Users', url: '/dashboard/users', icon: Edit },
    ],
  },
  { title: 'Review', url: '/dashboard/review', icon: Flag },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const location = useLocation();
  const currentPath = location.pathname;

  const isCollapsed = state === 'collapsed';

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
