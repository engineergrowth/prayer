# Church Admin Dashboard (Frontend Only)

A modern, church-appropriate admin dashboard for managing content for a mobile app. Built with React, TypeScript, Tailwind CSS, and shadcn/ui.

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm installed

### Installation & Running

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

The app will open at `http://localhost:8080`

## 🔐 Login Credentials

**Email:** `admin@example.com`  
**Password:** `letmein123`

Use the "Remember me" checkbox to persist your login across sessions.

## 📋 Features

- ✅ **Authentication**: Hard-coded login (no external services)
- ✅ **Theming**: Light/Dark mode toggle
- ✅ **Responsive Layout**: Collapsible sidebar navigation
- ✅ **Content Management**: News, Sermons, Music, Books, Podcasts
- ✅ **Featured Content**: Manage featured items across categories
- ✅ **Users Management**: Add/Edit user accounts
- ✅ **Review System**: View reports and flags

## 📁 Project Structure

```
src/
├── components/
│   ├── ui/               # shadcn/ui components
│   ├── AppSidebar.tsx    # Main navigation sidebar
│   ├── DashboardLayout.tsx  # Dashboard shell with header
│   ├── ThemeProvider.tsx # Theme context provider
│   └── ProtectedRoute.tsx   # Auth guard for routes
├── lib/
│   ├── auth.ts           # Hard-coded authentication logic
│   └── utils.ts          # Utility functions
├── pages/
│   ├── Login.tsx         # Login page
│   ├── Dashboard.tsx     # Home dashboard
│   ├── News.tsx          # News management
│   ├── Features.tsx      # Featured content
│   └── NotFound.tsx      # 404 page
├── App.tsx               # App routing
└── index.css             # Global styles & design tokens
```

## 🎨 Design System

### Colors (HSL format in `src/index.css`)

**Light Mode:**
- Primary Green: `123 46% 34%` (#2E7D32)
- Secondary Green: `123 51% 58%` (#4CAF50)
- Accent Amber: `45 100% 51%` (#FFC107)
- Error Red: `4 90% 58%` (#D32F2F)
- Warning Orange: `36 100% 50%` (#FF9800)
- Success Green: `123 51% 58%` (#4CAF50)

**Dark Mode:**
- Surface: `0 0% 7%` (#121212)
- Background: `0 0% 0%` (#000000)
- Card: `0 0% 12%` (#1E1E1E)

### Typography
- Font: Inter (with system fallbacks)
- Headings: 600-700 weight
- Body: 400 weight

### Spacing & Borders
- Card radius: 12px (0.75rem)
- Button/Input radius: 8px
- Card padding: 16px
- Elevation: `shadow-elevation-sm`, `shadow-elevation-md`, `shadow-elevation-lg`

## 🔌 Backend Integration (TODO)

All pages include `// TODO` comments where backend API calls should be integrated. Key integration points:

### Authentication (`src/lib/auth.ts`)
```typescript
// TODO: Replace hard-coded login with actual backend API
export const login = async (email: string, password: string) => {
  // Call your Node.js backend API
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
  return response.json();
};
```

### News Management (`src/pages/News.tsx`)
- Fetch news list: `GET /api/news`
- Create news: `POST /api/news`
- Update news: `PUT /api/news/:id`
- Delete news: `DELETE /api/news/:id`

### Featured Content (`src/pages/Features.tsx`)
- Toggle featured: `PATCH /api/content/:type/:id/featured`

### Other Pages
Similar CRUD patterns apply for:
- Sermons: `/api/sermons`
- Music: `/api/music`
- Books: `/api/books`
- Podcasts: `/api/podcasts`
- Users: `/api/users`
- Reports: `/api/reports`

## 🛠️ Customization

### Adjust Style Tokens
Edit `src/index.css` to change colors, shadows, and other design tokens.

### Add New Routes
1. Create page component in `src/pages/`
2. Add route in `src/App.tsx`
3. Add navigation item in `src/components/AppSidebar.tsx`

### Modify Sidebar
Edit navigation items array in `src/components/AppSidebar.tsx`

## 🧪 Development Notes

- All backend calls are mocked with `console.log` statements
- Mock data is stored in component state
- Empty states and loading states are implemented
- Confirmation dialogs for destructive actions
- Search and filter functionality (frontend only)

## 📦 Built With

- [React 18](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vitejs.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [shadcn/ui](https://ui.shadcn.com/)
- [Lucide Icons](https://lucide.dev/)
- [React Router](https://reactrouter.com/)

## 📝 License

This is a frontend template for church content management. Integrate with your existing Node.js backend.
