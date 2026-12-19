import http from "k6/http";
import { check, sleep } from "k6";

// Carga: sobe até 50 utilizadores, mantém e desce
export const options = {
  stages: [
    { duration: "30s", target: 20 },
    { duration: "1m", target: 50 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"], // menos de 1% de erros
    http_req_duration: ["p(95)<800"], // 95% abaixo de 800 ms
  },
};

const URL = "http://clinicaprc.duckdns.org:8880";

export default function () {
  const r1 = http.get(`${URL}/`);
  check(r1, { "portal 200": (r) => r.status === 200 });

  const r2 = http.get(`${URL}/api/health`);
  check(r2, { "api 200": (r) => r.status === 200 });

  sleep(1);
}
