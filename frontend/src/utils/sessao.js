import axios from 'axios';

// ---------------------------------------------------------------
// Sessão do utilizador no browser (o token JWT guardado no localStorage).
// Nota: isto só serve para a interface (esconder páginas e mandar para o login).
// Quem protege os dados a sério é o backend, que verifica o token em cada pedido.
// ---------------------------------------------------------------

const lerPayload = (token) => {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
};

// Devolve o token se existir e ainda não tiver expirado; senão limpa-o e devolve null
export function obterToken() {
  const token = localStorage.getItem('token');
  if (!token) return null;
  const payload = lerPayload(token);
  if (!payload || (payload.exp && payload.exp * 1000 <= Date.now())) {
    localStorage.removeItem('token');
    return null;
  }
  return token;
}

// Perfis do utilizador com sessão iniciada, em minúsculas (ex.: ['administrador'])
export function perfisDaSessao() {
  const token = obterToken();
  const payload = token ? lerPayload(token) : null;
  return (payload?.perfis || []).map((p) => String(p).toLowerCase());
}

// Perfis da equipa da clínica (tudo o que não é paciente)
export const PERFIS_STAFF = ['administrador', 'rececionista', 'fisioterapeuta'];

// true se a pessoa é só paciente (se também for da equipa, vê o portal da equipa)
export function eSoPaciente(perfis = perfisDaSessao()) {
  return perfis.includes('paciente') && !perfis.some((p) => PERFIS_STAFF.includes(p));
}

// Primeira página depois do login: o paciente tem a sua própria área
export function paginaInicial() {
  return eSoPaciente() ? '/minhas-consultas' : '/dashboard';
}

// Limpa a sessão e volta ao ecrã de login
export function terminarSessao(motivo) {
  localStorage.removeItem('token');
  const destino = motivo ? `/?sessao=${motivo}` : '/';
  if (window.location.pathname + window.location.search !== destino) window.location.replace(destino);
}

// Se a API responder 401 (token expirado, inválido ou conta desativada) em qualquer
// pedido, a sessão acaba e o utilizador volta ao login. O próprio login fica de fora,
// porque aí o 401 quer só dizer "palavra-passe errada".
let instalado = false;
export function vigiarSessao() {
  if (instalado) return;
  instalado = true;
  axios.interceptors.response.use(
    (resposta) => resposta,
    (erro) => {
      const url = erro.config?.url || '';
      const ePublica = url.includes('/api/auth/login') || url.includes('/api/auth/ativar-conta');
      if (erro.response?.status === 401 && !ePublica) terminarSessao('expirada');
      return Promise.reject(erro);
    },
  );
}