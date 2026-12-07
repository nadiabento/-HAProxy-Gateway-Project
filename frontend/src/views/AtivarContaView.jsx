import { useState } from 'react';
import axios from 'axios';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, Unlink } from 'lucide-react';
import logo from '../assets/logo-prc.jpg';

// ---------------------------------------------------------------
// Página pública aberta pelo link do email: /ativar-conta?token=...
// Serve para ativar uma conta nova e para "esqueci-me da palavra-passe".
// Backend (Jessica): POST /api/auth/ativar-conta { token, password }
// ---------------------------------------------------------------

const MINIMO = 8; // igual ao backend

export default function AtivarContaView() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();

  const [linkInvalido, setLinkInvalido] = useState(!token);
  const [password, setPassword] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [erro, setErro] = useState('');
  const [aGuardar, setAGuardar] = useState(false);

  const definir = async (e) => {
    e.preventDefault();
    setErro('');
    if (password.length < MINIMO) return setErro(`A palavra-passe tem de ter pelo menos ${MINIMO} caracteres.`);
    if (password !== confirmar) return setErro('As palavras-passe não coincidem.');
    setAGuardar(true);
    try {
      await axios.post('/api/auth/ativar-conta', { token, password });
      navigate('/', { replace: true, state: { contaAtivada: true } });
    } catch (error) {
      const msg = error.response?.data?.erro || '';
      if (/inválido|expirado/i.test(msg)) setLinkInvalido(true);
      else setErro(msg || 'Não foi possível definir a palavra-passe.');
    } finally {
      setAGuardar(false);
    }
  };

  return (
    <div style={{
      display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh',
      backgroundColor: 'var(--color-bg-app)', padding: 'var(--space-4)', boxSizing: 'border-box',
    }}>
      <div className="modal" style={{ maxWidth: '420px', maxHeight: 'none', padding: 'var(--space-10)', textAlign: 'center' }}>
        <img src={logo} alt="Logótipo PRC" style={{ width: '220px', maxWidth: '100%', marginBottom: 'var(--space-5)', borderRadius: 'var(--radius-sm)' }} />

        {linkInvalido ? (
          <>
            <div className="modal-icon danger"><Unlink size={26} /></div>
            <h2 className="modal-title">Link inválido ou expirado</h2>
            <p className="modal-text">
              Este link já foi usado ou passou o prazo de 48 horas. No início de sessão, carregue em
              "Esqueci-me da palavra-passe" para receber um link novo.
            </p>
            <button type="button" className="btn btn-secondary btn-block" onClick={() => navigate('/')}>
              Ir para o início de sessão
            </button>
          </>
        ) : (
          <>
            <div className="modal-icon primary"><KeyRound size={26} /></div>
            <h2 className="modal-title">Definir palavra-passe</h2>
            <p className="modal-text">Escolha a palavra-passe com que vai entrar no portal.</p>
            <form onSubmit={definir} style={{ textAlign: 'left' }}>
              <div className="field">
                <label htmlFor="ac-pass">Nova palavra-passe</label>
                <input id="ac-pass" className="input" type="password" autoComplete="new-password"
                  placeholder={`Mínimo ${MINIMO} caracteres`} value={password}
                  onChange={(e) => setPassword(e.target.value)} required minLength={MINIMO} autoFocus />
              </div>
              <div className="field">
                <label htmlFor="ac-pass2">Confirmar palavra-passe</label>
                <input id="ac-pass2" className="input" type="password" autoComplete="new-password"
                  placeholder="Repita a palavra-passe" value={confirmar}
                  onChange={(e) => setConfirmar(e.target.value)} required />
              </div>
              {erro && <p style={{ color: 'var(--color-danger)', fontSize: 'var(--font-size-sm)', margin: '0 0 var(--space-4)' }}>{erro}</p>}
              <button type="submit" className="btn btn-primary btn-block" disabled={aGuardar}>
                {aGuardar ? 'A guardar...' : 'Guardar palavra-passe'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}