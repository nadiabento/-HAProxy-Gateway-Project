import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import LoginView from './views/LoginView';
import AtivarContaView from './views/AtivarContaView';
import DashboardView from './views/DashboardView';
import Sidebar from './components/Sidebar';
import RotaPrivada from './components/RotaPrivada';
import FuncionariosView from './views/FuncionariosView';
import PacientesView from './views/PacientesView';
import ConsultasView from './views/ConsultasView';
import TecnicasView from './views/TecnicasView';
import MinhasConsultasView from './views/MinhasConsultasView';
import { PERFIS_STAFF } from './utils/sessao';

export default function App() {
  return (
    <Router>
      <Routes>
        {/* Ecrãs públicos */}
        <Route path="/" element={<LoginView />} />
        <Route path="/ativar-conta" element={<AtivarContaView />} />

        {/* Ecrãs privados: sem sessão iniciada voltam ao login */}
        <Route element={<RotaPrivada><Sidebar /></RotaPrivada>}>
          {/* Portal da equipa (admin, receção, fisioterapeutas). Um paciente que tente abrir estes endereços vai para /minhas-consultas */}
          <Route path="/dashboard" element={<RotaPrivada perfis={PERFIS_STAFF}><DashboardView /></RotaPrivada>} />
          <Route path="/pacientes" element={<RotaPrivada perfis={PERFIS_STAFF}><PacientesView /></RotaPrivada>} />
          <Route path="/consultas" element={<RotaPrivada perfis={PERFIS_STAFF}><ConsultasView /></RotaPrivada>} />
          <Route path="/tecnicas" element={<RotaPrivada perfis={['administrador', 'fisioterapeuta']}><TecnicasView /></RotaPrivada>} />
          <Route path="/funcionarios" element={<RotaPrivada perfis={['administrador']}><FuncionariosView /></RotaPrivada>} />

          {/* Área do paciente: só as suas consultas, só leitura */}
          <Route path="/minhas-consultas" element={<RotaPrivada perfis={['paciente']}><MinhasConsultasView /></RotaPrivada>} />
        </Route>

        {/* Qualquer outro endereço vai para o início */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}
