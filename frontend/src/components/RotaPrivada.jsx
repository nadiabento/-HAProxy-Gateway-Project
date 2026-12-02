import { Navigate, useLocation } from 'react-router-dom';
import { obterToken, perfisDaSessao } from '../utils/sessao';

// ---------------------------------------------------------------
// Só deixa ver a página com sessão iniciada (e, se indicado, com um dos perfis).
//   <RotaPrivada><Sidebar /></RotaPrivada>
//   <RotaPrivada perfis={['administrador']}><FuncionariosView /></RotaPrivada>
// Sem sessão → login. Sem o perfil → dashboard.
// ---------------------------------------------------------------
export default function RotaPrivada({ perfis, children }) {
  const location = useLocation();

  if (!obterToken()) {
    return <Navigate to="/" replace state={{ de: location.pathname }} />;
  }
  if (perfis && !perfisDaSessao().some((p) => perfis.includes(p))) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}