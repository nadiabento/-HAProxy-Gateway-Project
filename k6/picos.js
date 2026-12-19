import http from "k6/http";
import { check, sleep } from "k6";

// Pico: salto brusco de 0 para 200 utilizadores
export const options = {
  stages: [
    { duration: "10s", target: 10 },
    { duration: "10s", target: 200 },
    { duration: "1m", target: 200 },
    { duration: "10s", target: 10 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.05"],
  },
};

const URL = "http://clinicaprc.duckdns.org:8880";

export default function () {
  const r = http.get(`${URL}/`);
  check(r, { "portal 200": (x) => x.status === 200 });
  sleep(1);
}
