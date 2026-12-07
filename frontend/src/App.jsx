import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import LoginView from './views/LoginView';
import AtivarContaView from './views/AtivarContaView';
import DashboardView from './views/DashboardView';
import Sidebar from './components/Sidebar';
import RotaPrivada from './components/RotaPrivada';
import FuncionariosView from './views/FuncionariosView';
import PacientesView from './views/PacientesView';
import ConsultasView from './views/ConsultasView';

export default function App() {
  return (
    <Router>
      <Routes>
        {/* Ecrãs públicos */}
        <Route path="/" element={<LoginView />} />
        <Route path="/ativar-conta" element={<AtivarContaView />} />

        {/* Ecrãs privados: sem sessão iniciada voltam ao login */}
        <Route element={<RotaPrivada><Sidebar /></RotaPrivada>}>
          <Route path="/dashboard" element={<DashboardView />} />
          <Route path="/pacientes" element={<PacientesView />} />
          <Route path="/funcionarios" element={<RotaPrivada perfis={['administrador']}><FuncionariosView /></RotaPrivada>} />
          <Route path="/consultas" element={<ConsultasView />} />
        </Route>

        {/* Qualquer outro endereço vai para o início */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}