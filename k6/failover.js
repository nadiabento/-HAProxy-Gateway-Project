import http from "k6/http";
import { check, sleep } from "k6";
import { Counter } from "k6/metrics";

// Failover: carga constante durante 3 minutos.
// A meio (por volta dos 60 s) pára o HAProxy da VM1 e vê o que acontece.
export const options = {
  vus: 20,
  duration: "3m",
  thresholds: {
    http_req_failed: ["rate<0.05"], // aceita até 5% de erros durante a troca
  },
};

const URL = "http://clinicaprc.duckdns.org:8880";
const erros = new Counter("pedidos_falhados");

export default function () {
  const r = http.get(`${URL}/api/health`, { timeout: "3s" });
  const ok = check(r, { "api 200": (x) => x.status === 200 });
  if (!ok) erros.add(1);
  sleep(0.5);
}
