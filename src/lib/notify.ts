import { db } from "./db";

export async function sendNotifications(ids: string[], simulateFailure = false, isRetry = false) {
  for (const id of ids) {
    await db.notificationLog.update({
      where: { id },
      data: {
        status: simulateFailure ? "FAILED" : "SENT",
        errorMessage: simulateFailure ? "Simulated email provider failure" : null,
        retryCount: isRetry ? { increment: 1 } : undefined,
      },
    });
  }
}
