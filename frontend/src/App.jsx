import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";

import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { AuthProvider } from "./context/AuthContext";

const HomePage = lazy(() => import("./pages/public/homepage/Homepage"));
const EventsPage = lazy(() => import("./pages/public/eventspage/Eventspage"));
const EventDetailsPage = lazy(() => import("./pages/public/eventspage/EventPage"));
const NotFoundPage = lazy(() => import("./pages/public/NotFoundPage"));
const ClubsPage = lazy(() => import("./pages/public/ClubsPage"));
const BlogsPage = lazy(() => import("./pages/public/BlogsPage"));
const BlogDetailPage = lazy(() => import("./pages/public/BlogDetailPage"));
const AboutUsPage = lazy(() => import("./pages/public/AboutUsPage"));
const ContactUsPage = lazy(() => import("./pages/public/ContactUsPage"));
const FaqPage = lazy(() => import("./pages/public/FaqPage"));

const LoginPage = lazy(() => import("./pages/auth/LoginPage"));
const RegisterPage = lazy(() => import("./pages/auth/RegisterPage"));

const DashboardLayout = lazy(() => import("./components/layout/DashboardLayout"));
const DashboardPage = lazy(() => import("./pages/dashboard/DashboardPage"));
const DashboardEventsPage = lazy(() => import("./pages/dashboard/DashboardEventsPage"));
const ProfilePage = lazy(() => import("./pages/dashboard/ProfilePage"));

import ProtectedRoute from "./routes/ProtectedRoute";

const DashboardRegistrationsPage = lazy(() => import("./pages/dashboard/DashboardRegistrationsPage"));
const DashboardSettingsPage = lazy(() => import("./pages/dashboard/DashboardSettingsPage"));

const UsersPage = lazy(() => import("./pages/dashboard/admin/UsersPage"));
const RolePermissionsPage = lazy(() => import("./pages/dashboard/admin/RolePermissionsPage"));
const ManageEventsPage = lazy(() => import("./pages/dashboard/admin/ManageEventsPage"));
const BlogManagementPage = lazy(() => import("./pages/dashboard/admin/BlogManagementPage"));
const WebsiteSettingsPage = lazy(() => import("./pages/dashboard/admin/WebsiteSettingsPage"));
const FeedPage = lazy(() => import("./pages/dashboard/FeedPage"));
const FeedReportsPage = lazy(() => import("./pages/dashboard/admin/FeedReportsPage"));
const FeedUserProfilePage = lazy(() => import("./pages/dashboard/admin/FeedUserProfilePage"));
import AdminRoute from "./routes/AdminRoute";
const ClubsManagementPage = lazy(() => import("./pages/dashboard/admin/ClubsManagementPage"));
const CommunityProfilePage = lazy(() => import("./pages/dashboard/CommunityProfilePage"));

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <Suspense fallback={<div className="grid min-h-[50vh] place-items-center text-sm text-[var(--cc-text-muted)]">Loading CampusConnect…</div>}>
          <Routes>

            {/* Public pages */}

            <Route
              path="/"
              element={<HomePage />}
            />

            <Route
              path="/events"
              element={<EventsPage />}
            />

            <Route
              path="/hackathons"
              element={<EventsPage key="hackathons" category="Hackathon" />}
            />

            <Route
              path="/workshops"
              element={<EventsPage key="workshops" category="Workshop" />}
            />

            <Route
              path="/competitions"
              element={<EventsPage key="competitions" category="Competition" />}
            />

            <Route
              path="/events/:eventId"
              element={<EventDetailsPage />}
            />

            <Route
              path="/clubs"
              element={<ClubsPage />}
            />

            <Route
              path="/blog"
              element={<BlogsPage />}
            />

            <Route path="/blog/:slug" element={<BlogDetailPage />} />

            <Route
              path="/about"
              element={<AboutUsPage />}
            />

            <Route
              path="/contact"
              element={<ContactUsPage />}
            />

            <Route path="/faq" element={<FaqPage />} />

            {/* Authentication */}

            <Route
              path="/login"
              element={<LoginPage />}
            />

            <Route
              path="/register"
              element={<RegisterPage />}
            />

            {/* Protected application */}

            <Route element={<ProtectedRoute />}>
              <Route element={<DashboardLayout />}>
                <Route
                  path="/dashboard"
                  element={<DashboardPage />}
                />

                <Route
                  path="/dashboard/events"
                  element={<DashboardEventsPage />}
                />

                <Route
                  path="/dashboard/feed"
                  element={<FeedPage />}
                />

                <Route
                  path="/dashboard/clubs"
                  element={<ClubsPage dashboard />}
                />

                <Route
                  path="/dashboard/events/:eventId"
                  element={<EventDetailsPage />}
                />

                <Route
                  path="/dashboard/registrations"
                  element={<DashboardRegistrationsPage />}
                />

                <Route
                  path="/dashboard/profile"
                  element={<ProfilePage />}
                />

                <Route path="/dashboard/users/:userId/profile" element={<CommunityProfilePage />} />

                <Route
                  path="/dashboard/settings"
                  element={<DashboardSettingsPage />}
                />

                <Route
                  path="/dashboard/admin/users"
                  element={<UsersPage />}
                />

                <Route
                  path="/dashboard/admin/roles"
                  element={<RolePermissionsPage />}
                />

                <Route
                  path="/dashboard/admin/events"
                  element={<ManageEventsPage />}
                />

                <Route path="/dashboard/admin/clubs" element={<ClubsManagementPage />} />
                  <Route
                    path="/dashboard/admin/blogs"
                    element={<BlogManagementPage />}
                  />
                  <Route
                    path="/dashboard/admin/website-settings"
                    element={<WebsiteSettingsPage />}
                  />
                  <Route
                    path="/dashboard/admin/feed-reports"
                    element={<FeedReportsPage />}
                  />
                <Route element={<AdminRoute />}>
                  <Route
                    path="/dashboard/admin/users/:userId/profile"
                    element={<FeedUserProfilePage />}
                  />
                </Route>
              </Route>
            </Route>

            {/* 404 */}

            <Route
              path="*"
              element={<NotFoundPage />}
            />

          </Routes>
          </Suspense>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
