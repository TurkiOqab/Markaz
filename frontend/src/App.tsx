import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider";
import { AppLayout } from "./components/AppLayout";
import { LoginTransitionProvider } from "./components/LoginTransition";
import { OperationsWelcomePage } from "./rabea/OperationsWelcomePage";
import { SubstituteTakmeelPage } from "./rabea/SubstituteTakmeelPage";
import { RabeaLayout } from "./rabea/dashboard/RabeaLayout";
import { RabeaHomePage } from "./rabea/dashboard/RabeaHomePage";
import { RabeaIncidentsPage } from "./rabea/dashboard/RabeaIncidentsPage";
import { RabeaIncidentDetailPage } from "./rabea/dashboard/RabeaIncidentDetailPage";
import { RabeaTakmeelPage } from "./rabea/dashboard/RabeaTakmeelPage";
import { RabeaUnderConstruction } from "./rabea/dashboard/RabeaUnderConstruction";
import { RabeaEntranceTransitionProvider } from "./rabea/RabeaEntranceTransition";
import { DutyWelcomePage } from "./wajeb/DutyWelcomePage";
import { WajebEntranceTransitionProvider } from "./wajeb/WajebEntranceTransition";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AdminUsersPage } from "./pages/admin/AdminUsersPage";
import { AdminInventoryPage } from "./pages/admin/AdminInventoryPage";
import { IntelligenceDashboardPage } from "./pages/admin/IntelligenceDashboardPage";
import { TransfersManagerPage } from "./pages/transfers/TransfersManagerPage";
import { TransfersRabeaPage } from "./pages/transfers/TransfersRabeaPage";
import { DReportsPage } from "./d/DReportsPage";
import { WelcomeUserPage } from "./pages/WelcomeUserPage";
import { BuildingPage } from "./pages/building/BuildingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { EmployeeDetailPage } from "./pages/employees/EmployeeDetailPage";
import { EmployeesListPage } from "./pages/employees/EmployeesListPage";
import { NewEmployeePage } from "./pages/employees/NewEmployeePage";
import { InventoryHubPage } from "./pages/inventory/InventoryHubPage";
import { WarehousePage } from "./pages/inventory/WarehousePage";
import { ScrapPage } from "./pages/inventory/ScrapPage";
import { ConsumablesPage } from "./pages/inventory/ConsumablesPage";
import { CylindersPage } from "./pages/inventory/CylindersPage";
import { VehicleEquipmentPage } from "./pages/inventory/VehicleEquipmentPage";
import { PersonalEquipmentPage } from "./pages/inventory/PersonalEquipmentPage";
import { MaintenancePage } from "./pages/maintenance/MaintenancePage";
import { EditIncidentPage } from "./pages/incidents/EditIncidentPage";
import { HeatmapPage } from "./pages/incidents/HeatmapPage";
import { IncidentDetailPage } from "./pages/incidents/IncidentDetailPage";
import { IncidentsListPage } from "./pages/incidents/IncidentsListPage";
import { NewIncidentPage } from "./pages/incidents/NewIncidentPage";
import { LeavesPage } from "./pages/LeavesPage";
import { LoginPage } from "./pages/LoginPage";
import { ProxiesPage } from "./pages/ProxiesPage";
import { ReportPreparationPage } from "./pages/ReportPreparationPage";
import { SelectModePage } from "./pages/SelectModePage";
import { TrainingPage } from "./pages/TrainingPage";
import { SetupPage } from "./pages/SetupPage";
import { VehicleFormPage } from "./pages/vehicles/VehicleFormPage";
import { VehicleDetailPage } from "./pages/vehicles/VehicleDetailPage";
import { VehiclesListPage } from "./pages/vehicles/VehiclesListPage";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LoginTransitionProvider>
        <RabeaEntranceTransitionProvider>
        <WajebEntranceTransitionProvider>
        <Routes>
          <Route path="/setup" element={<SetupPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/select"
            element={
              <ProtectedRoute>
                <SelectModePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/welcome"
            element={
              <ProtectedRoute>
                <WelcomeUserPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute>
                <AdminUsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/inventory"
            element={
              <ProtectedRoute>
                <AdminInventoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/intelligence"
            element={
              <ProtectedRoute>
                <IntelligenceDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/d/reports"
            element={
              <ProtectedRoute>
                <DReportsPage />
              </ProtectedRoute>
            }
          />
          <Route path="/operations" element={<RabeaLayout />}>
            <Route index element={<RabeaHomePage />} />
            <Route path="takmeel" element={<RabeaTakmeelPage />} />
            <Route path="incidents" element={<RabeaIncidentsPage />} />
            <Route path="incidents/:id" element={<RabeaIncidentDetailPage />} />
            <Route path="transfers" element={<TransfersRabeaPage />} />
            <Route path="*" element={<RabeaUnderConstruction />} />
          </Route>
          <Route path="/operations-welcome" element={<OperationsWelcomePage />} />
          <Route path="/operations-welcome/substitute" element={<SubstituteTakmeelPage />} />
          <Route path="/duty-welcome" element={<DutyWelcomePage />} />
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<DashboardPage />} />
            <Route path="/control-panel" element={<Navigate to="/" replace />} />
            <Route path="/alerts" element={<Navigate to="/" replace />} />
            <Route path="/teams" element={<Navigate to="/employees" replace />} />
            <Route path="/inventory" element={<InventoryHubPage />} />
            <Route path="/inventory/warehouse" element={<WarehousePage />} />
            <Route path="/inventory/scrap" element={<ScrapPage />} />
            <Route path="/inventory/consumables" element={<ConsumablesPage />} />
            <Route path="/inventory/cylinders" element={<CylindersPage />} />
            <Route path="/inventory/vehicles" element={<VehicleEquipmentPage />} />
            <Route path="/inventory/personal" element={<PersonalEquipmentPage />} />
            <Route path="/maintenance" element={<MaintenancePage />} />
            <Route path="/incidents" element={<IncidentsListPage />} />
            <Route path="/incidents/heatmap" element={<HeatmapPage />} />
            <Route path="/incidents/new" element={<NewIncidentPage />} />
            <Route path="/incidents/:id" element={<IncidentDetailPage />} />
            <Route path="/incidents/:id/edit" element={<EditIncidentPage />} />
            <Route path="/proxies" element={<ProxiesPage />} />
            <Route path="/leaves" element={<LeavesPage />} />
            <Route path="/employees" element={<EmployeesListPage />} />
            <Route path="/employees/new" element={<NewEmployeePage />} />
            <Route path="/employees/:id" element={<EmployeeDetailPage />} />
            <Route path="/vehicles" element={<VehiclesListPage />} />
            <Route path="/vehicles/new" element={<VehicleFormPage />} />
            <Route path="/vehicles/:id/edit" element={<VehicleFormPage />} />
            <Route path="/vehicles/:id" element={<VehicleDetailPage />} />
            <Route path="/building" element={<BuildingPage />} />
            <Route path="/training" element={<TrainingPage />} />
            <Route path="/report" element={<ReportPreparationPage />} />
            <Route path="/transfers" element={<TransfersManagerPage />} />
          </Route>
        </Routes>
        </WajebEntranceTransitionProvider>
        </RabeaEntranceTransitionProvider>
        </LoginTransitionProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
