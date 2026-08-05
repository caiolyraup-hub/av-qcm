import { APP_CONFIG } from "@/config/app";
import { getPublicEnvironment } from "@/lib/env";
import type { HealthStatus } from "@/types/health";

/**
 * Monta o payload da rota de saúde. Aceita uma data injetável para permitir
 * testes determinísticos sem depender do relógio real do sistema.
 */
export function buildHealthPayload(now: Date = new Date()): HealthStatus {
  return {
    status: "ok",
    service: APP_CONFIG.serviceId,
    environment: getPublicEnvironment(),
    timestamp: now.toISOString(),
  };
}
