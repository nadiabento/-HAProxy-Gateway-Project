import { useState } from 'react';
import axios from 'axios';
import { useNavigate, useLocation, Navigate } from 'react-router-dom'; // <-- 1. Importar o hook de navegação
import logo from '../assets/logo-prc.jpg';
import { obterToken, paginaInicial } from '../utils/sessao';

export default function LoginView() {
  const location = useLocation();
  // Vindo da página "Ativar conta": o email já vem preenchido e mostra-se um aviso
  const [email, setEmail] = useState(location.state?.email || '');
  const contaAtivada = !!location.state?.contaAtivada;
  const sessaoExpirada = new URLSearchParams(location.search).get('sessao') === 'expirada';
  const [password, setPassword] = useState('');
  const navigate = useNavigate(); // <-- 2. Inicializar o navigate
  // "Esqueci-me da palavra-passe": pede um link por email (POST /api/auth/recuperar)
  const [modoRecuperar, setModoRecuperar] = useState(false);
  const [recuperarMsg, setRecuperarMsg] = useState('');
  const [aEnviar, setAEnviar] = useState(false);

  const pedirLink = async (e) => {
    e.preventDefault();
    setAEnviar(true);
    try {
      const { data } = await axios.post('/api/auth/recuperar', { email });
      setRecuperarMsg(data.mensagem);
    } catch (error) {
      setRecuperarMsg(error.response?.data?.erro || 'Não foi possível enviar o pedido. Tente mais tarde.');
    } finally {
      setAEnviar(false);
    }
  };

  const mudarModo = (recuperar) => { setModoRecuperar(recuperar); setRecuperarMsg(''); };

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
      
      // 4. Volta à página que tentou abrir (ou à página inicial do seu perfil)
      navigate(location.state?.de || paginaInicial(), { replace: true });

    } catch (error) {
      console.error('Erro ao iniciar sessão:', error);
      alert(error.response?.data?.erro || error.response?.data?.message || 'Erro ao tentar iniciar sessão. Verifica as credenciais.');
    }
  };

  // Já tem sessão iniciada: não precisa de ver o login
  if (obterToken()) return <Navigate to={paginaInicial()} replace />;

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
            Palavra-passe definida. Já pode iniciar sessão.
          </p>
        )}

        {modoRecuperar ? (
          <form onSubmit={pedirLink}>
            <p className="modal-text" style={{ marginBottom: 'var(--space-6)' }}>
              Indique o seu e-mail. Se existir uma conta, recebe um link para definir a palavra-passe.
            </p>
            <div className="field">
              <label htmlFor="email-rec">E-mail</label>
              <input className="input" type="email" id="email-rec" value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder="exemplo@clinica.pt" required />
            </div>
            {recuperarMsg && (
              <p className="badge badge-success" style={{ textTransform: 'none', marginBottom: 'var(--space-4)' }}>{recuperarMsg}</p>
            )}
            <button type="submit" className="btn btn-primary btn-block" disabled={aEnviar}>
              {aEnviar ? 'A enviar...' : 'Enviar link'}
            </button>
            <button type="button" className="btn btn-secondary btn-block" style={{ marginTop: 'var(--space-2)' }} onClick={() => mudarModo(false)}>
              Voltar ao início de sessão
            </button>
          </form>
        ) : (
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
        )}

        {!modoRecuperar && (
          <button type="button" onClick={() => mudarModo(true)}
            style={{ marginTop: 'var(--space-4)', background: 'none', border: 'none', color: 'var(--color-primary)', cursor: 'pointer', fontSize: 'var(--font-size-sm)' }}>
            Esqueci-me da palavra-passe
          </button>
        )}
      </div>
    </div>
  );
}