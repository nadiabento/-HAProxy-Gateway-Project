import http from "k6/http";
import { check, sleep } from "k6";

const BASE = __ENV.BASE || "http://clinicaprc.duckdns.org:8880";

export const options = {
  stages: [
    { duration: "1m", target: 5 }, // carga normal
    { duration: "1m", target: 25 }, // 5x mais
    { duration: "1m", target: 100 }, // 20x mais
    { duration: "20s", target: 0 }, // descida
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"], // menos de 1% de falhas
    http_req_duration: ["p(95)<500"], // 95% abaixo de 500 ms
  },
};

// faz login uma so vez e guarda o token
export function setup() {
  // mostra o que o k6 recebeu (nunca mostra a password, so o tamanho)
  console.log(
    "email:",
    __ENV.EMAIL,
    "| password definida:",
    !!__ENV.PASSWORD,
    "| tamanho:",
    (__ENV.PASSWORD || "").length,
  );

  // com SO_VER=1 para aqui, sem fazer login
  if (__ENV.SO_VER) {
    throw new Error("so a ver as variaveis, sem login");
  }

  if (!__ENV.EMAIL || !__ENV.PASSWORD) {
    throw new Error("faltam EMAIL ou PASSWORD");
  }

  const res = http.post(
    `${BASE}/api/auth/login`,
    JSON.stringify({ email: __ENV.EMAIL, password: __ENV.PASSWORD }),
    { headers: { "Content-Type": "application/json" } },
  );
  check(res, { "login 200": (r) => r.status === 200 });
  console.log("login estado:", res.status, String(res.body).substring(0, 120));

  if (res.status !== 200) {
    throw new Error("login falhou, teste cancelado");
  }

  const corpo = res.json();
  return { token: corpo.token || corpo.accessToken };
}

export default function (dados) {
  const cab = { headers: { Authorization: `Bearer ${dados.token}` } };
  const rotas = ["consultas", "pacientes", "fisioterapeutas", "tecnicas"];

  for (const rota of rotas) {
    const res = http.get(`${BASE}/api/${rota}`, cab);
    check(res, { [`${rota} 200`]: (r) => r.status === 200 });
  }
  sleep(0.5);
}
