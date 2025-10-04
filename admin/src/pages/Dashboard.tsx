import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Newspaper, Church, Music, BookOpen, Mic, Users, Star } from 'lucide-react';

const Dashboard = () => {
  const navigate = useNavigate();

  const quickActions = [
    {
      title: 'Manage News',
      description: 'Create and edit news articles',
      icon: Newspaper,
      action: () => navigate('/dashboard/news'),
      color: 'text-primary',
    },
    {
      title: 'Manage Sermons',
      description: 'Add and update sermon content',
      icon: Church,
      action: () => navigate('/dashboard/sermons'),
      color: 'text-primary',
    },
    {
      title: 'Manage Music',
      description: 'Upload and organize music',
      icon: Music,
      action: () => navigate('/dashboard/music'),
      color: 'text-secondary',
    },
    {
      title: 'Manage Books',
      description: 'Add books to the library',
      icon: BookOpen,
      action: () => navigate('/dashboard/books'),
      color: 'text-secondary',
    },
    {
      title: 'Manage Podcasts',
      description: 'Upload podcast episodes',
      icon: Mic,
      action: () => navigate('/dashboard/podcasts'),
      color: 'text-accent',
    },
    {
      title: 'Manage Users',
      description: 'View and edit user accounts',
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <CardTitle>Quick Stats</CardTitle>
          <CardDescription>Overview of your content</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-4 rounded-lg bg-muted">
              <p className="text-2xl font-bold text-primary">0</p>
              <p className="text-sm text-muted-foreground">News Articles</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-muted">
              <p className="text-2xl font-bold text-primary">0</p>
              <p className="text-sm text-muted-foreground">Sermons</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-muted">
              <p className="text-2xl font-bold text-secondary">0</p>
              <p className="text-sm text-muted-foreground">Music Tracks</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-muted">
              <p className="text-2xl font-bold text-accent">0</p>
              <p className="text-sm text-muted-foreground">Users</p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground mt-4 text-center">
            // TODO: Connect to backend API to fetch real statistics
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Dashboard;
