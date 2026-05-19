import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { BookOpen, Music, Users, ShieldAlert, Eye, Newspaper, TrendingUp, UserCheck, Star } from 'lucide-react';

const Dashboard = () => {
  const navigate = useNavigate();

  const quickActions = [
    {
      title: 'Review Station',
      description: 'Review flagged prayer requests',
      icon: ShieldAlert,
      action: () => navigate('/dashboard/review-station'),
      color: 'text-red-500',
    },
    {
      title: 'Prayer Reports',
      description: 'View user-reported content',
      icon: Eye,
      action: () => navigate('/dashboard/prayer-reports'),
      color: 'text-orange-500',
    },
    {
      title: 'Manage Books',
      description: 'Add and edit book recommendations',
      icon: BookOpen,
      action: () => navigate('/dashboard/books'),
      color: 'text-primary',
    },
    {
      title: 'Manage Concerts',
      description: 'Add and edit concert listings',
      icon: Music,
      action: () => navigate('/dashboard/concerts'),
      color: 'text-primary',
    },
    {
      title: 'App News',
      description: 'Manage in-app announcements',
      icon: Newspaper,
      action: () => navigate('/dashboard/app-news'),
      color: 'text-blue-500',
    },
    {
      title: 'Influencers',
      description: 'Track referral conversions',
      icon: TrendingUp,
      action: () => navigate('/dashboard/influencers'),
      color: 'text-green-500',
    },
    {
      title: 'Whitelist',
      description: 'Manage subscription whitelist',
      icon: UserCheck,
      action: () => navigate('/dashboard/whitelist'),
      color: 'text-purple-500',
    },
    {
      title: 'Manage Users',
      description: 'View and manage user accounts',
      icon: Users,
      action: () => navigate('/dashboard/users'),
      color: 'text-muted-foreground',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Welcome to Admin Dashboard</h1>
        <p className="text-muted-foreground">
          Manage all your church content in one place
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {quickActions.map((action) => (
          <Card
            key={action.title}
            className="hover:shadow-elevation-md transition-shadow cursor-pointer"
            onClick={action.action}
          >
            <CardHeader>
              <div className="flex items-start justify-between">
                <action.icon className={`h-8 w-8 ${action.color}`} />
              </div>
              <CardTitle className="mt-4">{action.title}</CardTitle>
              <CardDescription>{action.description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default Dashboard;
