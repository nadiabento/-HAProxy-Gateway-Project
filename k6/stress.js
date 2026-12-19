import http from "k6/http";
import { check, sleep } from "k6";

// Stress: vai subindo a carga para ver onde começa a falhar
export const options = {
  stages: [
    { duration: "1m", target: 50 },
    { duration: "1m", target: 100 },
    { duration: "1m", target: 200 },
    { duration: "1m", target: 300 },
    { duration: "1m", target: 0 },
  ],
};

const URL = "http://clinicaprc.duckdns.org:8880";

export default function () {
  const r = http.get(`${URL}/api/health`);
  check(r, { "api 200": (x) => x.status === 200 });
  sleep(1);
}
