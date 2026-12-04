import { Routes, Route } from "react-router";
import Homepage from "./pages/HomePage";
import CreatePage from "./pages/CreatePage";
import NoteDetailPage from "./pages/NoteDetailPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ProtectedRoute from "./components/ProtectedRoutes";
import PublicRoute from "./components/PublicRoute";
import DashboardPage from "./pages/DashboardPage";
import StartHabitPage from "./pages/StartHabitPage";
import RoadmapPage from "./pages/RoadmapPage";
import LandingPage from "./pages/LandingPage";
import PricingPage from "./pages/PricingPage";
import AdminPage from "./pages/AdminPage";

const HomeEntry = () => localStorage.getItem("token") ? <Homepage /> : <LandingPage />;

const App = () => {
  return (
    <div className="relative h-full w-full">
      <div className="absolute inset-0 -z-10 h-full w-full items-center px-5 py-24 [background:radial-gradient(125%_125%_at_50%_10%,#000_60%,#00FF9D40_100%)]" />

      <Routes>
        <Route path="/" element={<HomeEntry />} />
        {/* Public: login and register (logged-in users get sent to the app) */}
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* Private: the app opens only after login/signup */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/start-habit" element={<StartHabitPage />} />
          <Route path="/roadmap/:id" element={<RoadmapPage />} />
          <Route path="/create" element={<CreatePage />} />
          <Route path="/note/:id" element={<NoteDetailPage />} />
        </Route>
      </Routes>
    </div>
  );
};

export default App;
