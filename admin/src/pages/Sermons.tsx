import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Plus, Search, Edit, Trash2, Church } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

// TODO: Replace with actual data from backend
const mockSermons = [
  {
    id: 1,
    title: 'The Power of Faith',
    speaker: 'Pastor John Smith',
    date: '2024-03-10',
    scripture: 'Hebrews 11:1-6',
    description: 'A powerful message about faith',
    mediaUrl: 'https://example.com/sermon1.mp3',
    tags: ['Faith', 'Inspiration'],
  },
  {
    id: 2,
    title: 'Grace and Mercy',
    speaker: 'Pastor Sarah Johnson',
    date: '2024-03-03',
    scripture: 'Ephesians 2:8-9',
    description: 'Understanding God\'s grace',
    mediaUrl: 'https://example.com/sermon2.mp3',
    tags: ['Grace', 'Salvation'],
  },
];

const Sermons = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    speaker: '',
    date: '',
    scripture: '',
    description: '',
    mediaUrl: '',
    tags: '',
  });

  const handleDelete = (id: number) => {
    setSelectedItem(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    // TODO: Call backend API to delete sermon
    console.log('Deleting sermon:', selectedItem);
    setDeleteDialogOpen(false);
    setSelectedItem(null);
  };

  const handleEdit = (sermon: typeof mockSermons[0]) => {
    setFormData({
      title: sermon.title,
      speaker: sermon.speaker,
      date: sermon.date,
      scripture: sermon.scripture,
      description: sermon.description,
      mediaUrl: sermon.mediaUrl,
      tags: sermon.tags.join(', '),
    });
    setSelectedItem(sermon.id);
    setEditDialogOpen(true);
  };

  const handleAddNew = () => {
    setFormData({
      title: '',
      speaker: '',
      date: '',
      scripture: '',
      description: '',
      mediaUrl: '',
      tags: '',
    });
    setSelectedItem(null);
    setEditDialogOpen(true);
  };

  const handleSave = () => {
    // TODO: Call backend API to save sermon (create or update)
    console.log(selectedItem ? 'Updating sermon:' : 'Creating sermon:', formData);
    setEditDialogOpen(false);
  };

  const filteredSermons = mockSermons.filter((item) =>
    item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.speaker.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.scripture.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Sermons Management</h1>
          <p className="text-muted-foreground mt-1">
            Add and manage sermon content
          </p>
        </div>
        <Button className="gap-2" onClick={handleAddNew}>
          <Plus className="h-4 w-4" />
          Add Sermon
        </Button>
      </div>

      <Card className="shadow-elevation-sm">
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by title, speaker, or scripture..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredSermons.length === 0 ? (
            <div className="text-center py-12">
              <Church className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No sermons found</h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery ? 'Try adjusting your search' : 'Get started by adding your first sermon'}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Speaker</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Scripture</TableHead>
                  <TableHead>Tags</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSermons.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.title}</TableCell>
                    <TableCell>{item.speaker}</TableCell>
                    <TableCell>{item.date}</TableCell>
                    <TableCell>{item.scripture}</TableCell>
                    <TableCell>
                      <div className="flex gap-1 flex-wrap">
                        {item.tags.map((tag) => (
                          <Badge key={tag} variant="secondary">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(item)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(item.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <p className="text-sm text-muted-foreground mt-4 text-center">
            // TODO: Connect to backend API for CRUD operations
          </p>
        </CardContent>
      </Card>

      {/* Edit/Add Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedItem ? 'Edit Sermon' : 'Add New Sermon'}</DialogTitle>
            <DialogDescription>
              Fill in the sermon details below
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Enter sermon title"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="speaker">Speaker *</Label>
              <Input
                id="speaker"
                value={formData.speaker}
                onChange={(e) => setFormData({ ...formData, speaker: e.target.value })}
                placeholder="Enter speaker name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="date">Date *</Label>
              <Input
                id="date"
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="scripture">Scripture Reference</Label>
              <Input
                id="scripture"
                value={formData.scripture}
                onChange={(e) => setFormData({ ...formData, scripture: e.target.value })}
                placeholder="e.g., John 3:16"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter sermon description"
                rows={4}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mediaUrl">Media URL</Label>
              <Input
                id="mediaUrl"
                value={formData.mediaUrl}
                onChange={(e) => setFormData({ ...formData, mediaUrl: e.target.value })}
                placeholder="https://example.com/sermon.mp3"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tags">Tags (comma-separated)</Label>
              <Input
                id="tags"
                value={formData.tags}
                onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                placeholder="Faith, Inspiration, Prayer"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave}>
              {selectedItem ? 'Save Changes' : 'Create Sermon'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Deletion</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this sermon? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Sermons;
