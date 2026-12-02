import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { useAuth } from './auth';
import GroupBoard from './pages/GroupBoard';
import Groups from './pages/Groups';
import Login from './pages/Login';

function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) return <div className="boot">Opening your log…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth />}>
        <Route path="/" element={<Groups />} />
        <Route path="/groups/:id" element={<GroupBoard />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
