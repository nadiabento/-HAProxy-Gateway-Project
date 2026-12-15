import { Navigate, useLocation } from 'react-router-dom';
import { obterToken, perfisDaSessao, paginaInicial } from '../utils/sessao';

// ---------------------------------------------------------------
// Só deixa ver a página com sessão iniciada (e, se indicado, com um dos perfis).
//   <RotaPrivada><Sidebar /></RotaPrivada>
//   <RotaPrivada perfis={['administrador']}><FuncionariosView /></RotaPrivada>
// Sem sessão → login. Sem o perfil → página inicial do seu perfil
// (o paciente vai para /minhas-consultas, a equipa para /dashboard).
// ---------------------------------------------------------------
export default function RotaPrivada({ perfis, children }) {
  const location = useLocation();

  if (!obterToken()) {
    return <Navigate to="/" replace state={{ de: location.pathname }} />;
  }
  if (perfis && !perfisDaSessao().some((p) => perfis.includes(p))) {
    const destino = paginaInicial();
    // Conta sem nenhum perfil conhecido: não há página para ela, volta ao login
    if (destino === location.pathname) {
      localStorage.removeItem('token');
      return <Navigate to="/" replace />;
    }
    return <Navigate to={destino} replace />;
  }
  return children;
}