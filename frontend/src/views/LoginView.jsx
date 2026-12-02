import { useState } from 'react';
import axios from 'axios';
import { useNavigate, useLocation, Navigate } from 'react-router-dom'; // <-- 1. Importar o hook de navegação
import logo from '../assets/logo-prc.jpg';
import { obterToken } from '../utils/sessao';

export default function LoginView() {
  const location = useLocation();
  // Vindo da página "Ativar conta": o email já vem preenchido e mostra-se um aviso
  const [email, setEmail] = useState(location.state?.email || '');
  const contaAtivada = !!location.state?.contaAtivada;
  const sessaoExpirada = new URLSearchParams(location.search).get('sessao') === 'expirada';
  const [password, setPassword] = useState('');
  const navigate = useNavigate(); // <-- 2. Inicializar o navigate

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      // Faz o pedido ao backend
      const response = await axios.post('/api/auth/login', {
        email: email,
        password: password
      });

      // 3. Guarda o token de segurança no navegador
      localStorage.setItem('token', response.data.token);
      
      // 4. Volta à página que tentou abrir (ou ao dashboard)
      navigate(location.state?.de || '/dashboard', { replace: true });

    } catch (error) {
      console.error('Erro ao iniciar sessão:', error);
      alert(error.response?.data?.erro || error.response?.data?.message || 'Erro ao tentar iniciar sessão. Verifica as credenciais.');
    }
  };

  // Já tem sessão iniciada: não precisa de ver o login
  if (obterToken()) return <Navigate to="/dashboard" replace />;

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '100vh',
      backgroundColor: 'var(--color-bg-app)',
      padding: 'var(--space-4)',
      boxSizing: 'border-box',
    }}>

      <div className="modal" style={{ maxWidth: '420px', maxHeight: 'none', padding: 'var(--space-10)', textAlign: 'center' }}>

        <img
          src={logo}
          alt="Logótipo PRC"
          style={{ width: '260px', maxWidth: '100%', marginBottom: 'var(--space-5)', borderRadius: 'var(--radius-sm)' }}
        />

        <h2 className="modal-title" style={{ fontSize: 'var(--font-size-xl)' }}>Bem-vindo</h2>
        <p className="modal-text" style={{ marginBottom: (contaAtivada || sessaoExpirada) ? 'var(--space-4)' : 'var(--space-8)' }}>Inicie sessão para aceder ao sistema</p>
        {sessaoExpirada && !contaAtivada && (
          <p className="badge badge-danger" style={{ textTransform: 'none', marginBottom: 'var(--space-6)' }}>
            A sua sessão terminou. Inicie sessão novamente.
          </p>
        )}
        {contaAtivada && (
          <p className="badge badge-success" style={{ textTransform: 'none', marginBottom: 'var(--space-6)' }}>
            Conta ativada. Entre com a palavra-passe que escolheu.
          </p>
        )}

        <form onSubmit={handleLogin}>
          <div className="field">
            <label htmlFor="email">E-mail</label>
            <input
              className="input"
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="exemplo@clinica.pt"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">Palavra-passe</label>
            <input
              className="input"
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: 'var(--space-2)' }}>
            Entrar
          </button>
        </form>
      </div>
    </div>
  );
}